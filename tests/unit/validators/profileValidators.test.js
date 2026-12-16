const {
  validateUpdateProfilePayload,
} = require('../../../src/validators/profileValidators');

describe('T01 - Validazione dati profilo (AC-US03-02, AC-US03-03)', () => {
  test('accetta payload con nickname valido e preferredLanguage valida', () => {
    const payload = {
      nickname: 'mario_trento',
      preferredLanguage: 'it',
    };
    const result = validateUpdateProfilePayload(payload);
    expect(result.valid).toBe(true);
    expect(result.errors).toBeUndefined();
  });

  test('accetta payload con solo nickname valido', () => {
    const payload = {
      nickname: 'chiara-rovereto_99',
    };
    const result = validateUpdateProfilePayload(payload);
    expect(result.valid).toBe(true);
  });

  test('accetta payload con solo preferredLanguage valida (it, en, de)', () => {
    for (const lang of ['it', 'en', 'de']) {
      const result = validateUpdateProfilePayload({ preferredLanguage: lang });
      expect(result.valid).toBe(true);
    }
  });

  test('rigetta payload vuoto o senza campi con codice VALIDATION_ERROR', () => {
    const emptyPayloads = [{}, null, undefined, { unknownField: 'test' }];
    for (const payload of emptyPayloads) {
      const result = validateUpdateProfilePayload(payload);
      expect(result.valid).toBe(false);
      expect(result.errorCode).toBe('VALIDATION_ERROR');
    }
  });

  test('rigetta nickname con lunghezza < 3 o > 30 caratteri', () => {
    const shortResult = validateUpdateProfilePayload({ nickname: 'ab' });
    expect(shortResult.valid).toBe(false);
    expect(shortResult.errorCode).toBe('VALIDATION_ERROR');
    expect(shortResult.errors.some((e) => e.field === 'nickname')).toBe(true);

    const longResult = validateUpdateProfilePayload({ nickname: 'a'.repeat(31) });
    expect(longResult.valid).toBe(false);
    expect(longResult.errorCode).toBe('VALIDATION_ERROR');
    expect(longResult.errors.some((e) => e.field === 'nickname')).toBe(true);
  });

  test('rigetta nickname contenente caratteri non ammessi (consentiti solo [a-zA-Z0-9_-])', () => {
    const invalidNicknames = [
      'mario rossi',
      'mario.rossi',
      'mario@trento',
      'mário',
      'mario!rossi',
      'mario#123',
    ];
    for (const nickname of invalidNicknames) {
      const result = validateUpdateProfilePayload({ nickname });
      expect(result.valid).toBe(false);
      expect(result.errorCode).toBe('VALIDATION_ERROR');
      expect(result.errors.some((e) => e.field === 'nickname')).toBe(true);
    }
  });

  test('rigetta preferredLanguage se non appartiene a [it, en, de]', () => {
    const invalidLanguages = ['fr', 'es', 'IT', 'english', '123', ''];
    for (const preferredLanguage of invalidLanguages) {
      const result = validateUpdateProfilePayload({ preferredLanguage });
      expect(result.valid).toBe(false);
      expect(result.errorCode).toBe('VALIDATION_ERROR');
      expect(result.errors.some((e) => e.field === 'preferredLanguage')).toBe(true);
    }
  });
});
