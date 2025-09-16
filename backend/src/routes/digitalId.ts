import { Router } from 'express';
import { DigitalIdController } from '../controllers/digitalIdController';
import { authMiddleware } from '../middleware/auth';
import { generalRateLimit, authRateLimit } from '../middleware/security';
import { validate } from '../middleware/validation';
import Joi from 'joi';

const router = Router();

// Validation schemas
const createDigitalIdValidation = validate({
  body: Joi.object({
    type: Joi.string().valid('standard', 'premium', 'vip').optional()
  })
});

const renewDigitalIdValidation = validate({
  body: Joi.object({
    additionalDays: Joi.number().integer().min(1).max(1095).optional()
  })
});

const verifyDigitalIdValidation = validate({
  params: Joi.object({
    digitalId: Joi.string().pattern(/^TST-[a-z0-9]+-[A-F0-9]{12}$/i).required()
  })
});

const verifyQRCodeValidation = validate({
  body: Joi.object({
    qrData: Joi.string().required()
  })
});


// Protected routes (require authentication)
router.use(authMiddleware);

/**
 * @route   POST /api/digital-id/create
 * @desc    Create digital ID for authenticated user
 * @access  Private
 */
router.post(
  '/create',
  authRateLimit,
  createDigitalIdValidation,
  DigitalIdController.createDigitalId
);

/**
 * @route   GET /api/digital-id/me
 * @desc    Get current user's digital ID
 * @access  Private
 */
router.get(
  '/me',
  generalRateLimit,
  DigitalIdController.getDigitalId
);

/**
 * @route   PUT /api/digital-id/deactivate
 * @desc    Deactivate user's digital ID
 * @access  Private
 */
router.put(
  '/deactivate',
  authRateLimit,
  DigitalIdController.deactivateDigitalId
);

/**
 * @route   PUT /api/digital-id/renew
 * @desc    Renew user's digital ID
 * @access  Private
 */
router.put(
  '/renew',
  authRateLimit,
  renewDigitalIdValidation,
  DigitalIdController.renewDigitalId
);

/**
 * @route   GET /api/digital-id/stats
 * @desc    Get digital ID statistics (admin only)
 * @access  Private (Admin)
 */
router.get(
  '/stats',
  generalRateLimit,
  DigitalIdController.getDigitalIdStats
);

// Public routes (no authentication required)
const publicRouter = Router();

/**
 * @route   GET /api/digital-id/verify/:digitalId
 * @desc    Verify digital ID (public endpoint)
 * @access  Public
 */
publicRouter.get(
  '/verify/:digitalId',
  generalRateLimit,
  verifyDigitalIdValidation,
  DigitalIdController.verifyDigitalId
);

/**
 * @route   POST /api/digital-id/verify-qr
 * @desc    Verify QR code data (public endpoint)
 * @access  Public
 */
publicRouter.post(
  '/verify-qr',
  generalRateLimit,
  verifyQRCodeValidation,
  DigitalIdController.verifyQRCode
);

// Export both routers
export { router as digitalIdRouter, publicRouter as digitalIdPublicRouter };
export default router;