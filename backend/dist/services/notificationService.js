"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationService = void 0;
const expo_server_sdk_1 = require("expo-server-sdk");
const logger_1 = require("../utils/logger");
const database_1 = require("../config/database");
class NotificationService {
    expo;
    maxBatchSize = 100;
    constructor() {
        this.expo = new expo_server_sdk_1.Expo({
            accessToken: process.env.EXPO_ACCESS_TOKEN,
            useFcmV1: true,
        });
    }
    async registerPushToken(userId, token, deviceType) {
        try {
            if (!expo_server_sdk_1.Expo.isExpoPushToken(token)) {
                throw new Error('Invalid Expo push token');
            }
            const existingToken = await (0, database_1.db)('push_tokens')
                .where({ userId, token })
                .first();
            if (existingToken) {
                await (0, database_1.db)('push_tokens')
                    .where({ id: existingToken.id })
                    .update({
                    isActive: true,
                    deviceType,
                    updatedAt: new Date(),
                });
            }
            else {
                await (0, database_1.db)('push_tokens')
                    .where({ userId, deviceType })
                    .update({ isActive: false });
                await (0, database_1.db)('push_tokens').insert({
                    id: this.generateId(),
                    userId,
                    token,
                    deviceType,
                    isActive: true,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                });
            }
            logger_1.logger.info('Push token registered successfully', {
                userId,
                deviceType,
                tokenPreview: token.substring(0, 20) + '...',
            });
        }
        catch (error) {
            logger_1.logger.error('Failed to register push token', {
                userId,
                deviceType,
                error: error instanceof Error ? error.message : 'Unknown error',
            });
            throw error;
        }
    }
    async unregisterPushToken(userId, token) {
        try {
            await (0, database_1.db)('push_tokens')
                .where({ userId, token })
                .update({ isActive: false, updatedAt: new Date() });
            logger_1.logger.info('Push token unregistered', {
                userId,
                tokenPreview: token.substring(0, 20) + '...',
            });
        }
        catch (error) {
            logger_1.logger.error('Failed to unregister push token', {
                userId,
                error: error instanceof Error ? error.message : 'Unknown error',
            });
            throw error;
        }
    }
    async getPushTokens(userIds) {
        try {
            const tokens = await (0, database_1.db)('push_tokens')
                .whereIn('userId', userIds)
                .where('isActive', true)
                .select('*');
            return tokens;
        }
        catch (error) {
            logger_1.logger.error('Failed to get push tokens', {
                userIds,
                error: error instanceof Error ? error.message : 'Unknown error',
            });
            return [];
        }
    }
    async getPushTokensByRoles(roles) {
        try {
            const tokens = await (0, database_1.db)('push_tokens')
                .join('users', 'push_tokens.userId', 'users.id')
                .whereIn('users.role', roles)
                .where('push_tokens.isActive', true)
                .select('push_tokens.*');
            return tokens;
        }
        catch (error) {
            logger_1.logger.error('Failed to get push tokens by roles', {
                roles,
                error: error instanceof Error ? error.message : 'Unknown error',
            });
            return [];
        }
    }
    async sendNotifications(options) {
        try {
            let pushTokens = [];
            if (options.tokens) {
                pushTokens = options.tokens.map(token => ({
                    id: '',
                    userId: '',
                    token,
                    deviceType: 'android',
                    isActive: true,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                }));
            }
            else if (options.userIds) {
                pushTokens = await this.getPushTokens(options.userIds);
            }
            else if (options.roles) {
                pushTokens = await this.getPushTokensByRoles(options.roles);
            }
            if (pushTokens.length === 0) {
                logger_1.logger.warn('No push tokens found for notification', options);
                return;
            }
            const messages = pushTokens
                .filter(tokenData => expo_server_sdk_1.Expo.isExpoPushToken(tokenData.token))
                .map(tokenData => ({
                to: tokenData.token,
                title: options.payload.title,
                body: options.payload.body,
                data: options.payload.data || {},
                sound: options.payload.sound || 'default',
                badge: options.payload.badge,
                priority: options.payload.priority || 'high',
                channelId: options.payload.channelId,
                categoryId: options.payload.categoryId,
            }));
            const batches = this.chunkArray(messages, this.maxBatchSize);
            const allTickets = [];
            for (const batch of batches) {
                try {
                    const tickets = await this.expo.sendPushNotificationsAsync(batch);
                    allTickets.push(...tickets);
                }
                catch (error) {
                    logger_1.logger.error('Failed to send notification batch', {
                        batchSize: batch.length,
                        error: error instanceof Error ? error.message : 'Unknown error',
                    });
                }
            }
            await this.processTickets(allTickets, pushTokens);
            if (options.saveToDatabase) {
                await this.saveNotificationToDatabase(options, pushTokens.length);
            }
            logger_1.logger.info('Push notifications sent successfully', {
                totalTokens: pushTokens.length,
                totalTickets: allTickets.length,
                title: options.payload.title,
            });
        }
        catch (error) {
            logger_1.logger.error('Failed to send push notifications', {
                error: error instanceof Error ? error.message : 'Unknown error',
                options,
            });
            throw error;
        }
    }
    async sendEmergencyAlert(alertData) {
        const payload = {
            title: `🚨 Emergency Alert - ${alertData.severity.toUpperCase()}`,
            body: `${alertData.type} reported. ${alertData.description || 'Immediate assistance required.'}`,
            data: {
                type: 'emergency_alert',
                alertData,
            },
            sound: 'default',
            priority: 'high',
            channelId: 'emergency_alerts',
        };
        await this.sendNotifications({
            roles: ['emergency_responder', 'police', 'medical', 'fire', 'admin'],
            payload,
            saveToDatabase: true,
        });
    }
    async sendLocationUpdateNotification(userId, location, message) {
        const payload = {
            title: 'Location Update',
            body: message,
            data: {
                type: 'location_update',
                location,
                userId,
            },
            sound: null,
            priority: 'normal',
        };
        await this.sendNotifications({
            userIds: [userId],
            payload,
            saveToDatabase: false,
        });
    }
    async sendGeofenceViolationNotification(userId, violationType, geofenceName) {
        const payload = {
            title: '⚠️ Geofence Alert',
            body: `${violationType} detected for ${geofenceName}`,
            data: {
                type: 'geofence_violation',
                violationType,
                geofenceName,
                userId,
            },
            sound: 'default',
            priority: 'high',
            channelId: 'geofence_alerts',
        };
        await this.sendNotifications({
            userIds: [userId],
            roles: ['emergency_responder', 'admin'],
            payload,
            saveToDatabase: true,
        });
    }
    async processTickets(tickets, pushTokens) {
        const receiptIds = [];
        for (let i = 0; i < tickets.length; i++) {
            const ticket = tickets[i];
            const token = pushTokens[i];
            if (ticket.status === 'error') {
                logger_1.logger.error('Push notification ticket error', {
                    error: ticket.message,
                    details: ticket.details,
                    tokenPreview: token?.token.substring(0, 20) + '...',
                });
                if (ticket.details?.error === 'DeviceNotRegistered' && token) {
                    await this.unregisterPushToken(token.userId, token.token);
                }
            }
            else if (ticket.status === 'ok') {
                receiptIds.push(ticket.id);
            }
        }
        if (receiptIds.length > 0) {
            setTimeout(() => {
                this.checkReceipts(receiptIds);
            }, 15000);
        }
    }
    async checkReceipts(receiptIds) {
        try {
            const receiptIdChunks = this.chunkArray(receiptIds, this.maxBatchSize);
            for (const chunk of receiptIdChunks) {
                const receipts = await this.expo.getPushNotificationReceiptsAsync(chunk);
                for (const receiptId in receipts) {
                    const receipt = receipts[receiptId];
                    if (receipt.status === 'error') {
                        logger_1.logger.error('Push notification receipt error', {
                            receiptId,
                            error: receipt.message,
                            details: receipt.details,
                        });
                    }
                }
            }
        }
        catch (error) {
            logger_1.logger.error('Failed to check push notification receipts', {
                error: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    }
    async saveNotificationToDatabase(options, recipientCount) {
        try {
            await (0, database_1.db)('notifications').insert({
                id: this.generateId(),
                title: options.payload.title,
                body: options.payload.body,
                data: JSON.stringify(options.payload.data || {}),
                recipientCount,
                sentAt: new Date(),
                createdAt: new Date(),
            });
        }
        catch (error) {
            logger_1.logger.error('Failed to save notification to database', {
                error: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    }
    chunkArray(array, chunkSize) {
        const chunks = [];
        for (let i = 0; i < array.length; i += chunkSize) {
            chunks.push(array.slice(i, i + chunkSize));
        }
        return chunks;
    }
    generateId() {
        return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    async cleanupInactiveTokens(daysOld = 30) {
        try {
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - daysOld);
            const deletedCount = await (0, database_1.db)('push_tokens')
                .where('isActive', false)
                .where('updatedAt', '<', cutoffDate)
                .del();
            logger_1.logger.info('Cleaned up inactive push tokens', {
                deletedCount,
                cutoffDate,
            });
        }
        catch (error) {
            logger_1.logger.error('Failed to cleanup inactive tokens', {
                error: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    }
}
exports.notificationService = new NotificationService();
exports.default = exports.notificationService;
//# sourceMappingURL=notificationService.js.map