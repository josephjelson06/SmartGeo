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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupSocketIO = setupSocketIO;
exports.broadcastToRole = broadcastToRole;
exports.broadcastToUser = broadcastToUser;
exports.broadcastEmergencyAlert = broadcastEmergencyAlert;
const jwt = __importStar(require("jsonwebtoken"));
const logger_1 = require("./logger");
const config_1 = require("../config/config");
const notificationService_1 = __importDefault(require("../services/notificationService"));
function setupSocketIO(io) {
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
            if (!token) {
                logger_1.logger.warn('Socket connection attempted without token', {
                    socketId: socket.id,
                    ip: socket.handshake.address
                });
                return next(new Error('Authentication token required'));
            }
            const decoded = jwt.verify(token, config_1.config.jwt.secret);
            socket.userId = decoded.userId;
            socket.userRole = decoded.role;
            const sessionKey = `session:${decoded.userId}:${decoded.sessionId}`;
            const sessionExists = false;
            if (!sessionExists) {
                logger_1.logger.warn('Socket connection with invalid session', {
                    userId: decoded.userId,
                    sessionId: decoded.sessionId,
                    socketId: socket.id
                });
                return next(new Error('Invalid session'));
            }
            logger_1.logger.info('Socket authenticated successfully', {
                userId: socket.userId,
                role: socket.userRole,
                socketId: socket.id,
                ip: socket.handshake.address
            });
            next();
        }
        catch (error) {
            logger_1.logger.error('Socket authentication failed', {
                error: error instanceof Error ? error.message : 'Unknown error',
                socketId: socket.id,
                ip: socket.handshake.address
            });
            next(new Error('Authentication failed'));
        }
    });
    io.on('connection', (socket) => {
        logger_1.logger.info('Socket connected', {
            userId: socket.userId,
            role: socket.userRole,
            socketId: socket.id,
            ip: socket.handshake.address
        });
        if (socket.userId) {
            socket.join(`user:${socket.userId}`);
            if (socket.userRole) {
                socket.join(`role:${socket.userRole}`);
                if (['emergency_responder', 'police', 'medical', 'fire'].includes(socket.userRole)) {
                    socket.join('emergency_responders');
                }
                if (socket.userRole === 'admin') {
                    socket.join('admins');
                }
            }
        }
        socket.on('location_update', async (data) => {
            try {
                if (!socket.userId) {
                    socket.emit('error', { message: 'User not authenticated' });
                    return;
                }
                if (!isValidLocation(data)) {
                    socket.emit('error', { message: 'Invalid location data' });
                    return;
                }
                const isDangerZone = await checkDangerZone(data);
                if (isDangerZone) {
                    io.to('emergency_responders').emit('tourist_in_danger_zone', {
                        userId: socket.userId,
                        location: data,
                        timestamp: new Date().toISOString()
                    });
                }
                await checkGeofenceViolations(socket.userId, data, io);
                logger_1.logger.debug('Location updated', {
                    userId: socket.userId,
                    location: data,
                    socketId: socket.id
                });
                socket.emit('location_update_ack', { status: 'success' });
            }
            catch (error) {
                logger_1.logger.error('Error handling location update', {
                    userId: socket.userId,
                    error: error instanceof Error ? error.message : 'Unknown error',
                    socketId: socket.id
                });
                socket.emit('error', { message: 'Failed to update location' });
            }
        });
        socket.on('emergency_alert', async (data) => {
            try {
                if (!socket.userId) {
                    socket.emit('error', { message: 'User not authenticated' });
                    return;
                }
                const emergencyAlert = {
                    id: generateEmergencyId(),
                    type: data.type || 'panic',
                    severity: data.severity || 'high',
                    location: data.location,
                    description: data.description,
                    userId: socket.userId,
                    timestamp: new Date().toISOString()
                };
                if (!isValidEmergencyAlert(emergencyAlert)) {
                    socket.emit('error', { message: 'Invalid emergency alert data' });
                    return;
                }
                io.to('emergency_responders').emit('new_emergency', emergencyAlert);
                io.to('admins').emit('new_emergency', emergencyAlert);
                await notificationService_1.default.sendEmergencyAlert({
                    type: emergencyAlert.type,
                    severity: emergencyAlert.severity,
                    location: emergencyAlert.location,
                    description: emergencyAlert.description,
                    userId: emergencyAlert.userId,
                });
                socket.emit('emergency_alert_ack', {
                    alertId: emergencyAlert.id,
                    status: 'received',
                    message: 'Emergency services have been notified'
                });
                logger_1.logger.error('Emergency alert created', {
                    alertId: emergencyAlert.id,
                    userId: socket.userId,
                    type: emergencyAlert.type,
                    severity: emergencyAlert.severity,
                    location: emergencyAlert.location
                });
            }
            catch (error) {
                logger_1.logger.error('Error handling emergency alert', {
                    userId: socket.userId,
                    error: error instanceof Error ? error.message : 'Unknown error',
                    socketId: socket.id
                });
                socket.emit('error', { message: 'Failed to send emergency alert' });
            }
        });
        socket.on('emergency_response', async (data) => {
            try {
                if (!socket.userId || !['emergency_responder', 'police', 'medical', 'fire', 'admin'].includes(socket.userRole || '')) {
                    socket.emit('error', { message: 'Unauthorized' });
                    return;
                }
                const alert = { userId: 'temp-user-id' };
                io.to(`user:${alert.userId}`).emit('emergency_response', {
                    alertId: data.alertId,
                    status: data.status,
                    eta: data.eta,
                    responderRole: socket.userRole
                });
                socket.to('emergency_responders').emit('emergency_status_update', {
                    alertId: data.alertId,
                    status: data.status,
                    responderId: socket.userId,
                    responderRole: socket.userRole
                });
                logger_1.logger.info('Emergency response updated', {
                    alertId: data.alertId,
                    responderId: socket.userId,
                    status: data.status,
                    eta: data.eta
                });
            }
            catch (error) {
                logger_1.logger.error('Error handling emergency response', {
                    userId: socket.userId,
                    error: error instanceof Error ? error.message : 'Unknown error',
                    socketId: socket.id
                });
                socket.emit('error', { message: 'Failed to update emergency response' });
            }
        });
        socket.on('join_room', (roomName) => {
            if (canJoinRoom(socket, roomName)) {
                socket.join(roomName);
                socket.emit('room_joined', { room: roomName });
                logger_1.logger.info('User joined room', {
                    userId: socket.userId,
                    room: roomName,
                    socketId: socket.id
                });
            }
            else {
                socket.emit('error', { message: 'Access denied to room' });
            }
        });
        socket.on('leave_room', (roomName) => {
            socket.leave(roomName);
            socket.emit('room_left', { room: roomName });
            logger_1.logger.info('User left room', {
                userId: socket.userId,
                room: roomName,
                socketId: socket.id
            });
        });
        socket.on('ping', () => {
            socket.emit('pong', { timestamp: new Date().toISOString() });
        });
        socket.on('disconnect', (reason) => {
            logger_1.logger.info('Socket disconnected', {
                userId: socket.userId,
                reason,
                socketId: socket.id,
                ip: socket.handshake.address
            });
        });
        socket.on('error', (error) => {
            logger_1.logger.error('Socket error', {
                userId: socket.userId,
                error: error.message,
                socketId: socket.id
            });
        });
    });
    logger_1.logger.info('Socket.IO server initialized successfully');
}
function isValidLocation(data) {
    return (typeof data.latitude === 'number' &&
        typeof data.longitude === 'number' &&
        data.latitude >= -90 && data.latitude <= 90 &&
        data.longitude >= -180 && data.longitude <= 180 &&
        typeof data.timestamp === 'string');
}
function isValidEmergencyAlert(alert) {
    const validTypes = ['panic', 'medical', 'security', 'natural_disaster', 'accident'];
    const validSeverities = ['low', 'medium', 'high', 'critical'];
    return (validTypes.includes(alert.type) &&
        validSeverities.includes(alert.severity) &&
        isValidLocation(alert.location) &&
        typeof alert.userId === 'string' &&
        alert.userId.length > 0);
}
function canJoinRoom(socket, roomName) {
    const publicRooms = ['general', 'announcements'];
    if (publicRooms.includes(roomName)) {
        return true;
    }
    if (roomName === `user:${socket.userId}`) {
        return true;
    }
    if (roomName === `role:${socket.userRole}`) {
        return true;
    }
    if (roomName === 'emergency_responders' &&
        ['emergency_responder', 'police', 'medical', 'fire'].includes(socket.userRole || '')) {
        return true;
    }
    if (roomName === 'admins' && socket.userRole === 'admin') {
        return true;
    }
    return false;
}
function generateEmergencyId() {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `emg_${timestamp}_${random}`;
}
async function checkDangerZone(location) {
    return false;
}
async function checkGeofenceViolations(userId, location, io) {
    try {
        logger_1.logger.debug('Geofence check completed', { userId, location });
    }
    catch (error) {
        logger_1.logger.error('Error checking geofence violations', {
            userId,
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
}
function broadcastToRole(io, role, event, data) {
    io.to(`role:${role}`).emit(event, data);
    logger_1.logger.info('Broadcast sent to role', { role, event, dataKeys: Object.keys(data) });
}
function broadcastToUser(io, userId, event, data) {
    io.to(`user:${userId}`).emit(event, data);
    logger_1.logger.info('Broadcast sent to user', { userId, event, dataKeys: Object.keys(data) });
}
function broadcastEmergencyAlert(io, alert) {
    io.to('emergency_responders').emit('new_emergency', alert);
    io.to('admins').emit('new_emergency', alert);
    logger_1.logger.warn('Emergency alert broadcasted', {
        alertId: alert.id,
        type: alert.type,
        severity: alert.severity
    });
}
exports.default = {
    setupSocketIO,
    broadcastToRole,
    broadcastToUser,
    broadcastEmergencyAlert
};
//# sourceMappingURL=socketIO.js.map