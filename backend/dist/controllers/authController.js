"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getProfile = exports.disable2FA = exports.verify2FA = exports.setup2FA = exports.resendEmailVerification = exports.verifyPhone = exports.verifyEmail = exports.changePassword = exports.resetPassword = exports.forgotPassword = exports.refreshToken = exports.logout = exports.login = exports.register = void 0;
const jwt = __importStar(require("jsonwebtoken"));
const crypto_1 = __importDefault(require("crypto"));
const speakeasy_1 = __importDefault(require("speakeasy"));
const qrcode_1 = __importDefault(require("qrcode"));
const config_1 = require("../config/config");
const logger_1 = require("../utils/logger");
const User_1 = __importDefault(require("../models/User"));
const errorHandler_1 = require("../middleware/errorHandler");
const generateTokens = async (userId, email, role) => {
    const sessionId = crypto_1.default.randomUUID();
    const accessToken = jwt.sign({
        userId,
        email,
        role,
        sessionId,
        type: 'access'
    }, config_1.config.jwt.secret, { expiresIn: config_1.config.jwt.expiresIn });
    const refreshToken = jwt.sign({
        userId,
        sessionId,
        type: 'refresh'
    }, config_1.config.jwt.refreshSecret, { expiresIn: config_1.config.jwt.refreshExpiresIn });
    return { accessToken, refreshToken, sessionId };
};
exports.register = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { email, password, firstName, lastName, phoneNumber, dateOfBirth, nationality, emergencyContact } = req.body;
    const existingUser = await User_1.default.findByEmail(email);
    if (existingUser) {
        throw new errorHandler_1.ConflictError('User with this email already exists');
    }
    const existingPhone = await User_1.default.findByPhoneNumber(phoneNumber);
    if (existingPhone) {
        throw new errorHandler_1.ConflictError('User with this phone number already exists');
    }
    const userData = {
        email: email.toLowerCase(),
        password,
        first_name: firstName,
        last_name: lastName,
        phone_number: phoneNumber,
        date_of_birth: new Date(dateOfBirth),
        nationality,
        emergency_contact: emergencyContact
    };
    const user = await User_1.default.create(userData);
    const { accessToken, refreshToken, sessionId } = await generateTokens(user.id, user.email, user.role);
    logger_1.securityLogger.loginSuccess(user.email, req.ip, req.get('User-Agent'));
    logger_1.logger.info('User registered successfully', {
        userId: user.id,
        email: user.email,
        ip: req.ip
    });
    res.status(201).json({
        success: true,
        message: 'User registered successfully. Please verify your email and phone number.',
        data: {
            user: {
                id: user.id,
                email: user.email,
                firstName: user.first_name,
                lastName: user.last_name,
                phoneNumber: user.phone_number,
                role: user.role,
                isVerified: user.is_verified,
                createdAt: user.created_at
            },
            tokens: {
                accessToken,
                refreshToken,
                expiresIn: config_1.config.jwt.accessTokenExpiry
            },
            sessionId
        }
    });
});
exports.login = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { email, password, rememberMe = false } = req.body;
    const clientIP = req.ip;
    const userAgent = req.get('User-Agent');
    const user = await User_1.default.findByEmail(email);
    if (!user) {
        logger_1.securityLogger.loginFailure(email, 'User not found', clientIP, userAgent);
        throw new errorHandler_1.AuthenticationError('Invalid email or password');
    }
    if (!user.is_active) {
        logger_1.securityLogger.loginFailure(email, 'Account inactive', clientIP, userAgent);
        throw new errorHandler_1.AuthenticationError('Account is inactive. Please contact support.');
    }
    const isLocked = await User_1.default.isLocked(user);
    if (isLocked) {
        logger_1.securityLogger.loginFailure(email, 'Account locked', clientIP, userAgent);
        throw new errorHandler_1.AuthenticationError('Account is temporarily locked due to multiple failed login attempts.');
    }
    const isValidPassword = await User_1.default.verifyPassword(user, password);
    if (!isValidPassword) {
        await User_1.default.incrementFailedLoginAttempts(user.id);
        logger_1.securityLogger.loginFailure(email, 'Invalid password', clientIP, userAgent);
        throw new errorHandler_1.AuthenticationError('Invalid email or password');
    }
    await User_1.default.updateLoginInfo(user.id, clientIP);
    const { accessToken, refreshToken, sessionId } = await generateTokens(user.id, user.email, user.role);
    const sessionExpiry = rememberMe ? 86400 * 30 : 86400;
    logger_1.securityLogger.loginSuccess(user.email, clientIP, userAgent);
    logger_1.logger.info('User logged in successfully', {
        userId: user.id,
        email: user.email,
        ip: clientIP,
        rememberMe
    });
    res.json({
        success: true,
        message: 'Login successful',
        data: {
            user: {
                id: user.id,
                email: user.email,
                firstName: user.first_name,
                lastName: user.last_name,
                phoneNumber: user.phone_number,
                role: user.role,
                permissions: user.permissions,
                isVerified: user.is_verified,
                emailVerified: !!user.email_verified_at,
                phoneVerified: !!user.phone_verified_at,
                twoFactorEnabled: user.two_factor_enabled,
                preferences: user.preferences,
                lastLoginAt: user.last_login_at
            },
            tokens: {
                accessToken,
                refreshToken,
                expiresIn: config_1.config.jwt.accessTokenExpiry
            },
            sessionId
        }
    });
});
exports.logout = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const sessionId = req.user?.sessionId;
    if (sessionId) {
        logger_1.logger.info('User logged out successfully', {
            userId: req.user?.id,
            sessionId
        });
    }
    res.json({
        success: true,
        message: 'Logout successful'
    });
});
exports.refreshToken = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { refreshToken } = req.body;
    if (!refreshToken) {
        throw new errorHandler_1.AuthenticationError('Refresh token is required');
    }
    try {
        const decoded = jwt.verify(refreshToken, config_1.config.jwt.refreshSecret);
        if (decoded.type !== 'refresh') {
            throw new errorHandler_1.AuthenticationError('Invalid token type');
        }
        const user = await User_1.default.findById(decoded.userId);
        if (!user || !user.is_active) {
            throw new errorHandler_1.AuthenticationError('User not found or inactive');
        }
        const newAccessToken = jwt.sign({
            userId: user.id,
            email: user.email,
            role: user.role,
            sessionId: decoded.sessionId,
            type: 'access'
        }, config_1.config.jwt.secret, { expiresIn: config_1.config.jwt.expiresIn });
        res.json({
            success: true,
            message: 'Token refreshed successfully',
            data: {
                accessToken: newAccessToken,
                expiresIn: config_1.config.jwt.accessTokenExpiry
            }
        });
    }
    catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            throw new errorHandler_1.AuthenticationError('Invalid refresh token');
        }
        throw error;
    }
});
exports.forgotPassword = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { email } = req.body;
    const user = await User_1.default.findByEmail(email);
    if (!user) {
        res.json({
            success: true,
            message: 'If the email exists, a password reset link has been sent.'
        });
        return;
    }
    const resetToken = await User_1.default.setPasswordResetToken(email);
    if (!resetToken) {
        throw new errorHandler_1.AppError('Failed to generate reset token');
    }
    logger_1.logger.info('Password reset requested', {
        userId: user.id,
        email: user.email,
        ip: req.ip
    });
    res.json({
        success: true,
        message: 'If the email exists, a password reset link has been sent.'
    });
});
exports.resetPassword = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { token, newPassword } = req.body;
    const user = await User_1.default.findByPasswordResetToken(token);
    if (!user) {
        throw new errorHandler_1.AuthenticationError('Invalid or expired reset token');
    }
    await User_1.default.updatePassword(user.id, newPassword);
    logger_1.logger.info('Password reset successfully', {
        userId: user.id,
        email: user.email,
        ip: req.ip
    });
    res.json({
        success: true,
        message: 'Password reset successfully. Please login with your new password.'
    });
});
exports.changePassword = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;
    const user = await User_1.default.findById(userId);
    if (!user) {
        throw new errorHandler_1.NotFoundError('User');
    }
    const isValidPassword = await User_1.default.verifyPassword(user, currentPassword);
    if (!isValidPassword) {
        throw new errorHandler_1.AuthenticationError('Current password is incorrect');
    }
    await User_1.default.updatePassword(userId, newPassword);
    logger_1.logger.info('Password changed successfully', {
        userId,
        ip: req.ip
    });
    res.json({
        success: true,
        message: 'Password changed successfully'
    });
});
exports.verifyEmail = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { token } = req.params;
    const user = await User_1.default.verifyEmail(token);
    if (!user) {
        throw new errorHandler_1.AuthenticationError('Invalid or expired verification token');
    }
    logger_1.logger.info('Email verified successfully', {
        userId: user.id,
        email: user.email
    });
    res.json({
        success: true,
        message: 'Email verified successfully'
    });
});
exports.verifyPhone = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { token } = req.body;
    const userId = req.user.id;
    const success = await User_1.default.verifyPhone(userId, token);
    if (!success) {
        throw new errorHandler_1.AuthenticationError('Invalid verification code');
    }
    logger_1.logger.info('Phone verified successfully', {
        userId
    });
    res.json({
        success: true,
        message: 'Phone number verified successfully'
    });
});
exports.resendEmailVerification = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const user = await User_1.default.findById(userId);
    if (!user) {
        throw new errorHandler_1.NotFoundError('User');
    }
    if (user.email_verified_at) {
        throw new errorHandler_1.ValidationError('Email is already verified');
    }
    const token = crypto_1.default.randomBytes(32).toString('hex');
    await User_1.default.update(userId, { email_verification_token: token });
    res.json({
        success: true,
        message: 'Verification email sent successfully'
    });
});
exports.setup2FA = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const user = await User_1.default.findById(userId);
    if (!user) {
        throw new errorHandler_1.NotFoundError('User');
    }
    if (user.two_factor_enabled) {
        throw new errorHandler_1.ValidationError('Two-factor authentication is already enabled');
    }
    const secret = speakeasy_1.default.generateSecret({
        name: `Smart Tourist Safety (${user.email})`,
        issuer: 'Smart Tourist Safety'
    });
    const qrCodeUrl = await qrcode_1.default.toDataURL(secret.otpauth_url);
    const tempSecret = secret.base32;
    res.json({
        success: true,
        message: '2FA setup initiated',
        data: {
            secret: secret.base32,
            qrCode: qrCodeUrl,
            manualEntryKey: secret.base32
        }
    });
});
exports.verify2FA = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { token } = req.body;
    const userId = req.user.id;
    const secret = 'temp_secret';
    const verified = speakeasy_1.default.totp.verify({
        secret,
        encoding: 'base32',
        token,
        window: 2
    });
    if (!verified) {
        throw new errorHandler_1.AuthenticationError('Invalid 2FA code');
    }
    await User_1.default.update(userId, {
        two_factor_secret: secret,
        two_factor_enabled: true
    });
    logger_1.logger.info('2FA enabled successfully', { userId });
    res.json({
        success: true,
        message: 'Two-factor authentication enabled successfully'
    });
});
exports.disable2FA = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { password, token } = req.body;
    const userId = req.user.id;
    const user = await User_1.default.findById(userId);
    if (!user) {
        throw new errorHandler_1.NotFoundError('User');
    }
    const isValidPassword = await User_1.default.verifyPassword(user, password);
    if (!isValidPassword) {
        throw new errorHandler_1.AuthenticationError('Invalid password');
    }
    if (user.two_factor_enabled && user.two_factor_secret) {
        const verified = speakeasy_1.default.totp.verify({
            secret: user.two_factor_secret,
            encoding: 'base32',
            token,
            window: 2
        });
        if (!verified) {
            throw new errorHandler_1.AuthenticationError('Invalid 2FA code');
        }
    }
    await User_1.default.update(userId, {
        two_factor_secret: null,
        two_factor_enabled: false
    });
    logger_1.logger.info('2FA disabled successfully', { userId });
    res.json({
        success: true,
        message: 'Two-factor authentication disabled successfully'
    });
});
exports.getProfile = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const user = await User_1.default.findById(userId);
    if (!user) {
        throw new errorHandler_1.NotFoundError('User');
    }
    res.json({
        success: true,
        data: {
            user: {
                id: user.id,
                email: user.email,
                firstName: user.first_name,
                lastName: user.last_name,
                phoneNumber: user.phone_number,
                dateOfBirth: user.date_of_birth,
                nationality: user.nationality,
                role: user.role,
                permissions: user.permissions,
                isVerified: user.is_verified,
                emailVerified: !!user.email_verified_at,
                phoneVerified: !!user.phone_verified_at,
                twoFactorEnabled: user.two_factor_enabled,
                emergencyContact: user.emergency_contact,
                preferences: user.preferences,
                profileImageUrl: user.profile_image_url,
                lastLoginAt: user.last_login_at,
                createdAt: user.created_at,
                updatedAt: user.updated_at
            }
        }
    });
});
exports.default = {
    register: exports.register,
    login: exports.login,
    logout: exports.logout,
    refreshToken: exports.refreshToken,
    forgotPassword: exports.forgotPassword,
    resetPassword: exports.resetPassword,
    changePassword: exports.changePassword,
    verifyEmail: exports.verifyEmail,
    verifyPhone: exports.verifyPhone,
    resendEmailVerification: exports.resendEmailVerification,
    setup2FA: exports.setup2FA,
    verify2FA: exports.verify2FA,
    disable2FA: exports.disable2FA,
    getProfile: exports.getProfile
};
//# sourceMappingURL=authController.js.map