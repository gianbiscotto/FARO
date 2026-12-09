async function authenticateMiddleware(req, res, next) {
  return next();
}

module.exports = authenticateMiddleware;
