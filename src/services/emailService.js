let sentEmails = [];

async function sendVerificationEmail() {
  throw new Error('Not implemented: sendVerificationEmail');
}

function getEmailTransporter() {
  return null;
}

function getSentEmails() {
  return sentEmails;
}

function clearSentEmails() {
  sentEmails = [];
}

module.exports = {
  sendVerificationEmail,
  getEmailTransporter,
  getSentEmails,
  clearSentEmails,
};
