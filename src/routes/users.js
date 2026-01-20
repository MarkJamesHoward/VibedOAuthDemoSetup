import { Router } from 'express';
import { userStore } from '../store/index.js';
import { authenticate, requireScope } from '../middleware/index.js';

const router = Router();

/**
 * Get current user info
 * GET /api/users/me
 */
router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await userStore.findById(req.auth.userId);
    
    if (!user) {
      return res.status(404).json({
        error: 'not_found',
        error_description: 'User not found',
      });
    }

    // Filter response based on scopes
    const response = { sub: user.id };

    if (req.auth.scope.includes('profile')) {
      response.name = `${user.firstName} ${user.lastName}`.trim();
      response.given_name = user.firstName;
      response.family_name = user.lastName;
    }

    if (req.auth.scope.includes('email')) {
      response.email = user.email;
      response.email_verified = user.emailVerified;
    }

    res.json(response);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Update current user
 * PATCH /api/users/me
 */
router.patch('/me', authenticate, requireScope('profile'), async (req, res) => {
  try {
    const { firstName, lastName } = req.body;

    const user = await userStore.update(req.auth.userId, {
      firstName,
      lastName,
    });

    if (!user) {
      return res.status(404).json({
        error: 'not_found',
        error_description: 'User not found',
      });
    }

    res.json({
      sub: user.id,
      email: user.email,
      name: `${user.firstName} ${user.lastName}`.trim(),
      given_name: user.firstName,
      family_name: user.lastName,
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * List all users (admin only)
 * GET /api/users
 */
router.get('/', authenticate, requireScope('api:read'), async (req, res) => {
  try {
    const users = userStore.getAll();
    res.json({ users });
  } catch (error) {
    console.error('List users error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

/**
 * Get user by ID (admin only)
 * GET /api/users/:id
 */
router.get('/:id', authenticate, requireScope('api:read'), async (req, res) => {
  try {
    const user = await userStore.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({
        error: 'not_found',
        error_description: 'User not found',
      });
    }

    res.json(user);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'server_error', error_description: 'An error occurred' });
  }
});

export default router;
