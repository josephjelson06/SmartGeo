import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/database';
// TODO: Implement Redis utilities
// import { redisUtils } from '../utils/redis';
import { AppError, ValidationError } from '../middleware/errorHandler';
import { logger, securityLogger } from '../utils/logger';
import config from '../config/config';

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    permissions: string[];
    sessionId: string;
  };
}

class UserController {
  /**
   * Get user profile
   */
  async getProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      
      const user = await db('users')
        .select(
          'id',
          'email',
          'phone',
          'first_name',
          'last_name',
          'date_of_birth',
          'gender',
          'nationality',
          'profile_picture',
          'is_email_verified',
          'is_phone_verified',
          'two_factor_enabled',
          'emergency_contacts',
          'medical_info',
          'preferences',
          'created_at',
          'updated_at',
          'last_login_at'
        )
        .where('id', userId)
        .first();
      
      if (!user) {
        throw new AppError('User not found', 404, 'USER_NOT_FOUND');
      }
      
      // Get user statistics
      const stats = await this.getUserStats(userId);
      
      res.json({
        success: true,
        data: {
          user: {
            ...user,
            emergency_contacts: user.emergency_contacts || [],
            medical_info: user.medical_info || {},
            preferences: user.preferences || {}
          },
          stats
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Update user profile
   */
  async updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const {
        first_name,
        last_name,
        date_of_birth,
        gender,
        nationality,
        emergency_contacts,
        medical_info,
        preferences
      } = req.body;
      
      // Validate emergency contacts structure
      if (emergency_contacts) {
        for (const contact of emergency_contacts) {
          if (!contact.name || !contact.phone || !contact.relationship) {
            throw new ValidationError('Invalid emergency contact format');
          }
        }
      }
      
      const updateData: any = {
        updated_at: new Date()
      };
      
      if (first_name !== undefined) updateData.first_name = first_name;
      if (last_name !== undefined) updateData.last_name = last_name;
      if (date_of_birth !== undefined) updateData.date_of_birth = date_of_birth;
      if (gender !== undefined) updateData.gender = gender;
      if (nationality !== undefined) updateData.nationality = nationality;
      if (emergency_contacts !== undefined) updateData.emergency_contacts = JSON.stringify(emergency_contacts);
      if (medical_info !== undefined) updateData.medical_info = JSON.stringify(medical_info);
      if (preferences !== undefined) updateData.preferences = JSON.stringify(preferences);
      
      await db('users')
        .where('id', userId)
        .update(updateData);
      
      // TODO: Clear user cache
      // await redisUtils.cache.del(`user:${userId}`);
      
      // Log profile update
      logger.info('User profile updated', {
        userId,
        updatedFields: Object.keys(updateData).filter(key => key !== 'updated_at'),
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      res.json({
        success: true,
        message: 'Profile updated successfully'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Update user preferences
   */
  async updatePreferences(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { preferences } = req.body;
      
      // Get current preferences
      const currentUser = await db('users')
        .select('preferences')
        .where('id', userId)
        .first();
      
      if (!currentUser) {
        throw new AppError('User not found', 404, 'USER_NOT_FOUND');
      }
      
      const currentPreferences = currentUser.preferences ? JSON.parse(currentUser.preferences) : {};
      const updatedPreferences = { ...currentPreferences, ...preferences };
      
      await db('users')
        .where('id', userId)
        .update({
          preferences: JSON.stringify(updatedPreferences),
          updated_at: new Date()
        });
      
      // TODO: Clear user cache
      // await redisUtils.cache.del(`user:${userId}`);
      
      res.json({
        success: true,
        message: 'Preferences updated successfully',
        data: { preferences: updatedPreferences }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Upload profile picture
   */
  async uploadProfilePicture(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      
      if (!req.file) {
        throw new ValidationError('No file uploaded');
      }
      
      // File validation is handled by multer middleware
      const profilePictureUrl = `/uploads/profiles/${req.file.filename}`;
      
      // Get current profile picture to delete old one
      const currentUser = await db('users')
        .select('profile_picture')
        .where('id', userId)
        .first();
      
      // Update user profile picture
      await db('users')
        .where('id', userId)
        .update({
          profile_picture: profilePictureUrl,
          updated_at: new Date()
        });
      
      // Delete old profile picture if exists
      if (currentUser?.profile_picture) {
        const fs = require('fs').promises;
        const path = require('path');
        const oldFilePath = path.join(process.cwd(), 'uploads', currentUser.profile_picture.replace('/uploads/', ''));
        
        try {
          await fs.unlink(oldFilePath);
        } catch (error) {
          // Ignore if file doesn't exist
        }
      }
      
      // TODO: Clear user cache
      // await redisUtils.cache.del(`user:${userId}`);
      
      logger.info('Profile picture updated', {
        userId,
        filename: req.file.filename,
        ip: req.ip
      });
      
      res.json({
        success: true,
        message: 'Profile picture updated successfully',
        data: {
          profile_picture: profilePictureUrl
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Delete user account
   */
  async deleteAccount(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { password, confirmation } = req.body;
      
      if (confirmation !== 'DELETE_MY_ACCOUNT') {
        throw new ValidationError('Invalid confirmation text');
      }
      
      // Verify password
      const user = await db('users')
        .select('password')
        .where('id', userId)
        .first();
      
      if (!user) {
        throw new AppError('User not found', 404, 'USER_NOT_FOUND');
      }
      
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        throw new AppError('Invalid password', 401, 'INVALID_PASSWORD');
      }
      
      // Start transaction for account deletion
      await db.transaction(async (trx) => {
        // Delete related data
        await trx('location_history').where('user_id', userId).del();
        await trx('emergency_alerts').where('user_id', userId).del();
        await trx('geofence_violations').where('user_id', userId).del();
        await trx('notifications').where('user_id', userId).del();
        await trx('user_sessions').where('user_id', userId).del();
        
        // Anonymize user data instead of hard delete for audit purposes
        await trx('users')
          .where('id', userId)
          .update({
            email: `deleted_${userId}@deleted.com`,
            phone: null,
            first_name: 'Deleted',
            last_name: 'User',
            password: null,
            profile_picture: null,
            emergency_contacts: null,
            medical_info: null,
            preferences: null,
            is_active: false,
            deleted_at: new Date(),
            updated_at: new Date()
          });
      });
      
      // TODO: Clear all user sessions and cache
      // await redisUtils.session.destroyAllForUser(userId);
      // await redisUtils.cache.del(`user:${userId}`);
      
      // Log account deletion
      securityLogger.accountDeleted(userId, req.ip, {
        userAgent: req.get('User-Agent'),
        timestamp: new Date().toISOString()
      });
      
      res.json({
        success: true,
        message: 'Account deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Get user statistics
   */
  private async getUserStats(userId: string) {
    try {
      const [locationCount, emergencyCount, geofenceCount] = await Promise.all([
        db('location_history').where('user_id', userId).count('* as count').first(),
        db('emergency_alerts').where('user_id', userId).count('* as count').first(),
        db('geofence_violations').where('user_id', userId).count('* as count').first()
      ]);
      
      return {
        total_locations: parseInt(locationCount?.count as string) || 0,
        total_emergencies: parseInt(emergencyCount?.count as string) || 0,
        total_geofence_violations: parseInt(geofenceCount?.count as string) || 0
      };
    } catch (error) {
      logger.error('Error fetching user stats', { userId, error: error.message });
      return {
        total_locations: 0,
        total_emergencies: 0,
        total_geofence_violations: 0
      };
    }
  }
  
  /**
   * Get user notifications
   */
  async getNotifications(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { page = 1, limit = 20, type, unread_only } = req.query;
      
      const offset = (Number(page) - 1) * Number(limit);
      
      let query = db('notifications')
        .where('user_id', userId)
        .orderBy('created_at', 'desc');
      
      if (type) {
        query = query.where('type', type as string);
      }
      
      if (unread_only === 'true') {
        query = query.where('is_read', false);
      }
      
      const [notifications, totalCount] = await Promise.all([
        query.clone().limit(Number(limit)).offset(offset),
        query.clone().count('* as count').first()
      ]);
      
      res.json({
        success: true,
        data: {
          notifications,
          pagination: {
            page: Number(page),
            limit: Number(limit),
            total: parseInt(totalCount?.count as string) || 0,
            pages: Math.ceil((parseInt(totalCount?.count as string) || 0) / Number(limit))
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Mark notification as read
   */
  async markNotificationRead(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { notificationId } = req.params;
      
      const updated = await db('notifications')
        .where({
          id: notificationId,
          user_id: userId
        })
        .update({
          is_read: true,
          read_at: new Date()
        });
      
      if (!updated) {
        throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
      }
      
      res.json({
        success: true,
        message: 'Notification marked as read'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Mark all notifications as read
   */
  async markAllNotificationsRead(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      
      await db('notifications')
        .where('user_id', userId)
        .where('is_read', false)
        .update({
          is_read: true,
          read_at: new Date()
        });
      
      res.json({
        success: true,
        message: 'All notifications marked as read'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Get user's emergency contacts
   */
  async getEmergencyContacts(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      
      const user = await db('users')
        .select('emergency_contacts')
        .where('id', userId)
        .first();
      
      if (!user) {
        throw new AppError('User not found', 404, 'USER_NOT_FOUND');
      }
      
      const emergencyContacts = user.emergency_contacts ? JSON.parse(user.emergency_contacts) : [];
      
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
  
  /**
   * Update emergency contacts
   */
  async updateEmergencyContacts(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { emergency_contacts } = req.body;
      
      // Validate emergency contacts
      if (!Array.isArray(emergency_contacts)) {
        throw new ValidationError('Emergency contacts must be an array');
      }
      
      for (const contact of emergency_contacts) {
        if (!contact.name || !contact.phone || !contact.relationship) {
          throw new ValidationError('Each emergency contact must have name, phone, and relationship');
        }
      }
      
      await db('users')
        .where('id', userId)
        .update({
          emergency_contacts: JSON.stringify(emergency_contacts),
          updated_at: new Date()
        });
      
      // TODO: Clear user cache
      // await redisUtils.cache.del(`user:${userId}`);
      
      logger.info('Emergency contacts updated', {
        userId,
        contactCount: emergency_contacts.length,
        ip: req.ip
      });
      
      res.json({
        success: true,
        message: 'Emergency contacts updated successfully'
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Get user's medical information
   */
  async getMedicalInfo(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      
      const user = await db('users')
        .select('medical_info')
        .where('id', userId)
        .first();
      
      if (!user) {
        throw new AppError('User not found', 404, 'USER_NOT_FOUND');
      }
      
      const medicalInfo = user.medical_info ? JSON.parse(user.medical_info) : {};
      
      res.json({
        success: true,
        data: {
          medical_info: medicalInfo
        }
      });
    } catch (error) {
      next(error);
    }
  }
  
  /**
   * Update medical information
   */
  async updateMedicalInfo(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { medical_info } = req.body;
      
      await db('users')
        .where('id', userId)
        .update({
          medical_info: JSON.stringify(medical_info),
          updated_at: new Date()
        });
      
      // Clear user cache
      // TODO: Clear user cache
      // await redisUtils.cache.del(`user:${userId}`);
      
      logger.info('Medical information updated', {
        userId,
        ip: req.ip
      });
      
      res.json({
        success: true,
        message: 'Medical information updated successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new UserController();