import Redis from 'ioredis';
export declare const createRedisClient: () => Redis;
export declare const testRedisConnection: (redis: Redis) => Promise<boolean>;
export declare const getRedisHealth: (redis: Redis) => Promise<{
    status: "healthy" | "unhealthy";
    details: {
        connected: boolean;
        uptime: number;
        usedMemory: string;
        connectedClients: number;
        totalCommandsProcessed: number;
        version: string;
    };
}>;
export declare const closeRedisConnection: (redis: Redis) => Promise<void>;
export declare const cacheOperations: {
    set: (redis: Redis, key: string, value: any, ttlSeconds?: number) => Promise<boolean>;
    get: <T>(redis: Redis, key: string, parseJson?: boolean) => Promise<T | null>;
    del: (redis: Redis, key: string) => Promise<boolean>;
    exists: (redis: Redis, key: string) => Promise<boolean>;
    expire: (redis: Redis, key: string, ttlSeconds: number) => Promise<boolean>;
    ttl: (redis: Redis, key: string) => Promise<number>;
    incr: (redis: Redis, key: string, amount?: number) => Promise<number>;
    decr: (redis: Redis, key: string, amount?: number) => Promise<number>;
};
export declare const sessionOperations: {
    createSession: (redis: Redis, userId: string, sessionId: string, sessionData: any, ttlSeconds?: number) => Promise<boolean>;
    getSession: (redis: Redis, userId: string, sessionId: string) => Promise<any | null>;
    deleteSession: (redis: Redis, userId: string, sessionId: string) => Promise<boolean>;
    deleteAllUserSessions: (redis: Redis, userId: string) => Promise<number>;
    extendSession: (redis: Redis, userId: string, sessionId: string, ttlSeconds?: number) => Promise<boolean>;
};
export declare const rateLimitOperations: {
    checkRateLimit: (redis: Redis, key: string, limit: number, windowSeconds: number) => Promise<{
        allowed: boolean;
        remaining: number;
        resetTime: number;
    }>;
    resetRateLimit: (redis: Redis, key: string) => Promise<boolean>;
};
export declare const locationOperations: {
    storeLocation: (redis: Redis, userId: string, location: {
        latitude: number;
        longitude: number;
        accuracy?: number;
        timestamp: string;
        speed?: number;
        heading?: number;
    }, ttlSeconds?: number) => Promise<boolean>;
    getLocation: (redis: Redis, userId: string) => Promise<any | null>;
    deleteLocation: (redis: Redis, userId: string) => Promise<boolean>;
};
declare const _default: {
    createRedisClient: () => Redis;
    testRedisConnection: (redis: Redis) => Promise<boolean>;
    getRedisHealth: (redis: Redis) => Promise<{
        status: "healthy" | "unhealthy";
        details: {
            connected: boolean;
            uptime: number;
            usedMemory: string;
            connectedClients: number;
            totalCommandsProcessed: number;
            version: string;
        };
    }>;
    closeRedisConnection: (redis: Redis) => Promise<void>;
    cacheOperations: {
        set: (redis: Redis, key: string, value: any, ttlSeconds?: number) => Promise<boolean>;
        get: <T>(redis: Redis, key: string, parseJson?: boolean) => Promise<T | null>;
        del: (redis: Redis, key: string) => Promise<boolean>;
        exists: (redis: Redis, key: string) => Promise<boolean>;
        expire: (redis: Redis, key: string, ttlSeconds: number) => Promise<boolean>;
        ttl: (redis: Redis, key: string) => Promise<number>;
        incr: (redis: Redis, key: string, amount?: number) => Promise<number>;
        decr: (redis: Redis, key: string, amount?: number) => Promise<number>;
    };
    sessionOperations: {
        createSession: (redis: Redis, userId: string, sessionId: string, sessionData: any, ttlSeconds?: number) => Promise<boolean>;
        getSession: (redis: Redis, userId: string, sessionId: string) => Promise<any | null>;
        deleteSession: (redis: Redis, userId: string, sessionId: string) => Promise<boolean>;
        deleteAllUserSessions: (redis: Redis, userId: string) => Promise<number>;
        extendSession: (redis: Redis, userId: string, sessionId: string, ttlSeconds?: number) => Promise<boolean>;
    };
    rateLimitOperations: {
        checkRateLimit: (redis: Redis, key: string, limit: number, windowSeconds: number) => Promise<{
            allowed: boolean;
            remaining: number;
            resetTime: number;
        }>;
        resetRateLimit: (redis: Redis, key: string) => Promise<boolean>;
    };
    locationOperations: {
        storeLocation: (redis: Redis, userId: string, location: {
            latitude: number;
            longitude: number;
            accuracy?: number;
            timestamp: string;
            speed?: number;
            heading?: number;
        }, ttlSeconds?: number) => Promise<boolean>;
        getLocation: (redis: Redis, userId: string) => Promise<any | null>;
        deleteLocation: (redis: Redis, userId: string) => Promise<boolean>;
    };
};
export default _default;
//# sourceMappingURL=redis.d.ts.map