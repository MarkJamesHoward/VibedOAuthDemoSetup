import crypto from 'crypto';
import { config } from '../config/index.js';

/**
 * In-memory authorization code store
 * In production, replace with Redis or similar for distributed systems
 */
class AuthorizationCodeStore {
  constructor() {
    this.codes = new Map();
    // Clean up expired codes every minute
    setInterval(() => this._cleanup(), 60000);
  }

  generate(data) {
    const code = crypto.randomBytes(32).toString('hex');
    const expiresAt = Date.now() + (config.authorizationCodeExpiry * 1000);

    this.codes.set(code, {
      code,
      clientId: data.clientId,
      userId: data.userId,
      redirectUri: data.redirectUri,
      scope: data.scope,
      codeChallenge: data.codeChallenge,
      codeChallengeMethod: data.codeChallengeMethod,
      expiresAt,
      createdAt: Date.now(),
    });

    return code;
  }

  consume(code) {
    const authCode = this.codes.get(code);
    
    if (!authCode) {
      return null;
    }

    // Remove the code (single use)
    this.codes.delete(code);

    // Check if expired
    if (authCode.expiresAt < Date.now()) {
      return null;
    }

    return authCode;
  }

  _cleanup() {
    const now = Date.now();
    for (const [code, data] of this.codes.entries()) {
      if (data.expiresAt < now) {
        this.codes.delete(code);
      }
    }
  }
}

export const authorizationCodeStore = new AuthorizationCodeStore();
