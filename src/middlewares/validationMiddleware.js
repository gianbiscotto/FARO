const {
  validateRegisterPayload,
  validateVerifyEmailPayload,
  validateResendPayload,
  validateLoginPayload,
  validateChangePasswordPayload,
} = require('../validators/authValidators');

function validateRegisterBody(req, res, next) {
  const result = validateRegisterPayload(req.body);
  if (!result.valid) {
    return res.status(400).json({
      success: false,
      error: {
        code: result.errorCode,
        message: 'Dati di registrazione non validi',
        details: result.errors,
      },
    });
  }
  next();
}

function validateVerifyEmailBody(req, res, next) {
  const result = validateVerifyEmailPayload(req.body);
  if (!result.valid) {
    return res.status(400).json({
      success: false,
      error: {
        code: result.errorCode,
        message: 'Il token di verifica non è valido o è già stato utilizzato.',
      },
    });
  }
  next();
}

function validateResendBody(req, res, next) {
  const result = validateResendPayload(req.body);
  if (!result.valid) {
    return res.status(400).json({
      success: false,
      error: {
        code: result.errorCode,
        message: 'Formato email non valido',
        details: result.errors,
      },
    });
  }
  next();
}

function validateLoginBody(req, res, next) {
  const result = validateLoginPayload(req.body);
  if (!result.valid) {
    return res.status(400).json({
      success: false,
      error: {
        code: result.errorCode,
        message: 'Dati di accesso non validi',
        details: result.errors,
      },
    });
  }
  next();
}

function validateChangePasswordBody(req, res, next) {
  const result = validateChangePasswordPayload(req.body);
  if (!result.valid) {
    return res.status(400).json({
      success: false,
      error: {
        code: result.errorCode,
        message: 'Dati per il cambio password non validi',
        details: result.errors,
      },
    });
  }
  next();
}

module.exports = {
  validateRegisterBody,
  validateVerifyEmailBody,
  validateResendBody,
  validateLoginBody,
  validateChangePasswordBody,
};
