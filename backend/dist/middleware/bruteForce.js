"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleBruteForceError = exports.createBruteForceMiddleware = exports.generalBruteForce = exports.passwordResetBruteForce = exports.authBruteForce = void 0;
const express_brute_1 = __importDefault(require("express-brute"));
const security_1 = require("../config/security");
const logger_1 = require("../utils/logger");
const store = new express_brute_1.default.MemoryStore();
exports.authBruteForce = new express_brute_1.default(store, {
    freeRetries: security_1.securityConfig.bruteForce.freeRetries,
    minWait: security_1.securityConfig.bruteForce.minWait,
    maxWait: security_1.securityConfig.bruteForce.maxWait,
    failuresBeforeDelay: security_1.securityConfig.bruteForce.failuresBeforeDelay,
    handleStoreError: (error) => {
        logger_1.logger.error('Brute force store error:', error);
        throw error;
    },
    refreshTimeoutOnRequest: false,
    attachResetToRequest: true,
    refreshTimeoutOnSuccess: true,
    skipFailedRequests: false,
    skipSuccessfulRequests: true,
    keyGenerator: (req, res, next) => {
        const identifier = req.body?.email || req.body?.username || req.ip || 'unknown';
        return `auth:${req.ip}:${identifier}`;
    },
    lifetime: 24 * 60 * 60,
});
exports.passwordResetBruteForce = new express_brute_1.default(store, {
    freeRetries: 3,
    minWait: 5 * 60 * 1000,
    maxWait: 60 * 60 * 1000,
    failuresBeforeDelay: 2,
    handleStoreError: (error) => {
        logger_1.logger.error('Password reset brute force store error:', error);
        throw error;
    },
    keyGenerator: (req, res, next) => {
        const email = req.body?.email || 'unknown';
        return `password_reset:${req.ip}:${email}`;
    },
    lifetime: 24 * 60 * 60,
});
exports.generalBruteForce = new express_brute_1.default(store, {
    freeRetries: 100,
    minWait: 1000,
    maxWait: 15 * 60 * 1000,
    failuresBeforeDelay: 50,
    handleStoreError: (error) => {
        logger_1.logger.error('General brute force store error:', error);
        throw error;
    },
    keyGenerator: (req, res, next) => {
        return `general:${req.ip}`;
    },
    lifetime: 60 * 60,
});
const createBruteForceMiddleware = (options) => {
    const bruteForce = new express_brute_1.default(store, {
        freeRetries: options.freeRetries || security_1.securityConfig.bruteForce.freeRetries,
        minWait: options.minWait || security_1.securityConfig.bruteForce.minWait,
        maxWait: options.maxWait || security_1.securityConfig.bruteForce.maxWait,
        failuresBeforeDelay: security_1.securityConfig.bruteForce.failuresBeforeDelay,
        handleStoreError: (error) => {
            logger_1.logger.error(`${options.name} brute force store error:`, error);
            throw error;
        },
        keyGenerator: (req, res, next) => {
            const key = options.keyGenerator ? options.keyGenerator(req) : `${options.name}:${req.ip}`;
            return key;
        },
        lifetime: 24 * 60 * 60,
    });
    return {
        prevent: bruteForce.prevent,
        reset: (req, res, next) => {
            const key = options.keyGenerator ? options.keyGenerator(req) : `${options.name}:${req.ip}`;
            bruteForce.reset(key, (error) => {
                if (error) {
                    logger_1.logger.error(`Failed to reset brute force for ${options.name}:`, error);
                }
                else {
                    logger_1.logger.info(`Brute force reset for ${options.name}:`, { key });
                }
                next();
            });
        }
    };
};
exports.createBruteForceMiddleware = createBruteForceMiddleware;
const handleBruteForceError = (error, req, res, next) => {
    if (error instanceof express_brute_1.default.BruteForceError) {
        const retryAfter = Math.ceil(error.nextValidRequestDate.getTime() / 1000);
        logger_1.securityLogger.suspiciousActivity(req.user?.id || '', 'Brute force attack detected', req.ip || 'unknown', {
            endpoint: req.path,
            method: req.method,
            retryAfter,
            userAgent: req.get('User-Agent')
        });
        res.status(429).json({
            success: false,
            message: 'Too many failed attempts. Please try again later.',
            code: 'BRUTE_FORCE_PROTECTION',
            retryAfter,
            nextValidRequestDate: error.nextValidRequestDate
        });
        return;
    }
    next(error);
};
exports.handleBruteForceError = handleBruteForceError;
exports.default = {
    authBruteForce: exports.authBruteForce,
    passwordResetBruteForce: exports.passwordResetBruteForce,
    generalBruteForce: exports.generalBruteForce,
    createBruteForceMiddleware: exports.createBruteForceMiddleware,
    handleBruteForceError: exports.handleBruteForceError
};
//# sourceMappingURL=bruteForce.js.map