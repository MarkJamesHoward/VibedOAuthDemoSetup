import { Router } from 'express';
import { config } from '../config/index.js';

const router = Router();

/**
 * OpenID Connect Discovery Document
 * GET /.well-known/openid-configuration
 */
router.get('/openid-configuration', (req, res) => {
  const baseUrl = config.serverUrl;

  res.json({
    issuer: baseUrl,
    authorization_endpoint: `${baseUrl}/oauth/authorize`,
    token_endpoint: `${baseUrl}/oauth/token`,
    userinfo_endpoint: `${baseUrl}/api/users/me`,
    revocation_endpoint: `${baseUrl}/oauth/revoke`,
    introspection_endpoint: `${baseUrl}/oauth/introspect`,
    jwks_uri: `${baseUrl}/.well-known/jwks.json`,
    
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token', 'client_credentials'],
    subject_types_supported: ['public'],
    id_token_signing_alg_values_supported: ['HS256'],
    
    scopes_supported: ['openid', 'profile', 'email', 'offline_access', 'api:read', 'api:write'],
    
    token_endpoint_auth_methods_supported: ['client_secret_basic', 'client_secret_post'],
    
    claims_supported: [
      'sub',
      'iss',
      'aud',
      'exp',
      'iat',
      'auth_time',
      'nonce',
      'email',
      'email_verified',
      'name',
      'given_name',
      'family_name',
    ],
    
    code_challenge_methods_supported: ['plain', 'S256'],
    
    service_documentation: `${baseUrl}/docs`,
  });
});

/**
 * JWKS endpoint (simplified - in production, use proper key management)
 * GET /.well-known/jwks.json
 */
router.get('/jwks.json', (req, res) => {
  // In production, you would expose your public keys here
  // This is a placeholder for JWT verification
  res.json({
    keys: [
      {
        kty: 'oct',
        use: 'sig',
        kid: 'default',
        alg: 'HS256',
        // Note: In production, use RSA keys and only expose public keys
      },
    ],
  });
});

export default router;
