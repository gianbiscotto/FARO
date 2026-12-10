const crypto = require('crypto');

/**
 * Genera un token crittografico casuale di 32 byte in formato esadecimale (64 caratteri).
 * @returns {string}
 */
function generateVerificationToken() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Calcola l'hash SHA-256 esadecimale del token per la persistenza sicura su DB.
 * @param {string} token 
 * @returns {string}
 */
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = {
  generateVerificationToken,
  hashToken,
};
