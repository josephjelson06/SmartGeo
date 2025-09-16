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
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireApiKey = exports.requireSelfOrAdmin = exports.requireTouristOrAdmin = exports.requireEmergencyResponder = exports.requireAdmin = exports.requirePermission = exports.requireRole = exports.optionalAuthMiddleware = exports.authMiddleware = void 0;
const jwt = __importStar(require("jsonwebtoken"));
const config_1 = require("../config/config");
const logger_1 = require("../utils/logger");
const database_1 = require("../config/database");
const authMiddleware = async (req, res, next) => {
    try {
        const token = extractToken(req);
        if (!token) {
            logger_1.securityLogger.loginFailure('', 'No token provided', req.ip, req.get('User-Agent'));
            res.status(401).json({
                success: false,
                message: 'Access denied. No token provided.',
                code: 'NO_TOKEN'
            });
            return;
        }
        const decoded = jwt.verify(token, config_1.config.jwt.secret);
        const sessionData = null;
        if (!sessionData) {
            logger_1.securityLogger.loginFailure(decoded.email, 'Session expired', req.ip, req.get('User-Agent'));
            res.status(401).json({
                success: false,
                message: 'Session expired. Please login again.',
                code: 'SESSION_EXPIRED'
            });
            return;
        }
        const user = await database_1.dbQueries.users.findById(decoded.userId);
        if (!user || !user.is_active) {
            logger_1.securityLogger.suspiciousActivity(decoded.userId, 'Inactive user attempted access', req.ip, { email: decoded.email });
            res.status(401).json({
                success: false,
                message: 'User account is inactive.',
                code: 'USER_INACTIVE'
            });
            return;
        }
        if (user.role !== decoded.role) {
            logger_1.securityLogger.suspiciousActivity(decoded.userId, 'Role mismatch in token', req.ip, { tokenRole: decoded.role, actualRole: user.role });
            res.status(401).json({
                success: false,
                message: 'User permissions have changed. Please login again.',
                code: 'ROLE_CHANGED'
            });
            return;
        }
        req.user = {
            id: decoded.userId,
            email: decoded.email,
            role: decoded.role,
            permissions: user.permissions || [],
            sessionId: decoded.sessionId
        };
        next();
    }
    catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            logger_1.securityLogger.loginFailure('', `Invalid token: ${error.message}`, req.ip || 'unknown', req.get('User-Agent'));
            res.status(401).json({
                success: false,
                message: 'Invalid token.',
                code: 'INVALID_TOKEN'
            });
            return;
        }
        if (error instanceof jwt.TokenExpiredError) {
            logger_1.securityLogger.loginFailure('', 'Token expired', req.ip || 'unknown', req.get('User-Agent'));
            res.status(401).json({
                success: false,
                message: 'Token expired. Please login again.',
                code: 'TOKEN_EXPIRED'
            });
            return;
        }
        logger_1.logger.error('Authentication middleware error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during authentication.',
            code: 'AUTH_ERROR'
        });
    }
};
exports.authMiddleware = authMiddleware;
const optionalAuthMiddleware = async (req, res, next) => {
    try {
        const token = extractToken(req);
        if (!token) {
            next();
            return;
        }
        const decoded = jwt.verify(token, config_1.config.jwt.secret);
        if (true) {
            const user = await database_1.dbQueries.users.findById(decoded.userId);
            if (user && user.is_active) {
                req.user = {
                    id: decoded.userId,
                    email: decoded.email,
                    role: decoded.role,
                    permissions: user.permissions || [],
                    sessionId: decoded.sessionId
                };
            }
        }
        next();
    }
    catch (error) {
        next();
    }
};
exports.optionalAuthMiddleware = optionalAuthMiddleware;
const requireRole = (allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            res.status(401).json({
                success: false,
                message: 'Authentication required.',
                code: 'AUTH_REQUIRED'
            });
            return;
        }
        if (!allowedRoles.includes(req.user.role)) {
            logger_1.securityLogger.suspiciousActivity(req.user.id, 'Unauthorized role access attempt', req.ip || 'unknown', { userRole: req.user.role, requiredRoles: allowedRoles, endpoint: req.path });
            res.status(403).json({
                success: false,
                message: 'Insufficient permissions.',
                code: 'INSUFFICIENT_PERMISSIONS'
            });
            return;
        }
        next();
    };
};
exports.requireRole = requireRole;
const requirePermission = (requiredPermissions) => {
    return (req, res, next) => {
        if (!req.user) {
            res.status(401).json({
                success: false,
                message: 'Authentication required.',
                code: 'AUTH_REQUIRED'
            });
            return;
        }
        const hasPermission = requiredPermissions.every(permission => req.user.permissions.includes(permission));
        if (!hasPermission) {
            logger_1.securityLogger.suspiciousActivity(req.user.id, 'Unauthorized permission access attempt', req.ip || 'unknown', {
                userPermissions: req.user.permissions,
                requiredPermissions,
                endpoint: req.path
            });
            res.status(403).json({
                success: false,
                message: 'Insufficient permissions.',
                code: 'INSUFFICIENT_PERMISSIONS'
            });
            return;
        }
        next();
    };
};
exports.requirePermission = requirePermission;
exports.requireAdmin = (0, exports.requireRole)(['admin', 'super_admin']);
exports.requireEmergencyResponder = (0, exports.requireRole)(['admin', 'police', 'medical', 'fire_department']);
exports.requireTouristOrAdmin = (0, exports.requireRole)(['tourist', 'admin', 'super_admin']);
const requireSelfOrAdmin = (userIdParam = 'id') => {
    return (req, res, next) => {
        if (!req.user) {
            res.status(401).json({
                success: false,
                message: 'Authentication required.',
                code: 'AUTH_REQUIRED'
            });
            return;
        }
        const targetUserId = req.params[userIdParam];
        const isAdmin = ['admin', 'super_admin'].includes(req.user.role);
        const isSelf = req.user.id === targetUserId;
        if (!isAdmin && !isSelf) {
            logger_1.securityLogger.suspiciousActivity(req.user.id, 'Unauthorized access to other user data', req.ip || 'unknown', { targetUserId, endpoint: req.path });
            res.status(403).json({
                success: false,
                message: 'You can only access your own data.',
                code: 'ACCESS_DENIED'
            });
            return;
        }
        next();
    };
};
exports.requireSelfOrAdmin = requireSelfOrAdmin;
const requireApiKey = async (req, res, next) => {
    try {
        const apiKey = req.headers['x-api-key'];
        if (!apiKey) {
            res.status(401).json({
                success: false,
                message: 'API key required.',
                code: 'API_KEY_REQUIRED'
            });
            return;
        }
        const isValidApiKey = await validateApiKey(apiKey);
        if (!isValidApiKey) {
            logger_1.securityLogger.suspiciousActivity('', 'Invalid API key used', req.ip || 'unknown', { apiKey: apiKey.substring(0, 8) + '...', endpoint: req.path });
            res.status(401).json({
                success: false,
                message: 'Invalid API key.',
                code: 'INVALID_API_KEY'
            });
            return;
        }
        next();
    }
    catch (error) {
        logger_1.logger.error('API key authentication error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during API key authentication.',
            code: 'API_KEY_ERROR'
        });
    }
};
exports.requireApiKey = requireApiKey;
function extractToken(req) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        return authHeader.substring(7);
    }
    if (req.query.token && typeof req.query.token === 'string') {
        return req.query.token;
    }
    if (req.cookies && req.cookies.token) {
        return req.cookies.token;
    }
    return null;
}
async function validateApiKey(apiKey) {
    try {
        const isValid = false;
        return isValid;
    }
    catch (error) {
        logger_1.logger.error('API key validation error:', error);
        return false;
    }
}
exports.default = exports.authMiddleware;
//# sourceMappingURL=auth.js.map