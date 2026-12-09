function requireRole(...allowedRoles) {
  return (req, res, next) => next();
}

module.exports = {
  requireRole,
};
