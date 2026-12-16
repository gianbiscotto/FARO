const {
  validateUpdateProfilePayload,
  validateEmailChangeRequestPayload,
  validateConfirmEmailChangePayload,
  validateDeleteAccountPayload,
} = require('../validators/profileValidators');

function validateUpdateProfileBody(req, res, next) {
  const result = validateUpdateProfilePayload(req.body);
  if (!result.valid) {
    return res.status(400).json({
      success: false,
      error: {
        code: result.errorCode,
        message: 'Dati di aggiornamento profilo non validi.',
        details: result.errors,
      },
    });
  }
  next();
}

function validateRequestEmailChangeBody(req, res, next) {
  const currentEmail = req.user?.email || '';
  const result = validateEmailChangeRequestPayload(req.body, currentEmail);
  if (!result.valid) {
    return res.status(400).json({
      success: false,
      error: {
        code: result.errorCode,
        message: 'Dati di richiesta cambio email non validi.',
        details: result.errors,
      },
    });
  }
  next();
}

function validateConfirmEmailChangeBody(req, res, next) {
  const result = validateConfirmEmailChangePayload(req.body);
  if (!result.valid) {
    return res.status(400).json({
      success: false,
      error: {
        code: result.errorCode,
        message: result.message || 'Il token di verifica è non valido o è già stato utilizzato.',
      },
    });
  }
  next();
}

function validateDeleteAccountBody(req, res, next) {
  const authProvider = req.user?.authProvider || req.user?.auth_provider || 'local';
  const result = validateDeleteAccountPayload(req.body, authProvider);
  if (!result.valid) {
    return res.status(400).json({
      success: false,
      error: {
        code: result.errorCode,
        message: 'Dati di conferma eliminazione mancanti o non corretti.',
        details: result.errors,
      },
    });
  }
  next();
}

module.exports = {
  validateUpdateProfileBody,
  validateRequestEmailChangeBody,
  validateConfirmEmailChangeBody,
  validateDeleteAccountBody,
};
