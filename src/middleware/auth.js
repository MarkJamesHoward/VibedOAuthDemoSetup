import { tokenService } from '../services/index.js';

/**
 * Authentication middleware - validates access tokens
 */
export function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      error: 'unauthorized',
      error_description: 'No authorization header provided',
    });
  }

  const [type, token] = authHeader.split(' ');

  if (type !== 'Bearer' || !token) {
    return res.status(401).json({
      error: 'unauthorized',
      error_description: 'Invalid authorization header format',
    });
  }

  const decoded = tokenService.verifyAccessToken(token);

  if (!decoded) {
    return res.status(401).json({
      error: 'invalid_token',
      error_description: 'Invalid or expired access token',
    });
  }

  req.auth = {
    userId: decoded.sub,
    clientId: decoded.client_id,
    scope: decoded.scope || [],
  };

  next();
}

/**
 * Optional authentication - doesn't fail if no token provided
 */
export function optionalAuthenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return next();
  }

  const [type, token] = authHeader.split(' ');

  if (type === 'Bearer' && token) {
    const decoded = tokenService.verifyAccessToken(token);
    if (decoded) {
      req.auth = {
        userId: decoded.sub,
        clientId: decoded.client_id,
        scope: decoded.scope || [],
      };
    }
  }

  next();
}

/**
 * Scope check middleware - ensures the token has required scopes
 */
export function requireScope(...requiredScopes) {
  return (req, res, next) => {
    if (!req.auth) {
      return res.status(401).json({
        error: 'unauthorized',
        error_description: 'Authentication required',
      });
    }

    const hasAllScopes = requiredScopes.every(scope => 
      req.auth.scope.includes(scope)
    );

    if (!hasAllScopes) {
      return res.status(403).json({
        error: 'insufficient_scope',
        error_description: `Required scopes: ${requiredScopes.join(', ')}`,
      });
    }

    next();
  };
}

/**
 * Session authentication - checks if user is logged in via session
 */
export function requireSession(req, res, next) {
  if (!req.session || !req.session.userId) {
    // For API requests
    if (req.accepts('json')) {
      return res.status(401).json({
        error: 'unauthorized',
        error_description: 'Login required',
      });
    }
    // For browser requests, redirect to login
    const returnTo = encodeURIComponent(req.originalUrl);
    return res.redirect(`/login?return_to=${returnTo}`);
  }

  next();
}
