const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const env = require('../config/env');

let oauth2Client = null;

function getOAuth2Client() {
  if (!oauth2Client) {
    oauth2Client = new OAuth2Client(
      env.GOOGLE_CLIENT_ID,
      env.GOOGLE_CLIENT_SECRET,
      env.GOOGLE_REDIRECT_URI
    );
  }
  return oauth2Client;
}

/**
 * Genera uno stato casuale crittografico per protezione CSRF durante OAuth2.
 * @returns {string}
 */
function generateOAuthState() {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Genera l'URL di reindirizzamento al consenso OAuth2 di Google.
 * @param {string} state Token CSRF univoco
 * @returns {string} URL completo Google OAuth2
 */
function getAuthorizationUrl(state) {
  const client = getOAuth2Client();
  return client.generateAuthUrl({
    access_type: 'offline',
    scope: ['openid', 'email', 'profile'],
    state,
  });
}

/**
 * Scambia il codice temporaneo di autorizzazione con i token di Google
 * e recupera il profilo utente verificato.
 * @param {string} code Authorization code da Google
 * @returns {Promise<{ sub: string, email: string, name: string, email_verified: boolean }>}
 */
async function exchangeCodeForProfile(code) {
  const client = getOAuth2Client();
  const { tokens } = await client.getToken(code);

  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: env.GOOGLE_CLIENT_ID,
  });

  const payload = ticket.getPayload();
  return {
    sub: payload.sub,
    email: payload.email,
    name: payload.name,
    email_verified: payload.email_verified,
  };
}

/**
 * Verifica se un determinato ruolo utente è autorizzato all'accesso Google SSO.
 * Gli operatori comunali non possono accedere via Google SSO per vincolo di sicurezza (RF2).
 * @param {string} role Ruolo dell'utente ('citizen' | 'operator')
 * @returns {boolean}
 */
function isOperatorSsoAllowed(role) {
  return role !== 'operator';
}

module.exports = {
  generateOAuthState,
  getAuthorizationUrl,
  exchangeCodeForProfile,
  getOAuth2Client,
  isOperatorSsoAllowed,
};
