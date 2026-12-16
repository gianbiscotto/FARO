const bcrypt = require('bcrypt');

const BCRYPT_SALT_ROUNDS = 12;

/**
 * Genera l'hash crittografico di una password con bcrypt (cost factor 12).
 * @param {string} plainPassword 
 * @returns {Promise<string>}
 */
async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
}

/**
 * Verifica la corrispondenza tra una password in chiaro e un hash bcrypt.
 * @param {string} plainPassword 
 * @param {string} hash 
 * @returns {Promise<boolean>}
 */
async function verifyPassword(plainPassword, hash) {
  return bcrypt.compare(plainPassword, hash);
}

module.exports = {
  hashPassword,
  verifyPassword,
};
