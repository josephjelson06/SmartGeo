import { Router } from 'express';
import { AuthController } from '../controllers/auth';
import { resetPassword, verifyEmail, verifyPhone, resendEmailVerification, setup2FA, verify2FA, disable2FA, forgotPassword } from '../controllers/authController';
import { validate, userSchemas } from '../middleware/validation';
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth';
import { authRateLimit, generalRateLimit } from '../middleware/security';
import { authBruteForce, passwordResetBruteForce, handleBruteForceError } from '../middleware/bruteForce';

const router = Router();

// Public routes (no authentication required)

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: Register a new user
 *     description: Create a new user account in the Smart Tourist Safety system
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - name
 *               - role
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: User's email address
 *                 example: tourist@example.com
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 pattern: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]'
 *                 description: Strong password with uppercase, lowercase, number, and special character
 *                 example: SecurePass123!
 *               name:
 *                 type: string
 *                 description: User's full name
 *                 example: John Doe
 *               role:
 *                 type: string
 *                 enum: [tourist, guide, admin, emergency_responder]
 *                 description: User role in the system
 *                 example: tourist
 *               phone:
 *                 type: string
 *                 description: User's phone number (optional)
 *                 example: +1234567890
 *     responses:
 *       201:
 *         description: User registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: User registered successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/User'
 *                     tokens:
 *                       type: object
 *                       properties:
 *                         accessToken:
 *                           type: string
 *                           description: JWT access token
 *                         refreshToken:
 *                           type: string
 *                           description: JWT refresh token
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       409:
 *         description: User already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       429:
 *         description: Too many registration attempts
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */
router.post(
  '/register',
  authRateLimit,
  validate(userSchemas.register),
  AuthController.register
);

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: User login
 *     description: Authenticate user and return access tokens
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: User's email address
 *                 example: tourist@example.com
 *               password:
 *                 type: string
 *                 description: User's password
 *                 example: SecurePass123!
 *               rememberMe:
 *                 type: boolean
 *                 description: Whether to extend token validity
 *                 example: false
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Login successful
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/User'
 *                     tokens:
 *                       type: object
 *                       properties:
 *                         accessToken:
 *                           type: string
 *                           description: JWT access token
 *                         refreshToken:
 *                           type: string
 *                           description: JWT refresh token
 *                         expiresIn:
 *                           type: number
 *                           description: Token expiration time in seconds
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       423:
 *         description: Account locked due to too many failed attempts
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       429:
 *         description: Too many login attempts
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */
router.post(
  '/login',
  authRateLimit,
  authBruteForce.prevent,
  validate(userSchemas.login),
  AuthController.login
);


/**
 * @swagger
 * /api/auth/refresh:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: Refresh access token
 *     description: Generate a new access token using a valid refresh token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: Valid refresh token
 *                 example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *     responses:
 *       200:
 *         description: Token refreshed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Token refreshed successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     accessToken:
 *                       type: string
 *                       description: New JWT access token
 *                     refreshToken:
 *                       type: string
 *                       description: New JWT refresh token
 *                     expiresIn:
 *                       type: number
 *                       description: Token expiration time in seconds
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         description: Invalid or expired refresh token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       429:
 *         description: Too many refresh attempts
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */
router.post(
  '/refresh',
  generalRateLimit,
  validate({
    body: require('joi').object({
      refreshToken: require('joi').string().required()
    })
  }),
  AuthController.refreshToken
);

/**
 * @route   POST /api/auth/forgot-password
 * @desc    Request password reset
 * @access  Public
 * @rateLimit 3 requests per 15 minutes
 * @bruteForce Protection against password reset abuse
 */
router.post(
  '/forgot-password',
  authRateLimit,
  passwordResetBruteForce.prevent,
  validate({
    body: require('joi').object({
      email: require('joi').string().email().required()
    })
  }),
  forgotPassword
);

/**
 * @route   POST /api/auth/reset-password
 * @desc    Reset password with token
 * @access  Public
 * @rateLimit 5 requests per 15 minutes
 * @bruteForce Protection against password reset abuse
 */
router.post(
  '/reset-password',
  authRateLimit,
  passwordResetBruteForce.prevent,
  validate({
    body: require('joi').object({
      token: require('joi').string().required(),
      newPassword: require('joi').string().min(8).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/).required().messages({
        'string.min': 'Password must be at least 8 characters long',
        'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
      })
    })
  }),
  resetPassword
);

/**
 * @route   GET /api/auth/verify-email/:token
 * @desc    Verify email address
 * @access  Public
 * @rateLimit General rate limit
 */
router.get(
  '/verify-email/:token',
  generalRateLimit,
  validate({
    params: require('joi').object({
      token: require('joi').string().required()
    })
  }),
  verifyEmail
);

// Protected routes (authentication required)

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user
 * @access  Private
 */
router.post(
  '/logout',
  authMiddleware,
  AuthController.logout
);

/**
 * @route   POST /api/auth/change-password
 * @desc    Change user password
 * @access  Private
 * @rateLimit 3 requests per 15 minutes
 */
router.post(
  '/change-password',
  authRateLimit,
  authMiddleware,
  validate(userSchemas.changePassword),
  AuthController.changePassword
);

/**
 * @route   GET /api/auth/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get(
  '/profile',
  authMiddleware,
  AuthController.getProfile
);

/**
 * @route   POST /api/auth/verify-phone
 * @desc    Verify phone number
 * @access  Private
 * @rateLimit 5 requests per 15 minutes
 */
router.post(
  '/verify-phone',
  authRateLimit,
  authMiddleware,
  validate({
    body: require('joi').object({
      token: require('joi').string().length(6).pattern(/^\d{6}$/).required().messages({
        'string.length': 'Verification code must be 6 digits',
        'string.pattern.base': 'Verification code must contain only numbers'
      })
    })
  }),
  verifyPhone
);

/**
 * @route   POST /api/auth/resend-email-verification
 * @desc    Resend email verification
 * @access  Private
 * @rateLimit 3 requests per 15 minutes
 */
router.post(
  '/resend-email-verification',
  authRateLimit,
  authMiddleware,
  resendEmailVerification
);

// Two-Factor Authentication routes

/**
 * @route   POST /api/auth/2fa/setup
 * @desc    Setup two-factor authentication
 * @access  Private
 * @rateLimit 3 requests per 15 minutes
 */
router.post(
  '/2fa/setup',
  authRateLimit,
  authMiddleware,
  setup2FA
);

/**
 * @route   POST /api/auth/2fa/verify
 * @desc    Verify and enable two-factor authentication
 * @access  Private
 * @rateLimit 5 requests per 15 minutes
 */
router.post(
  '/2fa/verify',
  authRateLimit,
  authMiddleware,
  validate({
    body: require('joi').object({
      token: require('joi').string().length(6).pattern(/^\d{6}$/).required().messages({
        'string.length': '2FA code must be 6 digits',
        'string.pattern.base': '2FA code must contain only numbers'
      })
    })
  }),
  verify2FA
);

/**
 * @route   POST /api/auth/2fa/disable
 * @desc    Disable two-factor authentication
 * @access  Private
 * @rateLimit 3 requests per 15 minutes
 */
router.post(
  '/2fa/disable',
  authRateLimit,
  authMiddleware,
  validate({
    body: require('joi').object({
      password: require('joi').string().required(),
      token: require('joi').string().length(6).pattern(/^\d{6}$/).required().messages({
        'string.length': '2FA code must be 6 digits',
        'string.pattern.base': '2FA code must contain only numbers'
      })
    })
  }),
  disable2FA
);

// Health check for auth service
/**
 * @route   GET /api/auth/health
 * @desc    Auth service health check
 * @access  Public
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    service: 'Authentication Service',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Session management routes

/**
 * @route   GET /api/auth/sessions
 * @desc    Get active sessions for current user
 * @access  Private
 */
router.get(
  '/sessions',
  authMiddleware,
  async (req, res, next) => {
    try {
      const userId = req.user!.id;
      // TODO: Get all sessions for user from Redis
    // const sessions = await require('../config/redis').redisUtils.session.getAllForUser(userId);
    const sessions: any[] = []; // Temporarily return empty array
      
      res.json({
        success: true,
        data: {
          sessions: sessions.map((session: any) => ({
            sessionId: session.sessionId,
            createdAt: session.createdAt,
            lastActivity: session.lastActivity,
            ip: session.ip,
            userAgent: session.userAgent,
            isCurrent: session.sessionId === req.user!.sessionId
          }))
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   DELETE /api/auth/sessions/:sessionId
 * @desc    Terminate a specific session
 * @access  Private
 */
router.delete(
  '/sessions/:sessionId',
  authMiddleware,
  validate({
    params: require('joi').object({
      sessionId: require('joi').string().uuid().required()
    })
  }),
  async (req, res, next) => {
    try {
      const { sessionId } = req.params;
      const userId = req.user!.id;
      
      // Prevent terminating current session
      if (sessionId === req.user!.sessionId) {
        return res.status(400).json({
          success: false,
          message: 'Cannot terminate current session. Use logout instead.',
          code: 'CANNOT_TERMINATE_CURRENT_SESSION'
        });
      }
      
      // Verify session belongs to user and terminate it
      // TODO: Destroy user session in Redis
    // const success = await require('../config/redis').redisUtils.session.destroyUserSession(userId, sessionId);
    const success = true; // Temporarily return success
      
      if (!success) {
        return res.status(404).json({
          success: false,
          message: 'Session not found',
          code: 'SESSION_NOT_FOUND'
        });
      }
      
      res.json({
        success: true,
        message: 'Session terminated successfully'
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   DELETE /api/auth/sessions
 * @desc    Terminate all sessions except current
 * @access  Private
 */
router.delete(
  '/sessions',
  authMiddleware,
  async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const currentSessionId = req.user!.sessionId;
      
      // TODO: Destroy all other sessions except current
    // await require('../config/redis').redisUtils.session.destroyAllForUserExcept(userId, currentSessionId);
      
      res.json({
        success: true,
        message: 'All other sessions terminated successfully'
      });
    } catch (error) {
      next(error);
    }
  }
);

// Account security routes

/**
 * @route   GET /api/auth/security/activity
 * @desc    Get recent security activity
 * @access  Private
 */
router.get(
  '/security/activity',
  authMiddleware,
  validate({
    query: require('joi').object({
      page: require('joi').number().integer().min(1).default(1),
      limit: require('joi').number().integer().min(1).max(50).default(20),
      type: require('joi').string().valid('login', 'logout', 'password_change', 'profile_update', '2fa_change').optional()
    })
  }),
  async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const { page = 1, limit = 20, type } = req.query;
      
      // Get security activity from logs (implement based on your logging system)
      const activity = {
        activities: [],
        total: 0,
        page: Number(page),
        limit: Number(limit)
      };
      
      res.json({
        success: true,
        data: activity
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   POST /api/auth/security/report-suspicious
 * @desc    Report suspicious activity
 * @access  Private
 */
router.post(
  '/security/report-suspicious',
  authMiddleware,
  validate({
    body: require('joi').object({
      type: require('joi').string().valid('unauthorized_access', 'suspicious_login', 'account_compromise', 'other').required(),
      description: require('joi').string().min(10).max(1000).required(),
      occurredAt: require('joi').date().iso().optional()
    })
  }),
  async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const { type, description, occurredAt } = req.body;
      
      // Log suspicious activity report
      require('../utils/logger').securityLogger.suspiciousActivity(
        userId,
        `User reported suspicious activity: ${type}`,
        req.ip,
        {
          description,
          occurredAt: occurredAt || new Date().toISOString(),
          reportedAt: new Date().toISOString()
        }
      );
      
      res.json({
        success: true,
        message: 'Suspicious activity reported successfully. Our security team will investigate.'
      });
    } catch (error) {
      next(error);
    }
  }
);

// Brute force error handler
router.use(handleBruteForceError);

export default router;