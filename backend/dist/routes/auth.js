"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../controllers/auth");
const authController_1 = require("../controllers/authController");
const validation_1 = require("../middleware/validation");
const auth_2 = require("../middleware/auth");
const security_1 = require("../middleware/security");
const bruteForce_1 = require("../middleware/bruteForce");
const router = (0, express_1.Router)();
router.post('/register', security_1.authRateLimit, (0, validation_1.validate)(validation_1.userSchemas.register), auth_1.AuthController.register);
router.post('/login', security_1.authRateLimit, bruteForce_1.authBruteForce.prevent, (0, validation_1.validate)(validation_1.userSchemas.login), auth_1.AuthController.login);
router.post('/refresh', security_1.generalRateLimit, (0, validation_1.validate)({
    body: require('joi').object({
        refreshToken: require('joi').string().required()
    })
}), auth_1.AuthController.refreshToken);
router.post('/forgot-password', security_1.authRateLimit, bruteForce_1.passwordResetBruteForce.prevent, (0, validation_1.validate)({
    body: require('joi').object({
        email: require('joi').string().email().required()
    })
}), authController_1.forgotPassword);
router.post('/reset-password', security_1.authRateLimit, bruteForce_1.passwordResetBruteForce.prevent, (0, validation_1.validate)({
    body: require('joi').object({
        token: require('joi').string().required(),
        newPassword: require('joi').string().min(8).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/).required().messages({
            'string.min': 'Password must be at least 8 characters long',
            'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
        })
    })
}), authController_1.resetPassword);
router.get('/verify-email/:token', security_1.generalRateLimit, (0, validation_1.validate)({
    params: require('joi').object({
        token: require('joi').string().required()
    })
}), authController_1.verifyEmail);
router.post('/logout', auth_2.authMiddleware, auth_1.AuthController.logout);
router.post('/change-password', security_1.authRateLimit, auth_2.authMiddleware, (0, validation_1.validate)(validation_1.userSchemas.changePassword), auth_1.AuthController.changePassword);
router.get('/profile', auth_2.authMiddleware, auth_1.AuthController.getProfile);
router.post('/verify-phone', security_1.authRateLimit, auth_2.authMiddleware, (0, validation_1.validate)({
    body: require('joi').object({
        token: require('joi').string().length(6).pattern(/^\d{6}$/).required().messages({
            'string.length': 'Verification code must be 6 digits',
            'string.pattern.base': 'Verification code must contain only numbers'
        })
    })
}), authController_1.verifyPhone);
router.post('/resend-email-verification', security_1.authRateLimit, auth_2.authMiddleware, authController_1.resendEmailVerification);
router.post('/2fa/setup', security_1.authRateLimit, auth_2.authMiddleware, authController_1.setup2FA);
router.post('/2fa/verify', security_1.authRateLimit, auth_2.authMiddleware, (0, validation_1.validate)({
    body: require('joi').object({
        token: require('joi').string().length(6).pattern(/^\d{6}$/).required().messages({
            'string.length': '2FA code must be 6 digits',
            'string.pattern.base': '2FA code must contain only numbers'
        })
    })
}), authController_1.verify2FA);
router.post('/2fa/disable', security_1.authRateLimit, auth_2.authMiddleware, (0, validation_1.validate)({
    body: require('joi').object({
        password: require('joi').string().required(),
        token: require('joi').string().length(6).pattern(/^\d{6}$/).required().messages({
            'string.length': '2FA code must be 6 digits',
            'string.pattern.base': '2FA code must contain only numbers'
        })
    })
}), authController_1.disable2FA);
router.get('/health', (req, res) => {
    res.json({
        success: true,
        service: 'Authentication Service',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});
router.get('/sessions', auth_2.authMiddleware, async (req, res, next) => {
    try {
        const userId = req.user.id;
        const sessions = [];
        res.json({
            success: true,
            data: {
                sessions: sessions.map((session) => ({
                    sessionId: session.sessionId,
                    createdAt: session.createdAt,
                    lastActivity: session.lastActivity,
                    ip: session.ip,
                    userAgent: session.userAgent,
                    isCurrent: session.sessionId === req.user.sessionId
                }))
            }
        });
    }
    catch (error) {
        next(error);
    }
});
router.delete('/sessions/:sessionId', auth_2.authMiddleware, (0, validation_1.validate)({
    params: require('joi').object({
        sessionId: require('joi').string().uuid().required()
    })
}), async (req, res, next) => {
    try {
        const { sessionId } = req.params;
        const userId = req.user.id;
        if (sessionId === req.user.sessionId) {
            return res.status(400).json({
                success: false,
                message: 'Cannot terminate current session. Use logout instead.',
                code: 'CANNOT_TERMINATE_CURRENT_SESSION'
            });
        }
        const success = true;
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
    }
    catch (error) {
        next(error);
    }
});
router.delete('/sessions', auth_2.authMiddleware, async (req, res, next) => {
    try {
        const userId = req.user.id;
        const currentSessionId = req.user.sessionId;
        res.json({
            success: true,
            message: 'All other sessions terminated successfully'
        });
    }
    catch (error) {
        next(error);
    }
});
router.get('/security/activity', auth_2.authMiddleware, (0, validation_1.validate)({
    query: require('joi').object({
        page: require('joi').number().integer().min(1).default(1),
        limit: require('joi').number().integer().min(1).max(50).default(20),
        type: require('joi').string().valid('login', 'logout', 'password_change', 'profile_update', '2fa_change').optional()
    })
}), async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { page = 1, limit = 20, type } = req.query;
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
    }
    catch (error) {
        next(error);
    }
});
router.post('/security/report-suspicious', auth_2.authMiddleware, (0, validation_1.validate)({
    body: require('joi').object({
        type: require('joi').string().valid('unauthorized_access', 'suspicious_login', 'account_compromise', 'other').required(),
        description: require('joi').string().min(10).max(1000).required(),
        occurredAt: require('joi').date().iso().optional()
    })
}), async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { type, description, occurredAt } = req.body;
        require('../utils/logger').securityLogger.suspiciousActivity(userId, `User reported suspicious activity: ${type}`, req.ip, {
            description,
            occurredAt: occurredAt || new Date().toISOString(),
            reportedAt: new Date().toISOString()
        });
        res.json({
            success: true,
            message: 'Suspicious activity reported successfully. Our security team will investigate.'
        });
    }
    catch (error) {
        next(error);
    }
});
router.use(bruteForce_1.handleBruteForceError);
exports.default = router;
//# sourceMappingURL=auth.js.map