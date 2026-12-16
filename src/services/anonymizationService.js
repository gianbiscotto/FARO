/**
 * Servizio di anonimizzazione e pseudonimizzazione conforme al GDPR (Art. 17 - Diritto all'Oblio).
 */

/**
 * Genera dati utente irreversibilmente pseudonimizzati basati esclusivamente sull'UUID di sistema.
 * @param {string} userId - UUID dell'utente
 * @returns {{ email: string, nickname: string, passwordHash: null, googleId: null }}
 */
function generateAnonymizedUserData(userId) {
  const shortId = userId.substring(0, 8);
  return {
    email: `deleted_${userId}@deleted.local`,
    nickname: `utente_eliminato_${shortId}`,
    passwordHash: null,
    googleId: null,
  };
}

module.exports = {
  generateAnonymizedUserData,
};
