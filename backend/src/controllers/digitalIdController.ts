import { Request, Response, NextFunction } from 'express';
import { DigitalIdService } from '../services/digitalIdService';
import { logger } from '../utils/logger';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

export class DigitalIdController {
  /**
   * Create digital ID for authenticated user
   */
  static createDigitalId = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { type = 'standard' } = req.body;

    // Validate type
    if (!['standard', 'premium', 'vip'].includes(type)) {
      throw new AppError('Invalid digital ID type', 400, 'INVALID_TYPE');
    }

    try {
      const result = await DigitalIdService.createDigitalId(userId, type);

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

      logger.info('Digital ID created via API', {
        userId,
        digitalId: result.digitalId,
        type
      });
    } catch (error: any) {
      if (error.message === 'User already has an active digital ID') {
        throw new AppError('User already has an active digital ID', 409, 'DIGITAL_ID_EXISTS');
      }
      throw new AppError('Failed to create digital ID', 500, 'CREATION_FAILED');
    }
  });

  /**
   * Get user's digital ID information
   */
  static getDigitalId = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;

    const digitalIdInfo = await DigitalIdService.getUserDigitalId(userId);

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

  /**
   * Verify digital ID (public endpoint)
   */
  static verifyDigitalId = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const { digitalId } = req.params;

    if (!digitalId) {
      throw new AppError('Digital ID is required', 400, 'DIGITAL_ID_REQUIRED');
    }

    const verification = await DigitalIdService.verifyDigitalId(digitalId);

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

    logger.info('Digital ID verified', {
      digitalId,
      userId: verification.user?.id,
      verifierIp: req.ip
    });
  });

  /**
   * Deactivate user's digital ID
   */
  static deactivateDigitalId = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;

    const success = await DigitalIdService.deactivateDigitalId(userId);

    if (!success) {
      throw new AppError('Failed to deactivate digital ID', 500, 'DEACTIVATION_FAILED');
    }

    res.status(200).json({
      success: true,
      message: 'Digital ID deactivated successfully'
    });

    logger.info('Digital ID deactivated via API', { userId });
  });

  /**
   * Renew user's digital ID
   */
  static renewDigitalId = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const { additionalDays = 365 } = req.body;

    // Validate additionalDays
    if (typeof additionalDays !== 'number' || additionalDays < 1 || additionalDays > 1095) {
      throw new AppError('Additional days must be between 1 and 1095', 400, 'INVALID_DAYS');
    }

    const result = await DigitalIdService.renewDigitalId(userId, additionalDays);

    if (!result.success) {
      throw new AppError(result.error || 'Failed to renew digital ID', 400, 'RENEWAL_FAILED');
    }

    res.status(200).json({
      success: true,
      message: 'Digital ID renewed successfully',
      data: {
        newExpiresAt: result.newExpiresAt
      }
    });

    logger.info('Digital ID renewed via API', {
      userId,
      newExpiresAt: result.newExpiresAt,
      additionalDays
    });
  });

  /**
   * Verify QR code data (for mobile app scanning)
   */
  static verifyQRCode = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const { qrData } = req.body;

    if (!qrData) {
      throw new AppError('QR code data is required', 400, 'QR_DATA_REQUIRED');
    }

    try {
      // Parse QR code data
      const parsedData = typeof qrData === 'string' ? JSON.parse(qrData) : qrData;
      
      if (!parsedData.digitalId) {
        throw new AppError('Invalid QR code format', 400, 'INVALID_QR_FORMAT');
      }

      // Verify the digital ID
      const verification = await DigitalIdService.verifyDigitalId(parsedData.digitalId);

      if (!verification.isValid) {
        res.status(400).json({
          success: false,
          message: verification.error || 'QR code verification failed',
          code: 'QR_VERIFICATION_FAILED'
        });
        return;
      }

      // Compare QR data with database data
      const isDataConsistent = (
        parsedData.userId === verification.user?.id &&
        parsedData.firstName === verification.user?.firstName &&
        parsedData.lastName === verification.user?.lastName
      );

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

      logger.info('QR code verified', {
        digitalId: parsedData.digitalId,
        userId: verification.user?.id,
        scannerIp: req.ip
      });
    } catch (error: any) {
      if (error.name === 'SyntaxError') {
        throw new AppError('Invalid QR code JSON format', 400, 'INVALID_JSON');
      }
      throw error;
    }
  });

  /**
   * Get digital ID statistics (admin only)
   */
  static getDigitalIdStats = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    // Check if user is admin
    if (req.user?.role !== 'admin') {
      throw new AppError('Access denied. Admin role required.', 403, 'ACCESS_DENIED');
    }

    try {
      const { db } = await import('../config/database');
      
      const stats = await db('users')
        .select(
          db.raw('COUNT(*) as total_users'),
          db.raw('COUNT(digital_id) as users_with_digital_id'),
          db.raw('COUNT(CASE WHEN digital_id_active = true THEN 1 END) as active_digital_ids'),
          db.raw('COUNT(CASE WHEN digital_id_expires_at < datetime("now") THEN 1 END) as expired_digital_ids'),
          db.raw('COUNT(CASE WHEN digital_id_type = "standard" THEN 1 END) as standard_ids'),
          db.raw('COUNT(CASE WHEN digital_id_type = "premium" THEN 1 END) as premium_ids'),
          db.raw('COUNT(CASE WHEN digital_id_type = "vip" THEN 1 END) as vip_ids')
        )
        .first() as any;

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
    } catch (error) {
      logger.error('Error getting digital ID statistics:', error);
      throw new AppError('Failed to retrieve statistics', 500, 'STATS_ERROR');
    }
  });
}