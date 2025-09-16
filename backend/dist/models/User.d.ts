import { Knex } from 'knex';
export interface IUser {
    id: string;
    email: string;
    password_hash: string;
    first_name: string;
    last_name: string;
    phone_number: string;
    date_of_birth: Date;
    nationality: string;
    role: 'tourist' | 'admin' | 'super_admin' | 'police' | 'medical' | 'fire_department';
    permissions: string[];
    is_active: boolean;
    is_verified: boolean;
    email_verified_at?: Date;
    phone_verified_at?: Date;
    last_login_at?: Date;
    last_login_ip?: string;
    failed_login_attempts: number;
    locked_until?: Date;
    password_reset_token?: string;
    password_reset_expires?: Date;
    email_verification_token?: string;
    phone_verification_token?: string;
    two_factor_secret?: string;
    two_factor_enabled: boolean;
    emergency_contact: {
        name: string;
        phone_number: string;
        relationship: string;
    };
    preferences: {
        language: string;
        notifications: {
            email: boolean;
            sms: boolean;
            push: boolean;
        };
        privacy: {
            share_location: boolean;
            share_profile: boolean;
        };
    };
    profile_image_url?: string;
    created_at: Date;
    updated_at: Date;
    deleted_at?: Date;
}
export interface ICreateUser {
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    phone_number: string;
    date_of_birth: Date;
    nationality: string;
    role?: string;
    emergency_contact: {
        name: string;
        phone_number: string;
        relationship: string;
    };
    preferences?: {
        language?: string;
        notifications?: {
            email?: boolean;
            sms?: boolean;
            push?: boolean;
        };
        privacy?: {
            share_location?: boolean;
            share_profile?: boolean;
        };
    };
}
export interface IUpdateUser {
    first_name?: string;
    last_name?: string;
    phone_number?: string;
    emergency_contact?: {
        name: string;
        phone_number: string;
        relationship: string;
    };
    preferences?: {
        language?: string;
        notifications?: {
            email?: boolean;
            sms?: boolean;
            push?: boolean;
        };
        privacy?: {
            share_location?: boolean;
            share_profile?: boolean;
        };
    };
    profile_image_url?: string;
}
export interface IUserQueryOptions {
    page?: number;
    limit?: number;
    sort?: 'asc' | 'desc';
    sortBy?: string;
    role?: string;
    isActive?: boolean;
    isVerified?: boolean;
    search?: string;
}
export declare class UserModel {
    private tableName;
    static createTable(knex: Knex): Promise<void>;
    create(userData: ICreateUser): Promise<IUser>;
    findById(id: string): Promise<IUser | null>;
    findByEmail(email: string): Promise<IUser | null>;
    findByPhoneNumber(phoneNumber: string): Promise<IUser | null>;
    update(id: string, updateData: IUpdateUser): Promise<IUser | null>;
    updatePassword(id: string, newPassword: string): Promise<boolean>;
    verifyPassword(user: IUser, password: string): Promise<boolean>;
    updateLoginInfo(id: string, ip: string): Promise<void>;
    incrementFailedLoginAttempts(id: string): Promise<void>;
    isLocked(user: IUser): Promise<boolean>;
    verifyEmail(token: string): Promise<IUser | null>;
    verifyPhone(userId: string, token: string): Promise<boolean>;
    setPasswordResetToken(email: string): Promise<string | null>;
    findByPasswordResetToken(token: string): Promise<IUser | null>;
    findMany(options?: IUserQueryOptions): Promise<{
        users: IUser[];
        total: number;
        page: number;
        limit: number;
    }>;
    softDelete(id: string): Promise<boolean>;
    restore(id: string): Promise<boolean>;
    private getDefaultPermissions;
}
declare const _default: UserModel;
export default _default;
//# sourceMappingURL=User.d.ts.map