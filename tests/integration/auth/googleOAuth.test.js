const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const googleAuthService = require('../../../src/services/googleAuthService');
const { generateVerificationToken, hashToken } = require('../../../src/services/tokenService');

describe('Integrazione: Google OAuth2 Flow (/api/auth/google & /api/auth/google/callback)', () => {
  beforeEach(async () => {
    await cleanDb();
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T11 - Redirect Google OAuth2 (AC-US01-06)', () => {
    test('risponde 302 con URL Google Authorization, parametri richiesti e cookie state CSRF', async () => {
      const response = await request(app)
        .get('/api/auth/google')
        .expect(302);

      const location = response.headers.location;
      expect(location).toContain('https://accounts.google.com/o/oauth2/v2/auth');
      expect(location).toContain('response_type=code');
      expect(location).toContain('scope=openid');
      expect(location).toContain('state=');

      // Verifica impostazione cookie temporaneo state anti-CSRF
      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const stateCookie = cookies.find((c) => c.startsWith('oauth_state='));
      expect(stateCookie).toBeDefined();
      expect(stateCookie).toContain('HttpOnly');
    });
  });

  describe('T12 - Registrazione rapida Google (AC-US01-06 / Scenario 7)', () => {
    test('crea nuovo citizen active con google_id, imposta auth_token cookie e reindirizza 302', async () => {
      const mockGoogleProfile = {
        sub: 'google-10928374',
        email: 'giulia.verdi@gmail.com',
        name: 'Giulia Verdi',
        email_verified: true,
      };

      jest.spyOn(googleAuthService, 'exchangeCodeForProfile').mockResolvedValue(mockGoogleProfile);

      const stateVal = 'valid-csrf-token-12345';

      const response = await request(app)
        .get(`/api/auth/google/callback?code=mock_code&state=${stateVal}`)
        .set('Cookie', [`oauth_state=${stateVal}`])
        .expect(302);

      // Reindirizza al frontend
      expect(response.headers.location).toMatch(/\/app|\/map|\/dashboard/i);

      // Cookie di sessione auth_token HTTP-only presente
      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const authCookie = cookies.find((c) => c.startsWith('auth_token='));
      expect(authCookie).toBeDefined();
      expect(authCookie).toContain('HttpOnly');
      expect(authCookie).toMatch(/SameSite=Strict/i);

      // Verifica record a database
      const userRes = await query('SELECT * FROM users WHERE email = $1', ['giulia.verdi@gmail.com']);
      expect(userRes.rows.length).toBe(1);
      const user = userRes.rows[0];
      expect(user.role).toBe('citizen');
      expect(user.status).toBe('active');
      expect(user.auth_provider).toBe('google');
      expect(user.google_id).toBe('google-10928374');
      expect(user.password_hash).toBeNull();
      expect(user.nickname).toMatch(/giulia[_-]verdi/i);
    });

    test('rifiuta callback con state CSRF non corrispondente', async () => {
      const response = await request(app)
        .get('/api/auth/google/callback?code=mock_code&state=forged_state')
        .set('Cookie', ['oauth_state=legit_state'])
        .expect(302);

      // Reindirizza a pagina login con errore oauth
      expect(response.headers.location).toContain('error=csrf_state_mismatch');
      const userRes = await query('SELECT * FROM users');
      expect(userRes.rows.length).toBe(0);
    });
  });

  describe('T13 - Riconciliazione account locale/Google (AC-US01-07 / Scenari 8 e 8b)', () => {
    test('Scenario 8: collega google_id ad account locale active mantenendo auth_provider=local', async () => {
      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider)
         VALUES ('giulia_v', 'giulia.verdi@gmail.com', '$2b$12$existinghashlocal1234567890123', 'citizen', 'active', 'local')`
      );

      const mockGoogleProfile = {
        sub: 'google-existing-user',
        email: 'giulia.verdi@gmail.com',
        name: 'Giulia Verdi',
        email_verified: true,
      };
      jest.spyOn(googleAuthService, 'exchangeCodeForProfile').mockResolvedValue(mockGoogleProfile);

      const stateVal = 'csrf-state-8';
      const response = await request(app)
        .get(`/api/auth/google/callback?code=mock_code&state=${stateVal}`)
        .set('Cookie', [`oauth_state=${stateVal}`])
        .expect(302);

      // Cookie di sessione emesso
      const cookies = response.headers['set-cookie'];
      const authCookie = cookies.find((c) => c.startsWith('auth_token='));
      expect(authCookie).toBeDefined();

      // Verifica DB: google_id associato, password_hash preservato, auth_provider rimane local
      const userRes = await query('SELECT * FROM users WHERE email = $1', ['giulia.verdi@gmail.com']);
      expect(userRes.rows.length).toBe(1);
      const user = userRes.rows[0];
      expect(user.google_id).toBe('google-existing-user');
      expect(user.auth_provider).toBe('local');
      expect(user.password_hash).not.toBeNull();
      expect(user.status).toBe('active');
    });

    test('Scenario 8b (anti pre-hijacking): promuove pending ad active, azzera password_hash e invalida token pendenti', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider)
         VALUES ('vittima', 'vittima@example.com', '$2b$12$attackerpasswordhash1234567890', 'citizen', 'pending_verification', 'local')
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const tokenHash = hashToken(generateVerificationToken());
      await query(
        `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '24 hours')`,
        [userId, tokenHash]
      );

      const mockGoogleProfile = {
        sub: 'google-victim-id',
        email: 'vittima@example.com',
        name: 'Vittima Legittima',
        email_verified: true,
      };
      jest.spyOn(googleAuthService, 'exchangeCodeForProfile').mockResolvedValue(mockGoogleProfile);

      const stateVal = 'csrf-state-8b';
      const response = await request(app)
        .get(`/api/auth/google/callback?code=mock_code&state=${stateVal}`)
        .set('Cookie', [`oauth_state=${stateVal}`])
        .expect(302);

      // Sessione emessa
      const cookies = response.headers['set-cookie'];
      expect(cookies.find((c) => c.startsWith('auth_token='))).toBeDefined();

      // Verifica DB: status active, auth_provider='google', password_hash azzerato
      const updatedUser = (await query('SELECT * FROM users WHERE id = $1', [userId])).rows[0];
      expect(updatedUser.status).toBe('active');
      expect(updatedUser.auth_provider).toBe('google');
      expect(updatedUser.password_hash).toBeNull();
      expect(updatedUser.google_id).toBe('google-victim-id');

      // Token pendenti invalidati
      const tokens = await query('SELECT * FROM email_verification_tokens WHERE user_id = $1 AND consumed_at IS NULL', [userId]);
      expect(tokens.rows.length).toBe(0);
    });

    test('Rifiuta collegamento se utente ha ruolo operator (operator_sso_not_allowed)', async () => {
      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider)
         VALUES ('operatore1', 'operatore@comune.trento.it', '$2b$12$operatorhash123456789012345', 'operator', 'active', 'local')`
      );

      const mockGoogleProfile = {
        sub: 'google-operator-id',
        email: 'operatore@comune.trento.it',
        name: 'Operatore Mario',
        email_verified: true,
      };
      jest.spyOn(googleAuthService, 'exchangeCodeForProfile').mockResolvedValue(mockGoogleProfile);

      const stateVal = 'csrf-state-op';
      const response = await request(app)
        .get(`/api/auth/google/callback?code=mock_code&state=${stateVal}`)
        .set('Cookie', [`oauth_state=${stateVal}`])
        .expect(302);

      expect(response.headers.location).toContain('error=operator_sso_not_allowed');

      // Nessun cookie auth_token emesso
      const cookies = response.headers['set-cookie'] || [];
      expect(cookies.find((c) => c.startsWith('auth_token='))).toBeUndefined();
    });
  });
});
