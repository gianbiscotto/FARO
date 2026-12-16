/**
 * Middleware centralizzato per la gestione degli errori Express.
 * Formatta ogni errore secondo la struttura uniforme:
 * { success: false, error: { code, message, details } }
 */
function errorHandlerMiddleware(err, req, res, _next) {
  // Gestione errori di violazione vincolo unicità PostgreSQL (SQLSTATE 23505)
  if (err.code === '23505') {
    return res.status(409).json({
      success: false,
      error: {
        code: 'RESOURCE_ALREADY_EXISTS',
        message: "L'indirizzo email o il nickname specificato è già registrato.",
      },
    });
  }

  const statusCode = err.statusCode || (typeof err.status === 'number' ? err.status : 500);
  const errorCode = err.code || (statusCode === 400 ? 'VALIDATION_ERROR' : 'INTERNAL_SERVER_ERROR');
  const message = err.message || 'Si è verificato un errore interno del server.';

  const errorPayload = {
    code: errorCode,
    message,
  };

  if (err.details) {
    errorPayload.details = err.details;
  }

  res.status(statusCode).json({
    success: false,
    error: errorPayload,
  });
}

module.exports = errorHandlerMiddleware;
