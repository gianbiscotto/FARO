const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userRepository = require('../repositories/userRepository');
const tokenRepository = require('../repositories/tokenRepository');
const passwordService = require('./passwordService');
const tokenService = require('./tokenService');
const emailService = require('./emailService');
const nicknameService = require('./nicknameService');
const googleAuthService = require('./googleAuthService');

class AuthService {
  constructor(
    userRepo = userRepository,
    tokenRepo = tokenRepository,
    pwdService = passwordService,
    tokService = tokenService,
    mailService = emailService,
    nickService = nicknameService,
    googleService = googleAuthService
  ) {
    this.userRepository = userRepo;
    this.tokenRepository = tokenRepo;
    this.passwordService = pwdService;
    this.tokenService = tokService;
    this.emailService = mailService;
    this.nicknameService = nickService;
    this.googleAuthService = googleService;
  }

  generateSessionToken(user) {
    return jwt.sign(
      {
        sub: user.id,
        role: user.role,
        status: user.status,
      },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN }
    );
  }

  async register({ nickname, email, password }) {
    // 1. Verifica duplicati email e nickname
    const existingEmail = await this.userRepository.findByEmail(email);
    if (existingEmail) {
      const err = new Error("L'indirizzo email o il nickname specificato è già registrato.");
      err.statusCode = 409;
      err.code = 'RESOURCE_ALREADY_EXISTS';
      throw err;
    }

    const existingNick = await this.userRepository.findByNickname(nickname);
    if (existingNick) {
      const err = new Error("L'indirizzo email o il nickname specificato è già registrato.");
      err.statusCode = 409;
      err.code = 'RESOURCE_ALREADY_EXISTS';
      throw err;
    }

    // 2. Hashing della password con bcrypt (cost factor 12)
    const passwordHash = await this.passwordService.hashPassword(password);

    // 3. Creazione utente in stato pending_verification
    const newUser = await this.userRepository.createUser({
      nickname,
      email,
      passwordHash,
      role: 'citizen',
      status: 'pending_verification',
      authProvider: 'local',
    });

    // 4. Generazione del token crittografico di verifica e scadenza a 24 ore
    const rawToken = this.tokenService.generateVerificationToken();
    const tokenHash = this.tokenService.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + env.EMAIL_VERIFICATION_TOKEN_TTL_HOURS * 60 * 60 * 1000);

    await this.tokenRepository.createEmailVerificationToken({
      userId: newUser.id,
      tokenHash,
      expiresAt,
    });

    // 5. Invio email di conferma
    await this.emailService.sendVerificationEmail(newUser.email, rawToken);

    return {
      id: newUser.id,
      email: newUser.email,
      status: newUser.status,
    };
  }

  async verifyEmail(rawToken) {
    const tokenHash = this.tokenService.hashToken(rawToken);
    const tokenRecord = await this.tokenRepository.findByTokenHash(tokenHash);

    if (!tokenRecord || tokenRecord.consumed_at !== null) {
      const err = new Error('Il token di verifica non è valido o è già stato utilizzato.');
      err.statusCode = 400;
      err.code = 'INVALID_TOKEN';
      throw err;
    }

    const now = new Date();
    if (new Date(tokenRecord.expires_at) < now) {
      const err = new Error('Il link di verifica è scaduto. Richiedi un nuovo link di conferma.');
      err.statusCode = 410;
      err.code = 'TOKEN_EXPIRED';
      throw err;
    }

    // Promuove utente ad active
    const updatedUser = await this.userRepository.updateStatus(tokenRecord.user_id, 'active');
    // Consuma il token
    await this.tokenRepository.markTokenConsumed(tokenRecord.id);

    return {
      id: updatedUser.id,
      status: updatedUser.status,
    };
  }

  async resendVerification(email) {
    const user = await this.userRepository.findByEmail(email);

    // Anti-enumerazione: se l'utente non esiste o è già attivo, non fa nulla ma risponde con successo
    if (!user || user.status !== 'pending_verification') {
      return { success: true };
    }

    // Invalida i vecchi token pendenti non consumati
    await this.tokenRepository.invalidatePendingTokensForUser(user.id);

    // Genera e memorizza un nuovo token con validità 24h
    const rawToken = this.tokenService.generateVerificationToken();
    const tokenHash = this.tokenService.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + env.EMAIL_VERIFICATION_TOKEN_TTL_HOURS * 60 * 60 * 1000);

    await this.tokenRepository.createEmailVerificationToken({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    // Invia la nuova email di verifica
    await this.emailService.sendVerificationEmail(user.email, rawToken);

    return { success: true };
  }

  async handleGoogleCallback({ code, state, sessionState }) {
    // 1. Controllo anti-CSRF dello state
    if (!state || !sessionState || state !== sessionState) {
      return {
        success: false,
        error: 'csrf_state_mismatch',
        redirectUrl: `${env.FRONTEND_URL}/auth/login?error=csrf_state_mismatch`,
      };
    }

    // 2. Scambio codice per profilo Google
    const profile = await this.googleAuthService.exchangeCodeForProfile(code);

    // 3. Verifica presenza account esistente tramite email
    const existingUser = await this.userRepository.findByEmail(profile.email);

    if (existingUser) {
      // Regola: gli operatori comunali non possono usare Google SSO
      if (existingUser.role === 'operator') {
        return {
          success: false,
          error: 'operator_sso_not_allowed',
          redirectUrl: `${env.FRONTEND_URL}/auth/login?error=operator_sso_not_allowed`,
        };
      }

      // Scenario 8: account esistente active -> collegamento google_id mantenendo auth_provider = 'local'
      if (existingUser.status === 'active') {
        await this.userRepository.linkGoogleAccount(existingUser.id, profile.sub);
        const token = this.generateSessionToken(existingUser);
        return {
          success: true,
          token,
          user: existingUser,
          redirectUrl: `${env.FRONTEND_URL}/app/map`,
        };
      }

      // Scenario 8b: account esistente pending_verification -> anti pre-hijacking
      // Promozione ad active, provider google, azzeramento password_hash e invalidazione token pendenti
      if (existingUser.status === 'pending_verification') {
        const promotedUser = await this.userRepository.promotePendingToGoogle(existingUser.id, profile.sub);
        await this.tokenRepository.invalidatePendingTokensForUser(existingUser.id);
        const token = this.generateSessionToken(promotedUser);
        return {
          success: true,
          token,
          user: promotedUser,
          redirectUrl: `${env.FRONTEND_URL}/app/map`,
        };
      }
    }

    // Scenario 7: nuovo utente -> registrazione rapida Google
    const generatedNick = await this.nicknameService.generateUniqueNickname(profile.name, this.userRepository);
    const newUser = await this.userRepository.createUser({
      nickname: generatedNick,
      email: profile.email,
      passwordHash: null,
      role: 'citizen',
      status: 'active',
      authProvider: 'google',
      googleId: profile.sub,
    });

    const token = this.generateSessionToken(newUser);
    return {
      success: true,
      token,
      user: newUser,
      redirectUrl: `${env.FRONTEND_URL}/app/map`,
    };
  }
}

module.exports = new AuthService();
module.exports.AuthService = AuthService;
