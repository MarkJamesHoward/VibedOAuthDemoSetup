import { Router } from 'express';
import { userStore } from '../store/index.js';

const router = Router();

/**
 * Login page
 * GET /login
 */
router.get('/login', (req, res) => {
  if (req.session && req.session.userId) {
    const returnTo = req.query.return_to || '/';
    return res.redirect(returnTo);
  }
  
  res.send(generateLoginPage(req.query.return_to, req.query.error));
});

/**
 * Login submission
 * POST /login
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password, return_to } = req.body;

    const user = await userStore.validateCredentials(email, password);

    if (!user) {
      return res.send(generateLoginPage(return_to, 'Invalid email or password'));
    }

    // Set session
    req.session.userId = user.id;
    req.session.userEmail = user.email;

    // Redirect
    const redirectUrl = return_to || '/';
    res.redirect(redirectUrl);
  } catch (error) {
    console.error('Login error:', error);
    res.send(generateLoginPage(req.body.return_to, 'An error occurred'));
  }
});

/**
 * Register page
 * GET /register
 */
router.get('/register', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/');
  }
  
  res.send(generateRegisterPage(req.query.return_to));
});

/**
 * Register submission
 * POST /register
 */
router.post('/register', async (req, res) => {
  try {
    const { email, password, confirmPassword, firstName, lastName, return_to } = req.body;

    // Validation
    if (!email || !password) {
      return res.send(generateRegisterPage(return_to, 'Email and password are required'));
    }

    if (password !== confirmPassword) {
      return res.send(generateRegisterPage(return_to, 'Passwords do not match'));
    }

    if (password.length < 8) {
      return res.send(generateRegisterPage(return_to, 'Password must be at least 8 characters'));
    }

    // Create user
    const user = await userStore.create({
      email,
      password,
      firstName,
      lastName,
    });

    // Set session
    req.session.userId = user.id;
    req.session.userEmail = user.email;

    // Redirect
    const redirectUrl = return_to || '/';
    res.redirect(redirectUrl);
  } catch (error) {
    console.error('Register error:', error);
    res.send(generateRegisterPage(req.body.return_to, error.message || 'An error occurred'));
  }
});

/**
 * Logout
 * GET/POST /logout
 */
router.all('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Logout error:', err);
    }
    res.redirect('/login');
  });
});

/**
 * Generate login page HTML
 */
function generateLoginPage(returnTo, error) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Login - Identity Provider</title>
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
    .card {
      background: white;
      border-radius: 16px;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
      padding: 40px;
      max-width: 400px;
      width: 100%;
    }
    .logo {
      text-align: center;
      margin-bottom: 30px;
    }
    .logo-icon {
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
    h1 {
      font-size: 24px;
      font-weight: 600;
      color: #1a202c;
      text-align: center;
      margin-bottom: 8px;
    }
    .subtitle {
      color: #718096;
      text-align: center;
      margin-bottom: 24px;
    }
    .error {
      background: #fed7d7;
      color: #c53030;
      padding: 12px 16px;
      border-radius: 8px;
      margin-bottom: 20px;
      font-size: 14px;
    }
    .form-group {
      margin-bottom: 20px;
    }
    label {
      display: block;
      font-size: 14px;
      font-weight: 500;
      color: #4a5568;
      margin-bottom: 6px;
    }
    input[type="email"],
    input[type="password"] {
      width: 100%;
      padding: 12px 16px;
      border: 2px solid #e2e8f0;
      border-radius: 8px;
      font-size: 16px;
      transition: border-color 0.2s;
    }
    input:focus {
      outline: none;
      border-color: #667eea;
    }
    button {
      width: 100%;
      padding: 14px 24px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }
    button:hover {
      transform: translateY(-2px);
      box-shadow: 0 10px 20px -10px rgba(102, 126, 234, 0.5);
    }
    .links {
      text-align: center;
      margin-top: 20px;
    }
    .links a {
      color: #667eea;
      text-decoration: none;
      font-size: 14px;
    }
    .links a:hover {
      text-decoration: underline;
    }
    .demo-accounts {
      margin-top: 30px;
      padding-top: 20px;
      border-top: 1px solid #e2e8f0;
    }
    .demo-accounts h3 {
      font-size: 14px;
      color: #718096;
      margin-bottom: 12px;
    }
    .demo-account {
      background: #f7fafc;
      padding: 10px 14px;
      border-radius: 8px;
      font-size: 13px;
      margin-bottom: 8px;
    }
    .demo-account code {
      background: #e2e8f0;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">
      <div class="logo-icon">🔐</div>
      <h1>Welcome Back</h1>
      <p class="subtitle">Sign in to your account</p>
    </div>
    
    ${error ? `<div class="error">${error}</div>` : ''}
    
    <form method="POST" action="/login">
      <input type="hidden" name="return_to" value="${returnTo || ''}">
      
      <div class="form-group">
        <label for="email">Email</label>
        <input type="email" id="email" name="email" required placeholder="you@example.com">
      </div>
      
      <div class="form-group">
        <label for="password">Password</label>
        <input type="password" id="password" name="password" required placeholder="••••••••">
      </div>
      
      <button type="submit">Sign In</button>
    </form>
    
    <div class="links">
      <a href="/register${returnTo ? `?return_to=${encodeURIComponent(returnTo)}` : ''}">Don't have an account? Register</a>
    </div>
    
    <div class="demo-accounts">
      <h3>Demo Accounts</h3>
      <div class="demo-account">
        <strong>Admin:</strong> <code>admin@example.com</code> / <code>admin123</code>
      </div>
      <div class="demo-account">
        <strong>User:</strong> <code>demo@example.com</code> / <code>demo123</code>
      </div>
    </div>
  </div>
</body>
</html>
  `;
}

/**
 * Generate register page HTML
 */
function generateRegisterPage(returnTo, error) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Register - Identity Provider</title>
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
    .card {
      background: white;
      border-radius: 16px;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
      padding: 40px;
      max-width: 400px;
      width: 100%;
    }
    .logo {
      text-align: center;
      margin-bottom: 30px;
    }
    .logo-icon {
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
    h1 {
      font-size: 24px;
      font-weight: 600;
      color: #1a202c;
      text-align: center;
      margin-bottom: 8px;
    }
    .subtitle {
      color: #718096;
      text-align: center;
      margin-bottom: 24px;
    }
    .error {
      background: #fed7d7;
      color: #c53030;
      padding: 12px 16px;
      border-radius: 8px;
      margin-bottom: 20px;
      font-size: 14px;
    }
    .form-group {
      margin-bottom: 20px;
    }
    .form-row {
      display: flex;
      gap: 12px;
    }
    .form-row .form-group {
      flex: 1;
    }
    label {
      display: block;
      font-size: 14px;
      font-weight: 500;
      color: #4a5568;
      margin-bottom: 6px;
    }
    input {
      width: 100%;
      padding: 12px 16px;
      border: 2px solid #e2e8f0;
      border-radius: 8px;
      font-size: 16px;
      transition: border-color 0.2s;
    }
    input:focus {
      outline: none;
      border-color: #667eea;
    }
    button {
      width: 100%;
      padding: 14px 24px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }
    button:hover {
      transform: translateY(-2px);
      box-shadow: 0 10px 20px -10px rgba(102, 126, 234, 0.5);
    }
    .links {
      text-align: center;
      margin-top: 20px;
    }
    .links a {
      color: #667eea;
      text-decoration: none;
      font-size: 14px;
    }
    .links a:hover {
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">
      <div class="logo-icon">🔐</div>
      <h1>Create Account</h1>
      <p class="subtitle">Register for a new account</p>
    </div>
    
    ${error ? `<div class="error">${error}</div>` : ''}
    
    <form method="POST" action="/register">
      <input type="hidden" name="return_to" value="${returnTo || ''}">
      
      <div class="form-row">
        <div class="form-group">
          <label for="firstName">First Name</label>
          <input type="text" id="firstName" name="firstName" placeholder="John">
        </div>
        
        <div class="form-group">
          <label for="lastName">Last Name</label>
          <input type="text" id="lastName" name="lastName" placeholder="Doe">
        </div>
      </div>
      
      <div class="form-group">
        <label for="email">Email</label>
        <input type="email" id="email" name="email" required placeholder="you@example.com">
      </div>
      
      <div class="form-group">
        <label for="password">Password</label>
        <input type="password" id="password" name="password" required placeholder="••••••••" minlength="8">
      </div>
      
      <div class="form-group">
        <label for="confirmPassword">Confirm Password</label>
        <input type="password" id="confirmPassword" name="confirmPassword" required placeholder="••••••••">
      </div>
      
      <button type="submit">Create Account</button>
    </form>
    
    <div class="links">
      <a href="/login${returnTo ? `?return_to=${encodeURIComponent(returnTo)}` : ''}">Already have an account? Sign in</a>
    </div>
  </div>
</body>
</html>
  `;
}

export default router;
