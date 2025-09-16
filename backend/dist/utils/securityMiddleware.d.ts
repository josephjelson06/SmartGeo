import { Request, Response, NextFunction } from 'express';
import { RateLimitRequestHandler } from 'express-rate-limit';
export declare const createRateLimit: (options: {
    windowMs?: number;
    max?: number;
    message?: string;
    skipSuccessfulRequests?: boolean;
    skipFailedRequests?: boolean;
}) => RateLimitRequestHandler;
export declare const createSpeedLimit: (options: {
    windowMs?: number;
    delayAfter?: number;
    delayMs?: number;
    maxDelayMs?: number;
}) => RateLimitRequestHandler;
export declare const apiRateLimit: RateLimitRequestHandler;
export declare const authRateLimit: RateLimitRequestHandler;
export declare const emergencyRateLimit: RateLimitRequestHandler;
export declare const locationRateLimit: RateLimitRequestHandler;
export declare const helmetConfig: (req: import("http").IncomingMessage, res: import("http").ServerResponse, next: (err?: unknown) => void) => void;
export declare const createIPWhitelist: (allowedIPs: string[]) => (req: Request, res: Response, next: NextFunction) => void;
export declare const requestSizeLimiter: (maxSize?: string) => (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>>;
export declare const securityHeaders: (req: Request, res: Response, next: NextFunction) => void;
export declare const securityLogger: (req: Request, res: Response, next: NextFunction) => void;
export declare const corsOptions: {
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => void;
    credentials: boolean;
    methods: string[];
    allowedHeaders: string[];
    exposedHeaders: string[];
    maxAge: number;
};
export declare const attackPatternDetector: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>>;
declare const _default: {
    createRateLimit: (options: {
        windowMs?: number;
        max?: number;
        message?: string;
        skipSuccessfulRequests?: boolean;
        skipFailedRequests?: boolean;
    }) => RateLimitRequestHandler;
    createSpeedLimit: (options: {
        windowMs?: number;
        delayAfter?: number;
        delayMs?: number;
        maxDelayMs?: number;
    }) => RateLimitRequestHandler;
    apiRateLimit: RateLimitRequestHandler;
    authRateLimit: RateLimitRequestHandler;
    emergencyRateLimit: RateLimitRequestHandler;
    locationRateLimit: RateLimitRequestHandler;
    helmetConfig: (req: import("http").IncomingMessage, res: import("http").ServerResponse, next: (err?: unknown) => void) => void;
    createIPWhitelist: (allowedIPs: string[]) => (req: Request, res: Response, next: NextFunction) => void;
    requestSizeLimiter: (maxSize?: string) => (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>>;
    securityHeaders: (req: Request, res: Response, next: NextFunction) => void;
    securityLogger: (req: Request, res: Response, next: NextFunction) => void;
    corsOptions: {
        origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => void;
        credentials: boolean;
        methods: string[];
        allowedHeaders: string[];
        exposedHeaders: string[];
        maxAge: number;
    };
    attackPatternDetector: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>>;
};
export default _default;
//# sourceMappingURL=securityMiddleware.d.ts.map