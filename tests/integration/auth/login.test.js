const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const { hashPassword } = require('../../../src/services/passwordService');

describe('Integrazione: POST /api/auth/login', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T05 - Login cittadino attivo (AC-US02-01 / Scenario 1)', () => {
    test('risponde 200 OK, imposta cookie auth_token HTTP-only, restituisce safe DTO e azzera failed_login_attempts', async () => {
      const plainPassword = 'Sicura1234#Password';
      const passwordHash = await hashPassword(plainPassword);

      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, failed_login_attempts)
         VALUES ('laurab', 'laura.bianchi@example.com', $1, 'citizen', 'active', 'local', 2)`,
        [passwordHash]
      );

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'laura.bianchi@example.com',
          password: plainPassword,
        })
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.any(String),
        data: {
          user: {
            id: expect.any(String),
            nickname: 'laurab',
            email: 'laura.bianchi@example.com',
            role: 'citizen',
          },
          mustChangePassword: false,
        },
      });

      // Verifica header Set-Cookie
      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const authCookie = cookies.find((c) => c.startsWith('auth_token='));
      expect(authCookie).toBeDefined();
      expect(authCookie).toContain('HttpOnly');
      expect(authCookie).toMatch(/SameSite=Strict/i);
      expect(authCookie).toContain('Path=/');

      // Verifica DB: last_login_at aggiornato e failed_login_attempts azzerato
      const userRes = await query('SELECT * FROM users WHERE email = $1', ['laura.bianchi@example.com']);
      const user = userRes.rows[0];
      expect(user.last_login_at).not.toBeNull();
      expect(user.failed_login_attempts).toBe(0);
    });
  });

  describe('T06 - Blocco account non verificato (AC-US02-02 / Scenario 2)', () => {
    test('risponde 403 ACCOUNT_NOT_VERIFIED per utente pending_verification e non emette cookie', async () => {
      const plainPassword = 'Sicura1234#Password';
      const passwordHash = await hashPassword(plainPassword);

      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider)
         VALUES ('marco_v', 'marco.verdi@example.com', $1, 'citizen', 'pending_verification', 'local')`,
        [passwordHash]
      );

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'marco.verdi@example.com',
          password: plainPassword,
        })
        .expect(403);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'ACCOUNT_NOT_VERIFIED',
          message: expect.stringMatching(/non .* ancora stato verificato/i),
        }),
      });

      const cookies = response.headers['set-cookie'] || [];
      expect(cookies.find((c) => c.startsWith('auth_token='))).toBeUndefined();
    });
  });

  describe('T07 - Credenziali errate e anti-enumerazione (AC-US02-03 / Scenario 3)', () => {
    test('risponde 401 INVALID_CREDENTIALS con medesimo messaggio sia per email inesistente sia per password errata', async () => {
      const plainPassword = 'Sicura1234#Password';
      const passwordHash = await hashPassword(plainPassword);

      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, failed_login_attempts)
         VALUES ('esistente', 'esistente@example.com', $1, 'citizen', 'active', 'local', 0)`,
        [passwordHash]
      );

      // 1. Password errata per email esistente
      const resWrongPass = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'esistente@example.com',
          password: 'PasswordSbagliata1!',
        })
        .expect(401);

      // 2. Email inesistente
      const resNonExistent = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'inesistente@example.com',
          password: 'PasswordQualsiasi1!',
        })
        .expect(401);

      // Entrambi devono avere codice e messaggio identici
      expect(resWrongPass.body).toEqual({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Email o password non corretti.',
        },
      });

      expect(resNonExistent.body).toEqual({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Email o password non corretti.',
        },
      });

      // L'utente esistente ha failed_login_attempts incrementato di 1
      const userRes = await query('SELECT failed_login_attempts FROM users WHERE email = $1', ['esistente@example.com']);
      expect(userRes.rows[0].failed_login_attempts).toBe(1);
    });
  });

  describe('T08 - Primo accesso Operatore Comunale (AC-US02-04 / Scenario 4)', () => {
    test('risponde 200 OK con mustChangePassword: true ed emette cookie auth_token con scope provvisorio password_change a 30m', async () => {
      const tempPassword = 'TempPassword123!';
      const passwordHash = await hashPassword(tempPassword);

      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, must_change_password)
         VALUES ('operatore_tn', 'operatore@comune.trento.it', $1, 'operator', 'active', 'local', true)`,
        [passwordHash]
      );

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'operatore@comune.trento.it',
          password: tempPassword,
        })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.stringMatching(/primo accesso|aggiornare la password/i),
        data: {
          user: {
            id: expect.any(String),
            nickname: 'operatore_tn',
            email: 'operatore@comune.trento.it',
            role: 'operator',
          },
          mustChangePassword: true,
        },
      });

      // Cookie emesso con scadenza ridotta (Max-Age=1800)
      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const authCookie = cookies.find((c) => c.startsWith('auth_token='));
      expect(authCookie).toBeDefined();
      expect(authCookie).toContain('Max-Age=1800');
    });
  });
});
