import Redis from 'ioredis';
import { config } from './config';
import { logger } from '../utils/logger';

// Redis client instance
let redisClient: Redis;

// Redis configuration
const redisConfig = {
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  db: config.redis.db,
  enableReadyCheck: true,
  maxRetriesPerRequest: 0, // Disable retries
  retryDelayOnFailover: 0, // Disable retry delay
  lazyConnect: true,
  keepAlive: 30000,
  connectTimeout: 5000,
  commandTimeout: 5000,
};

// Create Redis connection
export const connectRedis = async (): Promise<void> => {
  try {
    redisClient = new Redis(redisConfig);

    // Event listeners
    redisClient.on('connect', () => {
      logger.info('✅ Redis connection established');
    });

    redisClient.on('ready', () => {
      logger.info('✅ Redis client ready');
    });

    redisClient.on('error', (error) => {
      logger.warn('⚠️ Redis connection error (continuing without Redis):', error.message);
    });

    redisClient.on('close', () => {
      logger.warn('⚠️ Redis connection closed');
    });

    redisClient.on('reconnecting', () => {
      logger.info('🔄 Redis reconnecting...');
    });

    // Connect to Redis with timeout
    await Promise.race([
      redisClient.connect(),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Redis connection timeout')), 5000)
      )
    ]);
    
    // Test the connection
    await redisClient.ping();
    logger.info('✅ Redis connection test successful');
    
  } catch (error) {
    logger.warn('⚠️ Redis connection failed, continuing without Redis:', error instanceof Error ? error.message : error);
    redisClient = null as any; // Set to null to indicate Redis is not available
  }
};

// Get Redis client instance
export const getRedisClient = (): Redis | null => {
  return redisClient || null;
};

// Redis health check
export const checkRedisHealth = async (): Promise<boolean> => {
  try {
    const client = getRedisClient();
    if (!client) return false; // Return false if Redis not available
    await client.ping();
    return true;
  } catch (error) {
    logger.error('Redis health check failed:', error);
    return false;
  }
};

// Close Redis connection
export const closeRedisConnection = async (): Promise<void> => {
  try {
    if (redisClient) {
      await redisClient.quit();
      logger.info('Redis connection closed');
    }
  } catch (error) {
    logger.error('Error closing Redis connection:', error);
  }
};

// Redis utility functions
export const redisUtils = {
  // Session management
  session: {
    set: async (sessionId: string, data: any, ttlSeconds: number = 86400): Promise<void> => {
      const client = getRedisClient();
      if (!client) return; // Skip if Redis not available
      await client.setex(`session:${sessionId}`, ttlSeconds, JSON.stringify(data));
    },
    
    get: async (sessionId: string): Promise<any | null> => {
      const client = getRedisClient();
      if (!client) return null; // Return null if Redis not available
      const data = await client.get(`session:${sessionId}`);
      return data ? JSON.parse(data) : null;
    },
    
    delete: async (sessionId: string): Promise<void> => {
      const client = getRedisClient();
      if (!client) return; // Skip if Redis not available
      await client.del(`session:${sessionId}`);
    },
    
    extend: async (sessionId: string, ttlSeconds: number = 86400): Promise<void> => {
      const client = getRedisClient();
      if (!client) return; // Skip if Redis not available
      await client.expire(`session:${sessionId}`, ttlSeconds);
    }
  },
  
  // Caching
  cache: {
    set: async (key: string, value: any, ttlSeconds?: number): Promise<void> => {
      const client = getRedisClient();
      if (!client) return; // Skip if Redis not available
      const serializedValue = JSON.stringify(value);
      
      if (ttlSeconds) {
        await client.setex(`cache:${key}`, ttlSeconds, serializedValue);
      } else {
        await client.set(`cache:${key}`, serializedValue);
      }
    },
    
    get: async (key: string): Promise<any | null> => {
      const client = getRedisClient();
      if (!client) return null; // Return null if Redis not available
      const data = await client.get(`cache:${key}`);
      return data ? JSON.parse(data) : null;
    },
    
    delete: async (key: string): Promise<void> => {
      const client = getRedisClient();
      if (!client) return; // Skip if Redis not available
      await client.del(`cache:${key}`);
    },
    
    exists: async (key: string): Promise<boolean> => {
      const client = getRedisClient();
      if (!client) return false; // Return false if Redis not available
      const result = await client.exists(`cache:${key}`);
      return result === 1;
    },
    
    flush: async (pattern?: string): Promise<void> => {
      const client = getRedisClient();
      if (!client) return; // Skip if Redis not available
      const searchPattern = pattern ? `cache:${pattern}*` : 'cache:*';
      const keys = await client.keys(searchPattern);
      
      if (keys.length > 0) {
        await client.del(...keys);
      }
    }
  },
  
  // Real-time data
  realtime: {
    setTouristLocation: async (touristId: string, location: any, ttlSeconds: number = 300): Promise<void> => {
      const client = getRedisClient();
      await client.setex(
        `location:${touristId}`, 
        ttlSeconds, 
        JSON.stringify({
          ...location,
          timestamp: new Date().toISOString()
        })
      );
    },
    
    getTouristLocation: async (touristId: string): Promise<any | null> => {
      const client = getRedisClient();
      const data = await client.get(`location:${touristId}`);
      return data ? JSON.parse(data) : null;
    },
    
    setEmergencyAlert: async (alertId: string, alertData: any, ttlSeconds: number = 3600): Promise<void> => {
      const client = getRedisClient();
      await client.setex(
        `emergency:${alertId}`, 
        ttlSeconds, 
        JSON.stringify({
          ...alertData,
          timestamp: new Date().toISOString()
        })
      );
    },
    
    getActiveEmergencies: async (): Promise<any[]> => {
      const client = getRedisClient();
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
  
  // Rate limiting
  rateLimit: {
    increment: async (key: string, windowSeconds: number): Promise<number> => {
      const client = getRedisClient();
      const pipeline = client.pipeline();
      
      pipeline.incr(`ratelimit:${key}`);
      pipeline.expire(`ratelimit:${key}`, windowSeconds);
      
      const results = await pipeline.exec();
      return results?.[0]?.[1] as number || 0;
    },
    
    get: async (key: string): Promise<number> => {
      const client = getRedisClient();
      const count = await client.get(`ratelimit:${key}`);
      return count ? parseInt(count, 10) : 0;
    },
    
    reset: async (key: string): Promise<void> => {
      const client = getRedisClient();
      await client.del(`ratelimit:${key}`);
    }
  },
  
  // Pub/Sub for real-time notifications
  pubsub: {
    publish: async (channel: string, message: any): Promise<void> => {
      const client = getRedisClient();
      await client.publish(channel, JSON.stringify(message));
    },
    
    subscribe: (channel: string, callback: (message: any) => void): void => {
      const subscriber = new Redis(redisConfig);
      
      subscriber.subscribe(channel);
      subscriber.on('message', (receivedChannel, message) => {
        if (receivedChannel === channel) {
          try {
            const parsedMessage = JSON.parse(message);
            callback(parsedMessage);
          } catch (error) {
            logger.error('Error parsing pub/sub message:', error);
          }
        }
      });
    }
  },
  
  // Geospatial operations
  geo: {
    addLocation: async (key: string, longitude: number, latitude: number, member: string): Promise<void> => {
      const client = getRedisClient();
      await client.geoadd(key, longitude, latitude, member);
    },
    
    getNearby: async (key: string, longitude: number, latitude: number, radiusKm: number): Promise<any[]> => {
      const client = getRedisClient();
      const results = await client.georadius(
        key, 
        longitude, 
        latitude, 
        radiusKm, 
        'km', 
        'WITHCOORD', 
        'WITHDIST'
      );
      
      return results.map((result: any) => ({
        member: result[0],
        distance: parseFloat(result[1]),
        coordinates: {
          longitude: parseFloat(result[2][0]),
          latitude: parseFloat(result[2][1])
        }
      }));
    },
    
    removeLocation: async (key: string, member: string): Promise<void> => {
      const client = getRedisClient();
      await client.zrem(key, member);
    }
  }
};

export default redisClient;