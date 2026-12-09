const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb } = require('../../helpers/testDb');

describe('Integrazione: Rate Limiting su POST /api/auth/login (AC-US02-09, RNF13)', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T14 - Protezione brute-force rate limiting (Scenario 11)', () => {
    test('blocca il 6° tentativo di login consecutivo fallito con 429 RATE_LIMIT_EXCEEDED', async () => {
      const payload = {
        email: 'vittima.bruteforce@example.com',
        password: 'PasswordSbagliata1!',
      };

      // 5 tentativi consecutivi falliti consentiti
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/auth/login')
          .send(payload);
      }

      // Il 6° tentativo deve essere bloccato dal rate limiter
      const blockedRes = await request(app)
        .post('/api/auth/login')
        .send(payload)
        .expect(429);

      expect(blockedRes.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'RATE_LIMIT_EXCEEDED',
          message: expect.stringMatching(/troppi tentativi/i),
        }),
      });
    });
  });
});
