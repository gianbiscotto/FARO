// Regex RFC 5322 per validazione email standard senza doppi punti consecutivi
const EMAIL_REGEX = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;

// Nickname: 3-30 caratteri, solo lettere, numeri, trattini e underscore
const NICKNAME_REGEX = /^[a-zA-Z0-9_-]{3,30}$/;

const ALLOWED_LANGUAGES = ['it', 'en', 'de'];

function validateUpdateProfilePayload(payload = {}) {
  if (!payload || typeof payload !== 'object') {
    return {
      valid: false,
      errorCode: 'VALIDATION_ERROR',
      errors: [{ field: 'body', message: 'Il payload deve essere un oggetto valido.' }],
    };
  }

  const { nickname, preferredLanguage } = payload;
  const errors = [];

  if (nickname === undefined && preferredLanguage === undefined) {
    return {
      valid: false,
      errorCode: 'VALIDATION_ERROR',
      errors: [{ field: 'body', message: 'Specificare almeno un campo tra nickname e preferredLanguage da aggiornare.' }],
    };
  }

  if (nickname !== undefined) {
    if (typeof nickname !== 'string' || nickname.length < 3 || nickname.length > 30) {
      errors.push({
        field: 'nickname',
        message: 'Il nickname deve avere una lunghezza compresa tra 3 e 30 caratteri.',
      });
    } else if (!NICKNAME_REGEX.test(nickname)) {
      errors.push({
        field: 'nickname',
        message: 'Il nickname può contenere solo caratteri alfanumerici, trattini e underscore.',
      });
    }
  }

  if (preferredLanguage !== undefined) {
    if (typeof preferredLanguage !== 'string' || !ALLOWED_LANGUAGES.includes(preferredLanguage)) {
      errors.push({
        field: 'preferredLanguage',
        message: "La lingua preferita deve essere una tra 'it', 'en', 'de'.",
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

function validateEmailChangeRequestPayload(payload = {}, currentEmail = '') {
  if (!payload || typeof payload !== 'object') {
    return {
      valid: false,
      errorCode: 'VALIDATION_ERROR',
      errors: [{ field: 'body', message: 'Il payload deve essere un oggetto valido.' }],
    };
  }

  const { newEmail, currentPassword } = payload;
  const errors = [];

  if (!newEmail || typeof newEmail !== 'string' || !EMAIL_REGEX.test(newEmail)) {
    errors.push({
      field: 'newEmail',
      message: 'Il formato del nuovo indirizzo email non è valido.',
    });
  } else if (currentEmail && newEmail.trim().toLowerCase() === currentEmail.trim().toLowerCase()) {
    errors.push({
      field: 'newEmail',
      message: 'Il nuovo indirizzo email deve essere diverso da quello attuale.',
    });
  }

  if (!currentPassword || typeof currentPassword !== 'string' || currentPassword.trim().length === 0) {
    errors.push({
      field: 'currentPassword',
      message: 'La password attuale è obbligatoria per richiedere la modifica dell’indirizzo email.',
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

function validateConfirmEmailChangePayload(payload = {}) {
  if (!payload || typeof payload !== 'object') {
    return {
      valid: false,
      errorCode: 'INVALID_TOKEN',
      message: 'Il token di verifica è non valido o è già stato utilizzato.',
    };
  }

  const { token } = payload;

  if (!token || typeof token !== 'string' || !/^[a-fA-F0-9]{64}$/.test(token)) {
    return {
      valid: false,
      errorCode: 'INVALID_TOKEN',
      message: 'Il token di verifica è non valido o è già stato utilizzato.',
    };
  }

  return { valid: true };
}

function validateDeleteAccountPayload(payload = {}, authProvider = 'local') {
  if (!payload || typeof payload !== 'object') {
    return {
      valid: false,
      errorCode: 'VALIDATION_ERROR',
      errors: [{ field: 'body', message: 'Il payload deve essere un oggetto valido.' }],
    };
  }

  const errors = [];

  if (authProvider === 'local') {
    const { currentPassword } = payload;
    if (!currentPassword || typeof currentPassword !== 'string' || currentPassword.trim().length === 0) {
      errors.push({
        field: 'currentPassword',
        message: 'La password attuale è obbligatoria per eliminare l’account.',
      });
    }
  } else if (authProvider === 'google') {
    const { confirmationText } = payload;
    if (confirmationText !== 'ELIMINA') {
      errors.push({
        field: 'confirmationText',
        message: 'È richiesta la conferma testuale esplicita "ELIMINA".',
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
  validateUpdateProfilePayload,
  validateEmailChangeRequestPayload,
  validateConfirmEmailChangePayload,
  validateDeleteAccountPayload,
};
