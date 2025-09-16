"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_validator_1 = require("express-validator");
const auth_1 = __importDefault(require("../middleware/auth"));
const notificationService_1 = require("../services/notificationService");
const logger_1 = require("../utils/logger");
const errorHandler_1 = require("../middleware/errorHandler");
const database_1 = require("../config/database");
const router = (0, express_1.Router)();
router.use(auth_1.default);
router.post('/register-token', [
    (0, express_validator_1.body)('token')
        .notEmpty()
        .withMessage('Push token is required')
        .isString()
        .withMessage('Push token must be a string'),
    (0, express_validator_1.body)('deviceType')
        .isIn(['ios', 'android'])
        .withMessage('Device type must be ios or android'),
], async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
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
            throw new errorHandler_1.AppError('User not authenticated', 401);
        }
        await notificationService_1.notificationService.registerPushToken(userId, token, deviceType);
        res.json({
            success: true,
            message: 'Push token registered successfully',
        });
    }
    catch (error) {
        logger_1.logger.error('Failed to register push token', {
            userId: req.user?.id,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
        if (error instanceof errorHandler_1.AppError) {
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
});
router.delete('/unregister-token', [
    (0, express_validator_1.body)('token')
        .notEmpty()
        .withMessage('Push token is required')
        .isString()
        .withMessage('Push token must be a string'),
], async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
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
            throw new errorHandler_1.AppError('User not authenticated', 401);
        }
        await notificationService_1.notificationService.unregisterPushToken(userId, token);
        res.json({
            success: true,
            message: 'Push token unregistered successfully',
        });
    }
    catch (error) {
        logger_1.logger.error('Failed to unregister push token', {
            userId: req.user?.id,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
        if (error instanceof errorHandler_1.AppError) {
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
});
router.post('/send', [
    (0, express_validator_1.body)('title')
        .notEmpty()
        .withMessage('Title is required')
        .isLength({ max: 100 })
        .withMessage('Title must be less than 100 characters'),
    (0, express_validator_1.body)('body')
        .notEmpty()
        .withMessage('Body is required')
        .isLength({ max: 500 })
        .withMessage('Body must be less than 500 characters'),
    (0, express_validator_1.body)('userIds')
        .optional()
        .isArray()
        .withMessage('User IDs must be an array'),
    (0, express_validator_1.body)('roles')
        .optional()
        .isArray()
        .withMessage('Roles must be an array'),
    (0, express_validator_1.body)('data')
        .optional()
        .isObject()
        .withMessage('Data must be an object'),
], async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array(),
            });
        }
        if (!req.user?.role || !['admin', 'emergency_responder'].includes(req.user.role)) {
            throw new errorHandler_1.AppError('Insufficient permissions', 403);
        }
        const { title, body, userIds, roles, data, priority, sound } = req.body;
        await notificationService_1.notificationService.sendNotifications({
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
    }
    catch (error) {
        logger_1.logger.error('Failed to send notifications', {
            userId: req.user?.id,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
        if (error instanceof errorHandler_1.AppError) {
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
});
router.get('/history', [
    (0, express_validator_1.query)('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Page must be a positive integer'),
    (0, express_validator_1.query)('limit')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('Limit must be between 1 and 100'),
], async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array(),
            });
        }
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;
        const userId = req.user?.id;
        if (!userId) {
            throw new errorHandler_1.AppError('User not authenticated', 401);
        }
        const notifications = await (0, database_1.db)('user_notifications')
            .where('userId', userId)
            .orderBy('createdAt', 'desc')
            .limit(limit)
            .offset(offset)
            .select('*');
        const totalResult = await (0, database_1.db)('user_notifications')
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
    }
    catch (error) {
        logger_1.logger.error('Failed to get notification history', {
            userId: req.user?.id,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
        if (error instanceof errorHandler_1.AppError) {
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
});
router.put('/:id/read', [
    (0, express_validator_1.param)('id')
        .notEmpty()
        .withMessage('Notification ID is required'),
], async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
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
            throw new errorHandler_1.AppError('User not authenticated', 401);
        }
        const updated = await (0, database_1.db)('user_notifications')
            .where({ id, userId })
            .update({
            isRead: true,
            readAt: new Date(),
            updatedAt: new Date(),
        });
        if (updated === 0) {
            throw new errorHandler_1.AppError('Notification not found', 404);
        }
        res.json({
            success: true,
            message: 'Notification marked as read',
        });
    }
    catch (error) {
        logger_1.logger.error('Failed to mark notification as read', {
            userId: req.user?.id,
            notificationId: req.params.id,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
        if (error instanceof errorHandler_1.AppError) {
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
});
router.get('/stats', async (req, res) => {
    try {
        if (req.user?.role !== 'admin') {
            throw new errorHandler_1.AppError('Insufficient permissions', 403);
        }
        const totalNotifications = await (0, database_1.db)('notifications')
            .count('id as count')
            .first();
        const totalTokens = await (0, database_1.db)('push_tokens')
            .where('isActive', true)
            .count('id as count')
            .first();
        const recentNotifications = await (0, database_1.db)('notifications')
            .where('sentAt', '>=', new Date(Date.now() - 24 * 60 * 60 * 1000))
            .count('id as count')
            .first();
        const tokensByDevice = await (0, database_1.db)('push_tokens')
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
                }, {}),
            },
        });
    }
    catch (error) {
        logger_1.logger.error('Failed to get notification statistics', {
            userId: req.user?.id,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
        if (error instanceof errorHandler_1.AppError) {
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
});
exports.default = router;
//# sourceMappingURL=notifications.js.map