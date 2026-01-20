import { Router } from 'express';
import { oauthService } from '../services/index.js';
import { requireSession } from '../middleware/index.js';
import { clientStore } from '../store/index.js';

const router = Router();

/**
 * Authorization endpoint
 * GET /oauth/authorize
 */
router.get('/authorize', requireSession, async (req, res) => {
  try {
    const validation = await oauthService.validateAuthorizationRequest(req.query);

    if (validation.error) {
      // If we can redirect, do so with error
      if (req.query.redirect_uri && validation.error !== 'invalid_redirect_uri') {
        const redirectUrl = new URL(req.query.redirect_uri);
        redirectUrl.searchParams.set('error', validation.error);
        redirectUrl.searchParams.set('error_description', validation.error_description);
        if (req.query.state) {
          redirectUrl.searchParams.set('state', req.query.state);
        }
        return res.redirect(redirectUrl.toString());
      }
      
      return res.status(400).json(validation);
    }

    // Show consent page
    res.send(generateConsentPage(validation, req.query, req.session.userId));
  } catch (error) {
    console.error('Authorization error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Authorization consent submission
 * POST /oauth/authorize
 */
router.post('/authorize', requireSession, async (req, res) => {
  try {
    const { client_id, redirect_uri, scope, state, code_challenge, code_challenge_method, consent } = req.body;

    // Validate the request again
    const validation = await oauthService.validateAuthorizationRequest({
      client_id,
      redirect_uri,
      response_type: 'code',
      scope,
      state,
      code_challenge,
      code_challenge_method,
    });

    if (validation.error) {
      return res.status(400).json(validation);
    }

    const redirectUrl = new URL(redirect_uri);

    // User denied consent
    if (consent !== 'allow') {
      redirectUrl.searchParams.set('error', 'access_denied');
      redirectUrl.searchParams.set('error_description', 'User denied the request');
      if (state) {
        redirectUrl.searchParams.set('state', state);
      }
      return res.redirect(redirectUrl.toString());
    }

    // Generate authorization code
    const code = oauthService.generateAuthorizationCode({
      clientId: client_id,
      userId: req.session.userId,
      redirectUri: redirect_uri,
      scope: validation.scopes,
      codeChallenge: code_challenge,
      codeChallengeMethod: code_challenge_method,
    });

    redirectUrl.searchParams.set('code', code);
    if (state) {
      redirectUrl.searchParams.set('state', state);
    }

    res.redirect(redirectUrl.toString());
  } catch (error) {
    console.error('Authorization consent error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Token endpoint
 * POST /oauth/token
 */
router.post('/token', async (req, res) => {
  try {
    const { grant_type } = req.body;

    // Extract client credentials from header or body
    let client_id = req.body.client_id;
    let client_secret = req.body.client_secret;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Basic ')) {
      const credentials = Buffer.from(authHeader.slice(6), 'base64').toString();
      const [id, secret] = credentials.split(':');
      client_id = decodeURIComponent(id);
      client_secret = decodeURIComponent(secret);
    }

    let result;

    switch (grant_type) {
      case 'authorization_code':
        result = await oauthService.exchangeAuthorizationCode({
          ...req.body,
          client_id,
          client_secret,
        });
        break;

      case 'refresh_token':
        result = await oauthService.refreshTokens({
          ...req.body,
          client_id,
          client_secret,
        });
        break;

      case 'client_credentials':
        result = await oauthService.clientCredentialsGrant({
          ...req.body,
          client_id,
          client_secret,
        });
        break;

      default:
        result = {
          error: 'unsupported_grant_type',
          error_description: `Grant type '${grant_type}' is not supported`,
        };
    }

    if (result.error) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    console.error('Token error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Token revocation endpoint
 * POST /oauth/revoke
 */
router.post('/revoke', async (req, res) => {
  try {
    let client_id = req.body.client_id;
    let client_secret = req.body.client_secret;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Basic ')) {
      const credentials = Buffer.from(authHeader.slice(6), 'base64').toString();
      const [id, secret] = credentials.split(':');
      client_id = decodeURIComponent(id);
      client_secret = decodeURIComponent(secret);
    }

    const result = await oauthService.revokeToken({
      ...req.body,
      client_id,
      client_secret,
    });

    if (result.error) {
      return res.status(400).json(result);
    }

    res.status(200).send();
  } catch (error) {
    console.error('Revocation error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Token introspection endpoint
 * POST /oauth/introspect
 */
router.post('/introspect', async (req, res) => {
  try {
    let client_id = req.body.client_id;
    let client_secret = req.body.client_secret;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Basic ')) {
      const credentials = Buffer.from(authHeader.slice(6), 'base64').toString();
      const [id, secret] = credentials.split(':');
      client_id = decodeURIComponent(id);
      client_secret = decodeURIComponent(secret);
    }

    const result = await oauthService.introspectToken({
      ...req.body,
      client_id,
      client_secret,
    });

    if (result.error) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    console.error('Introspection error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Generate consent page HTML
 */
function generateConsentPage(validation, query, userId) {
  const scopeDescriptions = {
    openid: 'Verify your identity',
    profile: 'Access your profile information (name)',
    email: 'Access your email address',
    offline_access: 'Access your data while you are offline',
    'api:read': 'Read access to API resources',
    'api:write': 'Write access to API resources',
  };

  const scopeList = validation.scopes
    .map(scope => `<li>${scopeDescriptions[scope] || scope}</li>`)
    .join('');

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Authorize ${validation.client.name}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .consent-card {
      background: white;
      border-radius: 16px;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
      padding: 40px;
      max-width: 450px;
      width: 100%;
    }
    .app-info {
      text-align: center;
      margin-bottom: 30px;
    }
    .app-icon {
      width: 64px;
      height: 64px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      border-radius: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 16px;
      font-size: 28px;
      color: white;
    }
    .app-name {
      font-size: 24px;
      font-weight: 600;
      color: #1a202c;
    }
    .app-wants {
      color: #718096;
      margin-top: 8px;
    }
    h2 {
      font-size: 16px;
      color: #4a5568;
      margin-bottom: 12px;
      font-weight: 500;
    }
    .scope-list {
      list-style: none;
      margin-bottom: 30px;
    }
    .scope-list li {
      padding: 12px 16px;
      background: #f7fafc;
      border-radius: 8px;
      margin-bottom: 8px;
      color: #2d3748;
      display: flex;
      align-items: center;
    }
    .scope-list li::before {
      content: "✓";
      color: #48bb78;
      font-weight: bold;
      margin-right: 12px;
    }
    .buttons {
      display: flex;
      gap: 12px;
    }
    button {
      flex: 1;
      padding: 14px 24px;
      border: none;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }
    .allow {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
    }
    .allow:hover {
      transform: translateY(-2px);
      box-shadow: 0 10px 20px -10px rgba(102, 126, 234, 0.5);
    }
    .deny {
      background: #e2e8f0;
      color: #4a5568;
    }
    .deny:hover {
      background: #cbd5e0;
    }
  </style>
</head>
<body>
  <div class="consent-card">
    <div class="app-info">
      <div class="app-icon">🔐</div>
      <div class="app-name">${validation.client.name}</div>
      <p class="app-wants">wants to access your account</p>
    </div>
    
    <h2>This will allow the application to:</h2>
    <ul class="scope-list">
      ${scopeList}
    </ul>
    
    <form method="POST" action="/oauth/authorize">
      <input type="hidden" name="client_id" value="${query.client_id}">
      <input type="hidden" name="redirect_uri" value="${query.redirect_uri}">
      <input type="hidden" name="scope" value="${query.scope || 'openid'}">
      <input type="hidden" name="state" value="${query.state || ''}">
      <input type="hidden" name="code_challenge" value="${query.code_challenge || ''}">
      <input type="hidden" name="code_challenge_method" value="${query.code_challenge_method || ''}">
      
      <div class="buttons">
        <button type="submit" name="consent" value="deny" class="deny">Deny</button>
        <button type="submit" name="consent" value="allow" class="allow">Allow</button>
      </div>
    </form>
  </div>
</body>
</html>
  `;
}

export default router;
