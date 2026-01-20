import crypto from 'crypto';
import { clientStore, authorizationCodeStore } from '../store/index.js';
import { tokenService } from './tokenService.js';
import { userStore } from '../store/users.js';

/**
 * OAuth Service - handles OAuth 2.0 flows
 */
class OAuthService {
  /**
   * Validate an authorization request
   */
  async validateAuthorizationRequest(params) {
    const { client_id, redirect_uri, response_type, scope, state, code_challenge, code_challenge_method } = params;

    // Validate client
    const client = await clientStore.findById(client_id);
    if (!client) {
      return { error: 'invalid_client', error_description: 'Unknown client' };
    }

    // Validate redirect URI
    if (!client.redirectUris.includes(redirect_uri)) {
      return { error: 'invalid_redirect_uri', error_description: 'Invalid redirect URI' };
    }

    // Validate response type
    if (response_type !== 'code') {
      return { error: 'unsupported_response_type', error_description: 'Only authorization code flow is supported' };
    }

    // Validate grant type
    if (!client.grants.includes('authorization_code')) {
      return { error: 'unauthorized_client', error_description: 'Client not authorized for this grant type' };
    }

    // Validate scopes
    const requestedScopes = scope ? scope.split(' ') : ['openid'];
    const invalidScopes = requestedScopes.filter(s => !client.scopes.includes(s));
    if (invalidScopes.length > 0) {
      return { error: 'invalid_scope', error_description: `Invalid scopes: ${invalidScopes.join(', ')}` };
    }

    // PKCE validation
    if (code_challenge) {
      if (!['plain', 'S256'].includes(code_challenge_method || 'plain')) {
        return { error: 'invalid_request', error_description: 'Invalid code_challenge_method' };
      }
    }

    return {
      valid: true,
      client,
      scopes: requestedScopes,
      state,
      redirectUri: redirect_uri,
      codeChallenge: code_challenge,
      codeChallengeMethod: code_challenge_method || 'plain',
    };
  }

  /**
   * Generate an authorization code
   */
  generateAuthorizationCode(data) {
    return authorizationCodeStore.generate({
      clientId: data.clientId,
      userId: data.userId,
      redirectUri: data.redirectUri,
      scope: data.scope,
      codeChallenge: data.codeChallenge,
      codeChallengeMethod: data.codeChallengeMethod,
    });
  }

  /**
   * Exchange authorization code for tokens
   */
  async exchangeAuthorizationCode(params) {
    const { code, client_id, client_secret, redirect_uri, code_verifier } = params;

    // Validate client
    const client = await clientStore.validateClient(client_id, client_secret);
    if (!client) {
      return { error: 'invalid_client', error_description: 'Invalid client credentials' };
    }

    // Consume the authorization code
    const authCode = authorizationCodeStore.consume(code);
    if (!authCode) {
      return { error: 'invalid_grant', error_description: 'Invalid or expired authorization code' };
    }

    // Validate redirect URI matches
    if (authCode.redirectUri !== redirect_uri) {
      return { error: 'invalid_grant', error_description: 'Redirect URI mismatch' };
    }

    // Validate client ID matches
    if (authCode.clientId !== client_id) {
      return { error: 'invalid_grant', error_description: 'Client mismatch' };
    }

    // PKCE validation
    if (authCode.codeChallenge) {
      if (!code_verifier) {
        return { error: 'invalid_grant', error_description: 'Code verifier required' };
      }

      const valid = this._verifyCodeChallenge(
        code_verifier,
        authCode.codeChallenge,
        authCode.codeChallengeMethod
      );

      if (!valid) {
        return { error: 'invalid_grant', error_description: 'Invalid code verifier' };
      }
    }

    // Get user for ID token
    const user = await userStore.findById(authCode.userId);
    if (!user) {
      return { error: 'invalid_grant', error_description: 'User not found' };
    }

    // Generate tokens
    const tokenPayload = {
      userId: authCode.userId,
      clientId: client_id,
      scope: authCode.scope,
    };

    const accessToken = tokenService.generateAccessToken(tokenPayload);
    const refreshToken = client.grants.includes('refresh_token')
      ? tokenService.generateRefreshToken(tokenPayload)
      : undefined;

    const response = {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: client.accessTokenLifetime,
      scope: authCode.scope.join(' '),
    };

    if (refreshToken) {
      response.refresh_token = refreshToken;
    }

    // Include ID token if openid scope was requested
    if (authCode.scope.includes('openid')) {
      response.id_token = tokenService.generateIdToken(tokenPayload, user);
    }

    return response;
  }

  /**
   * Refresh tokens
   */
  async refreshTokens(params) {
    const { refresh_token, client_id, client_secret, scope } = params;

    // Validate client
    const client = await clientStore.validateClient(client_id, client_secret);
    if (!client) {
      return { error: 'invalid_client', error_description: 'Invalid client credentials' };
    }

    // Validate refresh token
    const tokenData = tokenService.verifyRefreshToken(refresh_token);
    if (!tokenData) {
      return { error: 'invalid_grant', error_description: 'Invalid or expired refresh token' };
    }

    // Validate client matches
    if (tokenData.clientId !== client_id) {
      return { error: 'invalid_grant', error_description: 'Token was not issued to this client' };
    }

    // Validate scope (can only request same or fewer scopes)
    let requestedScopes = tokenData.scope;
    if (scope) {
      const newScopes = scope.split(' ');
      const invalidScopes = newScopes.filter(s => !tokenData.scope.includes(s));
      if (invalidScopes.length > 0) {
        return { error: 'invalid_scope', error_description: 'Cannot request additional scopes' };
      }
      requestedScopes = newScopes;
    }

    // Revoke old refresh token (rotation)
    tokenService.revokeRefreshToken(refresh_token);

    // Generate new tokens
    const tokenPayload = {
      userId: tokenData.userId,
      clientId: client_id,
      scope: requestedScopes,
    };

    const accessToken = tokenService.generateAccessToken(tokenPayload);
    const newRefreshToken = tokenService.generateRefreshToken(tokenPayload);

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: client.accessTokenLifetime,
      refresh_token: newRefreshToken,
      scope: requestedScopes.join(' '),
    };
  }

  /**
   * Client credentials grant
   */
  async clientCredentialsGrant(params) {
    const { client_id, client_secret, scope } = params;

    // Validate client
    const client = await clientStore.validateClient(client_id, client_secret);
    if (!client) {
      return { error: 'invalid_client', error_description: 'Invalid client credentials' };
    }

    // Validate grant type
    if (!client.grants.includes('client_credentials')) {
      return { error: 'unauthorized_client', error_description: 'Client not authorized for this grant type' };
    }

    // Validate scopes
    const requestedScopes = scope ? scope.split(' ') : client.scopes;
    const invalidScopes = requestedScopes.filter(s => !client.scopes.includes(s));
    if (invalidScopes.length > 0) {
      return { error: 'invalid_scope', error_description: `Invalid scopes: ${invalidScopes.join(', ')}` };
    }

    // Generate access token (no refresh token for client credentials)
    const accessToken = tokenService.generateAccessToken({
      userId: `client:${client_id}`,
      clientId: client_id,
      scope: requestedScopes,
    });

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: client.accessTokenLifetime,
      scope: requestedScopes.join(' '),
    };
  }

  /**
   * Revoke a token
   */
  async revokeToken(params) {
    const { token, token_type_hint, client_id, client_secret } = params;

    // Validate client
    const client = await clientStore.validateClient(client_id, client_secret);
    if (!client) {
      return { error: 'invalid_client', error_description: 'Invalid client credentials' };
    }

    // Try to revoke as refresh token first (or based on hint)
    if (!token_type_hint || token_type_hint === 'refresh_token') {
      const revoked = tokenService.revokeRefreshToken(token);
      if (revoked) {
        return { success: true };
      }
    }

    // Access tokens are stateless and can't be revoked
    // In production, you might want to maintain a blacklist
    return { success: true };
  }

  /**
   * Introspect a token
   */
  async introspectToken(params) {
    const { token, token_type_hint, client_id, client_secret } = params;

    // Validate client
    const client = await clientStore.validateClient(client_id, client_secret);
    if (!client) {
      return { error: 'invalid_client', error_description: 'Invalid client credentials' };
    }

    // Try as access token
    if (!token_type_hint || token_type_hint === 'access_token') {
      const decoded = tokenService.verifyAccessToken(token);
      if (decoded) {
        return {
          active: true,
          token_type: 'access_token',
          client_id: decoded.client_id,
          sub: decoded.sub,
          scope: decoded.scope?.join(' '),
          exp: decoded.exp,
          iat: decoded.iat,
          iss: decoded.iss,
          aud: decoded.aud,
        };
      }
    }

    // Try as refresh token
    if (!token_type_hint || token_type_hint === 'refresh_token') {
      const tokenData = tokenService.verifyRefreshToken(token);
      if (tokenData) {
        return {
          active: true,
          token_type: 'refresh_token',
          client_id: tokenData.clientId,
          sub: tokenData.userId,
          scope: tokenData.scope?.join(' '),
          exp: Math.floor(tokenData.expiresAt / 1000),
          iat: Math.floor(tokenData.createdAt / 1000),
        };
      }
    }

    return { active: false };
  }

  /**
   * Verify PKCE code challenge
   */
  _verifyCodeChallenge(verifier, challenge, method) {
    if (method === 'plain') {
      return verifier === challenge;
    }

    if (method === 'S256') {
      const hash = crypto.createHash('sha256').update(verifier).digest();
      const computed = hash.toString('base64url');
      return computed === challenge;
    }

    return false;
  }
}

export const oauthService = new OAuthService();
