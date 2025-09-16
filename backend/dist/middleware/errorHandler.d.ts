import { Request, Response, NextFunction } from 'express';
export declare class AppError extends Error {
    statusCode: number;
    isOperational: boolean;
    code?: string;
    details?: any;
    constructor(message: string, statusCode?: number, code?: string, details?: any, isOperational?: boolean);
}
export declare class ValidationError extends AppError {
    constructor(message: string, details?: any);
}
export declare class AuthenticationError extends AppError {
    constructor(message?: string, details?: any);
}
export declare class AuthorizationError extends AppError {
    constructor(message?: string, details?: any);
}
export declare class NotFoundError extends AppError {
    constructor(resource?: string);
}
export declare class ConflictError extends AppError {
    constructor(message: string, details?: any);
}
export declare class RateLimitError extends AppError {
    constructor(message?: string, retryAfter?: number);
}
export declare class DatabaseError extends AppError {
    constructor(message?: string, details?: any);
}
export declare class ExternalServiceError extends AppError {
    constructor(service: string, message?: string, details?: any);
}
export declare class EmergencySystemError extends AppError {
    constructor(message: string, details?: any);
}
export declare const errorHandler: (error: Error | AppError, req: Request, res: Response, next: NextFunction) => void;
export declare const notFoundHandler: (req: Request, res: Response, next: NextFunction) => void;
export declare const asyncHandler: (fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) => (req: Request, res: Response, next: NextFunction) => void;
export declare const unhandledRejectionHandler: (reason: any, promise: Promise<any>) => void;
export declare const uncaughtExceptionHandler: (error: Error) => void;
export declare const emergencyErrorHandler: (error: Error, req: Request, res: Response, next: NextFunction) => void;
export declare const healthCheckErrorHandler: (error: Error, req: Request, res: Response, next: NextFunction) => void;
declare const _default: {
    AppError: typeof AppError;
    ValidationError: typeof ValidationError;
    AuthenticationError: typeof AuthenticationError;
    AuthorizationError: typeof AuthorizationError;
    NotFoundError: typeof NotFoundError;
    ConflictError: typeof ConflictError;
    RateLimitError: typeof RateLimitError;
    DatabaseError: typeof DatabaseError;
    ExternalServiceError: typeof ExternalServiceError;
    EmergencySystemError: typeof EmergencySystemError;
    errorHandler: (error: Error | AppError, req: Request, res: Response, next: NextFunction) => void;
    notFoundHandler: (req: Request, res: Response, next: NextFunction) => void;
    asyncHandler: (fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) => (req: Request, res: Response, next: NextFunction) => void;
    unhandledRejectionHandler: (reason: any, promise: Promise<any>) => void;
    uncaughtExceptionHandler: (error: Error) => void;
    emergencyErrorHandler: (error: Error, req: Request, res: Response, next: NextFunction) => void;
    healthCheckErrorHandler: (error: Error, req: Request, res: Response, next: NextFunction) => void;
};
export default _default;
//# sourceMappingURL=errorHandler.d.ts.map