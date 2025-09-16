export interface JWTPayload {
    userId: number;
    email: string;
    role: string;
    iat?: number;
    exp?: number;
}
export interface RefreshTokenPayload {
    userId: number;
    tokenVersion: number;
    iat?: number;
    exp?: number;
}
export declare class AuthUtils {
    static generateAccessToken(payload: Omit<JWTPayload, 'iat' | 'exp'>): string;
    static generateRefreshToken(payload: Omit<RefreshTokenPayload, 'iat' | 'exp'>): string;
    static verifyAccessToken(token: string): JWTPayload;
    static verifyRefreshToken(token: string): RefreshTokenPayload;
    static hashPassword(password: string): Promise<string>;
    static comparePassword(password: string, hashedPassword: string): Promise<boolean>;
    static generateSecureToken(length?: number): string;
    static extractTokenFromHeader(authHeader: string | undefined): string | null;
    static generateTokenPair(userPayload: Omit<JWTPayload, 'iat' | 'exp'>, tokenVersion?: number): {
        accessToken: string;
        refreshToken: string;
        expiresIn: string;
    };
}
export declare class PasswordValidator {
    static readonly MIN_LENGTH = 8;
    static readonly MAX_LENGTH = 128;
    static validate(password: string): {
        isValid: boolean;
        errors: string[];
    };
    static generateSecurePassword(length?: number): string;
}
export default AuthUtils;
//# sourceMappingURL=auth.d.ts.map