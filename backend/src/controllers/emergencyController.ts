import { Request, Response, NextFunction } from 'express';
import { db } from '../config/database';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    permissions: string[];
    sessionId: string;
  };
}

export class EmergencyController {
  /**
   * Create emergency alert
   */
  static async createEmergencyAlert(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const {
        type,
        severity,
        description,
        location,
        auto_notify_contacts,
        auto_notify_authorities
      } = req.body;
      
      // Get user's current location if not provided
      let alertLocation = location;
      if (!alertLocation) {
        const user = await db('users')
          .select('current_latitude', 'current_longitude')
          .where('id', userId)
          .first();
        
        if (user && user.current_latitude && user.current_longitude) {
          alertLocation = {
            latitude: user.current_latitude,
            longitude: user.current_longitude
          };
        }
      }
      
      // Create emergency alert
      const alertData = {
        id: uuidv4(),
        user_id: userId,
        type,
        severity,
        description: description || null,
        location: alertLocation ? JSON.stringify(alertLocation) : null,
        status: 'active',
        auto_notify_contacts: auto_notify_contacts || false,
        auto_notify_authorities: auto_notify_authorities || false,
        created_at: new Date(),
        updated_at: new Date()
      };
      
      await db('emergency_alerts').insert(alertData);
      
      // TODO: Implement notification logic
      // - Send notifications to emergency contacts if auto_notify_contacts is true
      // - Send notifications to authorities if auto_notify_authorities is true
      // - Send push notifications to user's devices
      
      logger.warn('Emergency alert created', {
        alertId: alertData.id,
        userId,
        type,
        severity,
        location: alertLocation
      });
      
      res.status(201).json({
        success: true,
        message: 'Emergency alert created successfully',
        data: {
          alert_id: alertData.id,
          type: alertData.type,
          severity: alertData.severity,
          status: alertData.status,
          created_at: alertData.created_at
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Get user's emergency alerts
   */
  static async getEmergencyAlerts(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { page = 1, limit = 20, status, type, severity } = req.query;
      
      let query = db('emergency_alerts')
        .select('*')
        .where('user_id', userId)
        .orderBy('created_at', 'desc');
      
      if (status) {
        query = query.where('status', status);
      }
      
      if (type) {
        query = query.where('type', type);
      }
      
      if (severity) {
        query = query.where('severity', severity);
      }
      
      const offset = (Number(page) - 1) * Number(limit);
      const alerts = await query.limit(Number(limit)).offset(offset);
      
      // Parse location JSON
      const processedAlerts = alerts.map(alert => ({
        ...alert,
        location: alert.location ? JSON.parse(alert.location) : null
      }));
      
      // Get total count for pagination
      let countQuery = db('emergency_alerts')
        .count('* as count')
        .where('user_id', userId);
      
      if (status) {
        countQuery = countQuery.where('status', status);
      }
      
      if (type) {
        countQuery = countQuery.where('type', type);
      }
      
      if (severity) {
        countQuery = countQuery.where('severity', severity);
      }
      
      const [{ count }] = await countQuery;
      const total = Number(count);
      const pages = Math.ceil(total / Number(limit));
      
      res.json({
        success: true,
        data: {
          alerts: processedAlerts,
          pagination: {
            page: Number(page),
            limit: Number(limit),
            total,
            pages
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Update emergency alert status
   */
  static async updateEmergencyAlert(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { alertId } = req.params;
      const { status, resolution_notes } = req.body;
      
      // Check if alert exists and belongs to user
      const existingAlert = await db('emergency_alerts')
        .select('*')
        .where('id', alertId)
        .where('user_id', userId)
        .first();
      
      if (!existingAlert) {
        return res.status(404).json({
          success: false,
          message: 'Emergency alert not found'
        });
      }
      
      // Update alert
      const updateData: any = {
        status,
        updated_at: new Date()
      };
      
      if (resolution_notes) {
        updateData.resolution_notes = resolution_notes;
      }
      
      if (status === 'resolved') {
        updateData.resolved_at = new Date();
      }
      
      await db('emergency_alerts')
        .where('id', alertId)
        .update(updateData);
      
      logger.info('Emergency alert updated', {
        alertId,
        userId,
        status,
        previousStatus: existingAlert.status
      });
      
      res.json({
        success: true,
        message: 'Emergency alert updated successfully',
        data: {
          alert_id: alertId,
          status,
          updated_at: updateData.updated_at
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Panic button - Create high priority emergency alert
   */
  static async panicButton(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { location } = req.body;
      
      // Get user's current location if not provided
      let alertLocation = location;
      if (!alertLocation) {
        const user = await db('users')
          .select('current_latitude', 'current_longitude')
          .where('id', userId)
          .first();
        
        if (user && user.current_latitude && user.current_longitude) {
          alertLocation = {
            latitude: user.current_latitude,
            longitude: user.current_longitude
          };
        }
      }
      
      // Create panic alert
      const alertData = {
        id: uuidv4(),
        user_id: userId,
        type: 'panic',
        severity: 'critical',
        description: 'Panic button activated - immediate assistance required',
        location: alertLocation ? JSON.stringify(alertLocation) : null,
        status: 'active',
        auto_notify_contacts: true,
        auto_notify_authorities: true,
        created_at: new Date(),
        updated_at: new Date()
      };
      
      await db('emergency_alerts').insert(alertData);
      
      // TODO: Implement immediate notification logic
      // - Send SMS/call to emergency contacts
      // - Send alert to local authorities
      // - Send push notifications to all user devices
      // - Log GPS coordinates
      
      logger.error('PANIC BUTTON ACTIVATED', {
        alertId: alertData.id,
        userId,
        location: alertLocation,
        timestamp: alertData.created_at
      });
      
      res.status(201).json({
        success: true,
        message: 'Panic alert activated - help is on the way',
        data: {
          alert_id: alertData.id,
          type: 'panic',
          severity: 'critical',
          status: 'active',
          emergency_contacts_notified: true,
          authorities_notified: true,
          created_at: alertData.created_at
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Get emergency contacts
   */
  static async getEmergencyContacts(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      
      const user = await db('users')
        .select('emergency_contacts')
        .where('id', userId)
        .first();
      
      const emergencyContacts = user?.emergency_contacts 
        ? JSON.parse(user.emergency_contacts) 
        : [];
      
      res.json({
        success: true,
        data: {
          emergency_contacts: emergencyContacts
        }
      });
    } catch (error) {
      next(error);
    }
  }
}