import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import Redis from 'ioredis';
import knex from 'knex';
import knexConfig from '../knexfile';
import routes from './routes';
import securityMiddleware from './middleware/security';
import { securityAudit, getSecurityMetrics } from './middleware/securityAudit';
import { errorHandler, AppError } from './middleware/errorHandler';
import { logger } from './utils/logger';
import { validateEnv } from './utils/validation';
import { setupSocketIO } from './utils/socketIO';
import { gracefulShutdown } from './utils/gracefulShutdown';
import { setupSwagger } from './config/swagger';

// Validate environment variables
validateEnv();

const app = express();
const server = createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3001',
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Database connection
const environment = process.env.NODE_ENV || 'development';
const config = knexConfig[environment];
export const db = knex(config);

// Redis connection with graceful fallback
let redis: Redis | null = null;

// Only attempt Redis connection if explicitly enabled
if (process.env.REDIS_ENABLED === 'true') {
  try {
    redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      enableReadyCheck: false,
      maxRetriesPerRequest: 0, // Disable retries
      lazyConnect: true,
      connectTimeout: 5000,
    });

    redis.on('error', (error) => {
      logger.warn('⚠️ Redis connection failed, disabling Redis:', error.message);
      redis?.disconnect();
      redis = null;
    });

    redis.on('connect', () => {
      logger.info('✅ Redis connected successfully');
    });

    // Test connection with timeout
    const testConnection = async () => {
      try {
        await Promise.race([
          redis?.ping(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Connection timeout')), 3000))
        ]);
        logger.info('✅ Redis connection test successful');
      } catch (error) {
        logger.warn('⚠️ Redis connection test failed, disabling Redis');
        redis?.disconnect();
        redis = null;
      }
    };

    testConnection();

  } catch (error) {
    logger.warn('⚠️ Redis initialization failed, continuing without Redis:', error instanceof Error ? error.message : 'Unknown error');
    redis = null;
  }
} else {
  logger.info('ℹ️ Redis is disabled (REDIS_ENABLED not set to true)');
}

export { redis };

// Global rate limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 1000 : 10000, // requests per windowMs
  message: {
    error: 'Too many requests from this IP, please try again later.',
    retryAfter: '15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks and internal requests
    return req.path === '/api/health' || req.path === '/api/status';
  }
});

// Speed limiting
const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 100, // allow 100 requests per windowMs without delay
  delayMs: 500, // add 500ms delay per request after delayAfter
  maxDelayMs: 20000, // max delay of 20 seconds
});

// Trust proxy for accurate IP addresses
app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : false);

// Basic middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false
}));

app.use(cors({
  origin: function (origin, callback) {
    const allowedOrigins = [
      process.env.FRONTEND_URL || 'http://localhost:3001',
      'http://localhost:3000',
      'http://localhost:3001'
    ];
    
    // Allow requests with no origin (mobile apps, etc.)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-ID']
}));

app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging middleware
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined', {
    stream: {
      write: (message: string) => logger.info(message.trim())
    }
  }));
}

// Apply comprehensive security middleware
app.use(globalLimiter);
app.use(speedLimiter);
app.use(securityMiddleware.requestIdMiddleware);
app.use(securityMiddleware.securityHeaders);
app.use(securityMiddleware.noSQLInjectionProtection);
app.use(securityMiddleware.hppProtection);
app.use(securityMiddleware.xssProtection);
app.use(securityAudit);
app.use(securityMiddleware.suspiciousActivityDetection);
app.use(securityMiddleware.deviceFingerprinting);
app.use(securityMiddleware.maintenanceMode);

// Setup Swagger API documentation
setupSwagger(app);

// Health check endpoint (before other routes)
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: process.env.npm_package_version || '1.0.0'
  });
});

// Security metrics endpoint (admin only)
app.get('/api/security/metrics', 
  securityMiddleware.generalRateLimit,
  // TODO: Add admin authentication middleware
  getSecurityMetrics
);

// API routes
app.use('/api', routes);

// 404 handler
app.use('*', (req, res, next) => {
  next(new AppError(`Route ${req.originalUrl} not found`, 404));
});

// Global error handler
app.use(errorHandler);

// Setup Socket.IO
setupSocketIO(io);

// Database connection test
async function testDatabaseConnection() {
  try {
    await db.raw('SELECT 1');
    logger.info('✅ Database connection established successfully');
  } catch (error) {
    logger.error('❌ Database connection failed:', error);
    process.exit(1);
  }
}

// Redis connection test (handled in initialization above)
if (redis) {
  redis.on('connect', () => {
    logger.info('✅ Redis connection established successfully');
  });

  redis.on('error', (error) => {
    logger.error('❌ Redis connection failed:', error);
  });
}

// Start server
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

async function startServer() {
  try {
    // Test database connection
    await testDatabaseConnection();
    
    // Run migrations in development
    if (process.env.NODE_ENV === 'development') {
      logger.info('🔄 Running database migrations...');
      await db.migrate.latest();
      logger.info('✅ Database migrations completed');
    }
    
    // Start the server
    server.listen(PORT, () => {
      logger.info(`🚀 Server running on http://${HOST}:${PORT}`);
      logger.info(`📊 Environment: ${process.env.NODE_ENV}`);
      logger.info(`🔗 API Base URL: http://${HOST}:${PORT}/api`);
      logger.info(`📚 API Documentation: http://${HOST}:${PORT}/api-docs`);
      logger.info(`💾 Database: ${typeof config.connection === 'object' && config.connection && 'database' in config.connection ? (config.connection as any).database || 'N/A' : 'N/A'}`);
      logger.info(`🔴 Redis: ${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`);
    });
    
    
  } catch (error) {
    logger.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', () => gracefulShutdown(server, db, redis));
process.on('SIGINT', () => gracefulShutdown(server, db, redis));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  gracefulShutdown(server, db, redis);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown(server, db, redis);
});

// Start the application
if (require.main === module) {
  startServer();
}

export { app, server, io };
export default app;