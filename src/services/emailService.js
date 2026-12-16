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

/**
 * Invia email di conferma per la modifica dell'indirizzo email con template multilingua (IT, EN, DE).
 * @param {string} toEmail - Nuovo indirizzo email destinatario
 * @param {string} token - Token crittografico monouso
 * @param {'it'|'en'|'de'} [language='it'] - Lingua preferita dell'utente
 * @returns {Promise<{ success: boolean, messageId?: string }>}
 */
async function sendEmailChangeConfirmation(toEmail, token, language = 'it') {
  const confirmUrl = `${env.FRONTEND_URL}/profile/confirm-email?token=${token}`;

  const templates = {
    it: {
      subject: 'Conferma il cambio del tuo indirizzo email - Faro',
      text: `Hai richiesto di aggiornare il tuo indirizzo email su Faro. Clicca sul seguente link per confermare la modifica: ${confirmUrl}\nIl link scadrà tra 24 ore.\nSe non hai richiesto tu questa modifica, puoi ignorare questo messaggio.`,
      html: `
        <h2>Conferma cambio indirizzo email</h2>
        <p>Hai richiesto di aggiornare il tuo indirizzo email su Faro con questa casella di posta.</p>
        <p><a href="${confirmUrl}">Clicca qui per confermare il nuovo indirizzo email</a></p>
        <p>Il link ha una validità di 24 ore. Se non hai richiesto questa modifica, puoi ignorare questo messaggio.</p>
      `,
    },
    en: {
      subject: 'Confirm your email address change - Faro',
      text: `You requested to update your email address on Faro. Click the following link to confirm the change: ${confirmUrl}\nThe link will expire in 24 hours.\nIf you did not request this change, you can safely ignore this email.`,
      html: `
        <h2>Confirm email address change</h2>
        <p>You requested to update your email address on Faro with this mailbox.</p>
        <p><a href="${confirmUrl}">Click here to confirm your new email address</a></p>
        <p>This link is valid for 24 hours. If you did not request this change, please ignore this email.</p>
      `,
    },
    de: {
      subject: 'Bestätigung der E-Mail-Adressänderung - Faro',
      text: `Sie haben die Änderung Ihrer E-Mail-Adresse bei Faro beantragt. Klicken Sie auf den folgenden Link, um die Änderung zu bestätigen: ${confirmUrl}\nDer Link ist 24 Stunden gültig.\nFalls Sie diese Änderung nicht angefordert haben, können Sie diese Nachricht ignorieren.`,
      html: `
        <h2>E-Mail-Adresse bestätigen</h2>
        <p>Sie haben beantragt, Ihre E-Mail-Adresse bei Faro auf dieses Postfach zu ändern.</p>
        <p><a href="${confirmUrl}">Hier klicken, um die neue E-Mail-Adresse zu bestätigen</a></p>
        <p>Dieser Link ist 24 Stunden lang gültig. Falls Sie dies nicht veranlasst haben, ignorieren Sie bitte diese Nachricht.</p>
      `,
    },
  };

  const template = templates[language] || templates.it;

  const mailOptions = {
    from: env.SMTP_FROM,
    to: toEmail,
    subject: template.subject,
    text: template.text,
    html: template.html,
  };

  if (process.env.NODE_ENV === 'test' || !env.SMTP_USER) {
    sentEmails.push({
      to: toEmail,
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
  sendEmailChangeConfirmation,
  getEmailTransporter,
  getSentEmails,
  clearSentEmails,
};
