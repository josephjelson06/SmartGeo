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

export class LocationController {
  /**
   * Update user's current location
   */
  static async updateLocation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { latitude, longitude, accuracy, altitude, heading, speed } = req.body;
      
      // Create location record
      const locationData = {
        id: uuidv4(),
        user_id: userId,
        latitude,
        longitude,
        accuracy: accuracy || null,
        altitude: altitude || null,
        heading: heading || null,
        speed: speed || null,
        timestamp: new Date(),
        created_at: new Date()
      };
      
      await db('user_locations').insert(locationData);
      
      // Update user's current location
      await db('users')
        .where('id', userId)
        .update({
          current_latitude: latitude,
          current_longitude: longitude,
          last_location_update: new Date(),
          updated_at: new Date()
        });
      
      logger.info('Location updated', {
        userId,
        latitude,
        longitude,
        accuracy
      });
      
      res.json({
        success: true,
        message: 'Location updated successfully',
        data: {
          location_id: locationData.id,
          timestamp: locationData.timestamp
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Get user's location history
   */
  static async getLocationHistory(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { page = 1, limit = 50, start_date, end_date } = req.query;
      
      let query = db('user_locations')
        .select('*')
        .where('user_id', userId)
        .orderBy('timestamp', 'desc');
      
      if (start_date) {
        query = query.where('timestamp', '>=', start_date);
      }
      
      if (end_date) {
        query = query.where('timestamp', '<=', end_date);
      }
      
      const offset = (Number(page) - 1) * Number(limit);
      const locations = await query.limit(Number(limit)).offset(offset);
      
      // Get total count for pagination
      let countQuery = db('user_locations')
        .count('* as count')
        .where('user_id', userId);
      
      if (start_date) {
        countQuery = countQuery.where('timestamp', '>=', start_date);
      }
      
      if (end_date) {
        countQuery = countQuery.where('timestamp', '<=', end_date);
      }
      
      const [{ count }] = await countQuery;
      const total = Number(count);
      const pages = Math.ceil(total / Number(limit));
      
      res.json({
        success: true,
        data: {
          locations,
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
   * Get user's current location
   */
  static async getCurrentLocation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      
      const user = await db('users')
        .select(
          'current_latitude',
          'current_longitude',
          'last_location_update'
        )
        .where('id', userId)
        .first();
      
      if (!user || !user.current_latitude || !user.current_longitude) {
        return res.status(404).json({
          success: false,
          message: 'No location data available'
        });
      }
      
      res.json({
        success: true,
        data: {
          latitude: user.current_latitude,
          longitude: user.current_longitude,
          last_update: user.last_location_update
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Delete location history
   */
  static async deleteLocationHistory(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { before_date } = req.query;
      
      let query = db('user_locations').where('user_id', userId);
      
      if (before_date) {
        query = query.where('timestamp', '<', before_date);
      }
      
      const deletedCount = await query.del();
      
      logger.info('Location history deleted', {
        userId,
        deletedCount,
        beforeDate: before_date
      });
      
      res.json({
        success: true,
        message: `Deleted ${deletedCount} location records`,
        data: {
          deleted_count: deletedCount
        }
      });
    } catch (error) {
      next(error);
    }
  }
}