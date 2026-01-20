import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

/**
 * In-memory OAuth client store
 * In production, replace with a proper database
 */
class ClientStore {
  constructor() {
    this.clients = new Map();
    this._initDefaultClients();
  }

  _initDefaultClients() {
    // Default web application client
    const webClient = {
      id: 'web-app-client',
      secret: 'web-app-secret-change-in-production',
      name: 'Web Application',
      redirectUris: ['http://localhost:8080/callback', 'http://localhost:3001/callback'],
      grants: ['authorization_code', 'refresh_token'],
      scopes: ['openid', 'profile', 'email'],
      accessTokenLifetime: 900, // 15 minutes
      refreshTokenLifetime: 604800, // 7 days
      createdAt: new Date().toISOString(),
    };

    // Default mobile application client
    const mobileClient = {
      id: 'mobile-app-client',
      secret: 'mobile-app-secret-change-in-production',
      name: 'Mobile Application',
      redirectUris: ['myapp://callback', 'http://localhost:19006'],
      grants: ['authorization_code', 'refresh_token'],
      scopes: ['openid', 'profile', 'email', 'offline_access'],
      accessTokenLifetime: 900,
      refreshTokenLifetime: 2592000, // 30 days
      createdAt: new Date().toISOString(),
    };

    // Service-to-service client (client credentials)
    const serviceClient = {
      id: 'service-client',
      secret: 'service-client-secret-change-in-production',
      name: 'Backend Service',
      redirectUris: [],
      grants: ['client_credentials'],
      scopes: ['api:read', 'api:write'],
      accessTokenLifetime: 3600, // 1 hour
      refreshTokenLifetime: 0,
      createdAt: new Date().toISOString(),
    };

    this.clients.set(webClient.id, webClient);
    this.clients.set(mobileClient.id, mobileClient);
    this.clients.set(serviceClient.id, serviceClient);
  }

  async create(clientData) {
    const client = {
      id: clientData.id || uuidv4(),
      secret: clientData.secret || this._generateSecret(),
      name: clientData.name,
      redirectUris: clientData.redirectUris || [],
      grants: clientData.grants || ['authorization_code', 'refresh_token'],
      scopes: clientData.scopes || ['openid', 'profile', 'email'],
      accessTokenLifetime: clientData.accessTokenLifetime || 900,
      refreshTokenLifetime: clientData.refreshTokenLifetime || 604800,
      createdAt: new Date().toISOString(),
    };

    this.clients.set(client.id, client);
    return client;
  }

  async findById(id) {
    return this.clients.get(id) || null;
  }

  async validateClient(clientId, clientSecret) {
    const client = this.clients.get(clientId);
    if (!client) {
      return null;
    }

    if (client.secret !== clientSecret) {
      return null;
    }

    return client;
  }

  async validateRedirectUri(clientId, redirectUri) {
    const client = this.clients.get(clientId);
    if (!client) {
      return false;
    }

    return client.redirectUris.includes(redirectUri);
  }

  async update(id, updates) {
    const client = this.clients.get(id);
    if (!client) {
      return null;
    }

    const updatedClient = {
      ...client,
      ...updates,
      id: client.id, // Prevent ID changes
      secret: client.secret, // Prevent secret changes through this method
      createdAt: client.createdAt,
    };

    this.clients.set(id, updatedClient);
    return updatedClient;
  }

  async regenerateSecret(id) {
    const client = this.clients.get(id);
    if (!client) {
      return null;
    }

    client.secret = this._generateSecret();
    return client;
  }

  async delete(id) {
    return this.clients.delete(id);
  }

  _generateSecret() {
    return crypto.randomBytes(32).toString('hex');
  }

  getAll() {
    return Array.from(this.clients.values()).map(c => ({
      ...c,
      secret: undefined, // Don't expose secrets in listings
    }));
  }
}

export const clientStore = new ClientStore();
