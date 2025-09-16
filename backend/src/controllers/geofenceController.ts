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

interface GeofenceGeometry {
  type: 'circle' | 'polygon';
  coordinates: {
    center?: { latitude: number; longitude: number };
    radius?: number;
    points?: Array<{ latitude: number; longitude: number }>;
  };
}

export class GeofenceController {
  /**
   * Create a new geofence
   */
  static async createGeofence(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const {
        name,
        description,
        type,
        geometry,
        alert_settings,
        active,
        schedule
      } = req.body;
      
      // Create geofence
      const geofenceData = {
        id: uuidv4(),
        user_id: userId,
        name,
        description: description || null,
        type,
        geometry: JSON.stringify(geometry),
        alert_settings: alert_settings ? JSON.stringify(alert_settings) : null,
        active: active !== undefined ? active : true,
        schedule: schedule ? JSON.stringify(schedule) : null,
        created_at: new Date(),
        updated_at: new Date()
      };
      
      await db('geofences').insert(geofenceData);
      
      logger.info('Geofence created', {
        geofenceId: geofenceData.id,
        userId,
        name,
        type
      });
      
      res.status(201).json({
        success: true,
        message: 'Geofence created successfully',
        data: {
          geofence_id: geofenceData.id,
          name: geofenceData.name,
          type: geofenceData.type,
          active: geofenceData.active,
          created_at: geofenceData.created_at
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Get user's geofences
   */
  static async getGeofences(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { page = 1, limit = 20, type, active } = req.query;
      
      let query = db('geofences')
        .select('*')
        .where('user_id', userId)
        .orderBy('created_at', 'desc');
      
      if (type) {
        query = query.where('type', type);
      }
      
      if (active !== undefined) {
        query = query.where('active', active);
      }
      
      const offset = (Number(page) - 1) * Number(limit);
      const geofences = await query.limit(Number(limit)).offset(offset);
      
      // Parse JSON fields
      const processedGeofences = geofences.map(geofence => ({
        ...geofence,
        geometry: JSON.parse(geofence.geometry),
        alert_settings: geofence.alert_settings ? JSON.parse(geofence.alert_settings) : null,
        schedule: geofence.schedule ? JSON.parse(geofence.schedule) : null
      }));
      
      // Get total count for pagination
      let countQuery = db('geofences')
        .count('* as count')
        .where('user_id', userId);
      
      if (type) {
        countQuery = countQuery.where('type', type);
      }
      
      if (active !== undefined) {
        countQuery = countQuery.where('active', active);
      }
      
      const [{ count }] = await countQuery;
      const total = Number(count);
      const pages = Math.ceil(total / Number(limit));
      
      res.json({
        success: true,
        data: {
          geofences: processedGeofences,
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
   * Get specific geofence
   */
  static async getGeofence(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { geofenceId } = req.params;
      
      const geofence = await db('geofences')
        .select('*')
        .where('id', geofenceId)
        .where('user_id', userId)
        .first();
      
      if (!geofence) {
        return res.status(404).json({
          success: false,
          message: 'Geofence not found'
        });
      }
      
      // Parse JSON fields
      const processedGeofence = {
        ...geofence,
        geometry: JSON.parse(geofence.geometry),
        alert_settings: geofence.alert_settings ? JSON.parse(geofence.alert_settings) : null,
        schedule: geofence.schedule ? JSON.parse(geofence.schedule) : null
      };
      
      res.json({
        success: true,
        data: {
          geofence: processedGeofence
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Update geofence
   */
  static async updateGeofence(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { geofenceId } = req.params;
      const updateData = req.body;
      
      // Check if geofence exists and belongs to user
      const existingGeofence = await db('geofences')
        .select('*')
        .where('id', geofenceId)
        .where('user_id', userId)
        .first();
      
      if (!existingGeofence) {
        return res.status(404).json({
          success: false,
          message: 'Geofence not found'
        });
      }
      
      // Prepare update data
      const updates: any = {
        updated_at: new Date()
      };
      
      if (updateData.name) updates.name = updateData.name;
      if (updateData.description !== undefined) updates.description = updateData.description;
      if (updateData.type) updates.type = updateData.type;
      if (updateData.geometry) updates.geometry = JSON.stringify(updateData.geometry);
      if (updateData.alert_settings) updates.alert_settings = JSON.stringify(updateData.alert_settings);
      if (updateData.active !== undefined) updates.active = updateData.active;
      if (updateData.schedule) updates.schedule = JSON.stringify(updateData.schedule);
      
      await db('geofences')
        .where('id', geofenceId)
        .update(updates);
      
      logger.info('Geofence updated', {
        geofenceId,
        userId,
        updates: Object.keys(updates)
      });
      
      res.json({
        success: true,
        message: 'Geofence updated successfully',
        data: {
          geofence_id: geofenceId,
          updated_at: updates.updated_at
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Delete geofence
   */
  static async deleteGeofence(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { geofenceId } = req.params;
      
      // Check if geofence exists and belongs to user
      const geofence = await db('geofences')
        .select('name')
        .where('id', geofenceId)
        .where('user_id', userId)
        .first();
      
      if (!geofence) {
        return res.status(404).json({
          success: false,
          message: 'Geofence not found'
        });
      }
      
      // Delete geofence and related violations
      await db.transaction(async (trx) => {
        await trx('geofence_violations').where('geofence_id', geofenceId).del();
        await trx('geofences').where('id', geofenceId).del();
      });
      
      logger.info('Geofence deleted', {
        geofenceId,
        userId,
        name: geofence.name
      });
      
      res.json({
        success: true,
        message: 'Geofence deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Get geofence violations
   */
  static async getViolations(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { page = 1, limit = 20, geofence_id, violation_type, start_date, end_date } = req.query;
      
      let query = db('geofence_violations')
        .select(
          'geofence_violations.*',
          'geofences.name as geofence_name',
          'geofences.type as geofence_type'
        )
        .join('geofences', 'geofence_violations.geofence_id', 'geofences.id')
        .where('geofence_violations.user_id', userId)
        .orderBy('geofence_violations.created_at', 'desc');
      
      if (geofence_id) {
        query = query.where('geofence_violations.geofence_id', geofence_id);
      }
      
      if (violation_type) {
        query = query.where('geofence_violations.violation_type', violation_type);
      }
      
      if (start_date) {
        query = query.where('geofence_violations.created_at', '>=', start_date);
      }
      
      if (end_date) {
        query = query.where('geofence_violations.created_at', '<=', end_date);
      }
      
      const offset = (Number(page) - 1) * Number(limit);
      const violations = await query.limit(Number(limit)).offset(offset);
      
      // Get total count for pagination
      let countQuery = db('geofence_violations')
        .join('geofences', 'geofence_violations.geofence_id', 'geofences.id')
        .count('* as count')
        .where('geofence_violations.user_id', userId);
      
      if (geofence_id) {
        countQuery = countQuery.where('geofence_violations.geofence_id', geofence_id);
      }
      
      if (violation_type) {
        countQuery = countQuery.where('geofence_violations.violation_type', violation_type);
      }
      
      if (start_date) {
        countQuery = countQuery.where('geofence_violations.created_at', '>=', start_date);
      }
      
      if (end_date) {
        countQuery = countQuery.where('geofence_violations.created_at', '<=', end_date);
      }
      
      const [{ count }] = await countQuery;
      const total = Number(count);
      const pages = Math.ceil(total / Number(limit));
      
      res.json({
        success: true,
        data: {
          violations,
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
   * Check if a point is inside any geofence (API endpoint)
   */
  static async checkPointInGeofence(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { latitude, longitude } = req.body;
      
      // Get all active geofences for the user
      const geofences = await db('geofences')
        .select('*')
        .where('user_id', userId)
        .where('active', true);
      
      const point = { latitude, longitude };
      const violations = [];
      
      for (const geofence of geofences) {
        const geometry = JSON.parse(geofence.geometry);
        const isInside = GeofenceController.isPointInGeofence(point, geometry);
        
        if (isInside) {
          violations.push({
            geofence_id: geofence.id,
            geofence_name: geofence.name,
            geofence_type: geofence.type,
            violation_type: 'entry'
          });
        }
      }
      
      res.json({
        success: true,
        data: {
          point,
          violations,
          is_inside_geofence: violations.length > 0
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Check if a point is inside a geofence (utility method)
   */
  static isPointInGeofence(point: { latitude: number; longitude: number }, geometry: GeofenceGeometry): boolean {
    if (geometry.type === 'circle') {
      const center = geometry.coordinates.center!;
      const radius = geometry.coordinates.radius!;
      
      // Calculate distance using Haversine formula
      const R = 6371000; // Earth's radius in meters
      const lat1Rad = (center.latitude * Math.PI) / 180;
      const lat2Rad = (point.latitude * Math.PI) / 180;
      const deltaLatRad = ((point.latitude - center.latitude) * Math.PI) / 180;
      const deltaLngRad = ((point.longitude - center.longitude) * Math.PI) / 180;
      
      const a = Math.sin(deltaLatRad / 2) * Math.sin(deltaLatRad / 2) +
                Math.cos(lat1Rad) * Math.cos(lat2Rad) *
                Math.sin(deltaLngRad / 2) * Math.sin(deltaLngRad / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const distance = R * c;
      
      return distance <= radius;
    } else if (geometry.type === 'polygon') {
      // Ray casting algorithm for point in polygon
      const points = geometry.coordinates.points!;
      let inside = false;
      
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const xi = points[i].latitude;
        const yi = points[i].longitude;
        const xj = points[j].latitude;
        const yj = points[j].longitude;
        
        if (((yi > point.longitude) !== (yj > point.longitude)) &&
            (point.latitude < (xj - xi) * (point.longitude - yi) / (yj - yi) + xi)) {
          inside = !inside;
        }
      }
      
      return inside;
    }
    
    return false;
  }
}