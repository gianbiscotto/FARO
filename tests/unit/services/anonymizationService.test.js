const {
  generateAnonymizedUserData,
} = require('../../../src/services/anonymizationService');

describe('T03 - Generazione dati anonimizzati GDPR (AC-US03-07, RNF5)', () => {
  const userId = 'd290f1ee-6c54-4b01-90e6-d701748f0851';

  test('produce email e nickname pseudonimizzati basati esclusivamente su UUID e ripulisce credenziali', () => {
    const anonymized = generateAnonymizedUserData(userId);

    expect(anonymized).toEqual({
      email: `deleted_${userId}@deleted.local`,
      nickname: `utente_eliminato_${userId.substring(0, 8)}`,
      passwordHash: null,
      googleId: null,
    });
  });

  test('i dati anonimizzati non contengono informazioni anagrafiche reali né hash reversibili', () => {
    const realEmail = 'mario.rossi@example.com';
    const realNickname = 'mario_rossi';
    const anonymized = generateAnonymizedUserData(userId);

    expect(anonymized.email).not.toContain(realEmail);
    expect(anonymized.nickname).not.toContain(realNickname);
    expect(anonymized.passwordHash).toBeNull();
    expect(anonymized.googleId).toBeNull();
  });

  test('rispetta i vincoli di lunghezza e formato del database per email e nickname', () => {
    const anonymized = generateAnonymizedUserData(userId);

    expect(anonymized.email.length).toBeLessThanOrEqual(255);
    expect(anonymized.nickname.length).toBeLessThanOrEqual(30);
    expect(anonymized.nickname.length).toBeGreaterThanOrEqual(3);
    expect(/^[a-zA-Z0-9_-]+$/.test(anonymized.nickname)).toBe(true);
  });
});
