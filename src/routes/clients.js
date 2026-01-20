import { Router } from 'express';
import { clientStore } from '../store/index.js';
import { authenticate, requireScope } from '../middleware/index.js';

const router = Router();

/**
 * Client registration UI (for service-client holders)
 * GET /api/clients/new
 */
router.get('/new', (req, res) => {
  res.send(`
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Register New OAuth Client</title>
    <style>
      body{font-family:system-ui,Segoe UI,Roboto,Arial;margin:24px;background:#f6f8fb}
      .card{max-width:760px;margin:0 auto;background:#fff;padding:20px;border-radius:8px;box-shadow:0 6px 18px rgba(15,23,42,.08)}
      label{display:block;margin:10px 0 6px;font-weight:600}
      input,textarea,select{width:100%;padding:10px;border:1px solid #e6e9ef;border-radius:6px}
      .row{display:flex;gap:12px}
      .row > *{flex:1}
      .small{max-width:220px}
      .muted{color:#6b7280;font-size:13px}
      button{background:#4f46e5;color:#fff;padding:10px 14px;border:none;border-radius:6px;cursor:pointer}
      pre{background:#0f172a;color:#fff;padding:12px;border-radius:6px;overflow:auto}
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Register New OAuth Client</h1>
      <p class="muted">Provide a valid access token issued to the <code>service-client</code> (with <code>api:write</code>) to register a new application.</p>

      <label for="adminToken">Service Access Token (Bearer)</label>
      <input id="adminToken" placeholder="ey..." />

      <label for="name">Application Name</label>
      <input id="name" placeholder="My App" />

      <label for="redirectUris">Redirect URIs (comma separated)</label>
      <input id="redirectUris" placeholder="http://localhost:4000/callback" />

      <div class="row" style="margin-top:12px">
        <div>
          <label for="grants">Grants (comma separated)</label>
          <input id="grants" placeholder="authorization_code,refresh_token" />
        </div>
        <div class="small">
          <label for="scopes">Scopes (comma separated)</label>
          <input id="scopes" placeholder="openid,profile,email" />
        </div>
      </div>

      <div class="row" style="margin-top:12px">
        <div>
          <label for="accessTtl">Access Token Lifetime (seconds)</label>
          <input id="accessTtl" placeholder="900" />
        </div>
        <div class="small">
          <label for="refreshTtl">Refresh Token Lifetime (seconds)</label>
          <input id="refreshTtl" placeholder="604800" />
        </div>
      </div>

      <div style="margin-top:16px;display:flex;gap:8px">
        <button id="createBtn">Create Client</button>
        <button id="clearBtn" type="button" style="background:#e5e7eb;color:#111">Clear</button>
      </div>

      <hr style="margin:18px 0" />

      <h3>Result</h3>
      <div id="result" class="muted">No request made yet.</div>
    </div>

    <script>
      const el = id => document.getElementById(id);

      el('clearBtn').addEventListener('click', () => {
        ['adminToken','name','redirectUris','grants','scopes','accessTtl','refreshTtl'].forEach(id => el(id).value='');
        el('result').textContent = 'Cleared.';
      });

      el('createBtn').addEventListener('click', async () => {
        const token = el('adminToken').value.trim();
        if(!token){ el('result').textContent = 'Provide a service access token.'; return; }

        const payload = {
          name: el('name').value || 'New App',
          redirectUris: el('redirectUris').value ? el('redirectUris').value.split(',').map(s=>s.trim()).filter(Boolean) : [],
          grants: el('grants').value ? el('grants').value.split(',').map(s=>s.trim()).filter(Boolean) : ['authorization_code','refresh_token'],
          scopes: el('scopes').value ? el('scopes').value.split(',').map(s=>s.trim()).filter(Boolean) : ['openid','profile','email'],
        };

        const accessTtl = parseInt(el('accessTtl').value,10);
        if(!Number.isNaN(accessTtl)) payload.accessTokenLifetime = accessTtl;

        const refreshTtl = parseInt(el('refreshTtl').value,10);
        if(!Number.isNaN(refreshTtl)) payload.refreshTokenLifetime = refreshTtl;

        el('result').textContent = 'Creating...';

        try{
          const res = await fetch('/api/clients', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer ' + token,
            },
            body: JSON.stringify(payload),
          });

          const body = await res.json().catch(()=>null);

          if(!res.ok){
            el('result').innerHTML = '<strong style="color:#c53030">Failed:</strong> ' + (body && body.error_description ? body.error_description : (body && body.error) || res.statusText);
            return;
          }

          // Show the created client and its secret
          el('result').innerHTML = '<div><strong>Created client:</strong></div><pre>' + JSON.stringify(body, null, 2) + '</pre>';
        }catch(err){
          el('result').textContent = 'Request error: ' + err.message;
        }
      });
    </script>
  </body>
</html>
  `);
});

/**
 * List all clients
 * GET /api/clients
 */
router.get('/', authenticate, requireScope('api:read'), async (req, res) => {
  try {
    const clients = clientStore.getAll();
    res.json({ clients });
  } catch (error) {
    console.error('List clients error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Create a new client
 * POST /api/clients
 */
router.post('/', authenticate, requireScope('api:write'), async (req, res) => {
  try {
    const { name, redirectUris, grants, scopes, accessTokenLifetime, refreshTokenLifetime } = req.body;

    if (!name) {
      return res.status(400).json({
        error: 'invalid_request',
        error_description: 'Client name is required',
      });
    }

    const client = await clientStore.create({
      name,
      redirectUris: redirectUris || [],
      grants: grants || ['authorization_code', 'refresh_token'],
      scopes: scopes || ['openid', 'profile', 'email'],
      accessTokenLifetime,
      refreshTokenLifetime,
    });

    res.status(201).json(client);
  } catch (error) {
    console.error('Create client error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Get client by ID
 * GET /api/clients/:id
 */
router.get('/:id', authenticate, requireScope('api:read'), async (req, res) => {
  try {
    const client = await clientStore.findById(req.params.id);
    
    if (!client) {
      return res.status(404).json({
        error: 'not_found',
        error_description: 'Client not found',
      });
    }

    // Don't expose secret
    const { secret, ...safeClient } = client;
    res.json(safeClient);
  } catch (error) {
    console.error('Get client error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Update client
 * PATCH /api/clients/:id
 */
router.patch('/:id', authenticate, requireScope('api:write'), async (req, res) => {
  try {
    const { name, redirectUris, grants, scopes, accessTokenLifetime, refreshTokenLifetime } = req.body;

    const client = await clientStore.update(req.params.id, {
      name,
      redirectUris,
      grants,
      scopes,
      accessTokenLifetime,
      refreshTokenLifetime,
    });

    if (!client) {
      return res.status(404).json({
        error: 'not_found',
        error_description: 'Client not found',
      });
    }

    // Don't expose secret
    const { secret, ...safeClient } = client;
    res.json(safeClient);
  } catch (error) {
    console.error('Update client error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Regenerate client secret
 * POST /api/clients/:id/regenerate-secret
 */
router.post('/:id/regenerate-secret', authenticate, requireScope('api:write'), async (req, res) => {
  try {
    const client = await clientStore.regenerateSecret(req.params.id);

    if (!client) {
      return res.status(404).json({
        error: 'not_found',
        error_description: 'Client not found',
      });
    }

    // Return the new secret (only time it's visible)
    res.json({ 
      id: client.id,
      secret: client.secret,
      message: 'Store this secret securely - it will not be shown again',
    });
  } catch (error) {
    console.error('Regenerate secret error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Delete client
 * DELETE /api/clients/:id
 */
router.delete('/:id', authenticate, requireScope('api:write'), async (req, res) => {
  try {
    const deleted = await clientStore.delete(req.params.id);

    if (!deleted) {
      return res.status(404).json({
        error: 'not_found',
        error_description: 'Client not found',
      });
    }

    res.status(204).send();
  } catch (error) {
    console.error('Delete client error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

export default router;
