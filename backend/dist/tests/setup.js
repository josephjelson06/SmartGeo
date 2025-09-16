"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
jest.mock('../utils/logger', () => ({
    logger: {
        info: jest.fn(),
        error: jest.fn(),
        warn: jest.fn(),
        debug: jest.fn()
    }
}));
jest.mock('ioredis', () => {
    return jest.fn().mockImplementation(() => ({
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn().mockResolvedValue('OK'),
        del: jest.fn().mockResolvedValue(1),
        exists: jest.fn().mockResolvedValue(0),
        expire: jest.fn().mockResolvedValue(1),
        flushall: jest.fn().mockResolvedValue('OK'),
        quit: jest.fn().mockResolvedValue('OK')
    }));
});
jest.mock('firebase-admin', () => ({
    initializeApp: jest.fn(),
    credential: {
        cert: jest.fn()
    },
    messaging: jest.fn(() => ({
        send: jest.fn().mockResolvedValue('message-id'),
        sendMulticast: jest.fn().mockResolvedValue({
            successCount: 1,
            failureCount: 0,
            responses: [{ success: true }]
        })
    }))
}));
jest.mock('expo-server-sdk', () => {
    return {
        Expo: jest.fn().mockImplementation(() => ({
            isExpoPushToken: jest.fn().mockReturnValue(true),
            chunkPushNotifications: jest.fn().mockReturnValue([[]]),
            sendPushNotificationsAsync: jest.fn().mockResolvedValue([{
                    status: 'ok',
                    id: 'notification-id'
                }])
        }))
    };
});
jest.mock('twilio', () => {
    return jest.fn().mockImplementation(() => ({
        messages: {
            create: jest.fn().mockResolvedValue({
                sid: 'message-sid',
                status: 'sent'
            })
        }
    }));
});
jest.setTimeout(10000);
afterEach(async () => {
    jest.clearAllMocks();
});
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
//# sourceMappingURL=setup.js.map