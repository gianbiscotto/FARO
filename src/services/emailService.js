const nodemailer = require('nodemailer');
const env = require('../config/env');

let sentEmails = [];

let transporter = null;

function getEmailTransporter() {
  if (process.env.NODE_ENV === 'test') {
    return null;
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      } : undefined,
    });
  }
  return transporter;
}

/**
 * Invia email di verifica con link frontend.
 * In ambiente di test salva il messaggio nel buffer sentEmails.
 * @param {string} to Indirizzo email destinatario
 * @param {string} token Token di verifica in chiaro
 * @returns {Promise<{ success: boolean, messageId?: string }>}
 */
async function sendVerificationEmail(to, token) {
  const verifyUrl = `${env.FRONTEND_URL}/auth/verify?token=${token}`;

  const mailOptions = {
    from: env.SMTP_FROM,
    to,
    subject: 'Verifica il tuo account Faro',
    text: `Benvenuto su Faro! Clicca sul seguente link per verificare il tuo indirizzo email: ${verifyUrl}`,
    html: `
      <h2>Benvenuto su Faro</h2>
      <p>Grazie per esserti registrato. Per completare la creazione del tuo account, conferma il tuo indirizzo email:</p>
      <p><a href="${verifyUrl}">Conferma il tuo indirizzo email</a></p>
      <p>Se non hai richiesto tu questa registrazione, puoi ignorare questo messaggio.</p>
    `,
  };

  // Se siamo in test o mock, catturiamo il messaggio nel buffer in memoria
  if (process.env.NODE_ENV === 'test' || !env.SMTP_USER) {
    sentEmails.push({
      to,
      subject: mailOptions.subject,
      text: mailOptions.text,
      html: mailOptions.html,
      date: new Date(),
    });
    return { success: true, messageId: `mock-${Date.now()}` };
  }

  const activeTransporter = getEmailTransporter();
  const info = await activeTransporter.sendMail(mailOptions);
  return { success: true, messageId: info.messageId };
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
