# OAuth Server & Identity Provider

A complete OAuth 2.0 Authorization Server and OpenID Connect Identity Provider implementation in Node.js.

## Features

- **OAuth 2.0 Flows**
  - Authorization Code Grant (with PKCE support)
  - Client Credentials Grant
  - Refresh Token Grant

- **OpenID Connect**
  - ID Token generation
  - UserInfo endpoint
  - Discovery document (`.well-known/openid-configuration`)

- **Identity Provider**
  - User registration and login
  - Session management
  - Profile management

- **Token Management**
  - JWT access tokens
  - Opaque refresh tokens with rotation
  - Token introspection
  - Token revocation

- **Client Management**
  - Client registration API
  - Secret regeneration
  - Scope and grant type configuration

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your configuration (defaults work for development).

### 3. Start the Server

```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

The server will start at `http://localhost:3000`

## Demo Accounts

| Email | Password | Roles |
|-------|----------|-------|
| admin@example.com | admin123 | admin, user |
| demo@example.com | demo123 | user |

## Demo Clients

### Web Application
- **Client ID:** `web-app-client`
- **Client Secret:** `web-app-secret-change-in-production`
- **Redirect URIs:** `http://localhost:8080/callback`, `http://localhost:3001/callback`
- **Grants:** authorization_code, refresh_token

### Mobile Application
- **Client ID:** `mobile-app-client`
- **Client Secret:** `mobile-app-secret-change-in-production`
- **Redirect URIs:** `myapp://callback`, `http://localhost:19006`
- **Grants:** authorization_code, refresh_token

### Service (Machine-to-Machine)
- **Client ID:** `service-client`
- **Client Secret:** `service-client-secret-change-in-production`
- **Grants:** client_credentials
- **Scopes:** api:read, api:write

## API Endpoints

### OAuth 2.0 / OpenID Connect

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/.well-known/openid-configuration` | GET | OpenID Connect discovery document |
| `/.well-known/jwks.json` | GET | JSON Web Key Set |
| `/oauth/authorize` | GET | Authorization endpoint |
| `/oauth/token` | POST | Token endpoint |
| `/oauth/revoke` | POST | Token revocation endpoint |
| `/oauth/introspect` | POST | Token introspection endpoint |

### Identity Provider

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/login` | GET/POST | User login |
| `/register` | GET/POST | User registration |
| `/logout` | GET/POST | User logout |

### API

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/users/me` | GET | Get current user info |
| `/api/users/me` | PATCH | Update current user |
| `/api/users` | GET | List all users (admin) |
| `/api/users/:id` | GET | Get user by ID (admin) |
| `/api/clients` | GET | List all clients |
| `/api/clients` | POST | Create a new client |
| `/api/clients/:id` | GET | Get client by ID |
| `/api/clients/:id` | PATCH | Update client |
| `/api/clients/:id` | DELETE | Delete client |
| `/api/clients/:id/regenerate-secret` | POST | Regenerate client secret |

## Usage Examples

### Authorization Code Flow

1. **Redirect user to authorization endpoint:**

```
GET /oauth/authorize?
  response_type=code&
  client_id=web-app-client&
  redirect_uri=http://localhost:8080/callback&
  scope=openid%20profile%20email&
  state=random-state-string
```

2. **Exchange authorization code for tokens:**

```bash
curl -X POST http://localhost:3000/oauth/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=authorization_code" \
  -d "code=AUTHORIZATION_CODE" \
  -d "redirect_uri=http://localhost:8080/callback" \
  -d "client_id=web-app-client" \
  -d "client_secret=web-app-secret-change-in-production"
```

### Authorization Code Flow with PKCE

1. **Generate code verifier and challenge:**

```javascript
const crypto = require('crypto');

const codeVerifier = crypto.randomBytes(32).toString('base64url');
const codeChallenge = crypto
  .createHash('sha256')
  .update(codeVerifier)
  .digest('base64url');
```

2. **Include in authorization request:**

```
GET /oauth/authorize?
  response_type=code&
  client_id=web-app-client&
  redirect_uri=http://localhost:8080/callback&
  scope=openid%20profile%20email&
  state=random-state&
  code_challenge=CODE_CHALLENGE&
  code_challenge_method=S256
```

3. **Include code_verifier in token request:**

```bash
curl -X POST http://localhost:3000/oauth/token \
  -d "grant_type=authorization_code" \
  -d "code=AUTHORIZATION_CODE" \
  -d "redirect_uri=http://localhost:8080/callback" \
  -d "client_id=web-app-client" \
  -d "client_secret=web-app-secret-change-in-production" \
  -d "code_verifier=CODE_VERIFIER"
```

### Client Credentials Flow

```bash
curl -X POST http://localhost:3000/oauth/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials" \
  -d "client_id=service-client" \
  -d "client_secret=service-client-secret-change-in-production" \
  -d "scope=api:read api:write"
```

### Refresh Token Flow

```bash
curl -X POST http://localhost:3000/oauth/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=refresh_token" \
  -d "refresh_token=REFRESH_TOKEN" \
  -d "client_id=web-app-client" \
  -d "client_secret=web-app-secret-change-in-production"
```

### Access Protected Resources

```bash
curl http://localhost:3000/api/users/me \
  -H "Authorization: Bearer ACCESS_TOKEN"
```

### Introspect a Token

```bash
curl -X POST http://localhost:3000/oauth/introspect \
  -u "web-app-client:web-app-secret-change-in-production" \
  -d "token=ACCESS_TOKEN"
```

### Revoke a Token

```bash
curl -X POST http://localhost:3000/oauth/revoke \
  -u "web-app-client:web-app-secret-change-in-production" \
  -d "token=REFRESH_TOKEN" \
  -d "token_type_hint=refresh_token"
```

## Security Considerations

⚠️ **For Production Use:**

1. **Change all secrets** in `.env` to cryptographically secure random strings
2. **Use HTTPS** - Set `NODE_ENV=production` to enable secure cookies
3. **Use a proper database** - Replace in-memory stores with PostgreSQL, MongoDB, etc.
4. **Implement rate limiting** - Add express-rate-limit or similar
5. **Use RSA keys for JWTs** - Replace HMAC with RS256 for better security
6. **Add CSRF protection** - Implement CSRF tokens for form submissions
7. **Implement proper logging** - Add structured logging for security auditing
8. **Add password policies** - Enforce strong passwords
9. **Implement MFA** - Add two-factor authentication
10. **Regular security audits** - Review and update dependencies

## Project Structure

```
src/
├── config/           # Configuration
│   └── index.js
├── middleware/       # Express middleware
│   ├── auth.js
│   ├── errorHandler.js
│   └── index.js
├── routes/           # API routes
│   ├── auth.js       # Login/Register
│   ├── clients.js    # Client management
│   ├── oauth.js      # OAuth endpoints
│   ├── users.js      # User management
│   ├── wellKnown.js  # Discovery
│   └── index.js
├── services/         # Business logic
│   ├── oauthService.js
│   ├── tokenService.js
│   └── index.js
├── store/            # Data storage
│   ├── authorizationCodes.js
│   ├── clients.js
│   ├── refreshTokens.js
│   ├── users.js
│   └── index.js
└── index.js          # Application entry
```

## License

MIT
