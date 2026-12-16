const {
  validateRegisterPayload,
  validateVerifyEmailPayload,
  validateResendPayload,
  validateLoginPayload,
  validateChangePasswordPayload,
} = require('../../../src/validators/authValidators');

describe('T01 - Validazione formato credenziali e payload di autenticazione (AC-US01-02)', () => {
  describe('validateRegisterPayload', () => {
    const validPayload = {
      nickname: 'mario_rossi',
      email: 'mario.rossi@example.com',
      password: 'Password123!',
    };

    test('accetta payload conforme e restituisce { valid: true }', () => {
      const result = validateRegisterPayload(validPayload);
      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });

    test('rigetta email non conforme a RFC 5322 con codice VALIDATION_ERROR', () => {
      const invalidEmails = ['invalid-email', 'mario@', '@example.com', 'mario..rossi@example.com', 'mario rossi@example.com'];
      for (const email of invalidEmails) {
        const result = validateRegisterPayload({ ...validPayload, email });
        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('VALIDATION_ERROR');
        expect(result.errors.some((e) => e.field === 'email')).toBe(true);
      }
    });

    test('rigetta nickname con meno di 3 o più di 30 caratteri', () => {
      const shortNick = validateRegisterPayload({ ...validPayload, nickname: 'ab' });
      expect(shortNick.valid).toBe(false);
      expect(shortNick.errorCode).toBe('VALIDATION_ERROR');
      expect(shortNick.errors.some((e) => e.field === 'nickname')).toBe(true);

      const longNick = validateRegisterPayload({ ...validPayload, nickname: 'a'.repeat(31) });
      expect(longNick.valid).toBe(false);
      expect(longNick.errorCode).toBe('VALIDATION_ERROR');
      expect(longNick.errors.some((e) => e.field === 'nickname')).toBe(true);
    });

    test('rigetta nickname con caratteri speciali non ammessi (consentiti solo [a-zA-Z0-9_-])', () => {
      const invalidNicks = ['mario rossi', 'mario@rossi', 'mario.rossi', 'mario!rossi', 'mário'];
      for (const nickname of invalidNicks) {
        const result = validateRegisterPayload({ ...validPayload, nickname });
        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('VALIDATION_ERROR');
        expect(result.errors.some((e) => e.field === 'nickname')).toBe(true);
      }
    });

    test('accetta nickname con trattini e underscore tra 3 e 30 caratteri', () => {
      const result = validateRegisterPayload({ ...validPayload, nickname: 'mario-rossi_99' });
      expect(result.valid).toBe(true);
    });

    test('rigetta password che non rispetta i criteri di robustezza (>=8 caratteri, maiuscola, minuscola, numero, simbolo)', () => {
      const weakPasswords = [
        'Short1!',        // meno di 8 caratteri
        'alllowercase1!', // manca maiuscola
        'ALLUPPERCASE1!', // manca minuscola
        'NoNumberAtAll!', // manca numero
        'NoSymbol12345',  // manca simbolo speciale
      ];

      for (const password of weakPasswords) {
        const result = validateRegisterPayload({ ...validPayload, password });
        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('VALIDATION_ERROR');
        expect(result.errors.some((e) => e.field === 'password')).toBe(true);
      }
    });

    test('accetta password conformi con simboli consentiti tra !@#$%^&*()_+-=[]{}|;:,.<>?', () => {
      const allowedSymbols = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', '+', '-', '=', '[', ']', '{', '}', '|', ';', ':', ',', '.', '<', '>', '?'];
      for (const sym of allowedSymbols) {
        const result = validateRegisterPayload({ ...validPayload, password: `Valid123${sym}` });
        expect(result.valid).toBe(true);
      }
    });
  });

  describe('validateVerifyEmailPayload', () => {
    test('accetta payload con token valido esadecimale a 64 caratteri', () => {
      const result = validateVerifyEmailPayload({
        token: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
      });
      expect(result.valid).toBe(true);
    });

    test('rigetta token mancante o malformato con codice INVALID_TOKEN', () => {
      const invalidTokens = [undefined, null, '', 'corto', 'caratteri-non-esadecimali-zzz!'];
      for (const token of invalidTokens) {
        const result = validateVerifyEmailPayload({ token });
        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('INVALID_TOKEN');
      }
    });
  });

  describe('validateResendPayload', () => {
    test('accetta payload con email valida', () => {
      const result = validateResendPayload({ email: 'mario.rossi@example.com' });
      expect(result.valid).toBe(true);
    });

    test('rigetta payload con email mancante o malformata con codice VALIDATION_ERROR', () => {
      const invalidEmails = [undefined, '', 'email-invalida', '@no-user.it'];
      for (const email of invalidEmails) {
        const result = validateResendPayload({ email });
        expect(result.valid).toBe(false);
        expect(result.errorCode).toBe('VALIDATION_ERROR');
      }
    });
  });

  describe('T02 - Validazione payload login e cambio password (AC-US02-01, AC-US02-05)', () => {
    describe('validateLoginPayload', () => {
      test('accetta payload di login conforme', () => {
        const result = validateLoginPayload({
          email: 'mario.rossi@example.com',
          password: 'Password123!',
        });
        expect(result.valid).toBe(true);
      });

      test('rigetta email mancante o non conforme RFC 5322 con codice VALIDATION_ERROR', () => {
        const invalid = [undefined, null, '', 'no-at', 'bad..dots@domain.com'];
        for (const email of invalid) {
          const res = validateLoginPayload({ email, password: 'Password123!' });
          expect(res.valid).toBe(false);
          expect(res.errorCode).toBe('VALIDATION_ERROR');
          expect(res.errors.some((e) => e.field === 'email')).toBe(true);
        }
      });

      test('rigetta password mancante con codice VALIDATION_ERROR', () => {
        const invalid = [undefined, null, '', '   '];
        for (const password of invalid) {
          const res = validateLoginPayload({ email: 'mario.rossi@example.com', password });
          expect(res.valid).toBe(false);
          expect(res.errorCode).toBe('VALIDATION_ERROR');
          expect(res.errors.some((e) => e.field === 'password')).toBe(true);
        }
      });
    });

    describe('validateChangePasswordPayload', () => {
      test('accetta payload valido con password nuova conforme e differente da quella attuale', () => {
        const result = validateChangePasswordPayload({
          currentPassword: 'OldPassword123!',
          newPassword: 'NewPassword123!',
        });
        expect(result.valid).toBe(true);
      });

      test('rigetta currentPassword mancante', () => {
        const res = validateChangePasswordPayload({
          currentPassword: '',
          newPassword: 'NewPassword123!',
        });
        expect(res.valid).toBe(false);
        expect(res.errorCode).toBe('VALIDATION_ERROR');
        expect(res.errors.some((e) => e.field === 'currentPassword')).toBe(true);
      });

      test('rigetta newPassword debole non conforme alla policy di complessità', () => {
        const weak = ['short1!', 'nouppercase1!', 'NOLOWERCASE1!', 'NoNumber!', 'NoSymbol123'];
        for (const newPassword of weak) {
          const res = validateChangePasswordPayload({
            currentPassword: 'CurrentPass123!',
            newPassword,
          });
          expect(res.valid).toBe(false);
          expect(res.errorCode).toBe('VALIDATION_ERROR');
          expect(res.errors.some((e) => e.field === 'newPassword')).toBe(true);
        }
      });

      test('rigetta nuova password coincidente con quella attuale (currentPassword === newPassword)', () => {
        const res = validateChangePasswordPayload({
          currentPassword: 'SamePassword123!',
          newPassword: 'SamePassword123!',
        });
        expect(res.valid).toBe(false);
        expect(res.errorCode).toBe('VALIDATION_ERROR');
        expect(res.errors.some((e) => e.field === 'newPassword')).toBe(true);
      });
    });
  });
});
