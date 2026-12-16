const env = require('../config/env');
const userRepository = require('../repositories/userRepository');
const tokenRepository = require('../repositories/tokenRepository');
const auditLogRepository = require('../repositories/auditLogRepository');
const passwordService = require('./passwordService');
const tokenService = require('./tokenService');
const emailService = require('./emailService');
const nicknameService = require('./nicknameService');
const googleAuthService = require('./googleAuthService');
const jwtService = require('./jwtService');
const { toSafeUserObject, toUserProfileDto } = require('../dtos/userDto');

class AuthService {
  constructor(
    userRepo = userRepository,
    tokenRepo = tokenRepository,
    pwdService = passwordService,
    tokService = tokenService,
    mailService = emailService,
    nickService = nicknameService,
    googleService = googleAuthService,
    auditRepo = auditLogRepository,
    jwtServ = jwtService
  ) {
    this.userRepository = userRepo;
    this.tokenRepository = tokenRepo;
    this.passwordService = pwdService;
    this.tokenService = tokService;
    this.emailService = mailService;
    this.nicknameService = nickService;
    this.googleAuthService = googleService;
    this.auditLogRepository = auditRepo;
    this.jwtService = jwtServ;
  }

  generateSessionToken(user) {
    return this.jwtService.generateAuthToken({
      userId: user.id,
      role: user.role,
      status: user.status,
      tokenVersion: user.token_version !== undefined ? user.token_version : 1,
    });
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
      if (!this.googleAuthService.isOperatorSsoAllowed(existingUser.role)) {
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

      // Account esistente ma non abilitato (es. suspended): nessuna sessione.
      // Senza questo controllo si proverebbe a creare un nuovo utente con la stessa email (errore 409).
      return {
        success: false,
        error: 'account_disabled',
        redirectUrl: `${env.FRONTEND_URL}/auth/login?error=account_disabled`,
      };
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

  async login({ email, password, ipAddress = '127.0.0.1', userAgent = null }) {
    const user = await this.userRepository.findByEmail(email);

    // Mitigazione side-channel timing attack per email non trovate o account senza password locale
    if (!user || !user.password_hash) {
      await this.passwordService.verifyPassword(
        password,
        '$2b$12$dummyhashforconstanttimingmitigation123456789012345'
      );
      await this.auditLogRepository.createAuditLog({
        userId: null,
        email,
        eventType: 'LOGIN_FAILED',
        ipAddress,
        userAgent,
      });
      const err = new Error('Email o password non corretti.');
      err.statusCode = 401;
      err.code = 'INVALID_CREDENTIALS';
      throw err;
    }

    const isValidPassword = await this.passwordService.verifyPassword(password, user.password_hash);
    if (!isValidPassword) {
      await this.userRepository.incrementFailedAttempts(user.id);
      await this.auditLogRepository.createAuditLog({
        userId: user.id,
        email: user.email,
        eventType: 'LOGIN_FAILED',
        ipAddress,
        userAgent,
      });
      const err = new Error('Email o password non corretti.');
      err.statusCode = 401;
      err.code = 'INVALID_CREDENTIALS';
      throw err;
    }

    // Verifica stato utente
    if (user.status === 'pending_verification') {
      await this.auditLogRepository.createAuditLog({
        userId: user.id,
        email: user.email,
        eventType: 'LOGIN_FAILED',
        ipAddress,
        userAgent,
      });
      const err = new Error(
        "L'account non è ancora stato verificato. Controlla la tua email per attivare il profilo prima di accedere."
      );
      err.statusCode = 403;
      err.code = 'ACCOUNT_NOT_VERIFIED';
      throw err;
    }

    if (user.status !== 'active') {
      await this.auditLogRepository.createAuditLog({
        userId: user.id,
        email: user.email,
        eventType: 'LOGIN_FAILED',
        ipAddress,
        userAgent,
      });
      const err = new Error('Account non abilitato all\'accesso.');
      err.statusCode = 403;
      err.code = 'ACCOUNT_DISABLED';
      throw err;
    }

    // Credenziali valide e account attivo: aggiorna last_login_at e azzera failed_login_attempts
    await this.userRepository.updateLastLoginAndResetAttempts(user.id);

    // Audit log di successo
    await this.auditLogRepository.createAuditLog({
      userId: user.id,
      email: user.email,
      eventType: 'LOGIN_SUCCESS',
      ipAddress,
      userAgent,
    });

    const mustChangePassword = Boolean(user.must_change_password);
    let token;
    let message;

    if (mustChangePassword) {
      token = this.jwtService.generateTemporaryChangePasswordToken({
        userId: user.id,
        role: user.role,
        tokenVersion: user.token_version,
      });
      message = 'Primo accesso effettuato. È necessario aggiornare la password temporanea.';
    } else {
      token = this.jwtService.generateAuthToken({
        userId: user.id,
        role: user.role,
        status: user.status,
        tokenVersion: user.token_version,
      });
      message = 'Accesso effettuato con successo.';
    }

    return {
      token,
      mustChangePassword,
      message,
      user: toSafeUserObject(user),
    };
  }

  async changePassword({ userId, currentPassword, newPassword, ipAddress = '127.0.0.1', userAgent = null }) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      const err = new Error('Utente non trovato.');
      err.statusCode = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }

    if (!user.password_hash) {
      const err = new Error('Account autenticato tramite provider esterno.');
      err.statusCode = 400;
      err.code = 'EXTERNAL_AUTH_PROVIDER';
      throw err;
    }

    const isCurrentValid = await this.passwordService.verifyPassword(currentPassword, user.password_hash);
    if (!isCurrentValid) {
      const err = new Error('La password attuale non è corretta.');
      err.statusCode = 401;
      err.code = 'INVALID_CREDENTIALS';
      throw err;
    }

    if (newPassword === currentPassword) {
      const err = new Error('La nuova password deve essere diversa da quella attuale.');
      err.statusCode = 400;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }

    // Hashing della nuova password e aggiornamento atomico con revoca token
    const newPasswordHash = await this.passwordService.hashPassword(newPassword);
    const updatedUser = await this.userRepository.updatePasswordAndClearMustChange(userId, newPasswordHash);

    // Audit log
    await this.auditLogRepository.createAuditLog({
      userId,
      email: updatedUser.email,
      eventType: 'PASSWORD_CHANGED',
      ipAddress,
      userAgent,
    });

    // Genera nuovo token definitivo a 24h con scope full_access
    const token = this.jwtService.generateAuthToken({
      userId: updatedUser.id,
      role: updatedUser.role,
      status: updatedUser.status,
      tokenVersion: updatedUser.token_version,
    });

    return {
      token,
      user: toSafeUserObject(updatedUser),
      message: 'Password aggiornata con successo.',
    };
  }

  async logout({ userId = null, ipAddress = '127.0.0.1', userAgent = null }) {
    let email = '';
    if (userId) {
      const user = await this.userRepository.findById(userId);
      if (user) {
        email = user.email;
        await this.userRepository.incrementTokenVersion(userId);
      }
      await this.auditLogRepository.createAuditLog({
        userId,
        email,
        eventType: 'LOGOUT',
        ipAddress,
        userAgent,
      });
    }
    return { success: true };
  }

  async getCurrentUserProfile(userId) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      const err = new Error('Sessione non valida o utente non trovato.');
      err.statusCode = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }
    return toUserProfileDto(user);
  }
}

module.exports = new AuthService();
module.exports.AuthService = AuthService;
