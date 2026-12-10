const jwt = require('jsonwebtoken');
const env = require('../config/env');

/**
 * Genera un token JWT di sessione standard con validità 24h e scope full_access.
 * @param {Object} user 
 * @param {Object} [options]
 * @returns {string}
 */
function generateAuthToken(user, options = {}) {
  const userId = user.userId || user.id;
  const tokenVersion = user.tokenVersion !== undefined
    ? user.tokenVersion
    : (user.token_version !== undefined ? user.token_version : 1);

  const payload = {
    sub: userId,
    role: user.role,
    status: user.status,
    tokenVersion,
    scope: 'full_access',
  };

  const signOptions = {
    expiresIn: options.expiresIn !== undefined ? options.expiresIn : '24h',
  };

  return jwt.sign(payload, env.JWT_SECRET, signOptions);
}

/**
 * Genera un token JWT provvisorio per cambio password con validità 30m e scope password_change.
 * @param {Object} user 
 * @param {Object} [options]
 * @returns {string}
 */
function generateTemporaryChangePasswordToken(user, options = {}) {
  const userId = user.userId || user.id;
  const tokenVersion = user.tokenVersion !== undefined
    ? user.tokenVersion
    : (user.token_version !== undefined ? user.token_version : 1);

  const payload = {
    sub: userId,
    role: user.role,
    tokenVersion,
    scope: 'password_change',
  };

  const signOptions = {
    expiresIn: options.expiresIn !== undefined ? options.expiresIn : '30m',
  };

  return jwt.sign(payload, env.JWT_SECRET, signOptions);
}

/**
 * Verifica e decodifica un token JWT.
 * Lancia un errore se la firma non è valida o il token è scaduto.
 * @param {string} token 
 * @returns {Object}
 */
function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

module.exports = {
  generateAuthToken,
  generateTemporaryChangePasswordToken,
  verifyToken,
};
