import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';

/**
 * In-memory user store
 * In production, replace with a proper database
 */
class UserStore {
  constructor() {
    this.users = new Map();
    this.usersByEmail = new Map();
    this._initDefaultUsers();
  }

  _initDefaultUsers() {
    // Create a default admin user
    const adminUser = {
      id: uuidv4(),
      email: 'admin@example.com',
      password: bcrypt.hashSync('admin123', 10),
      firstName: 'Admin',
      lastName: 'User',
      roles: ['admin', 'user'],
      emailVerified: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    this.users.set(adminUser.id, adminUser);
    this.usersByEmail.set(adminUser.email.toLowerCase(), adminUser);

    // Create a demo user
    const demoUser = {
      id: uuidv4(),
      email: 'demo@example.com',
      password: bcrypt.hashSync('demo123', 10),
      firstName: 'Demo',
      lastName: 'User',
      roles: ['user'],
      emailVerified: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    this.users.set(demoUser.id, demoUser);
    this.usersByEmail.set(demoUser.email.toLowerCase(), demoUser);
  }

  async create(userData) {
    const existingUser = this.usersByEmail.get(userData.email.toLowerCase());
    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    const user = {
      id: uuidv4(),
      email: userData.email.toLowerCase(),
      password: await bcrypt.hash(userData.password, 10),
      firstName: userData.firstName || '',
      lastName: userData.lastName || '',
      roles: userData.roles || ['user'],
      emailVerified: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.users.set(user.id, user);
    this.usersByEmail.set(user.email, user);
    
    return this._sanitizeUser(user);
  }

  async findById(id) {
    const user = this.users.get(id);
    return user ? this._sanitizeUser(user) : null;
  }

  async findByEmail(email) {
    const user = this.usersByEmail.get(email.toLowerCase());
    return user || null;
  }

  async validateCredentials(email, password) {
    const user = await this.findByEmail(email);
    if (!user) {
      return null;
    }

    const isValid = await bcrypt.compare(password, user.password);
    return isValid ? this._sanitizeUser(user) : null;
  }

  async update(id, updates) {
    const user = this.users.get(id);
    if (!user) {
      return null;
    }

    const updatedUser = {
      ...user,
      ...updates,
      id: user.id, // Prevent ID changes
      password: user.password, // Prevent password changes through this method
      updatedAt: new Date().toISOString(),
    };

    this.users.set(id, updatedUser);
    
    if (updates.email && updates.email !== user.email) {
      this.usersByEmail.delete(user.email);
      this.usersByEmail.set(updates.email.toLowerCase(), updatedUser);
    }

    return this._sanitizeUser(updatedUser);
  }

  async updatePassword(id, newPassword) {
    const user = this.users.get(id);
    if (!user) {
      return false;
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.updatedAt = new Date().toISOString();
    
    return true;
  }

  async delete(id) {
    const user = this.users.get(id);
    if (!user) {
      return false;
    }

    this.users.delete(id);
    this.usersByEmail.delete(user.email);
    return true;
  }

  _sanitizeUser(user) {
    const { password, ...sanitized } = user;
    return sanitized;
  }

  getAll() {
    return Array.from(this.users.values()).map(u => this._sanitizeUser(u));
  }
}

export const userStore = new UserStore();
