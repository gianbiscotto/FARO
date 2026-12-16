const dotenv = require('dotenv');

// Carica variabili d'ambiente da file .env se presente
dotenv.config({ quiet: true });

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProd = NODE_ENV === 'production';

// Validazione in produzione di configurazioni sensibili
if (isProd) {
  const requiredInProd = ['DATABASE_URL', 'JWT_SECRET'];
  for (const key of requiredInProd) {
    if (!process.env[key]) {
      throw new Error(`Configurazione mancante: la variabile d'ambiente ${key} è obbligatoria in produzione.`);
    }
  }
}

const env = {
  NODE_ENV,
  PORT: Number(process.env.PORT) || 3000,
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/faro',
  DB_POOL_MAX: Number(process.env.DB_POOL_MAX) || 10,

  JWT_SECRET: process.env.JWT_SECRET || 'faro-dev-test-secret-must-be-changed-in-production',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',

  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',

  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/auth/google/callback',

  SMTP_HOST: process.env.SMTP_HOST || 'localhost',
  SMTP_PORT: Number(process.env.SMTP_PORT) || 1025,
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || 'noreply@faro.trento.it',

  EMAIL_VERIFICATION_TOKEN_TTL_HOURS: Number(process.env.EMAIL_VERIFICATION_TOKEN_TTL_HOURS) || 24,
};

module.exports = Object.freeze(env);
