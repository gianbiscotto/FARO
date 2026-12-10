const bcrypt = require('bcrypt');
const { hashPassword, verifyPassword } = require('../../../src/services/passwordService');

describe('T02 - Hashing crittografico password e verifica (AC-US01-01, RNF13)', () => {
  const plainPassword = 'SafePassword123!';

  test('genera un hash bcrypt con cost factor >= 12 e non memorizza il testo in chiaro', async () => {
    const hash = await hashPassword(plainPassword);

    expect(typeof hash).toBe('string');
    expect(hash).not.toBe(plainPassword);

    // Un hash bcrypt inizia con $2a$, $2b$ o $2y$ seguito dal cost factor (es. $2b$12$)
    const match = hash.match(/^\$2[aby]\$(\d\d)\$/);
    expect(match).not.toBeNull();
    const costFactor = parseInt(match[1], 10);
    expect(costFactor).toBeGreaterThanOrEqual(12);

    // Verifica con il metodo bcrypt nativo
    const isRoundsValid = await bcrypt.compare(plainPassword, hash);
    expect(isRoundsValid).toBe(true);
  });

  test('restituisce true per la password corretta', async () => {
    const hash = await hashPassword(plainPassword);
    const isValid = await verifyPassword(plainPassword, hash);
    expect(isValid).toBe(true);
  });

  test('restituisce false per una password errata', async () => {
    const hash = await hashPassword(plainPassword);
    const isValid = await verifyPassword('WrongPassword123!', hash);
    expect(isValid).toBe(false);
  });

  test('genera salt differenti per chiamate consecutive con la stessa password', async () => {
    const hash1 = await hashPassword(plainPassword);
    const hash2 = await hashPassword(plainPassword);
    expect(hash1).not.toBe(hash2);
  });
});
