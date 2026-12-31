const userRepository = require('../repositories/userRepository');
const emailChangeRepository = require('../repositories/emailChangeRepository');
const passwordService = require('./passwordService');
const tokenService = require('./tokenService');
const emailService = require('./emailService');
const anonymizationService = require('./anonymizationService');

function toUserProfileDto(user) {
  return {
    id: user.id,
    nickname: user.nickname,
    email: user.email,
    role: user.role,
    authProvider: user.auth_provider,
    preferredLanguage: user.preferred_language || 'it',
    createdAt: user.created_at instanceof Date ? user.created_at.toISOString() : user.created_at,
    updatedAt: user.updated_at instanceof Date ? user.updated_at.toISOString() : user.updated_at,
  };
}

class UserService {
  constructor(
    userRepo = userRepository,
    emailChangeRepo = emailChangeRepository,
    pwdService = passwordService,
    tokService = tokenService,
    mailService = emailService,
    anonService = anonymizationService
  ) {
    this.userRepository = userRepo;
    this.emailChangeRepository = emailChangeRepo;
    this.passwordService = pwdService;
    this.tokenService = tokService;
    this.emailService = mailService;
    this.anonymizationService = anonService;
  }

  async getProfile(userId) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      const err = new Error("Sessione non valida o scaduta. Effettuare nuovamente l'accesso.");
      err.statusCode = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }

    if (user.status !== 'active') {
      const err = new Error("Accesso al profilo non consentito per lo stato attuale dell'account.");
      err.statusCode = 403;
      err.code = 'FORBIDDEN';
      throw err;
    }

    return toUserProfileDto(user);
  }

  async updateProfile(userId, { nickname, preferredLanguage }) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      const err = new Error("Sessione non valida o scaduta. Effettuare nuovamente l'accesso.");
      err.statusCode = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }

    if (user.status !== 'active') {
      const err = new Error("Accesso al profilo non consentito per lo stato attuale dell'account.");
      err.statusCode = 403;
      err.code = 'FORBIDDEN';
      throw err;
    }

    if (nickname !== undefined) {
      const existing = await this.userRepository.findByNicknameCaseInsensitive(nickname, userId);
      if (existing) {
        const err = new Error('Il nickname inserito risulta già assegnato a un altro utente.');
        err.statusCode = 409;
        err.code = 'NICKNAME_ALREADY_EXISTS';
        throw err;
      }
    }

    const updatedUser = await this.userRepository.updateProfile(userId, { nickname, preferredLanguage });
    return toUserProfileDto(updatedUser);
  }

  async requestEmailChange(userId, { newEmail, currentPassword }) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      const err = new Error("Sessione non valida o scaduta. Effettuare nuovamente l'accesso.");
      err.statusCode = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }

    if (user.auth_provider === 'google') {
      const err = new Error('Modifica email non consentita per gli account associati a Google SSO.');
      err.statusCode = 403;
      err.code = 'EMAIL_CHANGE_NOT_PERMITTED';
      throw err;
    }

    if (user.role === 'operator') {
      const err = new Error('Modifica email non consentita per gli account con ruolo operatore comunale.');
      err.statusCode = 403;
      err.code = 'EMAIL_CHANGE_NOT_PERMITTED';
      throw err;
    }

    const isPasswordValid = await this.passwordService.verifyPassword(currentPassword, user.password_hash);
    if (!isPasswordValid) {
      const err = new Error('La password inserita non è corretta.');
      err.statusCode = 401;
      err.code = 'INVALID_CREDENTIALS';
      throw err;
    }

    const existingEmail = await this.userRepository.findByEmailCaseInsensitive(newEmail);
    if (existingEmail) {
      const err = new Error("L'indirizzo email specificato è già associato a un account esistente.");
      err.statusCode = 409;
      err.code = 'EMAIL_ALREADY_EXISTS';
      throw err;
    }

    await this.emailChangeRepository.invalidatePendingRequestsForUser(userId);

    const rawToken = this.tokenService.generateVerificationToken();
    const tokenHash = this.tokenService.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.emailChangeRepository.createRequest({
      userId,
      newEmail,
      tokenHash,
      expiresAt,
    });

    await this.emailService.sendEmailChangeConfirmation(newEmail, rawToken, user.preferred_language || 'it');

    return {
      success: true,
      message: 'Richiesta di modifica email accolta. Controlla la tua nuova casella di posta per confermare.',
    };
  }

  async confirmEmailChange(rawToken) {
    const tokenHash = this.tokenService.hashToken(rawToken);
    const request = await this.emailChangeRepository.findByTokenHash(tokenHash);

    if (!request || request.consumed_at !== null) {
      const err = new Error('Il token di verifica è non valido o è già stato utilizzato.');
      err.statusCode = 400;
      err.code = 'INVALID_TOKEN';
      throw err;
    }

    if (new Date(request.expires_at).getTime() < Date.now()) {
      const err = new Error('Il link di verifica è scaduto. Richiedi un nuovo cambio email dal tuo profilo.');
      err.statusCode = 410;
      err.code = 'TOKEN_EXPIRED';
      throw err;
    }

    const conflictingUser = await this.userRepository.findByEmailCaseInsensitive(request.new_email, request.user_id);
    if (conflictingUser) {
      const err = new Error("Impossibile completare il cambio email: l'indirizzo risulta già associato a un altro utente.");
      err.statusCode = 409;
      err.code = 'EMAIL_ALREADY_EXISTS';
      throw err;
    }

    await this.userRepository.updateEmail(request.user_id, request.new_email);
    await this.emailChangeRepository.markConsumed(request.id);
    await this.emailChangeRepository.invalidatePendingRequestsForUser(request.user_id);

    return {
      email: request.new_email,
    };
  }

  async deleteAccount(userId, { currentPassword, confirmationText }) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      const err = new Error("Sessione non valida o scaduta. Effettuare nuovamente l'accesso.");
      err.statusCode = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }

    if (user.role === 'operator') {
      const err = new Error('Gli account operatori comunali non possono essere eliminati in modalità self-service.');
      err.statusCode = 403;
      err.code = 'OPERATION_NOT_ALLOWED';
      throw err;
    }

    if (user.auth_provider === 'local') {
      const isPasswordValid = await this.passwordService.verifyPassword(currentPassword, user.password_hash);
      if (!isPasswordValid) {
        const err = new Error("La password inserita non è corretta. Impossibile procedere con l'eliminazione.");
        err.statusCode = 401;
        err.code = 'INVALID_CREDENTIALS';
        throw err;
      }
    } else if (user.auth_provider === 'google') {
      if (confirmationText !== 'ELIMINA') {
        const err = new Error('Dati di conferma eliminazione mancanti o non corretti.');
        err.statusCode = 400;
        err.code = 'VALIDATION_ERROR';
        throw err;
      }
    }

    const anonymizedData = this.anonymizationService.generateAnonymizedUserData(userId);
    await this.userRepository.softDeleteAndAnonymize(userId, anonymizedData);
    await this.emailChangeRepository.invalidatePendingRequestsForUser(userId);
    await this.userRepository.incrementTokenVersion(userId);

    return {
      success: true,
      message: 'Il tuo account e i dati personali associati sono stati eliminati con successo in conformità al GDPR.',
    };
  }
}

module.exports = new UserService();
module.exports.UserService = UserService;
module.exports.toUserProfileDto = toUserProfileDto;
