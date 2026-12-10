const authService = require('../services/authService');
const googleAuthService = require('../services/googleAuthService');
const jwtService = require('../services/jwtService');
const env = require('../config/env');

class AuthController {
  constructor(
    service = authService,
    googleService = googleAuthService,
    jwtServ = jwtService
  ) {
    this.authService = service;
    this.googleAuthService = googleService;
    this.jwtService = jwtServ;
  }

  async register(req, res, next) {
    try {
      const { nickname, email, password } = req.body;
      const user = await this.authService.register({ nickname, email, password });

      return res.status(201).json({
        success: true,
        message: "Registrazione completata con successo. Controlla la tua casella email per verificare l'account.",
        data: {
          id: user.id,
          email: user.email,
          status: user.status,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async verifyEmail(req, res, next) {
    try {
      const { token } = req.body;
      const user = await this.authService.verifyEmail(token);

      return res.status(200).json({
        success: true,
        message: "Indirizzo email verificato con successo. Ora puoi effettuare l'accesso.",
        data: {
          id: user.id,
          status: user.status,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async resendVerification(req, res, next) {
    try {
      const { email } = req.body;
      await this.authService.resendVerification(email);

      return res.status(200).json({
        success: true,
        message: "Se l'indirizzo email è registrato e non ancora verificato, riceverai a breve un nuovo link di conferma.",
      });
    } catch (err) {
      next(err);
    }
  }

  async googleRedirect(req, res, next) {
    try {
      const state = this.googleAuthService.generateOAuthState();

      // Salva state in cookie temporaneo per protezione CSRF
      res.cookie('oauth_state', state, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 10 * 60 * 1000, // 10 minuti
      });

      const authUrl = this.googleAuthService.getAuthorizationUrl(state);
      return res.redirect(authUrl);
    } catch (err) {
      next(err);
    }
  }

  async googleCallback(req, res, _next) {
    try {
      const { code, state, error } = req.query;
      const sessionState = req.cookies ? req.cookies.oauth_state : undefined;

      if (error) {
        return res.redirect(`${env.FRONTEND_URL}/auth/login?error=oauth_failed`);
      }

      res.clearCookie('oauth_state');

      const result = await this.authService.handleGoogleCallback({
        code,
        state,
        sessionState,
      });

      if (!result.success) {
        return res.redirect(result.redirectUrl);
      }

      // Imposta il cookie di sessione protetto HTTP-only
      res.cookie('auth_token', result.token, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'Strict',
        maxAge: 24 * 60 * 60 * 1000, // 24 ore
      });

      return res.redirect(result.redirectUrl);
    } catch (err) {
      // La callback è una navigazione del browser: in caso di errore (es. code Google
      // non valido) si torna al login del frontend invece di mostrare un JSON.
      console.error('Errore nella callback Google:', err.message);
      return res.redirect(`${env.FRONTEND_URL}/auth/login?error=oauth_failed`);
    }
  }

  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      const ipAddress = req.ip || req.connection?.remoteAddress || '127.0.0.1';
      const userAgent = req.headers['user-agent'] || null;

      const result = await this.authService.login({
        email,
        password,
        ipAddress,
        userAgent,
      });

      const maxAge = result.mustChangePassword ? 30 * 60 * 1000 : 24 * 60 * 60 * 1000;

      res.cookie('auth_token', result.token, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'Strict',
        path: '/',
        maxAge,
      });

      return res.status(200).json({
        success: true,
        message: result.message,
        data: {
          user: result.user,
          mustChangePassword: result.mustChangePassword,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async changePassword(req, res, next) {
    try {
      const { currentPassword, newPassword } = req.body;
      const userId = req.user.id;
      const ipAddress = req.ip || req.connection?.remoteAddress || '127.0.0.1';
      const userAgent = req.headers['user-agent'] || null;

      const result = await this.authService.changePassword({
        userId,
        currentPassword,
        newPassword,
        ipAddress,
        userAgent,
      });

      res.cookie('auth_token', result.token, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'Strict',
        path: '/',
        maxAge: 24 * 60 * 60 * 1000,
      });

      return res.status(200).json({
        success: true,
        message: result.message,
      });
    } catch (err) {
      next(err);
    }
  }

  async me(req, res, next) {
    try {
      const userId = req.user.id;
      const user = await this.authService.getCurrentUserProfile(userId);

      return res.status(200).json({
        success: true,
        data: {
          user,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async logout(req, res, next) {
    try {
      const ipAddress = req.ip || req.connection?.remoteAddress || '127.0.0.1';
      const userAgent = req.headers['user-agent'] || null;
      let userId = req.user?.id || null;

      if (!userId && req.cookies?.auth_token) {
        try {
          const decoded = this.jwtService.verifyToken(req.cookies.auth_token);
          userId = decoded.sub;
        } catch {
          // ignora errori token per consentire comunque il logout
        }
      }

      await this.authService.logout({
        userId,
        ipAddress,
        userAgent,
      });

      res.clearCookie('auth_token', {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'Strict',
        path: '/',
      });

      return res.status(200).json({
        success: true,
        message: 'Disconnessione effettuata con successo.',
      });
    } catch (err) {
      next(err);
    }
  }
}

const authController = new AuthController();
module.exports = authController;
module.exports.AuthController = AuthController;
