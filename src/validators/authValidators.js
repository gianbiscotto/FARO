function validateRegisterPayload() {
  return { valid: false, errorCode: 'NOT_IMPLEMENTED' };
}

function validateVerifyEmailPayload() {
  return { valid: false, errorCode: 'NOT_IMPLEMENTED' };
}

function validateResendPayload() {
  return { valid: false, errorCode: 'NOT_IMPLEMENTED' };
}

module.exports = {
  validateRegisterPayload,
  validateVerifyEmailPayload,
  validateResendPayload,
};
