export interface DigitalIdData {
    userId: string;
    digitalId: string;
    firstName: string;
    lastName: string;
    nationality: string;
    issuedAt: Date;
    expiresAt: Date;
    type: 'standard' | 'premium' | 'vip';
    emergencyContact?: {
        name: string;
        phone: string;
        relationship: string;
    };
}
export interface DigitalIdMetadata {
    issuer: string;
    version: string;
    securityLevel: string;
    verificationUrl: string;
}
export declare class DigitalIdService {
    private static readonly ID_PREFIX;
    private static readonly CURRENT_VERSION;
    private static readonly DEFAULT_VALIDITY_DAYS;
    private static generateDigitalId;
    static createDigitalId(userId: string, type?: 'standard' | 'premium' | 'vip'): Promise<{
        digitalId: string;
        qrCodeData: string;
        expiresAt: Date;
    }>;
    static verifyDigitalId(digitalId: string): Promise<{
        isValid: boolean;
        user?: any;
        metadata?: DigitalIdMetadata;
        expiresAt?: Date;
        error?: string;
    }>;
    static getUserDigitalId(userId: string): Promise<{
        hasDigitalId: boolean;
        digitalId?: string;
        qrCodeData?: string;
        isActive?: boolean;
        expiresAt?: Date;
        type?: string;
    }>;
    static deactivateDigitalId(userId: string): Promise<boolean>;
    static renewDigitalId(userId: string, additionalDays?: number): Promise<{
        success: boolean;
        newExpiresAt?: Date;
        error?: string;
    }>;
}
//# sourceMappingURL=digitalIdService.d.ts.map