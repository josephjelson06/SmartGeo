"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const auth_1 = require("../utils/auth");
const database_1 = require("../config/database");
const logger_1 = require("../utils/logger");
const redis_1 = require("../config/redis");
class AuthController {
    static async register(req, res) {
        try {
            const { email, password, firstName, lastName, phone, role = 'tourist' } = req.body;
            const passwordValidation = auth_1.PasswordValidator.validate(password);
            if (!passwordValidation.isValid) {
                res.status(400).json({
                    success: false,
                    message: 'Password does not meet security requirements',
                    errors: passwordValidation.errors
                });
                return;
            }
            const existingUser = await database_1.dbQueries.users.findByEmail(email);
            if (existingUser) {
                logger_1.securityLogger.loginFailure(email, 'Registration attempt with existing email', req.ip, req.get('User-Agent'));
                res.status(409).json({
                    success: false,
                    message: 'User with this email already exists',
                    code: 'USER_EXISTS'
                });
                return;
            }
            const hashedPassword = await auth_1.AuthUtils.hashPassword(password);
            const userData = {
                email: email.toLowerCase(),
                password: hashedPassword,
                first_name: firstName,
                last_name: lastName,
                phone: phone || null,
                role: role,
                status: 'active',
                email_verified: false,
                token_version: 1,
                created_at: new Date(),
                updated_at: new Date()
            };
            const [newUser] = await database_1.dbQueries.users.create(userData);
            const tokenPair = auth_1.AuthUtils.generateTokenPair({
                userId: newUser.id,
                email: newUser.email,
                role: newUser.role
            }, newUser.token_version);
            try {
                await redis_1.redisUtils.session.set(`refresh_token:${newUser.id}`, { refreshToken: tokenPair.refreshToken, tokenVersion: newUser.token_version }, 7 * 24 * 60 * 60);
            }
            catch (redisError) {
                logger_1.logger.warn('Failed to store refresh token in Redis:', redisError);
            }
            logger_1.securityLogger.loginSuccess(newUser.email, req.ip, req.get('User-Agent'));
            logger_1.logger.info(`New user registered: ${newUser.email}`);
            res.status(201).json({
                success: true,
                message: 'User registered successfully',
                data: {
                    user: {
                        id: newUser.id,
                        email: newUser.email,
                        firstName: newUser.first_name,
                        lastName: newUser.last_name,
                        role: newUser.role,
                        status: newUser.status,
                        emailVerified: newUser.email_verified
                    },
                    tokens: tokenPair
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Registration error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error during registration',
                code: 'REGISTRATION_ERROR'
            });
        }
    }
    static async login(req, res) {
        try {
            const { email, password } = req.body;
            const user = await database_1.dbQueries.users.findByEmail(email.toLowerCase());
            if (!user) {
                logger_1.securityLogger.loginFailure(email, 'User not found', req.ip, req.get('User-Agent'));
                res.status(401).json({
                    success: false,
                    message: 'Invalid email or password',
                    code: 'INVALID_CREDENTIALS'
                });
                return;
            }
            if (user.status !== 'active') {
                logger_1.securityLogger.loginFailure(email, `User status: ${user.status}`, req.ip, req.get('User-Agent'));
                res.status(401).json({
                    success: false,
                    message: 'Account is not active',
                    code: 'ACCOUNT_INACTIVE'
                });
                return;
            }
            const isPasswordValid = await auth_1.AuthUtils.comparePassword(password, user.password);
            if (!isPasswordValid) {
                logger_1.securityLogger.loginFailure(email, 'Invalid password', req.ip, req.get('User-Agent'));
                res.status(401).json({
                    success: false,
                    message: 'Invalid email or password',
                    code: 'INVALID_CREDENTIALS'
                });
                return;
            }
            const tokenPair = auth_1.AuthUtils.generateTokenPair({
                userId: user.id,
                email: user.email,
                role: user.role
            }, user.token_version);
            try {
                await redis_1.redisUtils.session.set(`refresh_token:${user.id}`, { refreshToken: tokenPair.refreshToken, tokenVersion: user.token_version }, 7 * 24 * 60 * 60);
            }
            catch (redisError) {
                logger_1.logger.warn('Failed to store refresh token in Redis:', redisError);
            }
            await database_1.dbQueries.users.update(user.id.toString(), {
                last_login: new Date(),
                updated_at: new Date()
            });
            logger_1.securityLogger.loginSuccess(user.email, req.ip, req.get('User-Agent'));
            logger_1.logger.info(`User logged in: ${user.email}`);
            res.status(200).json({
                success: true,
                message: 'Login successful',
                data: {
                    user: {
                        id: user.id,
                        email: user.email,
                        firstName: user.first_name,
                        lastName: user.last_name,
                        role: user.role,
                        status: user.status,
                        emailVerified: user.email_verified,
                        lastLogin: user.last_login
                    },
                    tokens: tokenPair
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Login error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error during login',
                code: 'LOGIN_ERROR'
            });
        }
    }
    static async refreshToken(req, res) {
        try {
            const { refreshToken } = req.body;
            if (!refreshToken) {
                res.status(400).json({
                    success: false,
                    message: 'Refresh token is required',
                    code: 'REFRESH_TOKEN_MISSING'
                });
                return;
            }
            const decoded = auth_1.AuthUtils.verifyRefreshToken(refreshToken);
            const user = await database_1.dbQueries.users.findById(decoded.userId.toString());
            if (!user) {
                res.status(401).json({
                    success: false,
                    message: 'User not found',
                    code: 'USER_NOT_FOUND'
                });
                return;
            }
            if (user.status !== 'active') {
                res.status(401).json({
                    success: false,
                    message: 'Account is not active',
                    code: 'ACCOUNT_INACTIVE'
                });
                return;
            }
            if (user.token_version !== decoded.tokenVersion) {
                res.status(401).json({
                    success: false,
                    message: 'Refresh token has been revoked',
                    code: 'TOKEN_REVOKED'
                });
                return;
            }
            const newAccessToken = auth_1.AuthUtils.generateAccessToken({
                userId: user.id,
                email: user.email,
                role: user.role
            });
            logger_1.logger.info(`Access token refreshed for user: ${user.email}`);
            res.status(200).json({
                success: true,
                message: 'Token refreshed successfully',
                data: {
                    accessToken: newAccessToken,
                    expiresIn: '15m'
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Token refresh error:', error);
            if (error instanceof Error) {
                if (error.message.includes('expired')) {
                    res.status(401).json({
                        success: false,
                        message: 'Refresh token expired',
                        code: 'REFRESH_TOKEN_EXPIRED'
                    });
                    return;
                }
                if (error.message.includes('invalid')) {
                    res.status(401).json({
                        success: false,
                        message: 'Invalid refresh token',
                        code: 'REFRESH_TOKEN_INVALID'
                    });
                    return;
                }
            }
            res.status(500).json({
                success: false,
                message: 'Internal server error during token refresh',
                code: 'TOKEN_REFRESH_ERROR'
            });
        }
    }
    static async logout(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId) {
                res.status(400).json({
                    success: false,
                    message: 'User ID not found in request',
                    code: 'USER_ID_MISSING'
                });
                return;
            }
            try {
                await redis_1.redisUtils.session.delete(`refresh_token:${userId}`);
            }
            catch (redisError) {
                logger_1.logger.warn('Failed to remove refresh token from Redis:', redisError);
            }
            const currentUser = await database_1.dbQueries.users.findById(userId.toString());
            if (!currentUser) {
                res.status(404).json({
                    success: false,
                    message: 'User not found',
                    code: 'USER_NOT_FOUND'
                });
                return;
            }
            await database_1.dbQueries.users.update(userId.toString(), {
                token_version: currentUser.token_version + 1,
                updated_at: new Date()
            });
            logger_1.logger.info(`User logged out: ${req.user?.email}`);
            res.status(200).json({
                success: true,
                message: 'Logout successful'
            });
        }
        catch (error) {
            logger_1.logger.error('Logout error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error during logout',
                code: 'LOGOUT_ERROR'
            });
        }
    }
    static async getProfile(req, res) {
        try {
            const userId = req.user?.id;
            if (!userId) {
                res.status(400).json({
                    success: false,
                    message: 'User ID not found in request',
                    code: 'USER_ID_MISSING'
                });
                return;
            }
            const user = await database_1.dbQueries.users.findById(userId.toString());
            if (!user) {
                res.status(404).json({
                    success: false,
                    message: 'User not found',
                    code: 'USER_NOT_FOUND'
                });
                return;
            }
            res.status(200).json({
                success: true,
                message: 'Profile retrieved successfully',
                data: {
                    user: {
                        id: user.id,
                        email: user.email,
                        firstName: user.first_name,
                        lastName: user.last_name,
                        phone: user.phone,
                        role: user.role,
                        status: user.status,
                        emailVerified: user.email_verified,
                        createdAt: user.created_at,
                        lastLogin: user.last_login
                    }
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Get profile error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while retrieving profile',
                code: 'PROFILE_ERROR'
            });
        }
    }
    static async changePassword(req, res) {
        try {
            const { currentPassword, newPassword } = req.body;
            const userId = req.user?.id;
            if (!userId) {
                res.status(400).json({
                    success: false,
                    message: 'User ID not found in request',
                    code: 'USER_ID_MISSING'
                });
                return;
            }
            const passwordValidation = auth_1.PasswordValidator.validate(newPassword);
            if (!passwordValidation.isValid) {
                res.status(400).json({
                    success: false,
                    message: 'New password does not meet security requirements',
                    errors: passwordValidation.errors
                });
                return;
            }
            const user = await database_1.dbQueries.users.findById(userId.toString());
            if (!user) {
                res.status(404).json({
                    success: false,
                    message: 'User not found',
                    code: 'USER_NOT_FOUND'
                });
                return;
            }
            const isCurrentPasswordValid = await auth_1.AuthUtils.comparePassword(currentPassword, user.password);
            if (!isCurrentPasswordValid) {
                res.status(400).json({
                    success: false,
                    message: 'Current password is incorrect',
                    code: 'INVALID_CURRENT_PASSWORD'
                });
                return;
            }
            const hashedNewPassword = await auth_1.AuthUtils.hashPassword(newPassword);
            await database_1.dbQueries.users.update(userId.toString(), {
                password: hashedNewPassword,
                token_version: user.token_version + 1,
                updated_at: new Date()
            });
            try {
                await redis_1.redisUtils.session.delete(`refresh_token:${userId}`);
            }
            catch (redisError) {
                logger_1.logger.warn('Failed to remove refresh tokens from Redis:', redisError);
            }
            logger_1.logger.info(`Password changed for user: ${user.email}`);
            logger_1.securityLogger.loginSuccess(user.email, req.ip, req.get('User-Agent'), 'Password changed');
            res.status(200).json({
                success: true,
                message: 'Password changed successfully. Please login again with your new password.'
            });
        }
        catch (error) {
            logger_1.logger.error('Change password error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while changing password',
                code: 'PASSWORD_CHANGE_ERROR'
            });
        }
    }
}
exports.AuthController = AuthController;
exports.default = AuthController;
//# sourceMappingURL=auth.js.map