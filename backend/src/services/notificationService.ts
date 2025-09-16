import { Expo, ExpoPushMessage, ExpoPushTicket, ExpoPushReceiptId } from 'expo-server-sdk';
import { logger } from '../utils/logger';
import { db } from '../config/database';

interface PushToken {
  id: string;
  userId: string;
  token: string;
  deviceType: 'ios' | 'android';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, any>;
  sound?: 'default' | null;
  badge?: number;
  priority?: 'default' | 'normal' | 'high';
  channelId?: string;
  categoryId?: string;
}

interface SendNotificationOptions {
  userIds?: string[];
  tokens?: string[];
  roles?: string[];
  payload: NotificationPayload;
  saveToDatabase?: boolean;
}

class NotificationService {
  private expo: Expo;
  private readonly maxBatchSize = 100;

  constructor() {
    this.expo = new Expo({
      accessToken: process.env.EXPO_ACCESS_TOKEN,
      useFcmV1: true, // Use FCM v1 API
    });
  }

  /**
   * Register a push token for a user
   */
  async registerPushToken(
    userId: string,
    token: string,
    deviceType: 'ios' | 'android'
  ): Promise<void> {
    try {
      // Validate the token
      if (!Expo.isExpoPushToken(token)) {
        throw new Error('Invalid Expo push token');
      }

      // Check if token already exists
      const existingToken = await db('push_tokens')
        .where({ userId, token })
        .first();

      if (existingToken) {
        // Update existing token
        await db('push_tokens')
          .where({ id: existingToken.id })
          .update({
            isActive: true,
            deviceType,
            updatedAt: new Date(),
          });
      } else {
        // Deactivate old tokens for this user and device type
        await db('push_tokens')
          .where({ userId, deviceType })
          .update({ isActive: false });

        // Insert new token
        await db('push_tokens').insert({
          id: this.generateId(),
          userId,
          token,
          deviceType,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }

      logger.info('Push token registered successfully', {
        userId,
        deviceType,
        tokenPreview: token.substring(0, 20) + '...',
      });
    } catch (error) {
      logger.error('Failed to register push token', {
        userId,
        deviceType,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Unregister a push token
   */
  async unregisterPushToken(userId: string, token: string): Promise<void> {
    try {
      await db('push_tokens')
        .where({ userId, token })
        .update({ isActive: false, updatedAt: new Date() });

      logger.info('Push token unregistered', {
        userId,
        tokenPreview: token.substring(0, 20) + '...',
      });
    } catch (error) {
      logger.error('Failed to unregister push token', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Get active push tokens for users
   */
  async getPushTokens(userIds: string[]): Promise<PushToken[]> {
    try {
      const tokens = await db('push_tokens')
        .whereIn('userId', userIds)
        .where('isActive', true)
        .select('*');

      return tokens;
    } catch (error) {
      logger.error('Failed to get push tokens', {
        userIds,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return [];
    }
  }

  /**
   * Get push tokens by user roles
   */
  async getPushTokensByRoles(roles: string[]): Promise<PushToken[]> {
    try {
      const tokens = await db('push_tokens')
        .join('users', 'push_tokens.userId', 'users.id')
        .whereIn('users.role', roles)
        .where('push_tokens.isActive', true)
        .select('push_tokens.*');

      return tokens;
    } catch (error) {
      logger.error('Failed to get push tokens by roles', {
        roles,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return [];
    }
  }

  /**
   * Send push notifications
   */
  async sendNotifications(options: SendNotificationOptions): Promise<void> {
    try {
      let pushTokens: PushToken[] = [];

      // Get tokens based on provided options
      if (options.tokens) {
        // Use provided tokens directly
        pushTokens = options.tokens.map(token => ({
          id: '',
          userId: '',
          token,
          deviceType: 'android' as const,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        }));
      } else if (options.userIds) {
        pushTokens = await this.getPushTokens(options.userIds);
      } else if (options.roles) {
        pushTokens = await this.getPushTokensByRoles(options.roles);
      }

      if (pushTokens.length === 0) {
        logger.warn('No push tokens found for notification', options);
        return;
      }

      // Create push messages
      const messages: ExpoPushMessage[] = pushTokens
        .filter(tokenData => Expo.isExpoPushToken(tokenData.token))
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

      // Send notifications in batches
      const batches = this.chunkArray(messages, this.maxBatchSize);
      const allTickets: ExpoPushTicket[] = [];

      for (const batch of batches) {
        try {
          const tickets = await this.expo.sendPushNotificationsAsync(batch);
          allTickets.push(...tickets);
        } catch (error) {
          logger.error('Failed to send notification batch', {
            batchSize: batch.length,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      // Process tickets and handle errors
      await this.processTickets(allTickets, pushTokens);

      // Save notification to database if requested
      if (options.saveToDatabase) {
        await this.saveNotificationToDatabase(options, pushTokens.length);
      }

      logger.info('Push notifications sent successfully', {
        totalTokens: pushTokens.length,
        totalTickets: allTickets.length,
        title: options.payload.title,
      });
    } catch (error) {
      logger.error('Failed to send push notifications', {
        error: error instanceof Error ? error.message : 'Unknown error',
        options,
      });
      throw error;
    }
  }

  /**
   * Send emergency alert to all emergency responders
   */
  async sendEmergencyAlert(
    alertData: {
      type: string;
      severity: string;
      location: { latitude: number; longitude: number };
      description?: string;
      userId: string;
    }
  ): Promise<void> {
    const payload: NotificationPayload = {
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

  /**
   * Send location update notification
   */
  async sendLocationUpdateNotification(
    userId: string,
    location: { latitude: number; longitude: number },
    message: string
  ): Promise<void> {
    const payload: NotificationPayload = {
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

  /**
   * Send geofence violation notification
   */
  async sendGeofenceViolationNotification(
    userId: string,
    violationType: string,
    geofenceName: string
  ): Promise<void> {
    const payload: NotificationPayload = {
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

  /**
   * Process push notification tickets and handle errors
   */
  private async processTickets(
    tickets: ExpoPushTicket[],
    pushTokens: PushToken[]
  ): Promise<void> {
    const receiptIds: ExpoPushReceiptId[] = [];

    for (let i = 0; i < tickets.length; i++) {
      const ticket = tickets[i];
      const token = pushTokens[i];

      if (ticket.status === 'error') {
        logger.error('Push notification ticket error', {
          error: ticket.message,
          details: ticket.details,
          tokenPreview: token?.token.substring(0, 20) + '...',
        });

        // Handle specific errors
        if (ticket.details?.error === 'DeviceNotRegistered' && token) {
          await this.unregisterPushToken(token.userId, token.token);
        }
      } else if (ticket.status === 'ok') {
        receiptIds.push(ticket.id);
      }
    }

    // Check receipts after a delay (optional)
    if (receiptIds.length > 0) {
      setTimeout(() => {
        this.checkReceipts(receiptIds);
      }, 15000); // Check after 15 seconds
    }
  }

  /**
   * Check push notification receipts
   */
  private async checkReceipts(receiptIds: ExpoPushReceiptId[]): Promise<void> {
    try {
      const receiptIdChunks = this.chunkArray(receiptIds, this.maxBatchSize);

      for (const chunk of receiptIdChunks) {
        const receipts = await this.expo.getPushNotificationReceiptsAsync(chunk);

        for (const receiptId in receipts) {
          const receipt = receipts[receiptId];
          if (receipt.status === 'error') {
            logger.error('Push notification receipt error', {
              receiptId,
              error: receipt.message,
              details: receipt.details,
            });
          }
        }
      }
    } catch (error) {
      logger.error('Failed to check push notification receipts', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Save notification to database for history
   */
  private async saveNotificationToDatabase(
    options: SendNotificationOptions,
    recipientCount: number
  ): Promise<void> {
    try {
      await db('notifications').insert({
        id: this.generateId(),
        title: options.payload.title,
        body: options.payload.body,
        data: JSON.stringify(options.payload.data || {}),
        recipientCount,
        sentAt: new Date(),
        createdAt: new Date(),
      });
    } catch (error) {
      logger.error('Failed to save notification to database', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Utility function to chunk array into smaller arrays
   */
  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Clean up inactive tokens (run periodically)
   */
  async cleanupInactiveTokens(daysOld: number = 30): Promise<void> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const deletedCount = await db('push_tokens')
        .where('isActive', false)
        .where('updatedAt', '<', cutoffDate)
        .del();

      logger.info('Cleaned up inactive push tokens', {
        deletedCount,
        cutoffDate,
      });
    } catch (error) {
      logger.error('Failed to cleanup inactive tokens', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }
}

export const notificationService = new NotificationService();
export default notificationService;