const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const jwtService = require('../../../src/services/jwtService');

describe('Integrazione: POST /api/auth/logout', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T13 - Logout e invalidazione sessione (AC-US02-08 / Scenario 10)', () => {
    test('cancella cookie auth_token, incrementa token_version a DB e invalida richieste successive con vecchio token', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', '$2b$12$dummyhashdummyhashdummyhash123', 'citizen', 'active', 'local', 1)
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const token = jwtService.generateAuthToken({
        userId,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', [`auth_token=${token}`])
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.stringMatching(/disconnessione|logout|successo/i),
      });

      // Cookie di sessione cancellato dal browser
      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const authCookie = cookies.find((c) => c.startsWith('auth_token='));
      expect(authCookie).toBeDefined();
      // Deve avere Max-Age=0 o Expires passato
      expect(authCookie).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i);

      // token_version incrementato su database
      const updatedUserRes = await query('SELECT token_version FROM users WHERE id = $1', [userId]);
      expect(updatedUserRes.rows[0].token_version).toBe(2);

      // Una successiva chiamata a GET /api/auth/me con il vecchio JWT fallisce con 401
      const meResponse = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`auth_token=${token}`])
        .expect(401);

      expect(meResponse.body.error.code).toBe('UNAUTHORIZED');
    });

    test('restituisce 200 OK e cancella cookie anche se invocato da client non autenticato', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .expect(200);

      expect(response.body.success).toBe(true);
      const cookies = response.headers['set-cookie'] || [];
      const authCookie = cookies.find((c) => c.startsWith('auth_token='));
      expect(authCookie).toBeDefined();
    });
  });
});
