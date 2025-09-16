"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.attackPatternDetector = exports.corsOptions = exports.securityLogger = exports.securityHeaders = exports.requestSizeLimiter = exports.createIPWhitelist = exports.helmetConfig = exports.locationRateLimit = exports.emergencyRateLimit = exports.authRateLimit = exports.apiRateLimit = exports.createSpeedLimit = exports.createRateLimit = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const express_slow_down_1 = __importDefault(require("express-slow-down"));
const helmet_1 = __importDefault(require("helmet"));
const logger_1 = require("./logger");
const createRateLimit = (options) => {
    return (0, express_rate_limit_1.default)({
        windowMs: options.windowMs || 15 * 60 * 1000,
        max: options.max || 100,
        message: options.message || {
            error: 'Too many requests from this IP, please try again later.',
            retryAfter: Math.ceil((options.windowMs || 15 * 60 * 1000) / 1000)
        },
        standardHeaders: true,
        legacyHeaders: false,
        skipSuccessfulRequests: options.skipSuccessfulRequests || false,
        skipFailedRequests: options.skipFailedRequests || false,
        handler: (req, res) => {
            logger_1.logger.warn('Rate limit exceeded', {
                ip: req.ip,
                userAgent: req.get('User-Agent'),
                path: req.path,
                method: req.method
            });
            res.status(429).json({
                error: 'Too many requests',
                message: 'Rate limit exceeded. Please try again later.',
                retryAfter: Math.ceil((options.windowMs || 15 * 60 * 1000) / 1000)
            });
        }
    });
};
exports.createRateLimit = createRateLimit;
const createSpeedLimit = (options) => {
    return (0, express_slow_down_1.default)({
        windowMs: options.windowMs || 15 * 60 * 1000,
        delayAfter: options.delayAfter || 50,
        delayMs: options.delayMs || 100,
        maxDelayMs: options.maxDelayMs || 2000,
        skipFailedRequests: false,
        skipSuccessfulRequests: false,
    });
};
exports.createSpeedLimit = createSpeedLimit;
exports.apiRateLimit = (0, exports.createRateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    message: 'API rate limit exceeded'
});
exports.authRateLimit = (0, exports.createRateLimit)({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many authentication attempts, please try again later',
    skipSuccessfulRequests: true
});
exports.emergencyRateLimit = (0, exports.createRateLimit)({
    windowMs: 5 * 60 * 1000,
    max: 5,
    message: 'Emergency alert rate limit exceeded'
});
exports.locationRateLimit = (0, exports.createRateLimit)({
    windowMs: 1 * 60 * 1000,
    max: 60,
    message: 'Location update rate limit exceeded'
});
exports.helmetConfig = (0, helmet_1.default)({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            fontSrc: ["'self'", 'https://fonts.gstatic.com'],
            imgSrc: ["'self'", 'data:', 'https:'],
            scriptSrc: ["'self'"],
            connectSrc: ["'self'", 'ws:', 'wss:'],
            frameSrc: ["'none'"],
            objectSrc: ["'none'"],
            upgradeInsecureRequests: [],
        },
    },
    crossOriginEmbedderPolicy: false,
    hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
    },
    noSniff: true,
    frameguard: { action: 'deny' },
    xssFilter: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
});
const createIPWhitelist = (allowedIPs) => {
    return (req, res, next) => {
        const clientIP = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;
        if (allowedIPs.includes(clientIP || '')) {
            next();
        }
        else {
            logger_1.logger.warn('IP not whitelisted', {
                ip: clientIP,
                userAgent: req.get('User-Agent'),
                path: req.path,
                method: req.method
            });
            res.status(403).json({
                error: 'Forbidden',
                message: 'Access denied from this IP address'
            });
        }
    };
};
exports.createIPWhitelist = createIPWhitelist;
const requestSizeLimiter = (maxSize = '10mb') => {
    return (req, res, next) => {
        const contentLength = req.get('Content-Length');
        if (contentLength) {
            const sizeInBytes = parseInt(contentLength);
            const maxSizeInBytes = parseSize(maxSize);
            if (sizeInBytes > maxSizeInBytes) {
                logger_1.logger.warn('Request size exceeded', {
                    ip: req.ip,
                    contentLength: sizeInBytes,
                    maxSize: maxSizeInBytes,
                    path: req.path,
                    method: req.method
                });
                return res.status(413).json({
                    error: 'Payload Too Large',
                    message: `Request size exceeds maximum allowed size of ${maxSize}`
                });
            }
        }
        next();
    };
};
exports.requestSizeLimiter = requestSizeLimiter;
const securityHeaders = (req, res, next) => {
    res.removeHeader('X-Powered-By');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(self), microphone=(), camera=()');
    res.setHeader('X-API-Version', process.env.API_VERSION || '1.0.0');
    next();
};
exports.securityHeaders = securityHeaders;
const securityLogger = (req, res, next) => {
    const startTime = Date.now();
    const suspiciousPatterns = [
        /\.\.\//g,
        /<script/gi,
        /union.*select/gi,
        /javascript:/gi,
        /vbscript:/gi,
        /onload=/gi,
    ];
    const requestData = JSON.stringify({
        url: req.url,
        body: req.body,
        query: req.query,
        headers: req.headers
    });
    const isSuspicious = suspiciousPatterns.some(pattern => pattern.test(requestData));
    if (isSuspicious) {
        logger_1.logger.warn('Suspicious request detected', {
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            path: req.path,
            method: req.method,
            body: req.body,
            query: req.query,
            headers: req.headers
        });
    }
    res.on('finish', () => {
        const duration = Date.now() - startTime;
        if (res.statusCode >= 400) {
            logger_1.logger.warn('HTTP error response', {
                ip: req.ip,
                method: req.method,
                path: req.path,
                statusCode: res.statusCode,
                duration,
                userAgent: req.get('User-Agent')
            });
        }
    });
    next();
};
exports.securityLogger = securityLogger;
exports.corsOptions = {
    origin: (origin, callback) => {
        const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'];
        if (!origin)
            return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            callback(null, true);
        }
        else {
            logger_1.logger.warn('CORS origin blocked', { origin });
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
        'X-Client-Version'
    ],
    exposedHeaders: [
        'X-Total-Count',
        'X-Page-Count',
        'X-Rate-Limit-Limit',
        'X-Rate-Limit-Remaining',
        'X-Rate-Limit-Reset'
    ],
    maxAge: 86400
};
function parseSize(size) {
    const units = {
        b: 1,
        kb: 1024,
        mb: 1024 * 1024,
        gb: 1024 * 1024 * 1024
    };
    const match = size.toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb)?$/);
    if (!match) {
        throw new Error(`Invalid size format: ${size}`);
    }
    const value = parseFloat(match[1]);
    const unit = match[2] || 'b';
    return Math.floor(value * units[unit]);
}
const attackPatternDetector = (req, res, next) => {
    const attackPatterns = {
        sqlInjection: [
            /('|(\-\-)|(;)|(\||\|)|(\*|\*))/i,
            /(union|select|insert|delete|update|drop|create|alter|exec|execute)/i
        ],
        xss: [
            /<script[^>]*>.*?<\/script>/gi,
            /javascript:/gi,
            /on\w+\s*=/gi,
            /<iframe[^>]*>.*?<\/iframe>/gi
        ],
        pathTraversal: [
            /\.\.\//g,
            /\.\.\\\\/g,
            /%2e%2e%2f/gi,
            /%2e%2e%5c/gi
        ],
        commandInjection: [
            /[;&|`$(){}\[\]]/g,
            /(cat|ls|pwd|whoami|id|uname|wget|curl)/gi
        ]
    };
    const requestContent = JSON.stringify({
        url: req.url,
        body: req.body,
        query: req.query
    });
    for (const [attackType, patterns] of Object.entries(attackPatterns)) {
        for (const pattern of patterns) {
            if (pattern.test(requestContent)) {
                logger_1.logger.error('Attack pattern detected', {
                    attackType,
                    pattern: pattern.toString(),
                    ip: req.ip,
                    userAgent: req.get('User-Agent'),
                    path: req.path,
                    method: req.method,
                    content: requestContent
                });
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'Invalid request content detected'
                });
            }
        }
    }
    next();
};
exports.attackPatternDetector = attackPatternDetector;
exports.default = {
    createRateLimit: exports.createRateLimit,
    createSpeedLimit: exports.createSpeedLimit,
    apiRateLimit: exports.apiRateLimit,
    authRateLimit: exports.authRateLimit,
    emergencyRateLimit: exports.emergencyRateLimit,
    locationRateLimit: exports.locationRateLimit,
    helmetConfig: exports.helmetConfig,
    createIPWhitelist: exports.createIPWhitelist,
    requestSizeLimiter: exports.requestSizeLimiter,
    securityHeaders: exports.securityHeaders,
    securityLogger: exports.securityLogger,
    corsOptions: exports.corsOptions,
    attackPatternDetector: exports.attackPatternDetector
};
//# sourceMappingURL=securityMiddleware.js.map