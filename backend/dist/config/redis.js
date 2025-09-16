"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.redisUtils = exports.closeRedisConnection = exports.checkRedisHealth = exports.getRedisClient = exports.connectRedis = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
const config_1 = require("./config");
const logger_1 = require("../utils/logger");
let redisClient;
const redisConfig = {
    host: config_1.config.redis.host,
    port: config_1.config.redis.port,
    password: config_1.config.redis.password,
    db: config_1.config.redis.db,
    enableReadyCheck: true,
    maxRetriesPerRequest: 0,
    retryDelayOnFailover: 0,
    lazyConnect: true,
    keepAlive: 30000,
    connectTimeout: 5000,
    commandTimeout: 5000,
};
const connectRedis = async () => {
    try {
        redisClient = new ioredis_1.default(redisConfig);
        redisClient.on('connect', () => {
            logger_1.logger.info('✅ Redis connection established');
        });
        redisClient.on('ready', () => {
            logger_1.logger.info('✅ Redis client ready');
        });
        redisClient.on('error', (error) => {
            logger_1.logger.warn('⚠️ Redis connection error (continuing without Redis):', error.message);
        });
        redisClient.on('close', () => {
            logger_1.logger.warn('⚠️ Redis connection closed');
        });
        redisClient.on('reconnecting', () => {
            logger_1.logger.info('🔄 Redis reconnecting...');
        });
        await Promise.race([
            redisClient.connect(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Redis connection timeout')), 5000))
        ]);
        await redisClient.ping();
        logger_1.logger.info('✅ Redis connection test successful');
    }
    catch (error) {
        logger_1.logger.warn('⚠️ Redis connection failed, continuing without Redis:', error instanceof Error ? error.message : error);
        redisClient = null;
    }
};
exports.connectRedis = connectRedis;
const getRedisClient = () => {
    return redisClient || null;
};
exports.getRedisClient = getRedisClient;
const checkRedisHealth = async () => {
    try {
        const client = (0, exports.getRedisClient)();
        if (!client)
            return false;
        await client.ping();
        return true;
    }
    catch (error) {
        logger_1.logger.error('Redis health check failed:', error);
        return false;
    }
};
exports.checkRedisHealth = checkRedisHealth;
const closeRedisConnection = async () => {
    try {
        if (redisClient) {
            await redisClient.quit();
            logger_1.logger.info('Redis connection closed');
        }
    }
    catch (error) {
        logger_1.logger.error('Error closing Redis connection:', error);
    }
};
exports.closeRedisConnection = closeRedisConnection;
exports.redisUtils = {
    session: {
        set: async (sessionId, data, ttlSeconds = 86400) => {
            const client = (0, exports.getRedisClient)();
            if (!client)
                return;
            await client.setex(`session:${sessionId}`, ttlSeconds, JSON.stringify(data));
        },
        get: async (sessionId) => {
            const client = (0, exports.getRedisClient)();
            if (!client)
                return null;
            const data = await client.get(`session:${sessionId}`);
            return data ? JSON.parse(data) : null;
        },
        delete: async (sessionId) => {
            const client = (0, exports.getRedisClient)();
            if (!client)
                return;
            await client.del(`session:${sessionId}`);
        },
        extend: async (sessionId, ttlSeconds = 86400) => {
            const client = (0, exports.getRedisClient)();
            if (!client)
                return;
            await client.expire(`session:${sessionId}`, ttlSeconds);
        }
    },
    cache: {
        set: async (key, value, ttlSeconds) => {
            const client = (0, exports.getRedisClient)();
            if (!client)
                return;
            const serializedValue = JSON.stringify(value);
            if (ttlSeconds) {
                await client.setex(`cache:${key}`, ttlSeconds, serializedValue);
            }
            else {
                await client.set(`cache:${key}`, serializedValue);
            }
        },
        get: async (key) => {
            const client = (0, exports.getRedisClient)();
            if (!client)
                return null;
            const data = await client.get(`cache:${key}`);
            return data ? JSON.parse(data) : null;
        },
        delete: async (key) => {
            const client = (0, exports.getRedisClient)();
            if (!client)
                return;
            await client.del(`cache:${key}`);
        },
        exists: async (key) => {
            const client = (0, exports.getRedisClient)();
            if (!client)
                return false;
            const result = await client.exists(`cache:${key}`);
            return result === 1;
        },
        flush: async (pattern) => {
            const client = (0, exports.getRedisClient)();
            if (!client)
                return;
            const searchPattern = pattern ? `cache:${pattern}*` : 'cache:*';
            const keys = await client.keys(searchPattern);
            if (keys.length > 0) {
                await client.del(...keys);
            }
        }
    },
    realtime: {
        setTouristLocation: async (touristId, location, ttlSeconds = 300) => {
            const client = (0, exports.getRedisClient)();
            await client.setex(`location:${touristId}`, ttlSeconds, JSON.stringify({
                ...location,
                timestamp: new Date().toISOString()
            }));
        },
        getTouristLocation: async (touristId) => {
            const client = (0, exports.getRedisClient)();
            const data = await client.get(`location:${touristId}`);
            return data ? JSON.parse(data) : null;
        },
        setEmergencyAlert: async (alertId, alertData, ttlSeconds = 3600) => {
            const client = (0, exports.getRedisClient)();
            await client.setex(`emergency:${alertId}`, ttlSeconds, JSON.stringify({
                ...alertData,
                timestamp: new Date().toISOString()
            }));
        },
        getActiveEmergencies: async () => {
            const client = (0, exports.getRedisClient)();
            const keys = await client.keys('emergency:*');
            const emergencies = [];
            for (const key of keys) {
                const data = await client.get(key);
                if (data) {
                    emergencies.push(JSON.parse(data));
                }
            }
            return emergencies;
        }
    },
    rateLimit: {
        increment: async (key, windowSeconds) => {
            const client = (0, exports.getRedisClient)();
            const pipeline = client.pipeline();
            pipeline.incr(`ratelimit:${key}`);
            pipeline.expire(`ratelimit:${key}`, windowSeconds);
            const results = await pipeline.exec();
            return results?.[0]?.[1] || 0;
        },
        get: async (key) => {
            const client = (0, exports.getRedisClient)();
            const count = await client.get(`ratelimit:${key}`);
            return count ? parseInt(count, 10) : 0;
        },
        reset: async (key) => {
            const client = (0, exports.getRedisClient)();
            await client.del(`ratelimit:${key}`);
        }
    },
    pubsub: {
        publish: async (channel, message) => {
            const client = (0, exports.getRedisClient)();
            await client.publish(channel, JSON.stringify(message));
        },
        subscribe: (channel, callback) => {
            const subscriber = new ioredis_1.default(redisConfig);
            subscriber.subscribe(channel);
            subscriber.on('message', (receivedChannel, message) => {
                if (receivedChannel === channel) {
                    try {
                        const parsedMessage = JSON.parse(message);
                        callback(parsedMessage);
                    }
                    catch (error) {
                        logger_1.logger.error('Error parsing pub/sub message:', error);
                    }
                }
            });
        }
    },
    geo: {
        addLocation: async (key, longitude, latitude, member) => {
            const client = (0, exports.getRedisClient)();
            await client.geoadd(key, longitude, latitude, member);
        },
        getNearby: async (key, longitude, latitude, radiusKm) => {
            const client = (0, exports.getRedisClient)();
            const results = await client.georadius(key, longitude, latitude, radiusKm, 'km', 'WITHCOORD', 'WITHDIST');
            return results.map((result) => ({
                member: result[0],
                distance: parseFloat(result[1]),
                coordinates: {
                    longitude: parseFloat(result[2][0]),
                    latitude: parseFloat(result[2][1])
                }
            }));
        },
        removeLocation: async (key, member) => {
            const client = (0, exports.getRedisClient)();
            await client.zrem(key, member);
        }
    }
};
exports.default = redisClient;
//# sourceMappingURL=redis.js.map