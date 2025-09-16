import { logger } from './logger';

// Environment variable validation schema
interface EnvSchema {
  [key: string]: {
    required: boolean;
    type: 'string' | 'number' | 'boolean';
    default?: string | number | boolean;
    validate?: (value: string) => boolean;
    description: string;
  };
}

const envSchema: EnvSchema = {
  NODE_ENV: {
    required: false,
    type: 'string',
    default: 'development',
    validate: (value: string) => ['development', 'production', 'test', 'staging'].includes(value),
    description: 'Application environment'
  },
  PORT: {
    required: false,
    type: 'number',
    default: 3000,
    validate: (value: string) => {
      const port = parseInt(value);
      return port > 0 && port < 65536;
    },
    description: 'Server port number'
  },
  HOST: {
    required: false,
    type: 'string',
    default: '0.0.0.0',
    description: 'Server host address'
  },
  DATABASE_URL: {
    required: false,
    type: 'string',
    description: 'PostgreSQL database connection URL'
  },
  DB_HOST: {
    required: false,
    type: 'string',
    default: 'localhost',
    description: 'Database host'
  },
  DB_PORT: {
    required: false,
    type: 'number',
    default: 5432,
    validate: (value: string) => {
      const port = parseInt(value);
      return port > 0 && port < 65536;
    },
    description: 'Database port'
  },
  DB_NAME: {
    required: false,
    type: 'string',
    default: 'smart_tourist_safety',
    description: 'Database name'
  },
  DB_USER: {
    required: false,
    type: 'string',
    default: 'postgres',
    description: 'Database username'
  },
  DB_PASSWORD: {
    required: false,
    type: 'string',
    description: 'Database password'
  },
  REDIS_HOST: {
    required: false,
    type: 'string',
    default: 'localhost',
    description: 'Redis host'
  },
  REDIS_PORT: {
    required: false,
    type: 'number',
    default: 6379,
    validate: (value: string) => {
      const port = parseInt(value);
      return port > 0 && port < 65536;
    },
    description: 'Redis port'
  },
  REDIS_PASSWORD: {
    required: false,
    type: 'string',
    description: 'Redis password'
  },
  JWT_SECRET: {
    required: true,
    type: 'string',
    validate: (value: string) => value.length >= 32,
    description: 'JWT secret key (minimum 32 characters)'
  },
  JWT_REFRESH_SECRET: {
    required: true,
    type: 'string',
    validate: (value: string) => value.length >= 32,
    description: 'JWT refresh token secret key (minimum 32 characters)'
  },
  JWT_EXPIRES_IN: {
    required: false,
    type: 'string',
    default: '15m',
    description: 'JWT token expiration time'
  },
  JWT_REFRESH_EXPIRES_IN: {
    required: false,
    type: 'string',
    default: '7d',
    description: 'JWT refresh token expiration time'
  },
  BCRYPT_ROUNDS: {
    required: false,
    type: 'number',
    default: 12,
    validate: (value: string) => {
      const rounds = parseInt(value);
      return rounds >= 10 && rounds <= 15;
    },
    description: 'Bcrypt hashing rounds (10-15)'
  },
  FRONTEND_URL: {
    required: false,
    type: 'string',
    default: 'http://localhost:3001',
    validate: (value: string) => {
      try {
        new URL(value);
        return true;
      } catch {
        return false;
      }
    },
    description: 'Frontend application URL'
  },
  CORS_ORIGIN: {
    required: false,
    type: 'string',
    description: 'CORS allowed origins (comma-separated)'
  },
  LOG_LEVEL: {
    required: false,
    type: 'string',
    default: 'info',
    validate: (value: string) => ['error', 'warn', 'info', 'http', 'debug'].includes(value),
    description: 'Logging level'
  },
  RATE_LIMIT_WINDOW_MS: {
    required: false,
    type: 'number',
    default: 900000, // 15 minutes
    validate: (value: string) => parseInt(value) > 0,
    description: 'Rate limiting window in milliseconds'
  },
  RATE_LIMIT_MAX_REQUESTS: {
    required: false,
    type: 'number',
    default: 1000,
    validate: (value: string) => parseInt(value) > 0,
    description: 'Maximum requests per rate limit window'
  },
  EMAIL_SERVICE: {
    required: false,
    type: 'string',
    description: 'Email service provider'
  },
  EMAIL_USER: {
    required: false,
    type: 'string',
    description: 'Email service username'
  },
  EMAIL_PASSWORD: {
    required: false,
    type: 'string',
    description: 'Email service password'
  },
  SMS_SERVICE_API_KEY: {
    required: false,
    type: 'string',
    description: 'SMS service API key'
  },
  ENCRYPTION_KEY: {
    required: true,
    type: 'string',
    validate: (value: string) => value.length === 64, // 32 bytes hex
    description: 'Encryption key for sensitive data (64 hex characters)'
  },
  SESSION_SECRET: {
    required: true,
    type: 'string',
    validate: (value: string) => value.length >= 32,
    description: 'Session secret key (minimum 32 characters)'
  },
  GOOGLE_MAPS_API_KEY: {
    required: false,
    type: 'string',
    description: 'Google Maps API key for location services'
  },
  EMERGENCY_WEBHOOK_URL: {
    required: false,
    type: 'string',
    validate: (value: string) => {
      try {
        new URL(value);
        return true;
      } catch {
        return false;
      }
    },
    description: 'Emergency services webhook URL'
  },
  MAX_FILE_SIZE: {
    required: false,
    type: 'string',
    default: '10mb',
    description: 'Maximum file upload size'
  },
  ALLOWED_FILE_TYPES: {
    required: false,
    type: 'string',
    default: 'jpg,jpeg,png,pdf,doc,docx',
    description: 'Allowed file types for uploads (comma-separated)'
  }
};

/**
 * Validates environment variables against the schema
 */
export function validateEnv(): void {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check each environment variable
  for (const [key, schema] of Object.entries(envSchema)) {
    const value = process.env[key];

    // Check if required variable is missing
    if (schema.required && !value) {
      errors.push(`Missing required environment variable: ${key} - ${schema.description}`);
      continue;
    }

    // Skip validation if variable is not set and not required
    if (!value && !schema.required) {
      // Set default value if provided
      if (schema.default !== undefined) {
        process.env[key] = String(schema.default);
      }
      continue;
    }

    // Type validation
    if (value) {
      switch (schema.type) {
        case 'number':
          if (isNaN(Number(value))) {
            errors.push(`Environment variable ${key} must be a number, got: ${value}`);
            continue;
          }
          break;
        case 'boolean':
          if (!['true', 'false', '1', '0'].includes(value.toLowerCase())) {
            errors.push(`Environment variable ${key} must be a boolean (true/false), got: ${value}`);
            continue;
          }
          break;
      }

      // Custom validation
      if (schema.validate && !schema.validate(value)) {
        errors.push(`Environment variable ${key} failed validation: ${schema.description}`);
      }
    }
  }

  // Check for deprecated or unknown environment variables
  const knownKeys = Object.keys(envSchema);
  const envKeys = Object.keys(process.env).filter(key => 
    key.startsWith('DB_') || 
    key.startsWith('REDIS_') || 
    key.startsWith('JWT_') || 
    key.startsWith('EMAIL_') || 
    key.startsWith('SMS_') ||
    ['NODE_ENV', 'PORT', 'HOST', 'LOG_LEVEL', 'FRONTEND_URL', 'CORS_ORIGIN'].includes(key)
  );

  const unknownKeys = envKeys.filter(key => !knownKeys.includes(key));
  if (unknownKeys.length > 0) {
    warnings.push(`Unknown environment variables detected: ${unknownKeys.join(', ')}`);
  }

  // Log warnings
  if (warnings.length > 0) {
    warnings.forEach(warning => logger.warn(`ENV_VALIDATION: ${warning}`));
  }

  // Handle errors
  if (errors.length > 0) {
    logger.error('Environment validation failed:');
    errors.forEach(error => logger.error(`  - ${error}`));
    
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Environment validation failed. Check logs for details.');
    } else {
      logger.warn('Environment validation failed, but continuing in development mode.');
      logger.warn('Please check your .env file and ensure all required variables are set.');
    }
  } else {
    logger.info('✅ Environment validation passed');
  }
}

/**
 * Gets a validated environment variable with type conversion
 */
export function getEnvVar<T = string>(
  key: string, 
  defaultValue?: T,
  type: 'string' | 'number' | 'boolean' = 'string'
): T {
  const value = process.env[key];
  
  if (!value) {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new Error(`Environment variable ${key} is not set`);
  }

  switch (type) {
    case 'number':
      const num = Number(value);
      if (isNaN(num)) {
        throw new Error(`Environment variable ${key} must be a number, got: ${value}`);
      }
      return num as T;
    
    case 'boolean':
      return (['true', '1'].includes(value.toLowerCase())) as T;
    
    default:
      return value as T;
  }
}

/**
 * Validates a single environment variable
 */
export function validateSingleEnv(key: string, value: string): boolean {
  const schema = envSchema[key];
  if (!schema) {
    return true; // Unknown variables are allowed
  }

  // Type validation
  switch (schema.type) {
    case 'number':
      if (isNaN(Number(value))) {
        return false;
      }
      break;
    case 'boolean':
      if (!['true', 'false', '1', '0'].includes(value.toLowerCase())) {
        return false;
      }
      break;
  }

  // Custom validation
  if (schema.validate && !schema.validate(value)) {
    return false;
  }

  return true;
}

/**
 * Gets environment configuration summary
 */
export function getEnvSummary(): Record<string, any> {
  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '3000'),
    host: process.env.HOST || '0.0.0.0',
    database: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      name: process.env.DB_NAME || 'smart_tourist_safety',
      user: process.env.DB_USER || 'postgres'
    },
    redis: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379')
    },
    jwt: {
      expiresIn: process.env.JWT_EXPIRES_IN || '15m',
      refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
    },
    security: {
      bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '12'),
      rateLimitWindow: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
      rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '1000')
    },
    frontend: {
      url: process.env.FRONTEND_URL || 'http://localhost:3001'
    },
    logging: {
      level: process.env.LOG_LEVEL || 'info'
    }
  };
}

export default {
  validateEnv,
  getEnvVar,
  validateSingleEnv,
  getEnvSummary
};