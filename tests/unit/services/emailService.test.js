const {
  sendVerificationEmail,
  getEmailTransporter,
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
