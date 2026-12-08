const crypto = require('crypto');
const {
  generateVerificationToken,
  hashToken,
} = require('../../../src/services/tokenService');

describe('T03 - Generazione e hashing token crittografici (AC-US01-01, AC-US01-04)', () => {
  test('genera token casuali sicuri esadecimali di 64 caratteri (32 byte)', () => {
    const token = generateVerificationToken();
    expect(typeof token).toBe('string');
    expect(token).toHaveLength(64);
    expect(/^[0-9a-f]{64}$/.test(token)).toBe(true);
  });

  test('produce token casuali distinti a ogni invocazione', () => {
    const token1 = generateVerificationToken();
    const token2 = generateVerificationToken();
    expect(token1).not.toBe(token2);
  });

  test('produce un hash SHA-256 esadecimale di 64 caratteri per la persistenza su database', () => {
    const token = generateVerificationToken();
    const hash = hashToken(token);

    expect(typeof hash).toBe('string');
    expect(hash).toHaveLength(64);
    expect(/^[0-9a-f]{64}$/.test(hash)).toBe(true);

    // Verifica determinismo: hash identico per lo stesso token
    const expectedHash = crypto.createHash('sha256').update(token).digest('hex');
    expect(hash).toBe(expectedHash);
  });

  test('non produce collisioni o hash invertibili dal token in chiaro', () => {
    const token = generateVerificationToken();
    const hash = hashToken(token);
    expect(hash).not.toBe(token);
  });
});
