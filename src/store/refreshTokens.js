import { v4 as uuidv4 } from 'uuid';

/**
 * In-memory refresh token store
 * In production, replace with a database
 */
class RefreshTokenStore {
  constructor() {
    this.tokens = new Map();
    this.tokensByUser = new Map();
    // Clean up expired tokens every hour
    setInterval(() => this._cleanup(), 3600000);
  }

  create(data) {
    const tokenId = uuidv4();
    const token = {
      id: tokenId,
      token: data.token,
      userId: data.userId,
      clientId: data.clientId,
      scope: data.scope,
      expiresAt: data.expiresAt,
      createdAt: Date.now(),
      revoked: false,
    };

    this.tokens.set(data.token, token);

    // Track tokens by user for revocation
    if (!this.tokensByUser.has(data.userId)) {
      this.tokensByUser.set(data.userId, new Set());
    }
    this.tokensByUser.get(data.userId).add(data.token);

    return token;
  }

  find(token) {
    const tokenData = this.tokens.get(token);
    
    if (!tokenData) {
      return null;
    }

    if (tokenData.revoked) {
      return null;
    }

    if (tokenData.expiresAt < Date.now()) {
      return null;
    }

    return tokenData;
  }

  revoke(token) {
    const tokenData = this.tokens.get(token);
    
    if (!tokenData) {
      return false;
    }

    tokenData.revoked = true;
    return true;
  }

  revokeAllForUser(userId) {
    const userTokens = this.tokensByUser.get(userId);
    
    if (!userTokens) {
      return 0;
    }

    let count = 0;
    for (const token of userTokens) {
      const tokenData = this.tokens.get(token);
      if (tokenData && !tokenData.revoked) {
        tokenData.revoked = true;
        count++;
      }
    }

    return count;
  }

  revokeAllForClient(userId, clientId) {
    const userTokens = this.tokensByUser.get(userId);
    
    if (!userTokens) {
      return 0;
    }

    let count = 0;
    for (const token of userTokens) {
      const tokenData = this.tokens.get(token);
      if (tokenData && tokenData.clientId === clientId && !tokenData.revoked) {
        tokenData.revoked = true;
        count++;
      }
    }

    return count;
  }

  _cleanup() {
    const now = Date.now();
    for (const [token, data] of this.tokens.entries()) {
      if (data.expiresAt < now || data.revoked) {
        this.tokens.delete(token);
        const userTokens = this.tokensByUser.get(data.userId);
        if (userTokens) {
          userTokens.delete(token);
        }
      }
    }
  }
}

export const refreshTokenStore = new RefreshTokenStore();
