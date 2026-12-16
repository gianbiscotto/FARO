const {
  validateEmailChangeRequestPayload,
  validateConfirmEmailChangePayload,
  validateDeleteAccountPayload,
} = require('../../../src/validators/profileValidators');

describe('T02 - Validazione richiesta cambio email e account (AC-US03-04, AC-US03-05, AC-US03-07)', () => {
  describe('validateEmailChangeRequestPayload', () => {
    const currentEmail = 'vecchia.email@example.com';
    const validPayload = {
      newEmail: 'nuova.email@example.com',
      currentPassword: 'Password123!',
    };

    test('accetta payload conforme con newEmail valida e currentPassword presente', () => {
      const result = validateEmailChangeRequestPayload(validPayload, currentEmail);
      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });

    test('rigetta newEmail non conforme a RFC 5322 con codice VALIDATION_ERROR', () => {
      const invalidEmails = ['invalid-email', 'mario@', '@example.com', 'nuova email@example.com', ''];
      for (const newEmail of invalidEmails) {
        const result = validateEmailChangeRequestPayload({ ...validPayload, newEmail }, currentEmail);
        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('VALIDATION_ERROR');
        expect(result.errors.some((e) => e.field === 'newEmail')).toBe(true);
      }
    });

    test('rigetta se newEmail coincide con lemail attuale dell utente (case-insensitive)', () => {
      const identicalEmails = [
        currentEmail,
        currentEmail.toUpperCase(),
        'VECCHIA.EMAIL@EXAMPLE.COM',
      ];
      for (const newEmail of identicalEmails) {
        const result = validateEmailChangeRequestPayload({ ...validPayload, newEmail }, currentEmail);
        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('VALIDATION_ERROR');
        expect(result.errors.some((e) => e.field === 'newEmail')).toBe(true);
      }
    });

    test('rigetta se currentPassword è assente, vuota o non stringa', () => {
      const invalidPasswords = ['', null, undefined, 123];
      for (const currentPassword of invalidPasswords) {
        const result = validateEmailChangeRequestPayload({ ...validPayload, currentPassword }, currentEmail);
        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('VALIDATION_ERROR');
        expect(result.errors.some((e) => e.field === 'currentPassword')).toBe(true);
      }
    });
  });

  describe('validateConfirmEmailChangePayload', () => {
    test('accetta payload con token valido esadecimale a 64 caratteri', () => {
      const result = validateConfirmEmailChangePayload({
        token: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
      });
      expect(result.valid).toBe(true);
    });

    test('rigetta token assente, vuoto o malformato con codice INVALID_TOKEN', () => {
      const invalidTokens = ['', null, undefined, 'short', 'not-a-token', 12345];
      for (const token of invalidTokens) {
        const result = validateConfirmEmailChangePayload({ token });
        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('INVALID_TOKEN');
      }
    });
  });

  describe('validateDeleteAccountPayload', () => {
    test('accetta payload con currentPassword per account locale', () => {
      const result = validateDeleteAccountPayload({ currentPassword: 'Password123!' }, 'local');
      expect(result.valid).toBe(true);
    });

    test('rigetta per account locale se currentPassword è assente o vuota con codice VALIDATION_ERROR', () => {
      const result = validateDeleteAccountPayload({}, 'local');
      expect(result.valid).toBe(false);
      expect(result.errorCode).toBe('VALIDATION_ERROR');
    });

    test('accetta payload con confirmationText "ELIMINA" per account Google', () => {
      const result = validateDeleteAccountPayload({ confirmationText: 'ELIMINA' }, 'google');
      expect(result.valid).toBe(true);
    });

    test('rigetta per account Google se confirmationText è diverso da "ELIMINA" con codice VALIDATION_ERROR', () => {
      const invalidTexts = ['elimina', 'DELETE', 'SI', '', null, undefined];
      for (const confirmationText of invalidTexts) {
        const result = validateDeleteAccountPayload({ confirmationText }, 'google');
        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('VALIDATION_ERROR');
      }
    });
  });
});
