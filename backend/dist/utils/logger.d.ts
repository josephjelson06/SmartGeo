import winston from 'winston';
export declare const logger: winston.Logger;
export declare const morganStream: {
    write: (message: string) => void;
};
export declare const logWithContext: {
    info: (message: string, context?: any) => void;
    warn: (message: string, context?: any) => void;
    error: (message: string, error?: Error | any, context?: any) => void;
    debug: (message: string, context?: any) => void;
    http: (message: string, context?: any) => void;
};
export declare const securityLogger: {
    loginAttempt: (email: string, success: boolean, ip: string, userAgent?: string) => void;
    loginSuccess: (userId: string, email: string, ip: string, userAgent?: string) => void;
    loginFailure: (email: string, reason: string, ip: string, userAgent?: string) => void;
    logout: (userId: string, ip: string) => void;
    suspiciousActivity: (userId: string, activity: string, ip: string, details?: any) => void;
    rateLimitExceeded: (ip: string, endpoint: string, userAgent?: string) => void;
    systemError: (error: string, details?: any, ip?: string) => void;
    accountDeleted: (userId: string, ip: string, details?: any) => void;
};
export declare const emergencyLogger: {
    emergencyCreated: (emergencyId: string, touristId: string, type: string, location: any) => void;
    emergencyUpdated: (emergencyId: string, status: string, responderId?: string) => void;
    emergencyResolved: (emergencyId: string, responderId: string, resolutionTime: number) => void;
    panicButtonPressed: (touristId: string, location: any, deviceInfo?: any) => void;
    geofenceViolation: (touristId: string, geofenceId: string, location: any, violationType: string) => void;
};
export declare const performanceLogger: {
    apiRequest: (method: string, url: string, statusCode: number, responseTime: number, userId?: string) => void;
    databaseQuery: (query: string, executionTime: number, rowCount?: number) => void;
    cacheOperation: (operation: string, key: string, hit: boolean, executionTime?: number) => void;
};
export declare const businessLogger: {
    touristRegistered: (touristId: string, digitalId: string, entryPoint: string) => void;
    touristCheckout: (touristId: string, digitalId: string, exitPoint: string, duration: number) => void;
    anomalyDetected: (touristId: string, anomalyType: string, confidence: number, details: any) => void;
    safetyScoreUpdated: (touristId: string, oldScore: number, newScore: number, factors: any) => void;
};
export default logger;
//# sourceMappingURL=logger.d.ts.map