import Redis from 'ioredis';
declare let redisClient: Redis;
export declare const connectRedis: () => Promise<void>;
export declare const getRedisClient: () => Redis | null;
export declare const checkRedisHealth: () => Promise<boolean>;
export declare const closeRedisConnection: () => Promise<void>;
export declare const redisUtils: {
    session: {
        set: (sessionId: string, data: any, ttlSeconds?: number) => Promise<void>;
        get: (sessionId: string) => Promise<any | null>;
        delete: (sessionId: string) => Promise<void>;
        extend: (sessionId: string, ttlSeconds?: number) => Promise<void>;
    };
    cache: {
        set: (key: string, value: any, ttlSeconds?: number) => Promise<void>;
        get: (key: string) => Promise<any | null>;
        delete: (key: string) => Promise<void>;
        exists: (key: string) => Promise<boolean>;
        flush: (pattern?: string) => Promise<void>;
    };
    realtime: {
        setTouristLocation: (touristId: string, location: any, ttlSeconds?: number) => Promise<void>;
        getTouristLocation: (touristId: string) => Promise<any | null>;
        setEmergencyAlert: (alertId: string, alertData: any, ttlSeconds?: number) => Promise<void>;
        getActiveEmergencies: () => Promise<any[]>;
    };
    rateLimit: {
        increment: (key: string, windowSeconds: number) => Promise<number>;
        get: (key: string) => Promise<number>;
        reset: (key: string) => Promise<void>;
    };
    pubsub: {
        publish: (channel: string, message: any) => Promise<void>;
        subscribe: (channel: string, callback: (message: any) => void) => void;
    };
    geo: {
        addLocation: (key: string, longitude: number, latitude: number, member: string) => Promise<void>;
        getNearby: (key: string, longitude: number, latitude: number, radiusKm: number) => Promise<any[]>;
        removeLocation: (key: string, member: string) => Promise<void>;
    };
};
export default redisClient;
//# sourceMappingURL=redis.d.ts.map