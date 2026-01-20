import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import session from 'express-session';
import { config } from './config/index.js';
import { errorHandler, notFoundHandler } from './middleware/index.js';
import {
  oauthRouter,
  authRouter,
  usersRouter,
  clientsRouter,
  wellKnownRouter,
} from './routes/index.js';

const app = express();

// Trust proxy (for secure cookies behind reverse proxy)
app.set('trust proxy', 1);

// Middleware
app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Session configuration
app.use(session({
  secret: config.session.secret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: config.nodeEnv === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: 'lax',
  },
}));

// Home page
app.get('/', (req, res) => {
  const isLoggedIn = req.session && req.session.userId;
  res.send(generateHomePage(isLoggedIn, req.session?.userEmail));
});

// Routes
app.use('/.well-known', wellKnownRouter);
app.use('/oauth', oauthRouter);
app.use('/', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/clients', clientsRouter);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Start server
app.listen(config.port, () => {
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   🔐 OAuth Server & Identity Provider                        ║
║                                                              ║
║   Server running at: ${config.serverUrl.padEnd(35)}   ║
║   Environment: ${config.nodeEnv.padEnd(42)}   ║
║                                                              ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║   Endpoints:                                                 ║
║   • Discovery:    /.well-known/openid-configuration          ║
║   • Authorize:    /oauth/authorize                           ║
║   • Token:        /oauth/token                               ║
║   • Revoke:       /oauth/revoke                              ║
║   • Introspect:   /oauth/introspect                          ║
║   • User Info:    /api/users/me                              ║
║                                                              ║
║   Demo Accounts:                                             ║
║   • admin@example.com / admin123                             ║
║   • demo@example.com / demo123                               ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
  `);
});

/**
 * Generate home page HTML
 */
function generateHomePage(isLoggedIn, email) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>OAuth Server & Identity Provider</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      padding: 40px 20px;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
    }
    .header {
      text-align: center;
      color: white;
      margin-bottom: 40px;
    }
    .logo-icon {
      width: 80px;
      height: 80px;
      background: rgba(255,255,255,0.2);
      border-radius: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 20px;
      font-size: 40px;
    }
    h1 {
      font-size: 36px;
      font-weight: 700;
      margin-bottom: 10px;
    }
    .subtitle {
      font-size: 18px;
      opacity: 0.9;
    }
    .user-info {
      background: rgba(255,255,255,0.15);
      padding: 15px 25px;
      border-radius: 10px;
      display: inline-block;
      margin-top: 20px;
    }
    .user-info a {
      color: white;
      margin-left: 15px;
    }
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 20px;
    }
    .card {
      background: white;
      border-radius: 16px;
      padding: 30px;
      box-shadow: 0 10px 40px rgba(0,0,0,0.1);
    }
    .card h2 {
      font-size: 20px;
      color: #1a202c;
      margin-bottom: 15px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .card p {
      color: #718096;
      font-size: 14px;
      line-height: 1.6;
      margin-bottom: 15px;
    }
    .endpoint {
      background: #f7fafc;
      padding: 8px 12px;
      border-radius: 6px;
      font-family: monospace;
      font-size: 13px;
      margin-bottom: 8px;
      color: #4a5568;
      word-break: break-all;
    }
    .endpoint code {
      color: #667eea;
      font-weight: 600;
    }
    .btn {
      display: inline-block;
      padding: 10px 20px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      text-decoration: none;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 500;
      margin-top: 10px;
    }
    .btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 5px 20px rgba(102, 126, 234, 0.4);
    }
    .demo-clients {
      background: #f7fafc;
      border-radius: 10px;
      padding: 15px;
      margin-top: 15px;
    }
    .demo-clients h4 {
      font-size: 13px;
      color: #4a5568;
      margin-bottom: 10px;
    }
    .demo-clients .client {
      margin-bottom: 10px;
      font-size: 12px;
    }
    .demo-clients code {
      background: #e2e8f0;
      padding: 2px 6px;
      border-radius: 4px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo-icon">🔐</div>
      <h1>OAuth Server & Identity Provider</h1>
      <p class="subtitle">A complete OAuth 2.0 and OpenID Connect implementation</p>
      ${isLoggedIn 
        ? `<div class="user-info">Logged in as <strong>${email}</strong> <a href="/logout">Logout</a></div>`
        : `<div class="user-info"><a href="/login">Login</a> or <a href="/register">Register</a></div>`
      }
    </div>
    
    <div class="cards">
      <div class="card">
        <h2>📋 Discovery</h2>
        <p>OpenID Connect discovery endpoint for automatic client configuration.</p>
        <div class="endpoint"><code>GET</code> /.well-known/openid-configuration</div>
        <a href="/.well-known/openid-configuration" class="btn" target="_blank">View Config</a>
      </div>
      
      <div class="card">
        <h2>🔑 Authorization</h2>
        <p>OAuth 2.0 authorization endpoint for user consent and authentication.</p>
        <div class="endpoint"><code>GET</code> /oauth/authorize</div>
        <p>Supports: Authorization Code flow with PKCE</p>
      </div>
      
      <div class="card">
        <h2>🎫 Token</h2>
        <p>Exchange authorization codes, refresh tokens, or client credentials.</p>
        <div class="endpoint"><code>POST</code> /oauth/token</div>
        <p>Grant types: authorization_code, refresh_token, client_credentials</p>
      </div>
      
      <div class="card">
        <h2>👤 User Info</h2>
        <p>Get information about the authenticated user.</p>
        <div class="endpoint"><code>GET</code> /api/users/me</div>
        <p>Requires: Bearer token with openid scope</p>
      </div>
      
      <div class="card">
        <h2>🔍 Introspection</h2>
        <p>Validate tokens and get metadata about them.</p>
        <div class="endpoint"><code>POST</code> /oauth/introspect</div>
      </div>
      
      <div class="card">
        <h2>🚫 Revocation</h2>
        <p>Revoke access or refresh tokens.</p>
        <div class="endpoint"><code>POST</code> /oauth/revoke</div>
      </div>
    </div>
    
    <div class="card" style="margin-top: 20px;">
      <h2>🧪 Demo Clients</h2>
      <p>Pre-configured OAuth clients for testing:</p>
      
      <div class="demo-clients">
        <h4>Web Application Client</h4>
        <div class="client">
          <strong>Client ID:</strong> <code>web-app-client</code><br>
          <strong>Client Secret:</strong> <code>web-app-secret-change-in-production</code><br>
          <strong>Redirect URIs:</strong> http://localhost:8080/callback, http://localhost:3001/callback<br>
          <strong>Grants:</strong> authorization_code, refresh_token
        </div>
      </div>
      
      <div class="demo-clients">
        <h4>Mobile Application Client</h4>
        <div class="client">
          <strong>Client ID:</strong> <code>mobile-app-client</code><br>
          <strong>Client Secret:</strong> <code>mobile-app-secret-change-in-production</code><br>
          <strong>Redirect URIs:</strong> myapp://callback, http://localhost:19006<br>
          <strong>Grants:</strong> authorization_code, refresh_token
        </div>
      </div>
      
      <div class="demo-clients">
        <h4>Service Client (Machine-to-Machine)</h4>
        <div class="client">
          <strong>Client ID:</strong> <code>service-client</code><br>
          <strong>Client Secret:</strong> <code>service-client-secret-change-in-production</code><br>
          <strong>Grants:</strong> client_credentials<br>
          <strong>Scopes:</strong> api:read, api:write
        </div>
      </div>
    </div>
  </div>
</body>
</html>
  `;
}

export default app;
