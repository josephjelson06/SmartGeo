"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PasswordValidator = exports.AuthUtils = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const config_1 = require("../config/config");
const logger_1 = require("./logger");
class AuthUtils {
    static generateAccessToken(payload) {
        try {
            const options = {
                expiresIn: config_1.config.jwt.accessTokenExpiry,
                issuer: 'smart-tourist-safety',
                audience: 'tourist-app'
            };
            return jsonwebtoken_1.default.sign(payload, config_1.config.jwt.secret, options);
        }
        catch (error) {
            logger_1.logger.error('Error generating access token:', error);
            throw new Error('Failed to generate access token');
        }
    }
    static generateRefreshToken(payload) {
        try {
            const options = {
                expiresIn: config_1.config.jwt.refreshTokenExpiry,
                issuer: 'smart-tourist-safety',
                audience: 'tourist-app'
            };
            return jsonwebtoken_1.default.sign(payload, config_1.config.jwt.refreshSecret, options);
        }
        catch (error) {
            logger_1.logger.error('Error generating refresh token:', error);
            throw new Error('Failed to generate refresh token');
        }
    }
    static verifyAccessToken(token) {
        try {
            const decoded = jsonwebtoken_1.default.verify(token, config_1.config.jwt.secret, {
                issuer: 'smart-tourist-safety',
                audience: 'tourist-app'
            });
            return decoded;
        }
        catch (error) {
            if (error instanceof jsonwebtoken_1.default.TokenExpiredError) {
                throw new Error('Access token expired');
            }
            else if (error instanceof jsonwebtoken_1.default.JsonWebTokenError) {
                throw new Error('Invalid access token');
            }
            else {
                logger_1.logger.error('Error verifying access token:', error);
                throw new Error('Token verification failed');
            }
        }
    }
    static verifyRefreshToken(token) {
        try {
            const decoded = jsonwebtoken_1.default.verify(token, config_1.config.jwt.refreshSecret, {
                issuer: 'smart-tourist-safety',
                audience: 'tourist-app'
            });
            return decoded;
        }
        catch (error) {
            if (error instanceof jsonwebtoken_1.default.TokenExpiredError) {
                throw new Error('Refresh token expired');
            }
            else if (error instanceof jsonwebtoken_1.default.JsonWebTokenError) {
                throw new Error('Invalid refresh token');
            }
            else {
                logger_1.logger.error('Error verifying refresh token:', error);
                throw new Error('Token verification failed');
            }
        }
    }
    static async hashPassword(password) {
        try {
            const saltRounds = 12;
            return await bcryptjs_1.default.hash(password, saltRounds);
        }
        catch (error) {
            logger_1.logger.error('Error hashing password:', error);
            throw new Error('Failed to hash password');
        }
    }
    static async comparePassword(password, hashedPassword) {
        try {
            return await bcryptjs_1.default.compare(password, hashedPassword);
        }
        catch (error) {
            logger_1.logger.error('Error comparing password:', error);
            throw new Error('Failed to compare password');
        }
    }
    static generateSecureToken(length = 32) {
        const crypto = require('crypto');
        return crypto.randomBytes(length).toString('hex');
    }
    static extractTokenFromHeader(authHeader) {
        if (!authHeader) {
            return null;
        }
        const parts = authHeader.split(' ');
        if (parts.length !== 2 || parts[0] !== 'Bearer') {
            return null;
        }
        return parts[1];
    }
    static generateTokenPair(userPayload, tokenVersion = 1) {
        const accessToken = this.generateAccessToken(userPayload);
        const refreshToken = this.generateRefreshToken({
            userId: userPayload.userId,
            tokenVersion
        });
        return {
            accessToken,
            refreshToken,
            expiresIn: config_1.config.jwt.accessTokenExpiry
        };
    }
}
exports.AuthUtils = AuthUtils;
class PasswordValidator {
    static MIN_LENGTH = 8;
    static MAX_LENGTH = 128;
    static validate(password) {
        const errors = [];
        if (password.length < this.MIN_LENGTH) {
            errors.push(`Password must be at least ${this.MIN_LENGTH} characters long`);
        }
        if (password.length > this.MAX_LENGTH) {
            errors.push(`Password must not exceed ${this.MAX_LENGTH} characters`);
        }
        if (!/[a-z]/.test(password)) {
            errors.push('Password must contain at least one lowercase letter');
        }
        if (!/[A-Z]/.test(password)) {
            errors.push('Password must contain at least one uppercase letter');
        }
        if (!/\d/.test(password)) {
            errors.push('Password must contain at least one number');
        }
        if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
            errors.push('Password must contain at least one special character');
        }
        const commonPatterns = [
            /123456/,
            /password/i,
            /qwerty/i,
            /admin/i
        ];
        for (const pattern of commonPatterns) {
            if (pattern.test(password)) {
                errors.push('Password contains common patterns and is not secure');
                break;
            }
        }
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    static generateSecurePassword(length = 16) {
        const lowercase = 'abcdefghijklmnopqrstuvwxyz';
        const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const numbers = '0123456789';
        const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
        const allChars = lowercase + uppercase + numbers + symbols;
        const crypto = require('crypto');
        let password = '';
        password += lowercase[crypto.randomInt(0, lowercase.length)];
        password += uppercase[crypto.randomInt(0, uppercase.length)];
        password += numbers[crypto.randomInt(0, numbers.length)];
        password += symbols[crypto.randomInt(0, symbols.length)];
        for (let i = 4; i < length; i++) {
            password += allChars[crypto.randomInt(0, allChars.length)];
        }
        return password.split('').sort(() => crypto.randomInt(-1, 2)).join('');
    }
}
exports.PasswordValidator = PasswordValidator;
exports.default = AuthUtils;
//# sourceMappingURL=auth.js.map