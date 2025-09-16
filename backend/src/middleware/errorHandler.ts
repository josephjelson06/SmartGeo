import { Request, Response, NextFunction } from 'express';
import { logger, securityLogger } from '../utils/logger';
import { config } from '../config/config';

// Custom error class
export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;
  public code?: string;
  public details?: any;

  constructor(
    message: string,
    statusCode: number = 500,
    code?: string,
    details?: any,
    isOperational: boolean = true
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.code = code;
    this.details = details;

    Error.captureStackTrace(this, this.constructor);
  }
}

// Validation error class
export class ValidationError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

// Authentication error class
export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication failed', details?: any) {
    super(message, 401, 'AUTHENTICATION_ERROR', details);
  }
}

// Authorization error class
export class AuthorizationError extends AppError {
  constructor(message: string = 'Insufficient permissions', details?: any) {
    super(message, 403, 'AUTHORIZATION_ERROR', details);
  }
}

// Not found error class
export class NotFoundError extends AppError {
  constructor(resource: string = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

// Conflict error class
export class ConflictError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 409, 'CONFLICT_ERROR', details);
  }
}

// Rate limit error class
export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded', retryAfter?: number) {
    super(message, 429, 'RATE_LIMIT_ERROR', { retryAfter });
  }
}

// Database error class
export class DatabaseError extends AppError {
  constructor(message: string = 'Database operation failed', details?: any) {
    super(message, 500, 'DATABASE_ERROR', details);
  }
}

// External service error class
export class ExternalServiceError extends AppError {
  constructor(service: string, message: string = 'External service unavailable', details?: any) {
    super(`${service}: ${message}`, 503, 'EXTERNAL_SERVICE_ERROR', { service, ...details });
  }
}

// Emergency system error class
export class EmergencySystemError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 500, 'EMERGENCY_SYSTEM_ERROR', details, false);
  }
}

// Error response interface
interface ErrorResponse {
  success: false;
  message: string;
  code?: string;
  details?: any;
  requestId?: string;
  timestamp: string;
  path: string;
  method: string;
  stack?: string;
}

// Main error handling middleware
export const errorHandler = (
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const requestId = req.headers['x-request-id'] as string;
  const isProduction = config.nodeEnv === 'production';
  
  // Default error values
  let statusCode = 500;
  let message = 'Internal server error';
  let code = 'INTERNAL_ERROR';
  let details: any = undefined;
  let isOperational = false;

  // Handle different error types
  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    code = error.code || 'APP_ERROR';
    details = error.details;
    isOperational = error.isOperational;
  } else if (error.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    code = 'VALIDATION_ERROR';
    details = extractValidationDetails(error);
    isOperational = true;
  } else if (error.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid data format';
    code = 'CAST_ERROR';
    isOperational = true;
  } else if (error.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
    code = 'INVALID_TOKEN';
    isOperational = true;
  } else if (error.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
    code = 'TOKEN_EXPIRED';
    isOperational = true;
  } else if (error.name === 'MulterError') {
    const multerError = handleMulterError(error as any);
    statusCode = multerError.statusCode;
    message = multerError.message;
    code = multerError.code;
    isOperational = true;
  } else if (error.message?.includes('ECONNREFUSED')) {
    statusCode = 503;
    message = 'Service temporarily unavailable';
    code = 'SERVICE_UNAVAILABLE';
    isOperational = true;
  } else if (error.message?.includes('ENOTFOUND')) {
    statusCode = 503;
    message = 'External service not found';
    code = 'EXTERNAL_SERVICE_NOT_FOUND';
    isOperational = true;
  }

  // Log error based on severity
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
    logger.error('Server error:', errorLog);
    
    // Log security-related errors
    if (code === 'EMERGENCY_SYSTEM_ERROR' || !isOperational) {
      securityLogger.systemError(
        error.message,
        {
          stack: error.stack,
          requestId,
          userId: req.user?.id
        },
        req.ip || 'unknown'
      );
    }
  } else if (statusCode >= 400) {
    logger.warn('Client error:', errorLog);
    
    // Log suspicious client errors
    if (statusCode === 401 || statusCode === 403) {
      securityLogger.loginFailure(
        req.user?.email || '',
        message,
        req.ip || 'unknown',
        req.get('User-Agent')
      );
    }
  } else {
    logger.info('Request error:', errorLog);
  }

  // Prepare error response
  const errorResponse: ErrorResponse = {
    success: false,
    message: isProduction && statusCode >= 500 ? 'Internal server error' : message,
    code,
    requestId,
    timestamp: new Date().toISOString(),
    path: req.path,
    method: req.method
  };

  // Add details in development or for operational errors
  if (!isProduction || (isOperational && statusCode < 500)) {
    errorResponse.details = details;
  }

  // Add stack trace in development
  if (!isProduction) {
    errorResponse.stack = error.stack;
  }

  // Set appropriate headers
  res.status(statusCode);
  
  // Add retry-after header for rate limiting
  if (statusCode === 429 && details?.retryAfter) {
    res.setHeader('Retry-After', details.retryAfter);
  }

  // Send error response
  res.json(errorResponse);
};

// 404 handler for unmatched routes
export const notFoundHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const error = new NotFoundError(`Route ${req.method} ${req.path}`);
  next(error);
};

// Async error wrapper
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Unhandled promise rejection handler
export const unhandledRejectionHandler = (reason: any, promise: Promise<any>): void => {
  logger.error('Unhandled Promise Rejection:', {
    reason: reason?.message || reason,
    stack: reason?.stack,
    promise: promise.toString()
  });
  
  // In production, gracefully shutdown
  if (config.nodeEnv === 'production') {
    process.exit(1);
  }
};

// Uncaught exception handler
export const uncaughtExceptionHandler = (error: Error): void => {
  logger.error('Uncaught Exception:', {
    message: error.message,
    stack: error.stack
  });
  
  // Always exit on uncaught exceptions
  process.exit(1);
};

// Helper function to extract validation details
function extractValidationDetails(error: any): any {
  if (error.details) {
    return error.details.map((detail: any) => ({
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

// Helper function to handle Multer errors
function handleMulterError(error: any): { statusCode: number; message: string; code: string } {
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

// Emergency error handler (for critical emergency system failures)
export const emergencyErrorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Log critical emergency system error
  securityLogger.systemError(
    `CRITICAL EMERGENCY SYSTEM ERROR: ${error.message}`,
    {
      stack: error.stack,
      requestId: req.headers['x-request-id'],
      userId: req.user?.id,
      emergencyData: req.body
    },
    req.ip || 'unknown'
  );
  
  // Always respond with 500 for emergency system errors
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

// Health check error handler
export const healthCheckErrorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  logger.error('Health check failed:', {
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

export default {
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
  errorHandler,
  notFoundHandler,
  asyncHandler,
  unhandledRejectionHandler,
  uncaughtExceptionHandler,
  emergencyErrorHandler,
  healthCheckErrorHandler
};