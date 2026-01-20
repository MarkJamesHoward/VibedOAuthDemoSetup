import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'default-access-secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'default-refresh-secret',
    accessTokenExpiry: process.env.ACCESS_TOKEN_EXPIRY || '15m',
    refreshTokenExpiry: process.env.REFRESH_TOKEN_EXPIRY || '7d',
  },
  
  authorizationCodeExpiry: parseInt(process.env.AUTHORIZATION_CODE_EXPIRY || '600', 10),
  
  session: {
    secret: process.env.SESSION_SECRET || 'default-session-secret',
  },
  
  serverUrl: process.env.SERVER_URL || 'http://localhost:3000',
};
