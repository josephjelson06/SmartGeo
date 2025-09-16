"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.locationOperations = exports.rateLimitOperations = exports.sessionOperations = exports.cacheOperations = exports.closeRedisConnection = exports.getRedisHealth = exports.testRedisConnection = exports.createRedisClient = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
const logger_1 = require("./logger");
const getRedisConfig = () => {
    const environment = process.env.NODE_ENV || 'development';
    const baseConfig = {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD || undefined,
        db: parseInt(process.env.REDIS_DB || '0'),
        enableReadyCheck: true,
        maxRetriesPerRequest: 3,
        lazyConnect: true,
        keepAlive: 30000,
        connectTimeout: 10000,
        commandTimeout: 5000,
        enableOfflineQueue: false
    };
    switch (environment) {
        case 'production':
            return {
                ...baseConfig,
                connectTimeout: 20000,
                commandTimeout: 10000,
                maxRetriesPerRequest: 5,
                enableOfflineQueue: true
            };
        case 'test':
            return {
                ...baseConfig,
                db: parseInt(process.env.REDIS_TEST_DB || '1'),
                connectTimeout: 5000,
                commandTimeout: 2000,
                maxRetriesPerRequest: 1
            };
        default:
            return baseConfig;
    }
};
const createRedisClient = () => {
    const config = getRedisConfig();
    const redis = new ioredis_1.default(config);
    redis.on('connect', () => {
        logger_1.logger.info('Redis client connected', {
            host: config.host,
            port: config.port,
            db: config.db
        });
    });
    redis.on('ready', () => {
        logger_1.logger.info('Redis client ready');
    });
    redis.on('error', (error) => {
        logger_1.logger.error('Redis client error', {
            error: error.message,
            host: config.host,
            port: config.port
        });
    });
    redis.on('close', () => {
        logger_1.logger.warn('Redis client connection closed');
    });
    redis.on('reconnecting', (delay) => {
        logger_1.logger.info('Redis client reconnecting', { delay });
    });
    redis.on('end', () => {
        logger_1.logger.warn('Redis client connection ended');
    });
    return redis;
};
exports.createRedisClient = createRedisClient;
const testRedisConnection = async (redis) => {
    try {
        const result = await redis.ping();
        if (result === 'PONG') {
            logger_1.logger.info('Redis connection successful');
            return true;
        }
        else {
            logger_1.logger.error('Redis ping failed', { result });
            return false;
        }
    }
    catch (error) {
        logger_1.logger.error('Redis connection failed', {
            error: error instanceof Error ? error.message : 'Unknown error',
            host: process.env.REDIS_HOST,
            port: process.env.REDIS_PORT
        });
        return false;
    }
};
exports.testRedisConnection = testRedisConnection;
const getRedisHealth = async (redis) => {
    try {
        const info = await redis.info();
        const infoLines = info.split('\r\n');
        const infoObj = {};
        infoLines.forEach(line => {
            const [key, value] = line.split(':');
            if (key && value) {
                infoObj[key] = value;
            }
        });
        return {
            status: 'healthy',
            details: {
                connected: true,
                uptime: parseInt(infoObj.uptime_in_seconds || '0'),
                usedMemory: infoObj.used_memory_human || '0B',
                connectedClients: parseInt(infoObj.connected_clients || '0'),
                totalCommandsProcessed: parseInt(infoObj.total_commands_processed || '0'),
                version: infoObj.redis_version || 'unknown'
            }
        };
    }
    catch (error) {
        logger_1.logger.error('Redis health check failed', {
            error: error instanceof Error ? error.message : 'Unknown error'
        });
        return {
            status: 'unhealthy',
            details: {
                connected: false,
                uptime: 0,
                usedMemory: '0B',
                connectedClients: 0,
                totalCommandsProcessed: 0,
                version: 'unknown'
            }
        };
    }
};
exports.getRedisHealth = getRedisHealth;
const closeRedisConnection = async (redis) => {
    try {
        await redis.quit();
        logger_1.logger.info('Redis connection closed successfully');
    }
    catch (error) {
        logger_1.logger.error('Error closing Redis connection', {
            error: error instanceof Error ? error.message : 'Unknown error'
        });
        redis.disconnect();
    }
};
exports.closeRedisConnection = closeRedisConnection;
exports.cacheOperations = {
    set: async (redis, key, value, ttlSeconds = 3600) => {
        try {
            const serializedValue = typeof value === 'string' ? value : JSON.stringify(value);
            const result = await redis.setex(key, ttlSeconds, serializedValue);
            return result === 'OK';
        }
        catch (error) {
            logger_1.logger.error('Redis set operation failed', {
                key,
                error: error instanceof Error ? error.message : 'Unknown error'
            });
            return false;
        }
    },
    get: async (redis, key, parseJson = true) => {
        try {
            const value = await redis.get(key);
            if (value === null)
                return null;
            if (parseJson) {
                try {
                    return JSON.parse(value);
                }
                catch {
                    return value;
                }
            }
            return value;
        }
        catch (error) {
            logger_1.logger.error('Redis get operation failed', {
                key,
                error: error instanceof Error ? error.message : 'Unknown error'
            });
            return null;
        }
    },
    del: async (redis, key) => {
        try {
            const result = await redis.del(key);
            return result > 0;
        }
        catch (error) {
            logger_1.logger.error('Redis delete operation failed', {
                key,
                error: error instanceof Error ? error.message : 'Unknown error'
            });
            return false;
        }
    },
    exists: async (redis, key) => {
        try {
            const result = await redis.exists(key);
            return result === 1;
        }
        catch (error) {
            logger_1.logger.error('Redis exists operation failed', {
                key,
                error: error instanceof Error ? error.message : 'Unknown error'
            });
            return false;
        }
    },
    expire: async (redis, key, ttlSeconds) => {
        try {
            const result = await redis.expire(key, ttlSeconds);
            return result === 1;
        }
        catch (error) {
            logger_1.logger.error('Redis expire operation failed', {
                key,
                ttlSeconds,
                error: error instanceof Error ? error.message : 'Unknown error'
            });
            return false;
        }
    },
    ttl: async (redis, key) => {
        try {
            return await redis.ttl(key);
        }
        catch (error) {
            logger_1.logger.error('Redis TTL operation failed', {
                key,
                error: error instanceof Error ? error.message : 'Unknown error'
            });
            return -1;
        }
    },
    incr: async (redis, key, amount = 1) => {
        try {
            if (amount === 1) {
                return await redis.incr(key);
            }
            else {
                return await redis.incrby(key, amount);
            }
        }
        catch (error) {
            logger_1.logger.error('Redis increment operation failed', {
                key,
                amount,
                error: error instanceof Error ? error.message : 'Unknown error'
            });
            return 0;
        }
    },
    decr: async (redis, key, amount = 1) => {
        try {
            if (amount === 1) {
                return await redis.decr(key);
            }
            else {
                return await redis.decrby(key, amount);
            }
        }
        catch (error) {
            logger_1.logger.error('Redis decrement operation failed', {
                key,
                amount,
                error: error instanceof Error ? error.message : 'Unknown error'
            });
            return 0;
        }
    }
};
exports.sessionOperations = {
    createSession: async (redis, userId, sessionId, sessionData, ttlSeconds = 86400) => {
        const sessionKey = `session:${userId}:${sessionId}`;
        return await exports.cacheOperations.set(redis, sessionKey, sessionData, ttlSeconds);
    },
    getSession: async (redis, userId, sessionId) => {
        const sessionKey = `session:${userId}:${sessionId}`;
        return await exports.cacheOperations.get(redis, sessionKey);
    },
    deleteSession: async (redis, userId, sessionId) => {
        const sessionKey = `session:${userId}:${sessionId}`;
        return await exports.cacheOperations.del(redis, sessionKey);
    },
    deleteAllUserSessions: async (redis, userId) => {
        try {
            const pattern = `session:${userId}:*`;
            const keys = await redis.keys(pattern);
            if (keys.length === 0)
                return 0;
            const result = await redis.del(...keys);
            logger_1.logger.info('Deleted user sessions', { userId, count: result });
            return result;
        }
        catch (error) {
            logger_1.logger.error('Failed to delete user sessions', {
                userId,
                error: error instanceof Error ? error.message : 'Unknown error'
            });
            return 0;
        }
    },
    extendSession: async (redis, userId, sessionId, ttlSeconds = 86400) => {
        const sessionKey = `session:${userId}:${sessionId}`;
        return await exports.cacheOperations.expire(redis, sessionKey, ttlSeconds);
    }
};
exports.rateLimitOperations = {
    checkRateLimit: async (redis, key, limit, windowSeconds) => {
        try {
            const current = await redis.incr(key);
            if (current === 1) {
                await redis.expire(key, windowSeconds);
            }
            const ttl = await redis.ttl(key);
            const resetTime = Date.now() + (ttl * 1000);
            return {
                allowed: current <= limit,
                remaining: Math.max(0, limit - current),
                resetTime
            };
        }
        catch (error) {
            logger_1.logger.error('Rate limit check failed', {
                key,
                error: error instanceof Error ? error.message : 'Unknown error'
            });
            return {
                allowed: true,
                remaining: limit,
                resetTime: Date.now() + (windowSeconds * 1000)
            };
        }
    },
    resetRateLimit: async (redis, key) => {
        return await exports.cacheOperations.del(redis, key);
    }
};
exports.locationOperations = {
    storeLocation: async (redis, userId, location, ttlSeconds = 300) => {
        const locationKey = `location:${userId}`;
        return await exports.cacheOperations.set(redis, locationKey, location, ttlSeconds);
    },
    getLocation: async (redis, userId) => {
        const locationKey = `location:${userId}`;
        return await exports.cacheOperations.get(redis, locationKey);
    },
    deleteLocation: async (redis, userId) => {
        const locationKey = `location:${userId}`;
        return await exports.cacheOperations.del(redis, locationKey);
    }
};
exports.default = {
    createRedisClient: exports.createRedisClient,
    testRedisConnection: exports.testRedisConnection,
    getRedisHealth: exports.getRedisHealth,
    closeRedisConnection: exports.closeRedisConnection,
    cacheOperations: exports.cacheOperations,
    sessionOperations: exports.sessionOperations,
    rateLimitOperations: exports.rateLimitOperations,
    locationOperations: exports.locationOperations
};
//# sourceMappingURL=redis.js.map