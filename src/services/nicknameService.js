const crypto = require('crypto');
const userRepository = require('../repositories/userRepository');

/**
 * Sanitizza una stringa per renderla conforme ai vincoli del nickname ([a-zA-Z0-9_-]).
 * @param {string} raw 
 * @returns {string}
 */
function sanitizeBaseNickname(raw) {
  if (!raw || typeof raw !== 'string') {
    return 'user';
  }

  // Sostituisce spazi con underscore e rimuove caratteri non conformi
  let sanitized = raw
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toLowerCase();

  if (sanitized.length < 3) {
    sanitized = sanitized.length === 0 ? 'user' : `${sanitized}_user`;
  }

  return sanitized;
}

/**
 * Genera un nickname univoco conforme per Google SSO (max 30 caratteri).
 * Formato: <base_sanificata>_<hex4>
 * @param {string} [suggestedName] 
 * @param {object} [repo] UserRepository iniettabile
 * @returns {Promise<string>}
 */
async function generateUniqueNickname(suggestedName, repo = userRepository) {
  let base = sanitizeBaseNickname(suggestedName);

  // Il suffisso è _ + 4 caratteri hex (lunghezza 5 caratteri, es. '_a1b2')
  // La lunghezza totale deve essere <= 30
  const maxBaseLength = 30 - 5;
  if (base.length > maxBaseLength) {
    base = base.slice(0, maxBaseLength);
  }

  const maxAttempts = 10;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const suffix = crypto.randomBytes(2).toString('hex'); // 4 caratteri hex
    const candidate = `${base}_${suffix}`;

    const existing = await repo.findByNickname(candidate);
    if (!existing) {
      return candidate;
    }
  }

  // Fallback con timestamp
  const randomSuffix = crypto.randomBytes(4).toString('hex');
  return `user_${randomSuffix}`.slice(0, 30);
}

module.exports = {
  sanitizeBaseNickname,
  generateUniqueNickname,
};
