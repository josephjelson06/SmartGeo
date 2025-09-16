"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DigitalIdService = void 0;
const qrcode_1 = __importDefault(require("qrcode"));
const crypto_1 = __importDefault(require("crypto"));
const database_1 = require("../config/database");
const logger_1 = require("../utils/logger");
class DigitalIdService {
    static ID_PREFIX = 'TST';
    static CURRENT_VERSION = '1.0';
    static DEFAULT_VALIDITY_DAYS = 365;
    static generateDigitalId() {
        const timestamp = Date.now().toString(36);
        const randomBytes = crypto_1.default.randomBytes(6).toString('hex').toUpperCase();
        return `${this.ID_PREFIX}-${timestamp}-${randomBytes}`;
    }
    static async createDigitalId(userId, type = 'standard') {
        try {
            const user = await (0, database_1.db)('users')
                .select('id', 'first_name', 'last_name', 'nationality', 'emergency_contacts')
                .where('id', userId)
                .first();
            if (!user) {
                throw new Error('User not found');
            }
            const existingId = await (0, database_1.db)('users')
                .select('digital_id', 'digital_id_active', 'digital_id_expires_at')
                .where('id', userId)
                .where('digital_id_active', true)
                .first();
            if (existingId && new Date(existingId.digital_id_expires_at) > new Date()) {
                throw new Error('User already has an active digital ID');
            }
            const digitalId = this.generateDigitalId();
            const issuedAt = new Date();
            const expiresAt = new Date();
            expiresAt.setDate(issuedAt.getDate() + this.DEFAULT_VALIDITY_DAYS);
            const digitalIdData = {
                userId: user.id,
                digitalId,
                firstName: user.first_name,
                lastName: user.last_name,
                nationality: user.nationality || 'Unknown',
                issuedAt,
                expiresAt,
                type,
                emergencyContact: user.emergency_contacts?.[0] || undefined
            };
            const metadata = {
                issuer: 'Smart Tourist Safety System',
                version: this.CURRENT_VERSION,
                securityLevel: type === 'vip' ? 'high' : type === 'premium' ? 'medium' : 'standard',
                verificationUrl: `${process.env.API_BASE_URL || 'http://localhost:3000'}/api/digital-id/verify/${digitalId}`
            };
            const qrData = {
                ...digitalIdData,
                metadata
            };
            const qrCodeDataUrl = await qrcode_1.default.toDataURL(JSON.stringify(qrData), {
                errorCorrectionLevel: 'H',
                type: 'image/png',
                margin: 1,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF'
                },
                width: 256
            });
            await (0, database_1.db)('users')
                .where('id', userId)
                .update({
                digital_id: digitalId,
                qr_code_data: qrCodeDataUrl,
                digital_id_issued_at: issuedAt,
                digital_id_expires_at: expiresAt,
                digital_id_active: true,
                digital_id_type: type,
                digital_id_metadata: JSON.stringify(metadata),
                updated_at: new Date()
            });
            logger_1.logger.info('Digital ID created successfully', {
                userId,
                digitalId,
                type,
                expiresAt
            });
            return {
                digitalId,
                qrCodeData: qrCodeDataUrl,
                expiresAt
            };
        }
        catch (error) {
            logger_1.logger.error('Error creating digital ID:', error);
            throw error;
        }
    }
    static async verifyDigitalId(digitalId) {
        try {
            const user = await (0, database_1.db)('users')
                .select('id', 'first_name', 'last_name', 'nationality', 'digital_id', 'digital_id_active', 'digital_id_expires_at', 'digital_id_type', 'digital_id_metadata', 'emergency_contacts')
                .where('digital_id', digitalId)
                .first();
            if (!user) {
                return {
                    isValid: false,
                    error: 'Digital ID not found'
                };
            }
            if (!user.digital_id_active) {
                return {
                    isValid: false,
                    error: 'Digital ID is inactive'
                };
            }
            const expiresAt = new Date(user.digital_id_expires_at);
            if (expiresAt < new Date()) {
                return {
                    isValid: false,
                    error: 'Digital ID has expired'
                };
            }
            const metadata = user.digital_id_metadata
                ? JSON.parse(user.digital_id_metadata)
                : null;
            return {
                isValid: true,
                user: {
                    id: user.id,
                    firstName: user.first_name,
                    lastName: user.last_name,
                    nationality: user.nationality,
                    type: user.digital_id_type,
                    emergencyContact: user.emergency_contacts?.[0] || null
                },
                metadata,
                expiresAt
            };
        }
        catch (error) {
            logger_1.logger.error('Error verifying digital ID:', error);
            return {
                isValid: false,
                error: 'Verification failed'
            };
        }
    }
    static async getUserDigitalId(userId) {
        try {
            const user = await (0, database_1.db)('users')
                .select('digital_id', 'qr_code_data', 'digital_id_active', 'digital_id_expires_at', 'digital_id_type')
                .where('id', userId)
                .first();
            if (!user || !user.digital_id) {
                return { hasDigitalId: false };
            }
            return {
                hasDigitalId: true,
                digitalId: user.digital_id,
                qrCodeData: user.qr_code_data,
                isActive: user.digital_id_active,
                expiresAt: new Date(user.digital_id_expires_at),
                type: user.digital_id_type
            };
        }
        catch (error) {
            logger_1.logger.error('Error getting user digital ID:', error);
            return { hasDigitalId: false };
        }
    }
    static async deactivateDigitalId(userId) {
        try {
            const result = await (0, database_1.db)('users')
                .where('id', userId)
                .update({
                digital_id_active: false,
                updated_at: new Date()
            });
            logger_1.logger.info('Digital ID deactivated', { userId });
            return result > 0;
        }
        catch (error) {
            logger_1.logger.error('Error deactivating digital ID:', error);
            return false;
        }
    }
    static async renewDigitalId(userId, additionalDays = 365) {
        try {
            const user = await (0, database_1.db)('users')
                .select('digital_id', 'digital_id_active', 'digital_id_expires_at')
                .where('id', userId)
                .first();
            if (!user || !user.digital_id) {
                return {
                    success: false,
                    error: 'No digital ID found'
                };
            }
            if (!user.digital_id_active) {
                return {
                    success: false,
                    error: 'Digital ID is inactive'
                };
            }
            const currentExpiry = new Date(user.digital_id_expires_at);
            const newExpiry = new Date(Math.max(currentExpiry.getTime(), Date.now()));
            newExpiry.setDate(newExpiry.getDate() + additionalDays);
            await (0, database_1.db)('users')
                .where('id', userId)
                .update({
                digital_id_expires_at: newExpiry,
                updated_at: new Date()
            });
            logger_1.logger.info('Digital ID renewed', { userId, newExpiresAt: newExpiry });
            return {
                success: true,
                newExpiresAt: newExpiry
            };
        }
        catch (error) {
            logger_1.logger.error('Error renewing digital ID:', error);
            return {
                success: false,
                error: 'Renewal failed'
            };
        }
    }
}
exports.DigitalIdService = DigitalIdService;
//# sourceMappingURL=digitalIdService.js.map