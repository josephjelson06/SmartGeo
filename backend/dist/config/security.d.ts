export interface SecurityConfig {
    cors: {
        allowedOrigins: string[];
        credentials: boolean;
        maxAge: number;
    };
    rateLimit: {
        windowMs: number;
        maxRequests: number;
        authMaxRequests: number;
        emergencyMaxRequests: number;
        locationMaxRequests: number;
        uploadMaxRequests: number;
    };
    helmet: {
        contentSecurityPolicy: boolean;
        crossOriginEmbedderPolicy: boolean;
        hsts: {
            maxAge: number;
            includeSubDomains: boolean;
            preload: boolean;
        };
    };
    xss: {
        enabled: boolean;
        allowedTags: string[];
        allowedAttributes: string[];
    };
    injection: {
        mongoSanitize: boolean;
        sqlInjectionProtection: boolean;
    };
    bruteForce: {
        freeRetries: number;
        minWait: number;
        maxWait: number;
        failuresBeforeDelay: number;
    };
    maintenance: {
        enabled: boolean;
        allowedPaths: string[];
        allowedRoles: string[];
    };
}
export declare const securityConfig: SecurityConfig;
export default securityConfig;
//# sourceMappingURL=security.d.ts.map