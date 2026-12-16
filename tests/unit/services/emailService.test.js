const {
  sendVerificationEmail,
  sendEmailChangeConfirmation,
  getSentEmails,
  clearSentEmails,
} = require('../../../src/services/emailService');

describe('T04 - Invio email di verifica con link frontend (AC-US01-01, AC-US01-05)', () => {
  beforeEach(() => {
    clearSentEmails();
  });

  test('compone e invia email contenente il link di verifica con il token', async () => {
    const to = 'test.cittadino@example.com';
    const token = '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';

    const result = await sendVerificationEmail(to, token);
    expect(result.success).toBe(true);

    const sentEmails = getSentEmails();
    expect(sentEmails.length).toBe(1);

    const email = sentEmails[0];
    expect(email.to).toBe(to);
    expect(email.subject).toMatch(/verifi|conferma/i);
    expect(email.html || email.text).toContain(`/auth/verify?token=${token}`);
  });

  test('consente l’ispezione e il reset dei messaggi inviati durante i test', async () => {
    await sendVerificationEmail('user1@example.com', 'token1');
    await sendVerificationEmail('user2@example.com', 'token2');

    expect(getSentEmails().length).toBe(2);
    clearSentEmails();
    expect(getSentEmails().length).toBe(0);
  });
});

describe('T04 (US-03) - Email di conferma cambio indirizzo (AC-US03-04)', () => {
  beforeEach(() => {
    clearSentEmails();
  });

  test('compone e invia email alla nuova casella contenente il link di attivazione /profile/confirm-email?token=', async () => {
    const newEmail = 'nuova.email@example.com';
    const token = 'fedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321';

    const result = await sendEmailChangeConfirmation(newEmail, token, 'it');
    expect(result.success).toBe(true);

    const sentEmails = getSentEmails();
    expect(sentEmails.length).toBe(1);

    const email = sentEmails[0];
    expect(email.to).toBe(newEmail);
    expect(email.subject).toMatch(/conferma|cambio email|email change/i);
    expect(email.html || email.text).toContain(`/profile/confirm-email?token=${token}`);
  });

  test('supporta la localizzazione del messaggio in base alla lingua preferita (it, en, de)', async () => {
    const token = 'testtoken123';
    await sendEmailChangeConfirmation('it@example.com', token, 'it');
    await sendEmailChangeConfirmation('en@example.com', token, 'en');
    await sendEmailChangeConfirmation('de@example.com', token, 'de');

    const sent = getSentEmails();
    expect(sent.length).toBe(3);
    expect(sent[0].subject).toMatch(/conferma/i);
    expect(sent[1].subject).toMatch(/confirm/i);
    expect(sent[2].subject).toMatch(/bestätig/i);
  });
});
