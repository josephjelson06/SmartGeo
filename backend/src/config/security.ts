import { CorsOptions } from 'cors';

// Security configuration interface
export interface SecurityConfig {
  cors: {
    allowedOrigins: string[];
    credentials: boolean;
    maxAge: number;
  };
  rateLimit: {
    windowMs: number;
    maxRequests: number;
    authMaxRequests: number;
    emergencyMaxRequests: number;
    locationMaxRequests: number;
    uploadMaxRequests: number;
  };
  helmet: {
    contentSecurityPolicy: boolean;
    crossOriginEmbedderPolicy: boolean;
    hsts: {
      maxAge: number;
      includeSubDomains: boolean;
      preload: boolean;
    };
  };
  xss: {
    enabled: boolean;
    allowedTags: string[];
    allowedAttributes: string[];
  };
  injection: {
    mongoSanitize: boolean;
    sqlInjectionProtection: boolean;
  };
  bruteForce: {
    freeRetries: number;
    minWait: number;
    maxWait: number;
    failuresBeforeDelay: number;
  };
  maintenance: {
    enabled: boolean;
    allowedPaths: string[];
    allowedRoles: string[];
  };
}

// Default security configuration
export const securityConfig: SecurityConfig = {
  cors: {
    allowedOrigins: [
      process.env.FRONTEND_URL || 'http://localhost:3001',
      'http://localhost:3000',
      'http://localhost:3001',
      ...(process.env.ADDITIONAL_ORIGINS?.split(',') || [])
    ],
    credentials: true,
    maxAge: 86400 // 24 hours
  },
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: process.env.NODE_ENV === 'production' ? 1000 : 10000,
    authMaxRequests: 5, // 5 login attempts per window
    emergencyMaxRequests: 10, // 10 emergency requests per 5 minutes
    locationMaxRequests: 60, // 60 location updates per minute
    uploadMaxRequests: 50 // 50 file uploads per hour
  },
  helmet: {
    contentSecurityPolicy: true,
    crossOriginEmbedderPolicy: false,
    hsts: {
      maxAge: 31536000, // 1 year
      includeSubDomains: true,
      preload: true
    }
  },
  xss: {
    enabled: true,
    allowedTags: [], // No HTML tags allowed by default
    allowedAttributes: [] // No attributes allowed by default
  },
  injection: {
    mongoSanitize: true,
    sqlInjectionProtection: true
  },
  bruteForce: {
    freeRetries: 2,
    minWait: 5 * 60 * 1000, // 5 minutes
    maxWait: 60 * 60 * 1000, // 1 hour
    failuresBeforeDelay: 2
  },
  maintenance: {
    enabled: process.env.MAINTENANCE_MODE === 'true',
    allowedPaths: ['/api/health', '/api/status', '/api/emergency'],
    allowedRoles: ['admin', 'super_admin']
  }
};

// Environment-specific security overrides
if (process.env.NODE_ENV === 'development') {
  securityConfig.rateLimit.maxRequests = 10000;
  securityConfig.cors.allowedOrigins.push('*'); // Allow all origins in development
}

if (process.env.NODE_ENV === 'production') {
  securityConfig.helmet.contentSecurityPolicy = true;
  securityConfig.bruteForce.freeRetries = 1;
  securityConfig.rateLimit.authMaxRequests = 3;
}

export default securityConfig;