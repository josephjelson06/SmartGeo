import { Request, Response, NextFunction } from 'express';
import rateLimit, { RateLimitRequestHandler } from 'express-rate-limit';
import slowDown, { SlowDownOptions } from 'express-slow-down';
import helmet from 'helmet';
import cors from 'cors';
import mongoSanitize from 'express-mongo-sanitize';
import hpp from 'hpp';
import { config } from '../config/config';
import { logger, securityLogger } from '../utils/logger';
// import { cacheOperations } from '../utils/redis'; // Temporarily disabled
import crypto from 'crypto';
import { JSDOM } from 'jsdom';
import DOMPurify from 'dompurify';

// Initialize DOMPurify for server-side XSS protection
const window = new JSDOM('').window;
const DOMPurifyInstance = DOMPurify(window as any);

// CORS configuration
export const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = config.security.allowedOrigins;
    
    if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      callback(null, true);
    } else {
      securityLogger.suspiciousActivity(
        '',
        'CORS violation',
        '',
        { origin, allowedOrigins }
      );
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
  maxAge: 86400 // 24 hours
};

// Helmet security configuration
export const helmetConfig = helmet({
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
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  }
});

// Rate limiting configurations
export const createRateLimit = (options: {
  windowMs: number;
  max: number;
  message?: string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  keyGenerator?: (req: Request) => string;
}) => {
  return rateLimit({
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
    keyGenerator: options.keyGenerator || ((req: Request) => {
      return (req.ip || 'unknown') + ':' + (req.user?.id || 'anonymous');
    }),
    handler: (req: Request, res: Response) => {
      securityLogger.suspiciousActivity(
        req.user?.id || '',
        'Rate limit exceeded',
        req.ip || 'unknown',
        { endpoint: req.path, method: req.method }
      );
      res.status(429).json({
        success: false,
        message: options.message || 'Too many requests, please try again later.',
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: Math.ceil(options.windowMs / 1000)
      });
    },
    // TODO: Add Redis store for distributed rate limiting
    // store: new (require('express-rate-limit-redis'))({ client: redisClient, prefix: 'rl:' })
  });
};

// General API rate limiting
export const generalRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // 1000 requests per 15 minutes
  message: 'Too many API requests, please try again later.'
});

// Authentication rate limiting
export const authRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 login attempts per 15 minutes
  message: 'Too many login attempts, please try again later.',
  skipSuccessfulRequests: true
});

// Emergency endpoint rate limiting (more lenient)
export const emergencyRateLimit = createRateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 10, // 10 emergency requests per 5 minutes
  message: 'Emergency request limit reached. If this is a real emergency, please call local emergency services.'
});

// Location update rate limiting
export const locationRateLimit = createRateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // 60 location updates per minute (1 per second)
  message: 'Location update rate limit exceeded.'
});

// File upload rate limiting
export const uploadRateLimit = createRateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 50, // 50 file uploads per hour
  message: 'File upload limit exceeded, please try again later.'
});

// Speed limiting (slows down requests instead of blocking)
export const speedLimiter: RateLimitRequestHandler = slowDown({
  
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 100, // Allow 100 requests per windowMs without delay
  delayMs: () => 500, // Add 500ms delay per request after delayAfter
  maxDelayMs: 20000, // Maximum delay of 20 seconds
  skipFailedRequests: true,
  skipSuccessfulRequests: false
});

// Request ID middleware
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const requestId = req.headers['x-request-id'] as string || crypto.randomUUID();
  req.headers['x-request-id'] = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
};

// IP whitelist middleware
export const ipWhitelist = (allowedIPs: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const clientIP = req.ip || 'unknown';
    
    if (!allowedIPs.includes(clientIP) && !allowedIPs.includes('*')) {
      securityLogger.suspiciousActivity(
        '',
        'IP not in whitelist',
        clientIP,
        { endpoint: req.path, allowedIPs }
      );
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

// Suspicious activity detection middleware
export const suspiciousActivityDetection = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const clientIP = req.ip || 'unknown';
    const userAgent = req.get('User-Agent') || '';
    const userId = req.user?.id || 'anonymous';
    
    // Check for suspicious patterns
    const suspiciousPatterns = [
      // SQL injection attempts
      /('|(\-\-)|(;)|(\||\|)|(\*|\*))/i,
      // XSS attempts
      /<script[^>]*>.*?<\/script>/gi,
      // Path traversal attempts
      /\.\.[\/\\]/,
      // Command injection attempts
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
        securityLogger.suspiciousActivity(
          userId,
          'Suspicious request pattern detected',
          clientIP,
          {
            pattern: pattern.toString(),
            url: req.url,
            method: req.method,
            userAgent
          }
        );
        
        // TODO: Implement Redis-based suspicious activity tracking
        // For now, just log the suspicious activity
        logger.warn('Suspicious activity detected but not blocked (Redis integration pending)', {
          clientIP,
          pattern: pattern.toString(),
          url: req.url
        });
        
        break;
      }
    }
    
    // TODO: Implement Redis-based IP blocking check
    // For now, skip IP blocking check
    
    next();
  } catch (error) {
    logger.error('Suspicious activity detection error:', error);
    next(); // Continue on error to avoid blocking legitimate requests
  }
};

// Device fingerprinting middleware
export const deviceFingerprinting = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const deviceId = req.headers['x-device-id'] as string;
    const userAgent = req.get('User-Agent') || '';
    const acceptLanguage = req.get('Accept-Language') || '';
    const acceptEncoding = req.get('Accept-Encoding') || '';
    
    // Create device fingerprint
    const fingerprint = crypto
      .createHash('sha256')
      .update(`${userAgent}:${acceptLanguage}:${acceptEncoding}:${req.ip}`)
      .digest('hex');
    
    req.headers['x-device-fingerprint'] = fingerprint;
    
    // Store device information if user is authenticated
    if (req.user && deviceId) {
      const deviceInfo = {
        deviceId,
        fingerprint,
        userAgent,
        lastSeen: new Date().toISOString(),
        ip: req.ip
      };
      
      // TODO: Implement Redis-based device fingerprinting storage
      // await cacheOperations.set(redisClient, `device:${req.user.id}:${deviceId}`, deviceInfo, 86400 * 30);
      logger.info('Device fingerprint captured (Redis storage pending)', { deviceId, userId: req.user.id });
    }
    
    next();
  } catch (error) {
    logger.error('Device fingerprinting error:', error);
    next();
  }
};

// Content Security Policy nonce generator
export const cspNonce = (req: Request, res: Response, next: NextFunction): void => {
  res.locals.nonce = crypto.randomBytes(16).toString('base64');
  next();
};

// Security headers middleware
export const securityHeaders = (req: Request, res: Response, next: NextFunction): void => {
  // Remove server information
  res.removeHeader('X-Powered-By');
  
  // Add custom security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  
  // Add request ID to response headers
  const requestId = req.headers['x-request-id'] as string;
  if (requestId) {
    res.setHeader('X-Request-ID', requestId);
  }
  
  next();
};

// Enhanced XSS protection middleware
export const xssProtection = (req: Request, res: Response, next: NextFunction): void => {
  try {
    // Sanitize request body
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeWithDOMPurify(req.body);
    }
    
    // Sanitize query parameters
    if (req.query && typeof req.query === 'object') {
      req.query = sanitizeWithDOMPurify(req.query);
    }
    
    // Sanitize URL parameters
    if (req.params && typeof req.params === 'object') {
      req.params = sanitizeWithDOMPurify(req.params);
    }
    
    next();
  } catch (error) {
    logger.error('XSS protection error:', error);
    next();
  }
};

// NoSQL injection protection middleware
export const noSQLInjectionProtection = mongoSanitize({
  replaceWith: '_',
  onSanitize: ({ req, key }) => {
    securityLogger.suspiciousActivity(
      req.user?.id || '',
      'NoSQL injection attempt detected',
      req.ip || 'unknown',
      { key, endpoint: req.path, method: req.method }
    );
  }
});

// HTTP Parameter Pollution protection
export const hppProtection = hpp({
  whitelist: ['tags', 'categories', 'sort'] // Allow arrays for these parameters
});

// Input sanitization middleware (legacy - kept for backward compatibility)
export const sanitizeInput = (req: Request, res: Response, next: NextFunction): void => {
  // Sanitize request body
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  
  // Sanitize query parameters
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query);
  }
  
  next();
};

// Helper function to sanitize objects with DOMPurify
function sanitizeWithDOMPurify(obj: any): any {
  if (typeof obj !== 'object' || obj === null) {
    if (typeof obj === 'string') {
      return DOMPurifyInstance.sanitize(obj, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
    }
    return obj;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(sanitizeWithDOMPurify);
  }
  
  const sanitized: any = {};
  
  for (const [key, value] of Object.entries(obj)) {
    // Skip potentially dangerous keys
    if (key.startsWith('__') || key.includes('prototype')) {
      continue;
    }
    
    if (typeof value === 'string') {
      // Use DOMPurify for comprehensive XSS protection
      sanitized[key] = DOMPurifyInstance.sanitize(value, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
    } else {
      sanitized[key] = sanitizeWithDOMPurify(value);
    }
  }
  
  return sanitized;
}

// Helper function to sanitize objects (legacy)
function sanitizeObject(obj: any): any {
  if (typeof obj !== 'object' || obj === null) {
    return obj;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject);
  }
  
  const sanitized: any = {};
  
  for (const [key, value] of Object.entries(obj)) {
    // Skip potentially dangerous keys
    if (key.startsWith('__') || key.includes('prototype')) {
      continue;
    }
    
    if (typeof value === 'string') {
      // Basic XSS prevention
      sanitized[key] = value
        .replace(/<script[^>]*>.*?<\/script>/gi, '')
        .replace(/javascript:/gi, '')
        .replace(/on\w+\s*=/gi, '');
    } else {
      sanitized[key] = sanitizeObject(value);
    }
  }
  
  return sanitized;
}

// Emergency bypass middleware (for critical emergency endpoints)
export const emergencyBypass = (req: Request, res: Response, next: NextFunction): void => {
  // Mark request as emergency to bypass certain security checks
  req.headers['x-emergency-bypass'] = 'true';
  next();
};

// Maintenance mode middleware
export const maintenanceMode = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // TODO: Implement Redis-based maintenance mode check
    // const isMaintenanceMode = await cacheOperations.get(redisClient, 'system:maintenance_mode');
    const isMaintenanceMode = process.env.MAINTENANCE_MODE || 'false';
    
    if (isMaintenanceMode === 'true') {
      // Allow emergency endpoints and admin access during maintenance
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
  } catch (error) {
    logger.error('Maintenance mode check error:', error);
    next();
  }
};

export default {
  corsOptions,
  helmetConfig,
  generalRateLimit,
  authRateLimit,
  emergencyRateLimit,
  locationRateLimit,
  uploadRateLimit,
  speedLimiter,
  requestIdMiddleware,
  ipWhitelist,
  suspiciousActivityDetection,
  deviceFingerprinting,
  cspNonce,
  securityHeaders,
  sanitizeInput,
  xssProtection,
  noSQLInjectionProtection,
  hppProtection,
  emergencyBypass,
  maintenanceMode
};