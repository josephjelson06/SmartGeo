"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.securityConfig = void 0;
exports.securityConfig = {
    cors: {
        allowedOrigins: [
            process.env.FRONTEND_URL || 'http://localhost:3001',
            'http://localhost:3000',
            'http://localhost:3001',
            ...(process.env.ADDITIONAL_ORIGINS?.split(',') || [])
        ],
        credentials: true,
        maxAge: 86400
    },
    rateLimit: {
        windowMs: 15 * 60 * 1000,
        maxRequests: process.env.NODE_ENV === 'production' ? 1000 : 10000,
        authMaxRequests: 5,
        emergencyMaxRequests: 10,
        locationMaxRequests: 60,
        uploadMaxRequests: 50
    },
    helmet: {
        contentSecurityPolicy: true,
        crossOriginEmbedderPolicy: false,
        hsts: {
            maxAge: 31536000,
            includeSubDomains: true,
            preload: true
        }
    },
    xss: {
        enabled: true,
        allowedTags: [],
        allowedAttributes: []
    },
    injection: {
        mongoSanitize: true,
        sqlInjectionProtection: true
    },
    bruteForce: {
        freeRetries: 2,
        minWait: 5 * 60 * 1000,
        maxWait: 60 * 60 * 1000,
        failuresBeforeDelay: 2
    },
    maintenance: {
        enabled: process.env.MAINTENANCE_MODE === 'true',
        allowedPaths: ['/api/health', '/api/status', '/api/emergency'],
        allowedRoles: ['admin', 'super_admin']
    }
};
if (process.env.NODE_ENV === 'development') {
    exports.securityConfig.rateLimit.maxRequests = 10000;
    exports.securityConfig.cors.allowedOrigins.push('*');
}
if (process.env.NODE_ENV === 'production') {
    exports.securityConfig.helmet.contentSecurityPolicy = true;
    exports.securityConfig.bruteForce.freeRetries = 1;
    exports.securityConfig.rateLimit.authMaxRequests = 3;
}
exports.default = exports.securityConfig;
//# sourceMappingURL=security.js.map