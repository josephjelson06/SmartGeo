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
declare class NotificationService {
    private expo;
    private readonly maxBatchSize;
    constructor();
    registerPushToken(userId: string, token: string, deviceType: 'ios' | 'android'): Promise<void>;
    unregisterPushToken(userId: string, token: string): Promise<void>;
    getPushTokens(userIds: string[]): Promise<PushToken[]>;
    getPushTokensByRoles(roles: string[]): Promise<PushToken[]>;
    sendNotifications(options: SendNotificationOptions): Promise<void>;
    sendEmergencyAlert(alertData: {
        type: string;
        severity: string;
        location: {
            latitude: number;
            longitude: number;
        };
        description?: string;
        userId: string;
    }): Promise<void>;
    sendLocationUpdateNotification(userId: string, location: {
        latitude: number;
        longitude: number;
    }, message: string): Promise<void>;
    sendGeofenceViolationNotification(userId: string, violationType: string, geofenceName: string): Promise<void>;
    private processTickets;
    private checkReceipts;
    private saveNotificationToDatabase;
    private chunkArray;
    private generateId;
    cleanupInactiveTokens(daysOld?: number): Promise<void>;
}
export declare const notificationService: NotificationService;
export default notificationService;
//# sourceMappingURL=notificationService.d.ts.map