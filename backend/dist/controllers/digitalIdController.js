"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.DigitalIdController = void 0;
const digitalIdService_1 = require("../services/digitalIdService");
const logger_1 = require("../utils/logger");
const AppError_1 = require("../utils/AppError");
const asyncHandler_1 = require("../utils/asyncHandler");
class DigitalIdController {
    static createDigitalId = (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const userId = req.user.id;
        const { type = 'standard' } = req.body;
        if (!['standard', 'premium', 'vip'].includes(type)) {
            throw new AppError_1.AppError('Invalid digital ID type', 400, 'INVALID_TYPE');
        }
        try {
            const result = await digitalIdService_1.DigitalIdService.createDigitalId(userId, type);
            res.status(201).json({
                success: true,
                message: 'Digital ID created successfully',
                data: {
                    digitalId: result.digitalId,
                    qrCode: result.qrCodeData,
                    expiresAt: result.expiresAt,
                    type
                }
            });
            logger_1.logger.info('Digital ID created via API', {
                userId,
                digitalId: result.digitalId,
                type
            });
        }
        catch (error) {
            if (error.message === 'User already has an active digital ID') {
                throw new AppError_1.AppError('User already has an active digital ID', 409, 'DIGITAL_ID_EXISTS');
            }
            throw new AppError_1.AppError('Failed to create digital ID', 500, 'CREATION_FAILED');
        }
    });
    static getDigitalId = (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const userId = req.user.id;
        const digitalIdInfo = await digitalIdService_1.DigitalIdService.getUserDigitalId(userId);
        if (!digitalIdInfo.hasDigitalId) {
            res.status(404).json({
                success: false,
                message: 'No digital ID found for user',
                code: 'DIGITAL_ID_NOT_FOUND'
            });
            return;
        }
        res.status(200).json({
            success: true,
            message: 'Digital ID retrieved successfully',
            data: {
                digitalId: digitalIdInfo.digitalId,
                qrCode: digitalIdInfo.qrCodeData,
                isActive: digitalIdInfo.isActive,
                expiresAt: digitalIdInfo.expiresAt,
                type: digitalIdInfo.type
            }
        });
    });
    static verifyDigitalId = (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const { digitalId } = req.params;
        if (!digitalId) {
            throw new AppError_1.AppError('Digital ID is required', 400, 'DIGITAL_ID_REQUIRED');
        }
        const verification = await digitalIdService_1.DigitalIdService.verifyDigitalId(digitalId);
        if (!verification.isValid) {
            res.status(400).json({
                success: false,
                message: verification.error || 'Digital ID verification failed',
                code: 'VERIFICATION_FAILED'
            });
            return;
        }
        res.status(200).json({
            success: true,
            message: 'Digital ID verified successfully',
            data: {
                isValid: true,
                user: verification.user,
                metadata: verification.metadata,
                expiresAt: verification.expiresAt
            }
        });
        logger_1.logger.info('Digital ID verified', {
            digitalId,
            userId: verification.user?.id,
            verifierIp: req.ip
        });
    });
    static deactivateDigitalId = (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const userId = req.user.id;
        const success = await digitalIdService_1.DigitalIdService.deactivateDigitalId(userId);
        if (!success) {
            throw new AppError_1.AppError('Failed to deactivate digital ID', 500, 'DEACTIVATION_FAILED');
        }
        res.status(200).json({
            success: true,
            message: 'Digital ID deactivated successfully'
        });
        logger_1.logger.info('Digital ID deactivated via API', { userId });
    });
    static renewDigitalId = (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const userId = req.user.id;
        const { additionalDays = 365 } = req.body;
        if (typeof additionalDays !== 'number' || additionalDays < 1 || additionalDays > 1095) {
            throw new AppError_1.AppError('Additional days must be between 1 and 1095', 400, 'INVALID_DAYS');
        }
        const result = await digitalIdService_1.DigitalIdService.renewDigitalId(userId, additionalDays);
        if (!result.success) {
            throw new AppError_1.AppError(result.error || 'Failed to renew digital ID', 400, 'RENEWAL_FAILED');
        }
        res.status(200).json({
            success: true,
            message: 'Digital ID renewed successfully',
            data: {
                newExpiresAt: result.newExpiresAt
            }
        });
        logger_1.logger.info('Digital ID renewed via API', {
            userId,
            newExpiresAt: result.newExpiresAt,
            additionalDays
        });
    });
    static verifyQRCode = (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const { qrData } = req.body;
        if (!qrData) {
            throw new AppError_1.AppError('QR code data is required', 400, 'QR_DATA_REQUIRED');
        }
        try {
            const parsedData = typeof qrData === 'string' ? JSON.parse(qrData) : qrData;
            if (!parsedData.digitalId) {
                throw new AppError_1.AppError('Invalid QR code format', 400, 'INVALID_QR_FORMAT');
            }
            const verification = await digitalIdService_1.DigitalIdService.verifyDigitalId(parsedData.digitalId);
            if (!verification.isValid) {
                res.status(400).json({
                    success: false,
                    message: verification.error || 'QR code verification failed',
                    code: 'QR_VERIFICATION_FAILED'
                });
                return;
            }
            const isDataConsistent = (parsedData.userId === verification.user?.id &&
                parsedData.firstName === verification.user?.firstName &&
                parsedData.lastName === verification.user?.lastName);
            if (!isDataConsistent) {
                res.status(400).json({
                    success: false,
                    message: 'QR code data inconsistency detected',
                    code: 'DATA_INCONSISTENCY'
                });
                return;
            }
            res.status(200).json({
                success: true,
                message: 'QR code verified successfully',
                data: {
                    isValid: true,
                    user: verification.user,
                    qrData: parsedData,
                    metadata: verification.metadata,
                    expiresAt: verification.expiresAt
                }
            });
            logger_1.logger.info('QR code verified', {
                digitalId: parsedData.digitalId,
                userId: verification.user?.id,
                scannerIp: req.ip
            });
        }
        catch (error) {
            if (error.name === 'SyntaxError') {
                throw new AppError_1.AppError('Invalid QR code JSON format', 400, 'INVALID_JSON');
            }
            throw error;
        }
    });
    static getDigitalIdStats = (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        if (req.user?.role !== 'admin') {
            throw new AppError_1.AppError('Access denied. Admin role required.', 403, 'ACCESS_DENIED');
        }
        try {
            const { db } = await Promise.resolve().then(() => __importStar(require('../config/database')));
            const stats = await db('users')
                .select(db.raw('COUNT(*) as total_users'), db.raw('COUNT(digital_id) as users_with_digital_id'), db.raw('COUNT(CASE WHEN digital_id_active = true THEN 1 END) as active_digital_ids'), db.raw('COUNT(CASE WHEN digital_id_expires_at < datetime("now") THEN 1 END) as expired_digital_ids'), db.raw('COUNT(CASE WHEN digital_id_type = "standard" THEN 1 END) as standard_ids'), db.raw('COUNT(CASE WHEN digital_id_type = "premium" THEN 1 END) as premium_ids'), db.raw('COUNT(CASE WHEN digital_id_type = "vip" THEN 1 END) as vip_ids'))
                .first();
            res.status(200).json({
                success: true,
                message: 'Digital ID statistics retrieved successfully',
                data: {
                    totalUsers: parseInt(stats.total_users),
                    usersWithDigitalId: parseInt(stats.users_with_digital_id),
                    activeDigitalIds: parseInt(stats.active_digital_ids),
                    expiredDigitalIds: parseInt(stats.expired_digital_ids),
                    typeDistribution: {
                        standard: parseInt(stats.standard_ids),
                        premium: parseInt(stats.premium_ids),
                        vip: parseInt(stats.vip_ids)
                    },
                    adoptionRate: stats.total_users > 0
                        ? ((stats.users_with_digital_id / stats.total_users) * 100).toFixed(2) + '%'
                        : '0%'
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Error getting digital ID statistics:', error);
            throw new AppError_1.AppError('Failed to retrieve statistics', 500, 'STATS_ERROR');
        }
    });
}
exports.DigitalIdController = DigitalIdController;
//# sourceMappingURL=digitalIdController.js.map