"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.businessLogger = exports.performanceLogger = exports.emergencyLogger = exports.securityLogger = exports.logWithContext = exports.morganStream = exports.logger = void 0;
const winston_1 = __importDefault(require("winston"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const levels = {
    error: 0,
    warn: 1,
    info: 2,
    http: 3,
    debug: 4,
};
const colors = {
    error: 'red',
    warn: 'yellow',
    info: 'green',
    http: 'magenta',
    debug: 'white',
};
winston_1.default.addColors(colors);
const format = winston_1.default.format.combine(winston_1.default.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }), winston_1.default.format.errors({ stack: true }), winston_1.default.format.colorize({ all: true }), winston_1.default.format.printf((info) => `${info.timestamp} ${info.level}: ${info.message}${info.stack ? '\n' + info.stack : ''}`));
const fileFormat = winston_1.default.format.combine(winston_1.default.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }), winston_1.default.format.errors({ stack: true }), winston_1.default.format.json());
const logsDir = path_1.default.join(process.cwd(), 'logs');
if (!fs_1.default.existsSync(logsDir)) {
    fs_1.default.mkdirSync(logsDir, { recursive: true });
}
const transports = [
    new winston_1.default.transports.Console({
        format: format,
        level: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',
    }),
];
if (process.env.NODE_ENV !== 'test') {
    transports.push(new winston_1.default.transports.File({
        filename: path_1.default.join(logsDir, 'combined.log'),
        format: fileFormat,
        level: process.env.LOG_LEVEL || 'info',
        maxsize: 5242880,
        maxFiles: 5,
        tailable: true,
    }));
    transports.push(new winston_1.default.transports.File({
        filename: path_1.default.join(logsDir, 'error.log'),
        format: fileFormat,
        level: 'error',
        maxsize: 5242880,
        maxFiles: 5,
        tailable: true,
    }));
    transports.push(new winston_1.default.transports.File({
        filename: path_1.default.join(logsDir, 'http.log'),
        format: fileFormat,
        level: 'http',
        maxsize: 5242880,
        maxFiles: 5,
        tailable: true,
    }));
}
exports.logger = winston_1.default.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    levels,
    format: fileFormat,
    transports,
    exitOnError: false,
});
exports.morganStream = {
    write: (message) => {
        exports.logger.http(message.substring(0, message.lastIndexOf('\n')));
    },
};
exports.logWithContext = {
    info: (message, context) => {
        exports.logger.info(message, { context });
    },
    warn: (message, context) => {
        exports.logger.warn(message, { context });
    },
    error: (message, error, context) => {
        exports.logger.error(message, {
            error: error instanceof Error ? {
                message: error.message,
                stack: error.stack,
                name: error.name
            } : error,
            context
        });
    },
    debug: (message, context) => {
        exports.logger.debug(message, { context });
    },
    http: (message, context) => {
        exports.logger.http(message, { context });
    }
};
exports.securityLogger = {
    loginAttempt: (email, success, ip, userAgent) => {
        exports.logger.info('Login attempt', {
            event: 'login_attempt',
            email,
            success,
            ip,
            userAgent,
            timestamp: new Date().toISOString()
        });
    },
    loginSuccess: (userId, email, ip, userAgent) => {
        exports.logger.info('Login successful', {
            event: 'login_success',
            userId,
            email,
            ip,
            userAgent,
            timestamp: new Date().toISOString()
        });
    },
    loginFailure: (email, reason, ip, userAgent) => {
        exports.logger.warn('Login failed', {
            event: 'login_failure',
            email,
            reason,
            ip,
            userAgent,
            timestamp: new Date().toISOString()
        });
    },
    logout: (userId, ip) => {
        exports.logger.info('User logout', {
            event: 'logout',
            userId,
            ip,
            timestamp: new Date().toISOString()
        });
    },
    suspiciousActivity: (userId, activity, ip, details) => {
        exports.logger.warn('Suspicious activity detected', {
            event: 'suspicious_activity',
            userId,
            activity,
            ip,
            details,
            timestamp: new Date().toISOString()
        });
    },
    rateLimitExceeded: (ip, endpoint, userAgent) => {
        exports.logger.warn('Rate limit exceeded', {
            type: 'RATE_LIMIT_EXCEEDED',
            ip,
            endpoint,
            userAgent,
            timestamp: new Date().toISOString()
        });
    },
    systemError: (error, details, ip) => {
        exports.logger.error('System error occurred', {
            type: 'SYSTEM_ERROR',
            error,
            details,
            ip,
            timestamp: new Date().toISOString()
        });
    },
    accountDeleted: (userId, ip, details) => {
        exports.logger.warn('Account Deleted', {
            userId,
            ip,
            details,
            timestamp: new Date().toISOString()
        });
    }
};
exports.emergencyLogger = {
    emergencyCreated: (emergencyId, touristId, type, location) => {
        exports.logger.error('Emergency alert created', {
            event: 'emergency_created',
            emergencyId,
            touristId,
            type,
            location,
            timestamp: new Date().toISOString()
        });
    },
    emergencyUpdated: (emergencyId, status, responderId) => {
        exports.logger.info('Emergency status updated', {
            event: 'emergency_updated',
            emergencyId,
            status,
            responderId,
            timestamp: new Date().toISOString()
        });
    },
    emergencyResolved: (emergencyId, responderId, resolutionTime) => {
        exports.logger.info('Emergency resolved', {
            event: 'emergency_resolved',
            emergencyId,
            responderId,
            resolutionTime,
            timestamp: new Date().toISOString()
        });
    },
    panicButtonPressed: (touristId, location, deviceInfo) => {
        exports.logger.error('Panic button pressed', {
            event: 'panic_button_pressed',
            touristId,
            location,
            deviceInfo,
            timestamp: new Date().toISOString()
        });
    },
    geofenceViolation: (touristId, geofenceId, location, violationType) => {
        exports.logger.warn('Geofence violation detected', {
            event: 'geofence_violation',
            touristId,
            geofenceId,
            location,
            violationType,
            timestamp: new Date().toISOString()
        });
    }
};
exports.performanceLogger = {
    apiRequest: (method, url, statusCode, responseTime, userId) => {
        exports.logger.http('API request', {
            event: 'api_request',
            method,
            url,
            statusCode,
            responseTime,
            userId,
            timestamp: new Date().toISOString()
        });
    },
    databaseQuery: (query, executionTime, rowCount) => {
        exports.logger.debug('Database query', {
            event: 'database_query',
            query: query.substring(0, 100) + (query.length > 100 ? '...' : ''),
            executionTime,
            rowCount,
            timestamp: new Date().toISOString()
        });
    },
    cacheOperation: (operation, key, hit, executionTime) => {
        exports.logger.debug('Cache operation', {
            event: 'cache_operation',
            operation,
            key,
            hit,
            executionTime,
            timestamp: new Date().toISOString()
        });
    }
};
exports.businessLogger = {
    touristRegistered: (touristId, digitalId, entryPoint) => {
        exports.logger.info('Tourist registered', {
            event: 'tourist_registered',
            touristId,
            digitalId,
            entryPoint,
            timestamp: new Date().toISOString()
        });
    },
    touristCheckout: (touristId, digitalId, exitPoint, duration) => {
        exports.logger.info('Tourist checked out', {
            event: 'tourist_checkout',
            touristId,
            digitalId,
            exitPoint,
            duration,
            timestamp: new Date().toISOString()
        });
    },
    anomalyDetected: (touristId, anomalyType, confidence, details) => {
        exports.logger.warn('Anomaly detected', {
            event: 'anomaly_detected',
            touristId,
            anomalyType,
            confidence,
            details,
            timestamp: new Date().toISOString()
        });
    },
    safetyScoreUpdated: (touristId, oldScore, newScore, factors) => {
        exports.logger.info('Safety score updated', {
            event: 'safety_score_updated',
            touristId,
            oldScore,
            newScore,
            factors,
            timestamp: new Date().toISOString()
        });
    }
};
exports.default = exports.logger;
//# sourceMappingURL=logger.js.map