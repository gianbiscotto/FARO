const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb } = require('../../helpers/testDb');

describe('Integrazione: Rate Limiting su endpoint di registrazione e reinoltro (AC-US01-01, RNF13)', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T14 - Protezione da abusi e Rate Limiting (Scenario 9)', () => {
    test('blocca la 6a richiesta a POST /api/auth/register con 429 RATE_LIMIT_EXCEEDED', async () => {
      const payload = {
        nickname: 'rate_test',
        email: 'rate.limit@example.com',
        password: 'Password123!',
      };

      // Effettua 5 richieste (fino al limite consentito)
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/auth/register')
          .send({ ...payload, nickname: `nick_${i}`, email: `user_${i}@example.com` });
      }

      // La 6a richiesta deve essere bloccata con 429
      const blockedRes = await request(app)
        .post('/api/auth/register')
        .send({ ...payload, nickname: 'nick_6', email: 'user_6@example.com' })
        .expect(429);

      expect(blockedRes.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'RATE_LIMIT_EXCEEDED',
          message: expect.stringMatching(/troppi tentativi/i),
        }),
      });
    });

    test('blocca la 4a richiesta a POST /api/auth/resend-verification con 429 RATE_LIMIT_EXCEEDED', async () => {
      const email = 'spam.resend@example.com';

      for (let i = 0; i < 3; i++) {
        await request(app)
          .post('/api/auth/resend-verification')
          .send({ email });
      }

      // La 4a richiesta viene bloccata dal rate limiter
      const blockedRes = await request(app)
        .post('/api/auth/resend-verification')
        .send({ email })
        .expect(429);

      expect(blockedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });
});
