const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const { clearSentEmails, getSentEmails } = require('../../../src/services/emailService');

describe('Integrazione: POST /api/auth/register', () => {
  beforeEach(async () => {
    await cleanDb();
    clearSentEmails();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T05 - Registrazione valida (AC-US01-01 / Scenario 1)', () => {
    test('crea utente pending_verification, genera token a 24h, invia email e risponde 201', async () => {
      const payload = {
        nickname: 'laurab',
        email: 'laura.bianchi@example.com',
        password: 'Sicura1234#Password',
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(payload)
        .expect('Content-Type', /json/)
        .expect(201);

      expect(response.body).toEqual(
        expect.objectContaining({
          success: true,
          message: expect.stringMatching(/successo|verific/i),
          data: expect.objectContaining({
            id: expect.any(String),
            email: 'laura.bianchi@example.com',
            status: 'pending_verification',
          }),
        })
      );

      // Verifica su tabella users
      const userRes = await query('SELECT * FROM users WHERE email = $1', ['laura.bianchi@example.com']);
      expect(userRes.rows.length).toBe(1);
      const user = userRes.rows[0];
      expect(user.role).toBe('citizen');
      expect(user.status).toBe('pending_verification');
      expect(user.auth_provider).toBe('local');
      expect(user.nickname).toBe('laurab');
      expect(user.password_hash).not.toBe(payload.password);
      expect(user.password_hash).toMatch(/^\$2[aby]\$\d\d\$/);

      // Verifica token di verifica su database
      const tokenRes = await query('SELECT * FROM email_verification_tokens WHERE user_id = $1', [user.id]);
      expect(tokenRes.rows.length).toBe(1);
      const tokenRecord = tokenRes.rows[0];
      expect(tokenRecord.token_hash).toHaveLength(64);
      expect(tokenRecord.consumed_at).toBeNull();

      // Scadenza a +24 ore (tolleranza 5 minuti)
      const expiresAt = new Date(tokenRecord.expires_at).getTime();
      const nowPlus24h = Date.now() + 24 * 60 * 60 * 1000;
      expect(Math.abs(expiresAt - nowPlus24h)).toBeLessThan(5 * 60 * 1000);

      // Verifica invio email
      const sent = getSentEmails();
      expect(sent.length).toBe(1);
      expect(sent[0].to).toBe(payload.email);
    });
  });

  describe('T06 - Registrazione con payload non valido (AC-US01-02 / Scenario 2)', () => {
    test('rigetta password debole con 400 VALIDATION_ERROR e non salva dati', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          nickname: 'valido',
          email: 'valido@example.com',
          password: '12345',
        })
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR',
          message: expect.any(String),
          details: expect.arrayContaining([
            expect.objectContaining({ field: 'password' }),
          ]),
        }),
      });

      const userRes = await query('SELECT * FROM users WHERE email = $1', ['valido@example.com']);
      expect(userRes.rows.length).toBe(0);
      expect(getSentEmails().length).toBe(0);
    });

    test('rigetta nickname non valido con 400 VALIDATION_ERROR', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          nickname: '!invalid#name',
          email: 'valido2@example.com',
          password: 'Password123!',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      const userRes = await query('SELECT * FROM users WHERE email = $1', ['valido2@example.com']);
      expect(userRes.rows.length).toBe(0);
    });
  });

  describe('T07 - Email o nickname duplicato (AC-US01-03 / Scenario 3)', () => {
    beforeEach(async () => {
      // Inserimento utente di base
      await request(app)
        .post('/api/auth/register')
        .send({
          nickname: 'mario_r',
          email: 'mario.rossi@example.com',
          password: 'Password123!',
        })
        .expect(201);
    });

    test('restituisce 409 RESOURCE_ALREADY_EXISTS se email già registrata (case-insensitive)', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          nickname: 'altro_nick',
          email: 'MARIO.ROSSI@EXAMPLE.COM',
          password: 'Password123!',
        })
        .expect(409);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'RESOURCE_ALREADY_EXISTS',
          message: expect.any(String),
        }),
      });
    });

    test('restituisce 409 RESOURCE_ALREADY_EXISTS se nickname già registrato (case-insensitive)', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          nickname: 'MARIO_R',
          email: 'nuova.email@example.com',
          password: 'Password123!',
        })
        .expect(409);

      expect(response.body.error.code).toBe('RESOURCE_ALREADY_EXISTS');
    });
  });
});
