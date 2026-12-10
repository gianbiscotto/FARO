// Regex RFC 5322 per validazione email standard senza doppi punti consecutivi
const EMAIL_REGEX = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;

// Nickname: 3-30 caratteri, solo lettere, numeri, trattini e underscore
const NICKNAME_REGEX = /^[a-zA-Z0-9_-]{3,30}$/;

// Simboli speciali consentiti: !@#$%^&*()_+-=[]{}|;:,.<>?
const SPECIAL_CHARS_REGEX = /[!@#$%^&*()_\+\-=\[\]{}|;:,.<>?]/;

function validateRegisterPayload(payload = {}) {
  const { nickname, email, password } = payload;
  const errors = [];

  // Validazione Email
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email)) {
    errors.push({
      field: 'email',
      message: 'Il formato dell’indirizzo email non è valido.',
    });
  }

  // Validazione Nickname
  if (!nickname || typeof nickname !== 'string') {
    errors.push({
      field: 'nickname',
      message: 'Il nickname è obbligatorio.',
    });
  } else if (nickname.length < 3 || nickname.length > 30) {
    errors.push({
      field: 'nickname',
      message: 'Il nickname deve avere una lunghezza compresa tra 3 e 30 caratteri.',
    });
  } else if (!NICKNAME_REGEX.test(nickname)) {
    errors.push({
      field: 'nickname',
      message: 'Il nickname può contenere solo caratteri alfanumerici, underscore e trattini.',
    });
  }

  // Validazione Password
  if (!password || typeof password !== 'string') {
    errors.push({
      field: 'password',
      message: 'La password è obbligatoria.',
    });
  } else {
    const isLengthOk = password.length >= 8;
    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasDigit = /[0-9]/.test(password);
    const hasSpecial = SPECIAL_CHARS_REGEX.test(password);

    if (!isLengthOk || !hasUpper || !hasLower || !hasDigit || !hasSpecial) {
      errors.push({
        field: 'password',
        message: 'La password deve contenere almeno 8 caratteri, una maiuscola, una minuscola, un numero e un simbolo speciale.',
      });
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errorCode: 'VALIDATION_ERROR',
      errors,
    };
  }

  return { valid: true };
}

function validateVerifyEmailPayload(payload = {}) {
  const { token } = payload;

  if (!token || typeof token !== 'string' || !/^[0-9a-fA-F]{64}$/.test(token)) {
    return {
      valid: false,
      errorCode: 'INVALID_TOKEN',
      errors: [
        {
          field: 'token',
          message: 'Il token di verifica non è valido o è malformato.',
        },
      ],
    };
  }

  return { valid: true };
}

function validateResendPayload(payload = {}) {
  const { email } = payload;

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email)) {
    return {
      valid: false,
      errorCode: 'VALIDATION_ERROR',
      errors: [
        {
          field: 'email',
          message: 'Formato indirizzo email non valido.',
        },
      ],
    };
  }

  return { valid: true };
}

function validateLoginPayload(payload = {}) {
  const { email, password } = payload;
  const errors = [];

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email)) {
    errors.push({
      field: 'email',
      message: 'Il formato dell’indirizzo email non è valido.',
    });
  }

  if (!password || typeof password !== 'string' || password.trim().length === 0) {
    errors.push({
      field: 'password',
      message: 'La password è obbligatoria.',
    });
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errorCode: 'VALIDATION_ERROR',
      errors,
    };
  }

  return { valid: true };
}

function validateChangePasswordPayload(payload = {}) {
  const { currentPassword, newPassword } = payload;
  const errors = [];

  if (!currentPassword || typeof currentPassword !== 'string' || currentPassword.trim().length === 0) {
    errors.push({
      field: 'currentPassword',
      message: 'La password attuale è obbligatoria.',
    });
  }

  if (!newPassword || typeof newPassword !== 'string') {
    errors.push({
      field: 'newPassword',
      message: 'La nuova password è obbligatoria.',
    });
  } else {
    const isLengthOk = newPassword.length >= 8;
    const hasUpper = /[A-Z]/.test(newPassword);
    const hasLower = /[a-z]/.test(newPassword);
    const hasDigit = /[0-9]/.test(newPassword);
    const hasSpecial = SPECIAL_CHARS_REGEX.test(newPassword);

    if (!isLengthOk || !hasUpper || !hasLower || !hasDigit || !hasSpecial) {
      errors.push({
        field: 'newPassword',
        message: 'La nuova password deve contenere almeno 8 caratteri, una maiuscola, una minuscola, un numero e un simbolo speciale.',
      });
    } else if (currentPassword && newPassword === currentPassword) {
      errors.push({
        field: 'newPassword',
        message: 'La nuova password deve essere diversa da quella attuale.',
      });
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errorCode: 'VALIDATION_ERROR',
      errors,
    };
  }

  return { valid: true };
}

module.exports = {
  validateRegisterPayload,
  validateVerifyEmailPayload,
  validateResendPayload,
  validateLoginPayload,
  validateChangePasswordPayload,
};
