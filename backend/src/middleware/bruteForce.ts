import { Request, Response, NextFunction } from 'express';
import ExpressBrute from 'express-brute';
// import ExpressBruteRedis from 'express-brute-redis'; // Uncomment when Redis is available
import { securityConfig } from '../config/security';
import { logger, securityLogger } from '../utils/logger';

// Memory store for development (use Redis in production)
const store = new ExpressBrute.MemoryStore();

// Redis store configuration (uncomment when Redis is available)
// const store = new ExpressBruteRedis({
//   host: process.env.REDIS_HOST || 'localhost',
//   port: parseInt(process.env.REDIS_PORT || '6379'),
//   password: process.env.REDIS_PASSWORD,
//   db: parseInt(process.env.REDIS_DB || '0')
// });

// Brute force protection for authentication endpoints
export const authBruteForce = new ExpressBrute(store, {
  freeRetries: securityConfig.bruteForce.freeRetries,
  minWait: securityConfig.bruteForce.minWait,
  maxWait: securityConfig.bruteForce.maxWait,
  failuresBeforeDelay: securityConfig.bruteForce.failuresBeforeDelay,
  handleStoreError: (error) => {
    logger.error('Brute force store error:', error);
    throw error;
  },
  refreshTimeoutOnRequest: false,
  attachResetToRequest: true,
  refreshTimeoutOnSuccess: true,
  skipFailedRequests: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req, res, next) => {
    // Use IP + username/email for more targeted protection
    const identifier = req.body?.email || req.body?.username || req.ip || 'unknown';
    return `auth:${req.ip}:${identifier}`;
  },
  lifetime: 24 * 60 * 60, // 24 hours
});

// Brute force protection for password reset
export const passwordResetBruteForce = new ExpressBrute(store, {
  freeRetries: 3,
  minWait: 5 * 60 * 1000, // 5 minutes
  maxWait: 60 * 60 * 1000, // 1 hour
  failuresBeforeDelay: 2,
  handleStoreError: (error) => {
    logger.error('Password reset brute force store error:', error);
    throw error;
  },
  keyGenerator: (req, res, next) => {
    const email = req.body?.email || 'unknown';
    return `password_reset:${req.ip}:${email}`;
  },
  lifetime: 24 * 60 * 60, // 24 hours
});

// Brute force protection for general API endpoints
export const generalBruteForce = new ExpressBrute(store, {
  freeRetries: 100,
  minWait: 1000, // 1 second
  maxWait: 15 * 60 * 1000, // 15 minutes
  failuresBeforeDelay: 50,
  handleStoreError: (error) => {
    logger.error('General brute force store error:', error);
    throw error;
  },
  keyGenerator: (req, res, next) => {
    return `general:${req.ip}`;
  },
  lifetime: 60 * 60, // 1 hour
});

// Custom brute force middleware with enhanced logging
export const createBruteForceMiddleware = (options: {
  name: string;
  freeRetries?: number;
  minWait?: number;
  maxWait?: number;
  keyGenerator?: (req: Request) => string;
}) => {
  const bruteForce = new ExpressBrute(store, {
    freeRetries: options.freeRetries || securityConfig.bruteForce.freeRetries,
    minWait: options.minWait || securityConfig.bruteForce.minWait,
    maxWait: options.maxWait || securityConfig.bruteForce.maxWait,
    failuresBeforeDelay: securityConfig.bruteForce.failuresBeforeDelay,
    handleStoreError: (error) => {
      logger.error(`${options.name} brute force store error:`, error);
      throw error;
    },
    keyGenerator: (req, res, next) => {
      const key = options.keyGenerator ? options.keyGenerator(req) : `${options.name}:${req.ip}`;
      return key;
    },
    lifetime: 24 * 60 * 60, // 24 hours
  });

  return {
    prevent: bruteForce.prevent,
    reset: (req: Request, res: Response, next: NextFunction) => {
      const key = options.keyGenerator ? options.keyGenerator(req) : `${options.name}:${req.ip}`;
      bruteForce.reset(key, (error) => {
        if (error) {
          logger.error(`Failed to reset brute force for ${options.name}:`, error);
        } else {
          logger.info(`Brute force reset for ${options.name}:`, { key });
        }
        next();
      });
    }
  };
};

// Middleware to handle brute force errors
export const handleBruteForceError = (error: any, req: Request, res: Response, next: NextFunction) => {
  if (error instanceof ExpressBrute.BruteForceError) {
    const retryAfter = Math.ceil(error.nextValidRequestDate.getTime() / 1000);
    
    // Log the brute force attempt
    securityLogger.suspiciousActivity(
      req.user?.id || '',
      'Brute force attack detected',
      req.ip || 'unknown',
      {
        endpoint: req.path,
        method: req.method,
        retryAfter,
        userAgent: req.get('User-Agent')
      }
    );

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

export default {
  authBruteForce,
  passwordResetBruteForce,
  generalBruteForce,
  createBruteForceMiddleware,
  handleBruteForceError
};