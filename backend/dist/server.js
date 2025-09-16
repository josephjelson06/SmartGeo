"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.io = exports.server = exports.app = exports.redis = exports.db = void 0;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const compression_1 = __importDefault(require("compression"));
const morgan_1 = __importDefault(require("morgan"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const express_slow_down_1 = __importDefault(require("express-slow-down"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const ioredis_1 = __importDefault(require("ioredis"));
const knex_1 = __importDefault(require("knex"));
const knexfile_1 = __importDefault(require("../knexfile"));
const routes_1 = __importDefault(require("./routes"));
const security_1 = __importDefault(require("./middleware/security"));
const securityAudit_1 = require("./middleware/securityAudit");
const errorHandler_1 = require("./middleware/errorHandler");
const logger_1 = require("./utils/logger");
const validation_1 = require("./utils/validation");
const socketIO_1 = require("./utils/socketIO");
const gracefulShutdown_1 = require("./utils/gracefulShutdown");
const swagger_1 = require("./config/swagger");
(0, validation_1.validateEnv)();
const app = (0, express_1.default)();
exports.app = app;
const server = (0, http_1.createServer)(app);
exports.server = server;
const io = new socket_io_1.Server(server, {
    cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3001',
        methods: ['GET', 'POST'],
        credentials: true
    }
});
exports.io = io;
const environment = process.env.NODE_ENV || 'development';
const config = knexfile_1.default[environment];
exports.db = (0, knex_1.default)(config);
let redis = null;
exports.redis = redis;
if (process.env.REDIS_ENABLED === 'true') {
    try {
        exports.redis = redis = new ioredis_1.default({
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT || '6379'),
            password: process.env.REDIS_PASSWORD,
            enableReadyCheck: false,
            maxRetriesPerRequest: 0,
            lazyConnect: true,
            connectTimeout: 5000,
        });
        redis.on('error', (error) => {
            logger_1.logger.warn('⚠️ Redis connection failed, disabling Redis:', error.message);
            redis?.disconnect();
            exports.redis = redis = null;
        });
        redis.on('connect', () => {
            logger_1.logger.info('✅ Redis connected successfully');
        });
        const testConnection = async () => {
            try {
                await Promise.race([
                    redis?.ping(),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Connection timeout')), 3000))
                ]);
                logger_1.logger.info('✅ Redis connection test successful');
            }
            catch (error) {
                logger_1.logger.warn('⚠️ Redis connection test failed, disabling Redis');
                redis?.disconnect();
                exports.redis = redis = null;
            }
        };
        testConnection();
    }
    catch (error) {
        logger_1.logger.warn('⚠️ Redis initialization failed, continuing without Redis:', error instanceof Error ? error.message : 'Unknown error');
        exports.redis = redis = null;
    }
}
else {
    logger_1.logger.info('ℹ️ Redis is disabled (REDIS_ENABLED not set to true)');
}
const globalLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 1000 : 10000,
    message: {
        error: 'Too many requests from this IP, please try again later.',
        retryAfter: '15 minutes'
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
        return req.path === '/api/health' || req.path === '/api/status';
    }
});
const speedLimiter = (0, express_slow_down_1.default)({
    windowMs: 15 * 60 * 1000,
    delayAfter: 100,
    delayMs: 500,
    maxDelayMs: 20000,
});
app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : false);
app.use((0, helmet_1.default)({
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
app.use((0, cors_1.default)({
    origin: function (origin, callback) {
        const allowedOrigins = [
            process.env.FRONTEND_URL || 'http://localhost:3001',
            'http://localhost:3000',
            'http://localhost:3001'
        ];
        if (!origin)
            return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            callback(null, true);
        }
        else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-ID']
}));
app.use((0, compression_1.default)());
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '10mb' }));
if (process.env.NODE_ENV !== 'test') {
    app.use((0, morgan_1.default)('combined', {
        stream: {
            write: (message) => logger_1.logger.info(message.trim())
        }
    }));
}
app.use(globalLimiter);
app.use(speedLimiter);
app.use(security_1.default.requestIdMiddleware);
app.use(security_1.default.securityHeaders);
app.use(security_1.default.noSQLInjectionProtection);
app.use(security_1.default.hppProtection);
app.use(security_1.default.xssProtection);
app.use(securityAudit_1.securityAudit);
app.use(security_1.default.suspiciousActivityDetection);
app.use(security_1.default.deviceFingerprinting);
app.use(security_1.default.maintenanceMode);
(0, swagger_1.setupSwagger)(app);
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV,
        version: process.env.npm_package_version || '1.0.0'
    });
});
app.get('/api/security/metrics', security_1.default.generalRateLimit, securityAudit_1.getSecurityMetrics);
app.use('/api', routes_1.default);
app.use('*', (req, res, next) => {
    next(new errorHandler_1.AppError(`Route ${req.originalUrl} not found`, 404));
});
app.use(errorHandler_1.errorHandler);
(0, socketIO_1.setupSocketIO)(io);
async function testDatabaseConnection() {
    try {
        await exports.db.raw('SELECT 1');
        logger_1.logger.info('✅ Database connection established successfully');
    }
    catch (error) {
        logger_1.logger.error('❌ Database connection failed:', error);
        process.exit(1);
    }
}
if (redis) {
    redis.on('connect', () => {
        logger_1.logger.info('✅ Redis connection established successfully');
    });
    redis.on('error', (error) => {
        logger_1.logger.error('❌ Redis connection failed:', error);
    });
}
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
async function startServer() {
    try {
        await testDatabaseConnection();
        if (process.env.NODE_ENV === 'development') {
            logger_1.logger.info('🔄 Running database migrations...');
            await exports.db.migrate.latest();
            logger_1.logger.info('✅ Database migrations completed');
        }
        server.listen(PORT, () => {
            logger_1.logger.info(`🚀 Server running on http://${HOST}:${PORT}`);
            logger_1.logger.info(`📊 Environment: ${process.env.NODE_ENV}`);
            logger_1.logger.info(`🔗 API Base URL: http://${HOST}:${PORT}/api`);
            logger_1.logger.info(`📚 API Documentation: http://${HOST}:${PORT}/api-docs`);
            logger_1.logger.info(`💾 Database: ${typeof config.connection === 'object' && config.connection && 'database' in config.connection ? config.connection.database || 'N/A' : 'N/A'}`);
            logger_1.logger.info(`🔴 Redis: ${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`);
        });
    }
    catch (error) {
        logger_1.logger.error('❌ Failed to start server:', error);
        process.exit(1);
    }
}
process.on('SIGTERM', () => (0, gracefulShutdown_1.gracefulShutdown)(server, exports.db, redis));
process.on('SIGINT', () => (0, gracefulShutdown_1.gracefulShutdown)(server, exports.db, redis));
process.on('uncaughtException', (error) => {
    logger_1.logger.error('Uncaught Exception:', error);
    (0, gracefulShutdown_1.gracefulShutdown)(server, exports.db, redis);
});
process.on('unhandledRejection', (reason, promise) => {
    logger_1.logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    (0, gracefulShutdown_1.gracefulShutdown)(server, exports.db, redis);
});
if (require.main === module) {
    startServer();
}
exports.default = app;
//# sourceMappingURL=server.js.map