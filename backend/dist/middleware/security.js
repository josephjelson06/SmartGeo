"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.maintenanceMode = exports.emergencyBypass = exports.sanitizeInput = exports.hppProtection = exports.noSQLInjectionProtection = exports.xssProtection = exports.securityHeaders = exports.cspNonce = exports.deviceFingerprinting = exports.suspiciousActivityDetection = exports.ipWhitelist = exports.requestIdMiddleware = exports.speedLimiter = exports.uploadRateLimit = exports.locationRateLimit = exports.emergencyRateLimit = exports.authRateLimit = exports.generalRateLimit = exports.createRateLimit = exports.helmetConfig = exports.corsOptions = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const express_slow_down_1 = __importDefault(require("express-slow-down"));
const helmet_1 = __importDefault(require("helmet"));
const express_mongo_sanitize_1 = __importDefault(require("express-mongo-sanitize"));
const hpp_1 = __importDefault(require("hpp"));
const config_1 = require("../config/config");
const logger_1 = require("../utils/logger");
const crypto_1 = __importDefault(require("crypto"));
const jsdom_1 = require("jsdom");
const dompurify_1 = __importDefault(require("dompurify"));
const window = new jsdom_1.JSDOM('').window;
const DOMPurifyInstance = (0, dompurify_1.default)(window);
exports.corsOptions = {
    origin: (origin, callback) => {
        if (!origin)
            return callback(null, true);
        const allowedOrigins = config_1.config.security.allowedOrigins;
        if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
            callback(null, true);
        }
        else {
            logger_1.securityLogger.suspiciousActivity('', 'CORS violation', '', { origin, allowedOrigins });
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
        'Origin',
        'X-Requested-With',
        'Content-Type',
        'Accept',
        'Authorization',
        'X-API-Key',
        'X-Request-ID',
        'X-Device-ID',
        'X-App-Version'
    ],
    exposedHeaders: ['X-Request-ID', 'X-Rate-Limit-Remaining'],
    maxAge: 86400
};
exports.helmetConfig = (0, helmet_1.default)({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            fontSrc: ["'self'", 'https://fonts.gstatic.com'],
            imgSrc: ["'self'", 'data:', 'https:'],
            scriptSrc: ["'self'"],
            connectSrc: ["'self'", 'wss:', 'ws:'],
            frameSrc: ["'none'"],
            objectSrc: ["'none'"],
            upgradeInsecureRequests: []
        }
    },
    crossOriginEmbedderPolicy: false,
    hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
    }
});
const createRateLimit = (options) => {
    return (0, express_rate_limit_1.default)({
        windowMs: options.windowMs,
        max: options.max,
        message: {
            success: false,
            message: options.message || 'Too many requests, please try again later.',
            code: 'RATE_LIMIT_EXCEEDED'
        },
        standardHeaders: true,
        legacyHeaders: false,
        skipSuccessfulRequests: options.skipSuccessfulRequests || false,
        skipFailedRequests: options.skipFailedRequests || false,
        keyGenerator: options.keyGenerator || ((req) => {
            return (req.ip || 'unknown') + ':' + (req.user?.id || 'anonymous');
        }),
        handler: (req, res) => {
            logger_1.securityLogger.suspiciousActivity(req.user?.id || '', 'Rate limit exceeded', req.ip || 'unknown', { endpoint: req.path, method: req.method });
            res.status(429).json({
                success: false,
                message: options.message || 'Too many requests, please try again later.',
                code: 'RATE_LIMIT_EXCEEDED',
                retryAfter: Math.ceil(options.windowMs / 1000)
            });
        },
    });
};
exports.createRateLimit = createRateLimit;
exports.generalRateLimit = (0, exports.createRateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    message: 'Too many API requests, please try again later.'
});
exports.authRateLimit = (0, exports.createRateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many login attempts, please try again later.',
    skipSuccessfulRequests: true
});
exports.emergencyRateLimit = (0, exports.createRateLimit)({
    windowMs: 5 * 60 * 1000,
    max: 10,
    message: 'Emergency request limit reached. If this is a real emergency, please call local emergency services.'
});
exports.locationRateLimit = (0, exports.createRateLimit)({
    windowMs: 60 * 1000,
    max: 60,
    message: 'Location update rate limit exceeded.'
});
exports.uploadRateLimit = (0, exports.createRateLimit)({
    windowMs: 60 * 60 * 1000,
    max: 50,
    message: 'File upload limit exceeded, please try again later.'
});
exports.speedLimiter = (0, express_slow_down_1.default)({
    windowMs: 15 * 60 * 1000,
    delayAfter: 100,
    delayMs: () => 500,
    maxDelayMs: 20000,
    skipFailedRequests: true,
    skipSuccessfulRequests: false
});
const requestIdMiddleware = (req, res, next) => {
    const requestId = req.headers['x-request-id'] || crypto_1.default.randomUUID();
    req.headers['x-request-id'] = requestId;
    res.setHeader('X-Request-ID', requestId);
    next();
};
exports.requestIdMiddleware = requestIdMiddleware;
const ipWhitelist = (allowedIPs) => {
    return (req, res, next) => {
        const clientIP = req.ip || 'unknown';
        if (!allowedIPs.includes(clientIP) && !allowedIPs.includes('*')) {
            logger_1.securityLogger.suspiciousActivity('', 'IP not in whitelist', clientIP, { endpoint: req.path, allowedIPs });
            res.status(403).json({
                success: false,
                message: 'Access denied from this IP address.',
                code: 'IP_NOT_ALLOWED'
            });
            return;
        }
        next();
    };
};
exports.ipWhitelist = ipWhitelist;
const suspiciousActivityDetection = async (req, res, next) => {
    try {
        const clientIP = req.ip || 'unknown';
        const userAgent = req.get('User-Agent') || '';
        const userId = req.user?.id || 'anonymous';
        const suspiciousPatterns = [
            /('|(\-\-)|(;)|(\||\|)|(\*|\*))/i,
            /<script[^>]*>.*?<\/script>/gi,
            /\.\.[\/\\]/,
            /(;|\||&|`|\$\(|\$\{)/
        ];
        const requestData = JSON.stringify({
            url: req.url,
            body: req.body,
            query: req.query,
            headers: req.headers
        });
        for (const pattern of suspiciousPatterns) {
            if (pattern.test(requestData)) {
                logger_1.securityLogger.suspiciousActivity(userId, 'Suspicious request pattern detected', clientIP, {
                    pattern: pattern.toString(),
                    url: req.url,
                    method: req.method,
                    userAgent
                });
                logger_1.logger.warn('Suspicious activity detected but not blocked (Redis integration pending)', {
                    clientIP,
                    pattern: pattern.toString(),
                    url: req.url
                });
                break;
            }
        }
        next();
    }
    catch (error) {
        logger_1.logger.error('Suspicious activity detection error:', error);
        next();
    }
};
exports.suspiciousActivityDetection = suspiciousActivityDetection;
const deviceFingerprinting = async (req, res, next) => {
    try {
        const deviceId = req.headers['x-device-id'];
        const userAgent = req.get('User-Agent') || '';
        const acceptLanguage = req.get('Accept-Language') || '';
        const acceptEncoding = req.get('Accept-Encoding') || '';
        const fingerprint = crypto_1.default
            .createHash('sha256')
            .update(`${userAgent}:${acceptLanguage}:${acceptEncoding}:${req.ip}`)
            .digest('hex');
        req.headers['x-device-fingerprint'] = fingerprint;
        if (req.user && deviceId) {
            const deviceInfo = {
                deviceId,
                fingerprint,
                userAgent,
                lastSeen: new Date().toISOString(),
                ip: req.ip
            };
            logger_1.logger.info('Device fingerprint captured (Redis storage pending)', { deviceId, userId: req.user.id });
        }
        next();
    }
    catch (error) {
        logger_1.logger.error('Device fingerprinting error:', error);
        next();
    }
};
exports.deviceFingerprinting = deviceFingerprinting;
const cspNonce = (req, res, next) => {
    res.locals.nonce = crypto_1.default.randomBytes(16).toString('base64');
    next();
};
exports.cspNonce = cspNonce;
const securityHeaders = (req, res, next) => {
    res.removeHeader('X-Powered-By');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    const requestId = req.headers['x-request-id'];
    if (requestId) {
        res.setHeader('X-Request-ID', requestId);
    }
    next();
};
exports.securityHeaders = securityHeaders;
const xssProtection = (req, res, next) => {
    try {
        if (req.body && typeof req.body === 'object') {
            req.body = sanitizeWithDOMPurify(req.body);
        }
        if (req.query && typeof req.query === 'object') {
            req.query = sanitizeWithDOMPurify(req.query);
        }
        if (req.params && typeof req.params === 'object') {
            req.params = sanitizeWithDOMPurify(req.params);
        }
        next();
    }
    catch (error) {
        logger_1.logger.error('XSS protection error:', error);
        next();
    }
};
exports.xssProtection = xssProtection;
exports.noSQLInjectionProtection = (0, express_mongo_sanitize_1.default)({
    replaceWith: '_',
    onSanitize: ({ req, key }) => {
        logger_1.securityLogger.suspiciousActivity(req.user?.id || '', 'NoSQL injection attempt detected', req.ip || 'unknown', { key, endpoint: req.path, method: req.method });
    }
});
exports.hppProtection = (0, hpp_1.default)({
    whitelist: ['tags', 'categories', 'sort']
});
const sanitizeInput = (req, res, next) => {
    if (req.body && typeof req.body === 'object') {
        req.body = sanitizeObject(req.body);
    }
    if (req.query && typeof req.query === 'object') {
        req.query = sanitizeObject(req.query);
    }
    next();
};
exports.sanitizeInput = sanitizeInput;
function sanitizeWithDOMPurify(obj) {
    if (typeof obj !== 'object' || obj === null) {
        if (typeof obj === 'string') {
            return DOMPurifyInstance.sanitize(obj, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
        }
        return obj;
    }
    if (Array.isArray(obj)) {
        return obj.map(sanitizeWithDOMPurify);
    }
    const sanitized = {};
    for (const [key, value] of Object.entries(obj)) {
        if (key.startsWith('__') || key.includes('prototype')) {
            continue;
        }
        if (typeof value === 'string') {
            sanitized[key] = DOMPurifyInstance.sanitize(value, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
        }
        else {
            sanitized[key] = sanitizeWithDOMPurify(value);
        }
    }
    return sanitized;
}
function sanitizeObject(obj) {
    if (typeof obj !== 'object' || obj === null) {
        return obj;
    }
    if (Array.isArray(obj)) {
        return obj.map(sanitizeObject);
    }
    const sanitized = {};
    for (const [key, value] of Object.entries(obj)) {
        if (key.startsWith('__') || key.includes('prototype')) {
            continue;
        }
        if (typeof value === 'string') {
            sanitized[key] = value
                .replace(/<script[^>]*>.*?<\/script>/gi, '')
                .replace(/javascript:/gi, '')
                .replace(/on\w+\s*=/gi, '');
        }
        else {
            sanitized[key] = sanitizeObject(value);
        }
    }
    return sanitized;
}
const emergencyBypass = (req, res, next) => {
    req.headers['x-emergency-bypass'] = 'true';
    next();
};
exports.emergencyBypass = emergencyBypass;
const maintenanceMode = async (req, res, next) => {
    try {
        const isMaintenanceMode = process.env.MAINTENANCE_MODE || 'false';
        if (isMaintenanceMode === 'true') {
            const allowedPaths = ['/api/emergency', '/api/health'];
            const isAllowedPath = allowedPaths.some(path => req.path.startsWith(path));
            const isAdmin = req.user?.role === 'admin' || req.user?.role === 'super_admin';
            if (!isAllowedPath && !isAdmin) {
                res.status(503).json({
                    success: false,
                    message: 'System is currently under maintenance. Please try again later.',
                    code: 'MAINTENANCE_MODE'
                });
                return;
            }
        }
        next();
    }
    catch (error) {
        logger_1.logger.error('Maintenance mode check error:', error);
        next();
    }
};
exports.maintenanceMode = maintenanceMode;
exports.default = {
    corsOptions: exports.corsOptions,
    helmetConfig: exports.helmetConfig,
    generalRateLimit: exports.generalRateLimit,
    authRateLimit: exports.authRateLimit,
    emergencyRateLimit: exports.emergencyRateLimit,
    locationRateLimit: exports.locationRateLimit,
    uploadRateLimit: exports.uploadRateLimit,
    speedLimiter: exports.speedLimiter,
    requestIdMiddleware: exports.requestIdMiddleware,
    ipWhitelist: exports.ipWhitelist,
    suspiciousActivityDetection: exports.suspiciousActivityDetection,
    deviceFingerprinting: exports.deviceFingerprinting,
    cspNonce: exports.cspNonce,
    securityHeaders: exports.securityHeaders,
    sanitizeInput: exports.sanitizeInput,
    xssProtection: exports.xssProtection,
    noSQLInjectionProtection: exports.noSQLInjectionProtection,
    hppProtection: exports.hppProtection,
    emergencyBypass: exports.emergencyBypass,
    maintenanceMode: exports.maintenanceMode
};
//# sourceMappingURL=security.js.map