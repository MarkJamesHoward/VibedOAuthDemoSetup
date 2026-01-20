import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../config/index.js';
import { refreshTokenStore } from '../store/index.js';

/**
 * Token Service - handles JWT creation and validation
 */
class TokenService {
  /**
   * Generate an access token
   */
  generateAccessToken(payload) {
    return jwt.sign(
      {
        sub: payload.userId,
        client_id: payload.clientId,
        scope: payload.scope,
        type: 'access_token',
        iat: Math.floor(Date.now() / 1000),
      },
      config.jwt.accessSecret,
      {
        expiresIn: config.jwt.accessTokenExpiry,
        issuer: config.serverUrl,
        audience: payload.clientId,
      }
    );
  }

  /**
   * Generate a refresh token
   */
  generateRefreshToken(payload) {
    const token = crypto.randomBytes(64).toString('hex');
    
    // Parse the expiry time
    const expiryMs = this._parseExpiry(config.jwt.refreshTokenExpiry);
    const expiresAt = Date.now() + expiryMs;

    // Store the refresh token
    refreshTokenStore.create({
      token,
      userId: payload.userId,
      clientId: payload.clientId,
      scope: payload.scope,
      expiresAt,
    });

    return token;
  }

  /**
   * Generate an ID token (OpenID Connect)
   */
  generateIdToken(payload, user) {
    return jwt.sign(
      {
        sub: payload.userId,
        iss: config.serverUrl,
        aud: payload.clientId,
        iat: Math.floor(Date.now() / 1000),
        auth_time: Math.floor(Date.now() / 1000),
        nonce: payload.nonce,
        email: user.email,
        email_verified: user.emailVerified,
        name: `${user.firstName} ${user.lastName}`.trim(),
        given_name: user.firstName,
        family_name: user.lastName,
      },
      config.jwt.accessSecret,
      {
        expiresIn: config.jwt.accessTokenExpiry,
      }
    );
  }

  /**
   * Verify an access token
   */
  verifyAccessToken(token) {
    try {
      const decoded = jwt.verify(token, config.jwt.accessSecret, {
        issuer: config.serverUrl,
      });

      if (decoded.type !== 'access_token') {
        return null;
      }

      return decoded;
    } catch (error) {
      return null;
    }
  }

  /**
   * Verify a refresh token
   */
  verifyRefreshToken(token) {
    return refreshTokenStore.find(token);
  }

  /**
   * Revoke a refresh token
   */
  revokeRefreshToken(token) {
    return refreshTokenStore.revoke(token);
  }

  /**
   * Revoke all refresh tokens for a user
   */
  revokeAllUserTokens(userId) {
    return refreshTokenStore.revokeAllForUser(userId);
  }

  /**
   * Decode a token without verification (for debugging)
   */
  decodeToken(token) {
    return jwt.decode(token, { complete: true });
  }

  /**
   * Parse expiry string to milliseconds
   */
  _parseExpiry(expiry) {
    const match = expiry.match(/^(\d+)([smhd])$/);
    if (!match) {
      return 3600000; // Default 1 hour
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 's': return value * 1000;
      case 'm': return value * 60 * 1000;
      case 'h': return value * 60 * 60 * 1000;
      case 'd': return value * 24 * 60 * 60 * 1000;
      default: return 3600000;
    }
  }
}

export const tokenService = new TokenService();
