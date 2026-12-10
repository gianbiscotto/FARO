const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const googleAuthService = require('../../../src/services/googleAuthService');

describe('Integrazione: Google OAuth2 Login & Ruoli (/api/auth/google/callback)', () => {
  beforeEach(async () => {
    await cleanDb();
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T10 - Login Google cittadino e blocco operatore (AC-US02-06 / Scenari 6 e 7)', () => {
    test('Scenario 6: cittadino attivo esistente effettua login via Google, riceve cookie auth_token e redirect 302', async () => {
      await query(
        `INSERT INTO users (nickname, email, role, status, auth_provider, google_id)
         VALUES ('mario_rossi', 'mario.rossi@gmail.com', 'citizen', 'active', 'google', 'google-998877')`
      );

      const mockGoogleProfile = {
        sub: 'google-998877',
        email: 'mario.rossi@gmail.com',
        name: 'Mario Rossi',
        email_verified: true,
      };

      jest.spyOn(googleAuthService, 'exchangeCodeForProfile').mockResolvedValue(mockGoogleProfile);

      const stateVal = 'valid-csrf-state-login';

      const response = await request(app)
        .get(`/api/auth/google/callback?code=mock_code&state=${stateVal}`)
        .set('Cookie', [`oauth_state=${stateVal}`])
        .expect(302);

      // Reindirizza a /app/map o landing
      expect(response.headers.location).toMatch(/\/app|\/map|\/dashboard/i);

      // Cookie di sessione auth_token presente
      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const authCookie = cookies.find((c) => c.startsWith('auth_token='));
      expect(authCookie).toBeDefined();
      expect(authCookie).toContain('HttpOnly');
      expect(authCookie).toMatch(/SameSite=Strict/i);
    });

    test('Scenario 7: account con ruolo operator viene bloccato e reindirizzato a login con errore operator_sso_not_allowed', async () => {
      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider)
         VALUES ('operatore_tn', 'operatore@comune.trento.it', '$2b$12$operatorhash123456789012345', 'operator', 'active', 'local')`
      );

      const mockGoogleProfile = {
        sub: 'google-operator-attempt',
        email: 'operatore@comune.trento.it',
        name: 'Operatore Mario',
        email_verified: true,
      };

      jest.spyOn(googleAuthService, 'exchangeCodeForProfile').mockResolvedValue(mockGoogleProfile);

      const stateVal = 'valid-csrf-state-op';

      const response = await request(app)
        .get(`/api/auth/google/callback?code=mock_code&state=${stateVal}`)
        .set('Cookie', [`oauth_state=${stateVal}`])
        .expect(302);

      expect(response.headers.location).toContain('error=operator_sso_not_allowed');

      const cookies = response.headers['set-cookie'] || [];
      expect(cookies.find((c) => c.startsWith('auth_token='))).toBeUndefined();
    });
    test('account sospeso: nessuna sessione e redirect a login con errore account_disabled', async () => {
      await query(
        `INSERT INTO users (nickname, email, role, status, auth_provider, google_id)
         VALUES ('sospeso_tn', 'sospeso@gmail.com', 'citizen', 'suspended', 'google', 'google-sospeso')`
      );
      jest.spyOn(googleAuthService, 'exchangeCodeForProfile').mockResolvedValue({
        sub: 'google-sospeso',
        email: 'sospeso@gmail.com',
        name: 'Utente Sospeso',
        email_verified: true,
      });

      const stateVal = 'valid-csrf-state-suspended';
      const response = await request(app)
        .get(`/api/auth/google/callback?code=mock_code&state=${stateVal}`)
        .set('Cookie', [`oauth_state=${stateVal}`])
        .expect(302);

      expect(response.headers.location).toContain('/auth/login?error=account_disabled');
      const cookies = response.headers['set-cookie'] || [];
      expect(cookies.find((c) => c.startsWith('auth_token=') && !c.startsWith('auth_token=;'))).toBeUndefined();
    });

    test('errore nello scambio del code con Google: redirect a login con errore oauth_failed', async () => {
      jest.spyOn(googleAuthService, 'exchangeCodeForProfile').mockRejectedValue(new Error('invalid_grant'));
      jest.spyOn(console, 'error').mockImplementation(() => {});

      const stateVal = 'valid-csrf-state-fail';
      const response = await request(app)
        .get(`/api/auth/google/callback?code=bad_code&state=${stateVal}`)
        .set('Cookie', [`oauth_state=${stateVal}`])
        .expect(302);

      expect(response.headers.location).toContain('/auth/login?error=oauth_failed');
    });
  });
});
