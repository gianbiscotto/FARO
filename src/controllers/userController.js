const userService = require('../services/userService');
const env = require('../config/env');

class UserController {
  constructor(service = userService) {
    this.userService = service;
  }

  async getProfile(req, res, next) {
    try {
      const user = await this.userService.getProfile(req.user.id);
      return res.status(200).json({
        success: true,
        data: { user },
      });
    } catch (err) {
      next(err);
    }
  }

  async updateProfile(req, res, next) {
    try {
      const user = await this.userService.updateProfile(req.user.id, req.body);
      return res.status(200).json({
        success: true,
        message: 'Profilo aggiornato con successo.',
        data: { user },
      });
    } catch (err) {
      next(err);
    }
  }

  async requestEmailChange(req, res, next) {
    try {
      const result = await this.userService.requestEmailChange(req.user.id, req.body);
      return res.status(200).json({
        success: true,
        message: result.message,
      });
    } catch (err) {
      next(err);
    }
  }

  async confirmEmailChange(req, res, next) {
    try {
      const result = await this.userService.confirmEmailChange(req.body.token);
      return res.status(200).json({
        success: true,
        message: 'Indirizzo email aggiornato con successo.',
        data: {
          email: result.email,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteAccount(req, res, next) {
    try {
      const result = await this.userService.deleteAccount(req.user.id, req.body);

      res.cookie('auth_token', '', {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'Strict',
        path: '/',
        maxAge: 0,
      });

      return res.status(200).json({
        success: true,
        message: result.message,
      });
    } catch (err) {
      next(err);
    }
  }
}

const userController = new UserController();
module.exports = userController;
module.exports.UserController = UserController;
