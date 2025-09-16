import { Server as SocketIOServer, Socket } from 'socket.io';
import * as jwt from 'jsonwebtoken';
import { logger } from './logger';
import { config } from '../config/config';
import notificationService from '../services/notificationService';
// TODO: Implement Redis utilities
// import redisUtils from './redis';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  userRole?: string;
}

interface LocationData {
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp: string;
  speed?: number;
  heading?: number;
}

interface EmergencyAlert {
  id: string;
  type: 'panic' | 'medical' | 'security' | 'natural_disaster' | 'accident';
  severity: 'low' | 'medium' | 'high' | 'critical';
  location: LocationData;
  description?: string;
  userId: string;
  timestamp: string;
}

interface GeofenceViolation {
  id: string;
  userId: string;
  geofenceId: string;
  violationType: 'entry' | 'exit' | 'dwell_time';
  location: LocationData;
  timestamp: string;
}

/**
 * Setup Socket.IO server with authentication and event handlers
 */
export function setupSocketIO(io: SocketIOServer): void {
  // Authentication middleware
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        logger.warn('Socket connection attempted without token', {
          socketId: socket.id,
          ip: socket.handshake.address
        });
        return next(new Error('Authentication token required'));
      }

      // Verify JWT token
      const decoded = jwt.verify(token, config.jwt.secret) as any;
      socket.userId = decoded.userId;
      socket.userRole = decoded.role;

      // Check if user session is still valid in Redis
      const sessionKey = `session:${decoded.userId}:${decoded.sessionId}`;
      // TODO: Check session existence in Redis
    // const redis = redisUtils.createRedisClient();
    // const sessionExists = await redisUtils.cacheOperations.exists(redis, sessionKey);
    const sessionExists = false; // Temporarily skip session validation
      
      if (!sessionExists) {
        logger.warn('Socket connection with invalid session', {
          userId: decoded.userId,
          sessionId: decoded.sessionId,
          socketId: socket.id
        });
        return next(new Error('Invalid session'));
      }

      logger.info('Socket authenticated successfully', {
        userId: socket.userId,
        role: socket.userRole,
        socketId: socket.id,
        ip: socket.handshake.address
      });

      next();
    } catch (error) {
      logger.error('Socket authentication failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        socketId: socket.id,
        ip: socket.handshake.address
      });
      next(new Error('Authentication failed'));
    }
  });

  // Connection handler
  io.on('connection', (socket: AuthenticatedSocket) => {
    logger.info('Socket connected', {
      userId: socket.userId,
      role: socket.userRole,
      socketId: socket.id,
      ip: socket.handshake.address
    });

    // Join user to their personal room
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
      
      // Join role-based rooms
      if (socket.userRole) {
        socket.join(`role:${socket.userRole}`);
        
        // Special rooms for emergency responders
        if (['emergency_responder', 'police', 'medical', 'fire'].includes(socket.userRole)) {
          socket.join('emergency_responders');
        }
        
        // Admin room
        if (socket.userRole === 'admin') {
          socket.join('admins');
        }
      }
    }

    // Location update handler
    socket.on('location_update', async (data: LocationData) => {
      try {
        if (!socket.userId) {
          socket.emit('error', { message: 'User not authenticated' });
          return;
        }

        // Validate location data
        if (!isValidLocation(data)) {
          socket.emit('error', { message: 'Invalid location data' });
          return;
        }

        // TODO: Store location in Redis with expiration
        // const redis = redisUtils.createRedisClient();
        // const locationKey = `location:${socket.userId}`;
        // await redisUtils.cacheOperations.set(redis, locationKey, {
        //    ...data,
        //    socketId: socket.id,
        //   updatedAt: new Date().toISOString()
        // }, 300); // 5 minutes expiration

        // Broadcast to emergency responders if user is in danger zone
        const isDangerZone = await checkDangerZone(data);
        if (isDangerZone) {
          io.to('emergency_responders').emit('tourist_in_danger_zone', {
            userId: socket.userId,
            location: data,
            timestamp: new Date().toISOString()
          });
        }

        // Check for geofence violations
        await checkGeofenceViolations(socket.userId, data, io);

        logger.debug('Location updated', {
          userId: socket.userId,
          location: data,
          socketId: socket.id
        });

        socket.emit('location_update_ack', { status: 'success' });
      } catch (error) {
        logger.error('Error handling location update', {
          userId: socket.userId,
          error: error instanceof Error ? error.message : 'Unknown error',
          socketId: socket.id
        });
        socket.emit('error', { message: 'Failed to update location' });
      }
    });

    // Emergency alert handler
    socket.on('emergency_alert', async (data: Partial<EmergencyAlert>) => {
      try {
        if (!socket.userId) {
          socket.emit('error', { message: 'User not authenticated' });
          return;
        }

        const emergencyAlert: EmergencyAlert = {
          id: generateEmergencyId(),
          type: data.type || 'panic',
          severity: data.severity || 'high',
          location: data.location!,
          description: data.description,
          userId: socket.userId,
          timestamp: new Date().toISOString()
        };

        // Validate emergency data
        if (!isValidEmergencyAlert(emergencyAlert)) {
          socket.emit('error', { message: 'Invalid emergency alert data' });
          return;
        }

        // TODO: Store emergency alert in Redis
        // const redis = redisUtils.createRedisClient();
        // const alertKey = `emergency:${emergencyAlert.id}`;
        // await redisUtils.cacheOperations.set(redis, alertKey, emergencyAlert, 3600); // 1 hour expiration

        // Broadcast to all emergency responders
        io.to('emergency_responders').emit('new_emergency', emergencyAlert);
        
        // Broadcast to admins
        io.to('admins').emit('new_emergency', emergencyAlert);

        // Send push notifications to emergency responders
        await notificationService.sendEmergencyAlert({
          type: emergencyAlert.type,
          severity: emergencyAlert.severity,
          location: emergencyAlert.location,
          description: emergencyAlert.description,
          userId: emergencyAlert.userId,
        });

        // Send confirmation to user
        socket.emit('emergency_alert_ack', {
          alertId: emergencyAlert.id,
          status: 'received',
          message: 'Emergency services have been notified'
        });

        logger.error('Emergency alert created', {
          alertId: emergencyAlert.id,
          userId: socket.userId,
          type: emergencyAlert.type,
          severity: emergencyAlert.severity,
          location: emergencyAlert.location
        });

      } catch (error) {
        logger.error('Error handling emergency alert', {
          userId: socket.userId,
          error: error instanceof Error ? error.message : 'Unknown error',
          socketId: socket.id
        });
        socket.emit('error', { message: 'Failed to send emergency alert' });
      }
    });

    // Emergency response handler (for responders)
    socket.on('emergency_response', async (data: { alertId: string; status: string; eta?: number }) => {
      try {
        if (!socket.userId || !['emergency_responder', 'police', 'medical', 'fire', 'admin'].includes(socket.userRole || '')) {
          socket.emit('error', { message: 'Unauthorized' });
          return;
        }

        // TODO: Implement Redis operations for emergency response
        // const redis = redisUtils.createRedisClient();
        // const alertKey = `emergency:${data.alertId}`;
        // const alertData = await redisUtils.cacheOperations.get<EmergencyAlert & { response?: any }>(redis, alertKey);
        // 
        // if (!alertData) {
        //   socket.emit('error', { message: 'Emergency alert not found' });
        //   return;
        // }

        // const alert = alertData;
        // 
        // // Update alert status
        // alert.response = {
        //   responderId: socket.userId,
        //   responderRole: socket.userRole,
        //   status: data.status,
        //   eta: data.eta,
        //   timestamp: new Date().toISOString()
        // };

        // await redisUtils.cacheOperations.set(redis, alertKey, alert, 3600);
        
        // Temporary placeholder for alert data
        const alert = { userId: 'temp-user-id' };

        // Notify the user who created the alert
        io.to(`user:${alert.userId}`).emit('emergency_response', {
          alertId: data.alertId,
          status: data.status,
          eta: data.eta,
          responderRole: socket.userRole
        });

        // Notify other responders
        socket.to('emergency_responders').emit('emergency_status_update', {
          alertId: data.alertId,
          status: data.status,
          responderId: socket.userId,
          responderRole: socket.userRole
        });

        logger.info('Emergency response updated', {
          alertId: data.alertId,
          responderId: socket.userId,
          status: data.status,
          eta: data.eta
        });

      } catch (error) {
        logger.error('Error handling emergency response', {
          userId: socket.userId,
          error: error instanceof Error ? error.message : 'Unknown error',
          socketId: socket.id
        });
        socket.emit('error', { message: 'Failed to update emergency response' });
      }
    });

    // Join specific rooms
    socket.on('join_room', (roomName: string) => {
      // Validate room access
      if (canJoinRoom(socket, roomName)) {
        socket.join(roomName);
        socket.emit('room_joined', { room: roomName });
        logger.info('User joined room', {
          userId: socket.userId,
          room: roomName,
          socketId: socket.id
        });
      } else {
        socket.emit('error', { message: 'Access denied to room' });
      }
    });

    // Leave specific rooms
    socket.on('leave_room', (roomName: string) => {
      socket.leave(roomName);
      socket.emit('room_left', { room: roomName });
      logger.info('User left room', {
        userId: socket.userId,
        room: roomName,
        socketId: socket.id
      });
    });

    // Heartbeat/ping handler
    socket.on('ping', () => {
      socket.emit('pong', { timestamp: new Date().toISOString() });
    });

    // Disconnect handler
    socket.on('disconnect', (reason) => {
      logger.info('Socket disconnected', {
        userId: socket.userId,
        reason,
        socketId: socket.id,
        ip: socket.handshake.address
      });

      // TODO: Clean up user location data
      // if (socket.userId) {
      //   const redis = redisUtils.createRedisClient();
      //   redisUtils.cacheOperations.del(redis, `location:${socket.userId}`);
      // }
    });

    // Error handler
    socket.on('error', (error) => {
      logger.error('Socket error', {
        userId: socket.userId,
        error: error.message,
        socketId: socket.id
      });
    });
  });

  logger.info('Socket.IO server initialized successfully');
}

/**
 * Validate location data
 */
function isValidLocation(data: LocationData): boolean {
  return (
    typeof data.latitude === 'number' &&
    typeof data.longitude === 'number' &&
    data.latitude >= -90 && data.latitude <= 90 &&
    data.longitude >= -180 && data.longitude <= 180 &&
    typeof data.timestamp === 'string'
  );
}

/**
 * Validate emergency alert data
 */
function isValidEmergencyAlert(alert: EmergencyAlert): boolean {
  const validTypes = ['panic', 'medical', 'security', 'natural_disaster', 'accident'];
  const validSeverities = ['low', 'medium', 'high', 'critical'];
  
  return (
    validTypes.includes(alert.type) &&
    validSeverities.includes(alert.severity) &&
    isValidLocation(alert.location) &&
    typeof alert.userId === 'string' &&
    alert.userId.length > 0
  );
}

/**
 * Check if user can join a specific room
 */
function canJoinRoom(socket: AuthenticatedSocket, roomName: string): boolean {
  // Public rooms
  const publicRooms = ['general', 'announcements'];
  if (publicRooms.includes(roomName)) {
    return true;
  }

  // User's own room
  if (roomName === `user:${socket.userId}`) {
    return true;
  }

  // Role-based rooms
  if (roomName === `role:${socket.userRole}`) {
    return true;
  }

  // Emergency responder rooms
  if (roomName === 'emergency_responders' && 
      ['emergency_responder', 'police', 'medical', 'fire'].includes(socket.userRole || '')) {
    return true;
  }

  // Admin rooms
  if (roomName === 'admins' && socket.userRole === 'admin') {
    return true;
  }

  return false;
}

/**
 * Generate unique emergency ID
 */
function generateEmergencyId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `emg_${timestamp}_${random}`;
}

/**
 * Check if location is in a danger zone
 */
async function checkDangerZone(location: LocationData): Promise<boolean> {
  // This would typically check against a database of danger zones
  // For now, return false as a placeholder
  return false;
}

/**
 * Check for geofence violations
 */
async function checkGeofenceViolations(
  userId: string, 
  location: LocationData, 
  io: SocketIOServer
): Promise<void> {
  // This would typically check against geofence rules in the database
  // For now, this is a placeholder implementation
  try {
    // Placeholder logic - in real implementation, this would:
    // 1. Query active geofences for the user
    // 2. Check if current location violates any geofence
    // 3. Create violation records
    // 4. Send notifications
    
    logger.debug('Geofence check completed', { userId, location });
  } catch (error) {
    logger.error('Error checking geofence violations', {
      userId,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Broadcast message to all users in a specific role
 */
export function broadcastToRole(io: SocketIOServer, role: string, event: string, data: any): void {
  io.to(`role:${role}`).emit(event, data);
  logger.info('Broadcast sent to role', { role, event, dataKeys: Object.keys(data) });
}

/**
 * Broadcast message to specific user
 */
export function broadcastToUser(io: SocketIOServer, userId: string, event: string, data: any): void {
  io.to(`user:${userId}`).emit(event, data);
  logger.info('Broadcast sent to user', { userId, event, dataKeys: Object.keys(data) });
}

/**
 * Broadcast emergency alert to all responders
 */
export function broadcastEmergencyAlert(io: SocketIOServer, alert: EmergencyAlert): void {
  io.to('emergency_responders').emit('new_emergency', alert);
  io.to('admins').emit('new_emergency', alert);
  logger.warn('Emergency alert broadcasted', {
    alertId: alert.id,
    type: alert.type,
    severity: alert.severity
  });
}

export default {
  setupSocketIO,
  broadcastToRole,
  broadcastToUser,
  broadcastEmergencyAlert
};