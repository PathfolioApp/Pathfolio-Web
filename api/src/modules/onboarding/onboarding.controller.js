const onboardingService = require('./onboarding.service');
const authService = require('../auth/auth.service');
const { deliverSession } = require('../../shared/sessionToken');
const config = require('../../config');
// Session cookie flags are config-driven (see auth.routes.js) so the cookie
// survives cross-site requests when the frontend is hosted separately.
const sessionCookieOptions = { httpOnly: true, sameSite: config.sessionCookie.sameSite, secure: config.sessionCookie.secure, maxAge: 1000 * 60 * 60 * 24 * 7, path: '/' };

class OnboardingController {
  /** Early duplicate/format check on the institutional email (step 1 of onboarding). */
  async checkEmail(req, res, next) {
    try {
      const result = await onboardingService.checkEmail(req.body.email);
      return res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async verifyRollNumber(req, res, next) {
    try {
      const result = await onboardingService.verifyRollNumber(req.body.rollNumber);
      return res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async register(req, res, next) {
    try {
      const result = await onboardingService.registerStudent(req.body);

      // Strict mode holds the registration behind an emailed verification link.
      if (result.pendingVerification) {
        return res.status(202).json({ success: true, ...result });
      }

      const student = await require('../students/studentStore').getStudentById(result.id);
      if (!student) return res.status(500).json({ success: false, message: 'Unable to load newly created account.' });
      const session = await authService.register(student, req.get('user-agent') || '');
      return res.status(201).json({
        success: true,
        message: 'Onboarding profile registered successfully.',
        data: session.student,
        ...deliverSession(req, res, session.token, sessionCookieOptions)
      });
    } catch (error) {
      if (error?.statusCode && error.statusCode < 500) {
        return res.status(error.statusCode).json({
          success: false,
          message: error.message || 'Failed to complete registration.'
        });
      }
      return next(error);
    }
  }

  /** Consume an emailed verification token; signs the student in on success. */
  async verifyEmail(req, res, next) {
    try {
      const result = await onboardingService.verifyEmailToken(req.body.token);
      if (result.success && result.student) {
        const student = await require('../students/studentStore').getStudentById(result.student.id);
        if (!student) return res.status(500).json({ success: false, message: 'Unable to load verified account.' });
        const session = await authService.register(student, req.get('user-agent') || '');
        const delivery = deliverSession(req, res, session.token, sessionCookieOptions);
        return res.status(200).json({ ...result, ...delivery, ...(delivery.token && { student: session.student }) });
      }
      return res.status(result.success ? 200 : 400).json(result);
    } catch (error) {
      if (error?.statusCode && error.statusCode < 500) {
        return res.status(error.statusCode).json({ success: false, message: error.message || 'Email verification failed.' });
      }
      return next(error);
    }
  }

  async complete(req, res, next) {
    try {
      const result = await onboardingService.completeOnboarding(req.student.id);
      return res.status(200).json(result);
    } catch (error) {
      if (error?.statusCode && error.statusCode < 500) {
        return res.status(error.statusCode).json({
          success: false,
          message: error.message || 'Failed to complete onboarding.'
        });
      }
      return next(error);
    }
  }
}

module.exports = new OnboardingController();
