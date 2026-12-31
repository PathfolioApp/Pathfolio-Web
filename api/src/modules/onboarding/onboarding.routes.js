const { requirePermission } = require('../../shared/permissions');
const express = require('express');
const router = express.Router();
const onboardingController = require('./onboarding.controller');
const auth = require('../../shared/authenticate');
const rateLimit = require('../../shared/rateLimit');

// Registration is the spammable public surface (creates accounts, may send
// verification email); keep it to a modest per-IP ceiling.
const registerLimiter = rateLimit({ windowMs: 60 * 60_000, max: 10, name: 'onboarding-register', message: 'Too many registration attempts from this network. Please try again later.' });
const checkLimiter = rateLimit({ windowMs: 60_000, max: 20, name: 'onboarding-check', message: 'Too many availability checks. Please slow down.' });
const verifyLimiter = rateLimit({ windowMs: 15 * 60_000, max: 20, name: 'onboarding-verify', message: 'Too many verification attempts. Please try again later.' });

// Institutional email format + early duplicate detection (first onboarding step)
router.post('/check-email', checkLimiter, (req, res, next) => onboardingController.checkEmail(req, res, next));

// Roll number verification (derived from the email; kept for review-stage checks)
router.post('/verify-roll-number', checkLimiter, (req, res, next) => onboardingController.verifyRollNumber(req, res, next));

// Register student onboarding data (202 + verification email when strict mode is on)
router.post('/register', registerLimiter, (req, res, next) => onboardingController.register(req, res, next));

// Consume an emailed verification token (strict mode only)
router.post('/verify-email', verifyLimiter, (req, res, next) => onboardingController.verifyEmail(req, res, next));

// Finalize onboarding status
router.post('/complete', auth, requirePermission('onboarding.complete'), (req, res, next) => onboardingController.complete(req, res, next));

module.exports = router;
