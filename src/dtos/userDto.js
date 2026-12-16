/**
 * Serializza l'oggetto utente per risposte safe minimizzate (RNF5).
 * Esclude campi sensibili come password_hash, token_version e google_id.
 * @param {Object} user 
 * @returns {Object|null}
 */
function toSafeUserObject(user) {
  if (!user) return null;
  return {
    id: user.id,
    nickname: user.nickname,
    email: user.email,
    role: user.role,
  };
}

/**
 * Serializza il profilo utente completo safe per introspezione (/api/auth/me).
 * @param {Object} user 
 * @returns {Object|null}
 */
function toUserProfileDto(user) {
  if (!user) return null;
  return {
    id: user.id,
    nickname: user.nickname,
    email: user.email,
    role: user.role,
    status: user.status,
    authProvider: user.auth_provider || user.authProvider || 'local',
  };
}

module.exports = {
  toSafeUserObject,
  toUserProfileDto,
};
