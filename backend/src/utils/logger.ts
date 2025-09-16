import winston from 'winston';
import path from 'path';
import fs from 'fs';

// Define log levels
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// Define colors for each level
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

// Tell winston that you want to link the colors
winston.addColors(colors);

// Define log format
const format = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.errors({ stack: true }),
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) => `${info.timestamp} ${info.level}: ${info.message}${info.stack ? '\n' + info.stack : ''}`
  )
);

// Define file format (without colors)
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Ensure logs directory exists
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Define which transports the logger must use
const transports: winston.transport[] = [
  // Console transport
  new winston.transports.Console({
    format: format,
    level: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',
  }),
];

// Add file transports if not in test environment
if (process.env.NODE_ENV !== 'test') {
  // All logs file
  transports.push(
    new winston.transports.File({
      filename: path.join(logsDir, 'combined.log'),
      format: fileFormat,
      level: process.env.LOG_LEVEL || 'info',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      tailable: true,
    })
  );
  
  // Error logs file
  transports.push(
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      format: fileFormat,
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      tailable: true,
    })
  );
  
  // HTTP logs file
  transports.push(
    new winston.transports.File({
      filename: path.join(logsDir, 'http.log'),
      format: fileFormat,
      level: 'http',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      tailable: true,
    })
  );
}

// Create the logger
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  levels,
  format: fileFormat,
  transports,
  exitOnError: false,
});

// Create a stream object for Morgan HTTP logging
export const morganStream = {
  write: (message: string) => {
    logger.http(message.substring(0, message.lastIndexOf('\n')));
  },
};

// Enhanced logging functions with context
export const logWithContext = {
  info: (message: string, context?: any) => {
    logger.info(message, { context });
  },
  
  warn: (message: string, context?: any) => {
    logger.warn(message, { context });
  },
  
  error: (message: string, error?: Error | any, context?: any) => {
    logger.error(message, { 
      error: error instanceof Error ? {
        message: error.message,
        stack: error.stack,
        name: error.name
      } : error,
      context 
    });
  },
  
  debug: (message: string, context?: any) => {
    logger.debug(message, { context });
  },
  
  http: (message: string, context?: any) => {
    logger.http(message, { context });
  }
};

// Security logging functions
export const securityLogger = {
  loginAttempt: (email: string, success: boolean, ip: string, userAgent?: string) => {
    logger.info('Login attempt', {
      event: 'login_attempt',
      email,
      success,
      ip,
      userAgent,
      timestamp: new Date().toISOString()
    });
  },
  
  loginSuccess: (userId: string, email: string, ip: string, userAgent?: string) => {
    logger.info('Login successful', {
      event: 'login_success',
      userId,
      email,
      ip,
      userAgent,
      timestamp: new Date().toISOString()
    });
  },
  
  loginFailure: (email: string, reason: string, ip: string, userAgent?: string) => {
    logger.warn('Login failed', {
      event: 'login_failure',
      email,
      reason,
      ip,
      userAgent,
      timestamp: new Date().toISOString()
    });
  },
  
  logout: (userId: string, ip: string) => {
    logger.info('User logout', {
      event: 'logout',
      userId,
      ip,
      timestamp: new Date().toISOString()
    });
  },
  
  suspiciousActivity: (userId: string, activity: string, ip: string, details?: any) => {
    logger.warn('Suspicious activity detected', {
      event: 'suspicious_activity',
      userId,
      activity,
      ip,
      details,
      timestamp: new Date().toISOString()
    });
  },
  
  rateLimitExceeded: (ip: string, endpoint: string, userAgent?: string) => {
    logger.warn('Rate limit exceeded', {
      type: 'RATE_LIMIT_EXCEEDED',
      ip,
      endpoint,
      userAgent,
      timestamp: new Date().toISOString()
    });
  },

  systemError: (error: string, details?: any, ip?: string) => {
    logger.error('System error occurred', {
      type: 'SYSTEM_ERROR',
      error,
      details,
      ip,
      timestamp: new Date().toISOString()
    });
  },

  accountDeleted: (userId: string, ip: string, details?: any) => {
    logger.warn('Account Deleted', {
      userId,
      ip,
      details,
      timestamp: new Date().toISOString()
    });
  }
};

// Emergency logging functions
export const emergencyLogger = {
  emergencyCreated: (emergencyId: string, touristId: string, type: string, location: any) => {
    logger.error('Emergency alert created', {
      event: 'emergency_created',
      emergencyId,
      touristId,
      type,
      location,
      timestamp: new Date().toISOString()
    });
  },
  
  emergencyUpdated: (emergencyId: string, status: string, responderId?: string) => {
    logger.info('Emergency status updated', {
      event: 'emergency_updated',
      emergencyId,
      status,
      responderId,
      timestamp: new Date().toISOString()
    });
  },
  
  emergencyResolved: (emergencyId: string, responderId: string, resolutionTime: number) => {
    logger.info('Emergency resolved', {
      event: 'emergency_resolved',
      emergencyId,
      responderId,
      resolutionTime,
      timestamp: new Date().toISOString()
    });
  },
  
  panicButtonPressed: (touristId: string, location: any, deviceInfo?: any) => {
    logger.error('Panic button pressed', {
      event: 'panic_button_pressed',
      touristId,
      location,
      deviceInfo,
      timestamp: new Date().toISOString()
    });
  },
  
  geofenceViolation: (touristId: string, geofenceId: string, location: any, violationType: string) => {
    logger.warn('Geofence violation detected', {
      event: 'geofence_violation',
      touristId,
      geofenceId,
      location,
      violationType,
      timestamp: new Date().toISOString()
    });
  }
};

// Performance logging functions
export const performanceLogger = {
  apiRequest: (method: string, url: string, statusCode: number, responseTime: number, userId?: string) => {
    logger.http('API request', {
      event: 'api_request',
      method,
      url,
      statusCode,
      responseTime,
      userId,
      timestamp: new Date().toISOString()
    });
  },
  
  databaseQuery: (query: string, executionTime: number, rowCount?: number) => {
    logger.debug('Database query', {
      event: 'database_query',
      query: query.substring(0, 100) + (query.length > 100 ? '...' : ''),
      executionTime,
      rowCount,
      timestamp: new Date().toISOString()
    });
  },
  
  cacheOperation: (operation: string, key: string, hit: boolean, executionTime?: number) => {
    logger.debug('Cache operation', {
      event: 'cache_operation',
      operation,
      key,
      hit,
      executionTime,
      timestamp: new Date().toISOString()
    });
  }
};

// Business logic logging functions
export const businessLogger = {
  touristRegistered: (touristId: string, digitalId: string, entryPoint: string) => {
    logger.info('Tourist registered', {
      event: 'tourist_registered',
      touristId,
      digitalId,
      entryPoint,
      timestamp: new Date().toISOString()
    });
  },
  
  touristCheckout: (touristId: string, digitalId: string, exitPoint: string, duration: number) => {
    logger.info('Tourist checked out', {
      event: 'tourist_checkout',
      touristId,
      digitalId,
      exitPoint,
      duration,
      timestamp: new Date().toISOString()
    });
  },
  
  anomalyDetected: (touristId: string, anomalyType: string, confidence: number, details: any) => {
    logger.warn('Anomaly detected', {
      event: 'anomaly_detected',
      touristId,
      anomalyType,
      confidence,
      details,
      timestamp: new Date().toISOString()
    });
  },
  
  safetyScoreUpdated: (touristId: string, oldScore: number, newScore: number, factors: any) => {
    logger.info('Safety score updated', {
      event: 'safety_score_updated',
      touristId,
      oldScore,
      newScore,
      factors,
      timestamp: new Date().toISOString()
    });
  }
};

export default logger;