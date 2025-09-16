"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.healthCheckErrorHandler = exports.emergencyErrorHandler = exports.uncaughtExceptionHandler = exports.unhandledRejectionHandler = exports.asyncHandler = exports.notFoundHandler = exports.errorHandler = exports.EmergencySystemError = exports.ExternalServiceError = exports.DatabaseError = exports.RateLimitError = exports.ConflictError = exports.NotFoundError = exports.AuthorizationError = exports.AuthenticationError = exports.ValidationError = exports.AppError = void 0;
const logger_1 = require("../utils/logger");
const config_1 = require("../config/config");
class AppError extends Error {
    statusCode;
    isOperational;
    code;
    details;
    constructor(message, statusCode = 500, code, details, isOperational = true) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        this.code = code;
        this.details = details;
        Error.captureStackTrace(this, this.constructor);
    }
}
exports.AppError = AppError;
class ValidationError extends AppError {
    constructor(message, details) {
        super(message, 400, 'VALIDATION_ERROR', details);
    }
}
exports.ValidationError = ValidationError;
class AuthenticationError extends AppError {
    constructor(message = 'Authentication failed', details) {
        super(message, 401, 'AUTHENTICATION_ERROR', details);
    }
}
exports.AuthenticationError = AuthenticationError;
class AuthorizationError extends AppError {
    constructor(message = 'Insufficient permissions', details) {
        super(message, 403, 'AUTHORIZATION_ERROR', details);
    }
}
exports.AuthorizationError = AuthorizationError;
class NotFoundError extends AppError {
    constructor(resource = 'Resource') {
        super(`${resource} not found`, 404, 'NOT_FOUND');
    }
}
exports.NotFoundError = NotFoundError;
class ConflictError extends AppError {
    constructor(message, details) {
        super(message, 409, 'CONFLICT_ERROR', details);
    }
}
exports.ConflictError = ConflictError;
class RateLimitError extends AppError {
    constructor(message = 'Rate limit exceeded', retryAfter) {
        super(message, 429, 'RATE_LIMIT_ERROR', { retryAfter });
    }
}
exports.RateLimitError = RateLimitError;
class DatabaseError extends AppError {
    constructor(message = 'Database operation failed', details) {
        super(message, 500, 'DATABASE_ERROR', details);
    }
}
exports.DatabaseError = DatabaseError;
class ExternalServiceError extends AppError {
    constructor(service, message = 'External service unavailable', details) {
        super(`${service}: ${message}`, 503, 'EXTERNAL_SERVICE_ERROR', { service, ...details });
    }
}
exports.ExternalServiceError = ExternalServiceError;
class EmergencySystemError extends AppError {
    constructor(message, details) {
        super(message, 500, 'EMERGENCY_SYSTEM_ERROR', details, false);
    }
}
exports.EmergencySystemError = EmergencySystemError;
const errorHandler = (error, req, res, next) => {
    const requestId = req.headers['x-request-id'];
    const isProduction = config_1.config.nodeEnv === 'production';
    let statusCode = 500;
    let message = 'Internal server error';
    let code = 'INTERNAL_ERROR';
    let details = undefined;
    let isOperational = false;
    if (error instanceof AppError) {
        statusCode = error.statusCode;
        message = error.message;
        code = error.code || 'APP_ERROR';
        details = error.details;
        isOperational = error.isOperational;
    }
    else if (error.name === 'ValidationError') {
        statusCode = 400;
        message = 'Validation failed';
        code = 'VALIDATION_ERROR';
        details = extractValidationDetails(error);
        isOperational = true;
    }
    else if (error.name === 'CastError') {
        statusCode = 400;
        message = 'Invalid data format';
        code = 'CAST_ERROR';
        isOperational = true;
    }
    else if (error.name === 'JsonWebTokenError') {
        statusCode = 401;
        message = 'Invalid token';
        code = 'INVALID_TOKEN';
        isOperational = true;
    }
    else if (error.name === 'TokenExpiredError') {
        statusCode = 401;
        message = 'Token expired';
        code = 'TOKEN_EXPIRED';
        isOperational = true;
    }
    else if (error.name === 'MulterError') {
        const multerError = handleMulterError(error);
        statusCode = multerError.statusCode;
        message = multerError.message;
        code = multerError.code;
        isOperational = true;
    }
    else if (error.message?.includes('ECONNREFUSED')) {
        statusCode = 503;
        message = 'Service temporarily unavailable';
        code = 'SERVICE_UNAVAILABLE';
        isOperational = true;
    }
    else if (error.message?.includes('ENOTFOUND')) {
        statusCode = 503;
        message = 'External service not found';
        code = 'EXTERNAL_SERVICE_NOT_FOUND';
        isOperational = true;
    }
    const errorLog = {
        message: error.message,
        stack: error.stack,
        statusCode,
        code,
        details,
        requestId,
        url: req.url,
        method: req.method,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.user?.id,
        timestamp: new Date().toISOString()
    };
    if (statusCode >= 500) {
        logger_1.logger.error('Server error:', errorLog);
        if (code === 'EMERGENCY_SYSTEM_ERROR' || !isOperational) {
            logger_1.securityLogger.systemError(error.message, {
                stack: error.stack,
                requestId,
                userId: req.user?.id
            }, req.ip || 'unknown');
        }
    }
    else if (statusCode >= 400) {
        logger_1.logger.warn('Client error:', errorLog);
        if (statusCode === 401 || statusCode === 403) {
            logger_1.securityLogger.loginFailure(req.user?.email || '', message, req.ip || 'unknown', req.get('User-Agent'));
        }
    }
    else {
        logger_1.logger.info('Request error:', errorLog);
    }
    const errorResponse = {
        success: false,
        message: isProduction && statusCode >= 500 ? 'Internal server error' : message,
        code,
        requestId,
        timestamp: new Date().toISOString(),
        path: req.path,
        method: req.method
    };
    if (!isProduction || (isOperational && statusCode < 500)) {
        errorResponse.details = details;
    }
    if (!isProduction) {
        errorResponse.stack = error.stack;
    }
    res.status(statusCode);
    if (statusCode === 429 && details?.retryAfter) {
        res.setHeader('Retry-After', details.retryAfter);
    }
    res.json(errorResponse);
};
exports.errorHandler = errorHandler;
const notFoundHandler = (req, res, next) => {
    const error = new NotFoundError(`Route ${req.method} ${req.path}`);
    next(error);
};
exports.notFoundHandler = notFoundHandler;
const asyncHandler = (fn) => {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};
exports.asyncHandler = asyncHandler;
const unhandledRejectionHandler = (reason, promise) => {
    logger_1.logger.error('Unhandled Promise Rejection:', {
        reason: reason?.message || reason,
        stack: reason?.stack,
        promise: promise.toString()
    });
    if (config_1.config.nodeEnv === 'production') {
        process.exit(1);
    }
};
exports.unhandledRejectionHandler = unhandledRejectionHandler;
const uncaughtExceptionHandler = (error) => {
    logger_1.logger.error('Uncaught Exception:', {
        message: error.message,
        stack: error.stack
    });
    process.exit(1);
};
exports.uncaughtExceptionHandler = uncaughtExceptionHandler;
function extractValidationDetails(error) {
    if (error.details) {
        return error.details.map((detail) => ({
            field: detail.path?.join('.') || detail.context?.key,
            message: detail.message,
            value: detail.context?.value
        }));
    }
    if (error.errors) {
        return Object.keys(error.errors).map(key => ({
            field: key,
            message: error.errors[key].message,
            value: error.errors[key].value
        }));
    }
    return undefined;
}
function handleMulterError(error) {
    switch (error.code) {
        case 'LIMIT_FILE_SIZE':
            return {
                statusCode: 413,
                message: 'File too large',
                code: 'FILE_TOO_LARGE'
            };
        case 'LIMIT_FILE_COUNT':
            return {
                statusCode: 400,
                message: 'Too many files',
                code: 'TOO_MANY_FILES'
            };
        case 'LIMIT_UNEXPECTED_FILE':
            return {
                statusCode: 400,
                message: 'Unexpected file field',
                code: 'UNEXPECTED_FILE'
            };
        case 'LIMIT_FIELD_KEY':
            return {
                statusCode: 400,
                message: 'Field name too long',
                code: 'FIELD_NAME_TOO_LONG'
            };
        case 'LIMIT_FIELD_VALUE':
            return {
                statusCode: 400,
                message: 'Field value too long',
                code: 'FIELD_VALUE_TOO_LONG'
            };
        case 'LIMIT_FIELD_COUNT':
            return {
                statusCode: 400,
                message: 'Too many fields',
                code: 'TOO_MANY_FIELDS'
            };
        default:
            return {
                statusCode: 400,
                message: 'File upload error',
                code: 'UPLOAD_ERROR'
            };
    }
}
const emergencyErrorHandler = (error, req, res, next) => {
    logger_1.securityLogger.systemError(`CRITICAL EMERGENCY SYSTEM ERROR: ${error.message}`, {
        stack: error.stack,
        requestId: req.headers['x-request-id'],
        userId: req.user?.id,
        emergencyData: req.body
    }, req.ip || 'unknown');
    res.status(500).json({
        success: false,
        message: 'Emergency system temporarily unavailable. Please contact emergency services directly.',
        code: 'EMERGENCY_SYSTEM_ERROR',
        emergencyNumbers: {
            police: '911',
            medical: '911',
            fire: '911'
        },
        timestamp: new Date().toISOString()
    });
};
exports.emergencyErrorHandler = emergencyErrorHandler;
const healthCheckErrorHandler = (error, req, res, next) => {
    logger_1.logger.error('Health check failed:', {
        message: error.message,
        stack: error.stack
    });
    res.status(503).json({
        success: false,
        status: 'unhealthy',
        message: 'Service health check failed',
        timestamp: new Date().toISOString()
    });
};
exports.healthCheckErrorHandler = healthCheckErrorHandler;
exports.default = {
    AppError,
    ValidationError,
    AuthenticationError,
    AuthorizationError,
    NotFoundError,
    ConflictError,
    RateLimitError,
    DatabaseError,
    ExternalServiceError,
    EmergencySystemError,
    errorHandler: exports.errorHandler,
    notFoundHandler: exports.notFoundHandler,
    asyncHandler: exports.asyncHandler,
    unhandledRejectionHandler: exports.unhandledRejectionHandler,
    uncaughtExceptionHandler: exports.uncaughtExceptionHandler,
    emergencyErrorHandler: exports.emergencyErrorHandler,
    healthCheckErrorHandler: exports.healthCheckErrorHandler
};
//# sourceMappingURL=errorHandler.js.map