import Redis, { RedisOptions } from 'ioredis';
import { logger } from './logger';

/**
 * Redis configuration based on environment
 */
const getRedisConfig = (): RedisOptions => {
  const environment = process.env.NODE_ENV || 'development';
  
  const baseConfig: RedisOptions = {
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

  // Environment-specific configurations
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
    
    default: // development
      return baseConfig;
  }
};

/**
 * Create Redis client instance
 */
export const createRedisClient = (): Redis => {
  const config = getRedisConfig();
  const redis = new Redis(config);
  
  // Event listeners
  redis.on('connect', () => {
    logger.info('Redis client connected', {
      host: config.host,
      port: config.port,
      db: config.db
    });
  });
  
  redis.on('ready', () => {
    logger.info('Redis client ready');
  });
  
  redis.on('error', (error) => {
    logger.error('Redis client error', {
      error: error.message,
      host: config.host,
      port: config.port
    });
  });
  
  redis.on('close', () => {
    logger.warn('Redis client connection closed');
  });
  
  redis.on('reconnecting', (delay: number) => {
    logger.info('Redis client reconnecting', { delay });
  });
  
  redis.on('end', () => {
    logger.warn('Redis client connection ended');
  });
  
  return redis;
};

/**
 * Test Redis connection
 */
export const testRedisConnection = async (redis: Redis): Promise<boolean> => {
  try {
    const result = await redis.ping();
    if (result === 'PONG') {
      logger.info('Redis connection successful');
      return true;
    } else {
      logger.error('Redis ping failed', { result });
      return false;
    }
  } catch (error) {
    logger.error('Redis connection failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT
    });
    return false;
  }
};

/**
 * Get Redis health status
 */
export const getRedisHealth = async (redis: Redis): Promise<{
  status: 'healthy' | 'unhealthy';
  details: {
    connected: boolean;
    uptime: number;
    usedMemory: string;
    connectedClients: number;
    totalCommandsProcessed: number;
    version: string;
  };
}> => {
  try {
    const info = await redis.info();
    const infoLines = info.split('\r\n');
    const infoObj: Record<string, string> = {};
    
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
  } catch (error) {
    logger.error('Redis health check failed', {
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

/**
 * Close Redis connection
 */
export const closeRedisConnection = async (redis: Redis): Promise<void> => {
  try {
    await redis.quit();
    logger.info('Redis connection closed successfully');
  } catch (error) {
    logger.error('Error closing Redis connection', {
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    // Force disconnect if quit fails
    redis.disconnect();
  }
};

/**
 * Redis cache operations
 */
export const cacheOperations = {
  /**
   * Set cache with expiration
   */
  set: async (redis: Redis, key: string, value: any, ttlSeconds: number = 3600): Promise<boolean> => {
    try {
      const serializedValue = typeof value === 'string' ? value : JSON.stringify(value);
      const result = await redis.setex(key, ttlSeconds, serializedValue);
      return result === 'OK';
    } catch (error) {
      logger.error('Redis set operation failed', {
        key,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  },
  
  /**
   * Get cache value
   */
  get: async <T>(redis: Redis, key: string, parseJson: boolean = true): Promise<T | null> => {
    try {
      const value = await redis.get(key);
      if (value === null) return null;
      
      if (parseJson) {
        try {
          return JSON.parse(value);
        } catch {
          return value as T;
        }
      }
      
      return value as T;
    } catch (error) {
      logger.error('Redis get operation failed', {
        key,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return null;
    }
  },
  
  /**
   * Delete cache key
   */
  del: async (redis: Redis, key: string): Promise<boolean> => {
    try {
      const result = await redis.del(key);
      return result > 0;
    } catch (error) {
      logger.error('Redis delete operation failed', {
        key,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  },
  
  /**
   * Check if key exists
   */
  exists: async (redis: Redis, key: string): Promise<boolean> => {
    try {
      const result = await redis.exists(key);
      return result === 1;
    } catch (error) {
      logger.error('Redis exists operation failed', {
        key,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  },
  
  /**
   * Set expiration for existing key
   */
  expire: async (redis: Redis, key: string, ttlSeconds: number): Promise<boolean> => {
    try {
      const result = await redis.expire(key, ttlSeconds);
      return result === 1;
    } catch (error) {
      logger.error('Redis expire operation failed', {
        key,
        ttlSeconds,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  },
  
  /**
   * Get TTL for key
   */
  ttl: async (redis: Redis, key: string): Promise<number> => {
    try {
      return await redis.ttl(key);
    } catch (error) {
      logger.error('Redis TTL operation failed', {
        key,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return -1;
    }
  },
  
  /**
   * Increment counter
   */
  incr: async (redis: Redis, key: string, amount: number = 1): Promise<number> => {
    try {
      if (amount === 1) {
        return await redis.incr(key);
      } else {
        return await redis.incrby(key, amount);
      }
    } catch (error) {
      logger.error('Redis increment operation failed', {
        key,
        amount,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return 0;
    }
  },
  
  /**
   * Decrement counter
   */
  decr: async (redis: Redis, key: string, amount: number = 1): Promise<number> => {
    try {
      if (amount === 1) {
        return await redis.decr(key);
      } else {
        return await redis.decrby(key, amount);
      }
    } catch (error) {
      logger.error('Redis decrement operation failed', {
        key,
        amount,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return 0;
    }
  }
};

/**
 * Session management operations
 */
export const sessionOperations = {
  /**
   * Create user session
   */
  createSession: async (
    redis: Redis,
    userId: string,
    sessionId: string,
    sessionData: any,
    ttlSeconds: number = 86400 // 24 hours
  ): Promise<boolean> => {
    const sessionKey = `session:${userId}:${sessionId}`;
    return await cacheOperations.set(redis, sessionKey, sessionData, ttlSeconds);
  },
  
  /**
   * Get user session
   */
  getSession: async (redis: Redis, userId: string, sessionId: string): Promise<any | null> => {
    const sessionKey = `session:${userId}:${sessionId}`;
    return await cacheOperations.get(redis, sessionKey);
  },
  
  /**
   * Delete user session
   */
  deleteSession: async (redis: Redis, userId: string, sessionId: string): Promise<boolean> => {
    const sessionKey = `session:${userId}:${sessionId}`;
    return await cacheOperations.del(redis, sessionKey);
  },
  
  /**
   * Delete all user sessions
   */
  deleteAllUserSessions: async (redis: Redis, userId: string): Promise<number> => {
    try {
      const pattern = `session:${userId}:*`;
      const keys = await redis.keys(pattern);
      
      if (keys.length === 0) return 0;
      
      const result = await redis.del(...keys);
      logger.info('Deleted user sessions', { userId, count: result });
      return result;
    } catch (error) {
      logger.error('Failed to delete user sessions', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return 0;
    }
  },
  
  /**
   * Extend session TTL
   */
  extendSession: async (
    redis: Redis,
    userId: string,
    sessionId: string,
    ttlSeconds: number = 86400
  ): Promise<boolean> => {
    const sessionKey = `session:${userId}:${sessionId}`;
    return await cacheOperations.expire(redis, sessionKey, ttlSeconds);
  }
};

/**
 * Rate limiting operations
 */
export const rateLimitOperations = {
  /**
   * Check and increment rate limit counter
   */
  checkRateLimit: async (
    redis: Redis,
    key: string,
    limit: number,
    windowSeconds: number
  ): Promise<{ allowed: boolean; remaining: number; resetTime: number }> => {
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
    } catch (error) {
      logger.error('Rate limit check failed', {
        key,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      // Allow request on Redis error
      return {
        allowed: true,
        remaining: limit,
        resetTime: Date.now() + (windowSeconds * 1000)
      };
    }
  },
  
  /**
   * Reset rate limit counter
   */
  resetRateLimit: async (redis: Redis, key: string): Promise<boolean> => {
    return await cacheOperations.del(redis, key);
  }
};

/**
 * Location tracking operations
 */
export const locationOperations = {
  /**
   * Store user location
   */
  storeLocation: async (
    redis: Redis,
    userId: string,
    location: {
      latitude: number;
      longitude: number;
      accuracy?: number;
      timestamp: string;
      speed?: number;
      heading?: number;
    },
    ttlSeconds: number = 300 // 5 minutes
  ): Promise<boolean> => {
    const locationKey = `location:${userId}`;
    return await cacheOperations.set(redis, locationKey, location, ttlSeconds);
  },
  
  /**
   * Get user location
   */
  getLocation: async (redis: Redis, userId: string): Promise<any | null> => {
    const locationKey = `location:${userId}`;
    return await cacheOperations.get(redis, locationKey);
  },
  
  /**
   * Delete user location
   */
  deleteLocation: async (redis: Redis, userId: string): Promise<boolean> => {
    const locationKey = `location:${userId}`;
    return await cacheOperations.del(redis, locationKey);
  }
};

export default {
  createRedisClient,
  testRedisConnection,
  getRedisHealth,
  closeRedisConnection,
  cacheOperations,
  sessionOperations,
  rateLimitOperations,
  locationOperations
};