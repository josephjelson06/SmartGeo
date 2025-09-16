interface Config {
    nodeEnv: string;
    port: number;
    apiVersion: string;
    corsOrigin: string[];
    database: {
        host: string;
        port: number;
        name: string;
        user: string;
        password: string;
        ssl: boolean;
        url: string;
    };
    redis: {
        host: string;
        port: number;
        password?: string;
        db: number;
        url: string;
    };
    jwt: {
        secret: string;
        expiresIn: string;
        accessTokenExpiry: string;
        refreshSecret: string;
        refreshExpiresIn: string;
        refreshTokenExpiry: string;
        issuer: string;
        audience: string;
    };
    encryption: {
        key: string;
        bcryptRounds: number;
    };
    email: {
        smtp: {
            host: string;
            port: number;
            secure: boolean;
            user: string;
            pass: string;
        };
        from: {
            email: string;
            name: string;
        };
    };
    sms: {
        twilio: {
            accountSid: string;
            authToken: string;
            phoneNumber: string;
        };
    };
    apis: {
        googleMaps: {
            apiKey: string;
        };
        aadhaar: {
            url: string;
            apiKey: string;
            apiSecret: string;
        };
        passport: {
            url: string;
            apiKey: string;
        };
        mlService: {
            url: string;
            apiKey: string;
        };
    };
    kafka: {
        brokers: string[];
        clientId: string;
        groupId: string;
    };
    upload: {
        maxSize: number;
        allowedTypes: string[];
        destination: string;
    };
    rateLimitWindowMs: number;
    rateLimitMaxRequests: number;
    logging: {
        level: string;
        file: string;
        maxSize: string;
        maxFiles: number;
    };
    blockchain: {
        network: string;
        rpcUrl: string;
        privateKey: string;
        contractAddress: string;
    };
    emergency: {
        policeNumber: string;
        ambulanceNumber: string;
        fireNumber: string;
        touristHelpline: string;
    };
    geofence: {
        radiusMeters: number;
        highRiskZoneAlertRadius: number;
    };
    monitoring: {
        sentryDsn?: string;
        newRelicLicenseKey?: string;
    };
    development: {
        debug: string;
        seedDatabase: boolean;
    };
    security: {
        maxLoginAttempts: number;
        lockoutDuration: number;
        sessionTimeout: number;
        allowedOrigins: string[];
    };
}
export declare const config: Config;
export default config;
//# sourceMappingURL=config.d.ts.map