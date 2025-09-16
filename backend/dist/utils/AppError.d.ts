export declare class AppError extends Error {
    statusCode: number;
    code: string;
    isOperational: boolean;
    metadata?: any;
    constructor(message: string, statusCode?: number, code?: string, metadata?: any);
    toJSON(): {
        metadata: any;
        success: boolean;
        message: string;
        code: string;
        statusCode: number;
    };
}
export declare class ValidationError extends AppError {
    constructor(message?: string, errors?: any[]);
}
export declare class AuthenticationError extends AppError {
    constructor(message?: string);
}
export declare class AuthorizationError extends AppError {
    constructor(message?: string);
}
export declare class NotFoundError extends AppError {
    constructor(message?: string);
}
export declare class ConflictError extends AppError {
    constructor(message?: string);
}
export declare class RateLimitError extends AppError {
    constructor(message?: string, retryAfter?: number);
}
export default AppError;
//# sourceMappingURL=AppError.d.ts.map