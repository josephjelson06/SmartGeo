import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

interface Config {
  // Server Configuration
  nodeEnv: string;
  port: number;
  apiVersion: string;
  corsOrigin: string[];

  // Database Configuration
  database: {
    host: string;
    port: number;
    name: string;
    user: string;
    password: string;
    ssl: boolean;
    url: string;
  };

  // Redis Configuration
  redis: {
    host: string;
    port: number;
    password?: string;
    db: number;
    url: string;
  };

  // JWT Configuration
  jwt: {
    secret: string;
    expiresIn: string;
    accessTokenExpiry: string;
    refreshSecret: string;
    refreshExpiresIn: string;
    refreshTokenExpiry: string;
    issuer: string;
    audience: string;
  };

  // Encryption
  encryption: {
    key: string;
    bcryptRounds: number;
  };

  // Email Configuration
  email: {
    smtp: {
      host: string;
      port: number;
      secure: boolean;
      user: string;
      pass: string;
    };
    from: {
      email: string;
      name: string;
    };
  };

  // SMS Configuration
  sms: {
    twilio: {
      accountSid: string;
      authToken: string;
      phoneNumber: string;
    };
  };

  // External APIs
  apis: {
    googleMaps: {
      apiKey: string;
    };
    aadhaar: {
      url: string;
      apiKey: string;
      apiSecret: string;
    };
    passport: {
      url: string;
      apiKey: string;
    };
    mlService: {
      url: string;
      apiKey: string;
    };
  };

  // Kafka Configuration
  kafka: {
    brokers: string[];
    clientId: string;
    groupId: string;
  };

  // File Upload Configuration
  upload: {
    maxSize: number;
    allowedTypes: string[];
    destination: string;
  };

  // Rate Limiting
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;

  // Logging
  logging: {
    level: string;
    file: string;
    maxSize: string;
    maxFiles: number;
  };

  // Blockchain Configuration
  blockchain: {
    network: string;
    rpcUrl: string;
    privateKey: string;
    contractAddress: string;
  };

  // Emergency Services
  emergency: {
    policeNumber: string;
    ambulanceNumber: string;
    fireNumber: string;
    touristHelpline: string;
  };

  // Geofencing
  geofence: {
    radiusMeters: number;
    highRiskZoneAlertRadius: number;
  };

  // Monitoring
  monitoring: {
    sentryDsn?: string;
    newRelicLicenseKey?: string;
  };

  // Development
  development: {
    debug: string;
    seedDatabase: boolean;
  };

  // Security Configuration
  security: {
    maxLoginAttempts: number;
    lockoutDuration: number;
    sessionTimeout: number;
    allowedOrigins: string[];
  };
}

const requiredEnvVars = [
  'JWT_SECRET',
  'DB_HOST',
  'DB_NAME',
  'DB_USER',
  'DB_PASSWORD'
];

// Validate required environment variables
for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    throw new Error(`Missing required environment variable: ${envVar}`);
  }
}

export const config: Config = {
  // Server Configuration
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  apiVersion: process.env.API_VERSION || 'v1',
  corsOrigin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3001'],

  // Database Configuration
  database: {
    host: process.env.DB_HOST!,
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME!,
    user: process.env.DB_USER!,
    password: process.env.DB_PASSWORD!,
    ssl: process.env.DB_SSL === 'true',
    url: process.env.DATABASE_URL || `postgresql://${process.env.DB_USER}:${process.env.DB_PASSWORD}@${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`
  },

  // Redis Configuration
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
    url: process.env.REDIS_URL || 'redis://localhost:6379'
  },

  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET!,
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    accessTokenExpiry: process.env.JWT_EXPIRES_IN || '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET!,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    refreshTokenExpiry: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    issuer: process.env.JWT_ISSUER || 'smart-tourist-safety',
    audience: process.env.JWT_AUDIENCE || 'smart-tourist-safety-users'
  },

  // Encryption
  encryption: {
    key: process.env.ENCRYPTION_KEY || 'default-32-character-key-change-me',
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '12', 10)
  },

  // Email Configuration
  email: {
    smtp: {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || ''
    },
    from: {
      email: process.env.FROM_EMAIL || 'noreply@smarttouristsafety.com',
      name: process.env.FROM_NAME || 'Smart Tourist Safety'
    }
  },

  // SMS Configuration
  sms: {
    twilio: {
      accountSid: process.env.TWILIO_ACCOUNT_SID || '',
      authToken: process.env.TWILIO_AUTH_TOKEN || '',
      phoneNumber: process.env.TWILIO_PHONE_NUMBER || ''
    }
  },

  // External APIs
  apis: {
    googleMaps: {
      apiKey: process.env.GOOGLE_MAPS_API_KEY || ''
    },
    aadhaar: {
      url: process.env.AADHAAR_API_URL || 'https://api.aadhaar.gov.in',
      apiKey: process.env.AADHAAR_API_KEY || '',
      apiSecret: process.env.AADHAAR_API_SECRET || ''
    },
    passport: {
      url: process.env.PASSPORT_API_URL || 'https://api.passport.gov.in',
      apiKey: process.env.PASSPORT_API_KEY || ''
    },
    mlService: {
      url: process.env.ML_SERVICE_URL || 'http://localhost:8000',
      apiKey: process.env.ML_SERVICE_API_KEY || ''
    }
  },

  // Kafka Configuration
  kafka: {
    brokers: process.env.KAFKA_BROKERS?.split(',') || ['localhost:9092'],
    clientId: process.env.KAFKA_CLIENT_ID || 'smart-tourist-safety-backend',
    groupId: process.env.KAFKA_GROUP_ID || 'tourist-safety-group'
  },

  // File Upload Configuration
  upload: {
    maxSize: parseInt(process.env.UPLOAD_MAX_SIZE || '10485760', 10), // 10MB
    allowedTypes: process.env.UPLOAD_ALLOWED_TYPES?.split(',') || ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'],
    destination: process.env.UPLOAD_DEST || 'uploads/'
  },

  // Rate Limiting
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
  rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || 'logs/app.log',
    maxSize: process.env.LOG_MAX_SIZE || '10m',
    maxFiles: parseInt(process.env.LOG_MAX_FILES || '5', 10)
  },

  // Blockchain Configuration
  blockchain: {
    network: process.env.BLOCKCHAIN_NETWORK || 'development',
    rpcUrl: process.env.BLOCKCHAIN_RPC_URL || 'http://localhost:8545',
    privateKey: process.env.BLOCKCHAIN_PRIVATE_KEY || '',
    contractAddress: process.env.BLOCKCHAIN_CONTRACT_ADDRESS || ''
  },

  // Emergency Services
  emergency: {
    policeNumber: process.env.EMERGENCY_POLICE_NUMBER || '100',
    ambulanceNumber: process.env.EMERGENCY_AMBULANCE_NUMBER || '108',
    fireNumber: process.env.EMERGENCY_FIRE_NUMBER || '101',
    touristHelpline: process.env.EMERGENCY_TOURIST_HELPLINE || '1363'
  },

  // Geofencing
  geofence: {
    radiusMeters: parseInt(process.env.GEOFENCE_RADIUS_METERS || '1000', 10),
    highRiskZoneAlertRadius: parseInt(process.env.HIGH_RISK_ZONE_ALERT_RADIUS || '500', 10)
  },

  // Monitoring
  monitoring: {
    sentryDsn: process.env.SENTRY_DSN,
    newRelicLicenseKey: process.env.NEW_RELIC_LICENSE_KEY
  },

  // Development
  development: {
    debug: process.env.DEBUG || 'smart-tourist-safety:*',
    seedDatabase: process.env.SEED_DATABASE === 'true'
  },

  // Security Configuration
  security: {
    maxLoginAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS || '5', 10),
    lockoutDuration: parseInt(process.env.LOCKOUT_DURATION || '900000', 10), // 15 minutes
    sessionTimeout: parseInt(process.env.SESSION_TIMEOUT || '3600000', 10), // 1 hour
    allowedOrigins: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3001']
  }
};

// Validate configuration in production
if (config.nodeEnv === 'production') {
  const productionRequiredVars = [
    'SMTP_USER',
    'SMTP_PASS',
    'GOOGLE_MAPS_API_KEY',
    'ENCRYPTION_KEY'
  ];

  for (const envVar of productionRequiredVars) {
    if (!process.env[envVar]) {
      console.warn(`Warning: Missing recommended environment variable for production: ${envVar}`);
    }
  }
}

export default config;