const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const passwordService = require('../../../src/services/passwordService');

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
    test('i login riusciti non vengono conteggiati: 6 accessi corretti consecutivi rispondono tutti 200', async () => {
      const hash = await passwordService.hashPassword('Sicura1234#Password');
      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider)
         VALUES ('laura_b', 'laura.bianchi@example.com', $1, 'citizen', 'active', 'local')`,
        [hash]
      );

      for (let i = 0; i < 6; i++) {
        await request(app)
          .post('/api/auth/login')
          .send({ email: 'laura.bianchi@example.com', password: 'Sicura1234#Password' })
          .expect(200);
      }
    });

    test('il blocco vale per la coppia IP + email: un\'altra email dallo stesso IP non è bloccata', async () => {
      const payload = { email: 'vittima.bruteforce@example.com', password: 'PasswordSbagliata1!' };
      for (let i = 0; i < 5; i++) {
        await request(app).post('/api/auth/login').send(payload);
      }
      await request(app).post('/api/auth/login').send(payload).expect(429);

      await request(app)
        .post('/api/auth/login')
        .send({ email: 'altro.utente@example.com', password: 'PasswordSbagliata1!' })
        .expect(401);
    });
  });
});
