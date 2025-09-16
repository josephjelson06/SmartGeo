import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import authMiddleware from '../middleware/auth';
import { notificationService } from '../services/notificationService';
import { logger } from '../utils/logger';
import { AppError } from '../middleware/errorHandler';
import { db } from '../config/database';

const router = Router();

// Apply authentication to all routes
router.use(authMiddleware);

/**
 * Register push token
 * POST /api/notifications/register-token
 */
router.post(
  '/register-token',
  [
    body('token')
      .notEmpty()
      .withMessage('Push token is required')
      .isString()
      .withMessage('Push token must be a string'),
    body('deviceType')
      .isIn(['ios', 'android'])
      .withMessage('Device type must be ios or android'),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array(),
        });
      }

      const { token, deviceType } = req.body;
      const userId = req.user?.id;

      if (!userId) {
        throw new AppError('User not authenticated', 401);
      }

      await notificationService.registerPushToken(userId, token, deviceType);

      res.json({
        success: true,
        message: 'Push token registered successfully',
      });
    } catch (error) {
      logger.error('Failed to register push token', {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
      }
      
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
);

/**
 * Unregister push token
 * DELETE /api/notifications/unregister-token
 */
router.delete(
  '/unregister-token',
  [
    body('token')
      .notEmpty()
      .withMessage('Push token is required')
      .isString()
      .withMessage('Push token must be a string'),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array(),
        });
      }

      const { token } = req.body;
      const userId = req.user?.id;

      if (!userId) {
        throw new AppError('User not authenticated', 401);
      }

      await notificationService.unregisterPushToken(userId, token);

      res.json({
        success: true,
        message: 'Push token unregistered successfully',
      });
    } catch (error) {
      logger.error('Failed to unregister push token', {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
      }
      
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
);

/**
 * Send notification to specific users
 * POST /api/notifications/send
 */
router.post(
  '/send',
  [
    body('title')
      .notEmpty()
      .withMessage('Title is required')
      .isLength({ max: 100 })
      .withMessage('Title must be less than 100 characters'),
    body('body')
      .notEmpty()
      .withMessage('Body is required')
      .isLength({ max: 500 })
      .withMessage('Body must be less than 500 characters'),
    body('userIds')
      .optional()
      .isArray()
      .withMessage('User IDs must be an array'),
    body('roles')
      .optional()
      .isArray()
      .withMessage('Roles must be an array'),
    body('data')
      .optional()
      .isObject()
      .withMessage('Data must be an object'),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array(),
        });
      }

      // Check if user has permission to send notifications
      if (!req.user?.role || !['admin', 'emergency_responder'].includes(req.user.role)) {
        throw new AppError('Insufficient permissions', 403);
      }

      const { title, body, userIds, roles, data, priority, sound } = req.body;

      await notificationService.sendNotifications({
        userIds,
        roles,
        payload: {
          title,
          body,
          data,
          priority: priority || 'normal',
          sound: sound || 'default',
        },
        saveToDatabase: true,
      });

      res.json({
        success: true,
        message: 'Notifications sent successfully',
      });
    } catch (error) {
      logger.error('Failed to send notifications', {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
      }
      
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
);

/**
 * Get user's notification history
 * GET /api/notifications/history
 */
router.get(
  '/history',
  [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100'),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array(),
        });
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = (page - 1) * limit;
      const userId = req.user?.id;

      if (!userId) {
        throw new AppError('User not authenticated', 401);
      }

      // Get user's notification history
      const notifications = await db('user_notifications')
        .where('userId', userId)
        .orderBy('createdAt', 'desc')
        .limit(limit)
        .offset(offset)
        .select('*');

      // Get total count for pagination
      const totalResult = await db('user_notifications')
        .where('userId', userId)
        .count('id as count')
        .first();

      const total = totalResult?.count || 0;
      const totalPages = Math.ceil(Number(total) / limit);

      res.json({
        success: true,
        data: {
          notifications,
          pagination: {
            page,
            limit,
            total: Number(total),
            totalPages,
            hasNext: page < totalPages,
            hasPrev: page > 1,
          },
        },
      });
    } catch (error) {
      logger.error('Failed to get notification history', {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
      }
      
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
);

/**
 * Mark notification as read
 * PUT /api/notifications/:id/read
 */
router.put(
  '/:id/read',
  [
    param('id')
      .notEmpty()
      .withMessage('Notification ID is required'),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array(),
        });
      }

      const { id } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        throw new AppError('User not authenticated', 401);
      }

      // Update notification as read
      const updated = await db('user_notifications')
        .where({ id, userId })
        .update({
          isRead: true,
          readAt: new Date(),
          updatedAt: new Date(),
        });

      if (updated === 0) {
        throw new AppError('Notification not found', 404);
      }

      res.json({
        success: true,
        message: 'Notification marked as read',
      });
    } catch (error) {
      logger.error('Failed to mark notification as read', {
        userId: req.user?.id,
        notificationId: req.params.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
      }
      
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
);

/**
 * Get notification statistics (admin only)
 * GET /api/notifications/stats
 */
router.get(
  '/stats',
  async (req: Request, res: Response) => {
    try {
      // Check if user is admin
      if (req.user?.role !== 'admin') {
        throw new AppError('Insufficient permissions', 403);
      }

      // Get notification statistics
      const totalNotifications = await db('notifications')
        .count('id as count')
        .first();

      const totalTokens = await db('push_tokens')
        .where('isActive', true)
        .count('id as count')
        .first();

      const recentNotifications = await db('notifications')
        .where('sentAt', '>=', new Date(Date.now() - 24 * 60 * 60 * 1000)) // Last 24 hours
        .count('id as count')
        .first();

      const tokensByDevice = await db('push_tokens')
        .where('isActive', true)
        .groupBy('deviceType')
        .select('deviceType')
        .count('id as count');

      res.json({
        success: true,
        data: {
          totalNotifications: Number(totalNotifications?.count || 0),
          totalActiveTokens: Number(totalTokens?.count || 0),
          recentNotifications: Number(recentNotifications?.count || 0),
          tokensByDevice: tokensByDevice.reduce((acc, item) => {
            acc[item.deviceType] = Number(item.count);
            return acc;
          }, {} as Record<string, number>),
        },
      });
    } catch (error) {
      logger.error('Failed to get notification statistics', {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      
      if (error instanceof AppError) {
        return res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
      }
      
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
);

export default router;