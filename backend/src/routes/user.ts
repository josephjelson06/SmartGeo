import { Router } from 'express';
import userController from '../controllers/userController';
import { validate, userSchemas } from '../middleware/validation';
import { authMiddleware } from '../middleware/auth';
import { generalRateLimit, uploadRateLimit } from '../middleware/security';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// Configure multer for profile picture uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(process.cwd(), 'uploads', 'profiles');
    // Ensure directory exists
    const fs = require('fs');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const fileFilter = (req: any, file: any, cb: any) => {
  // Accept only image files
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 1
  }
});

// All routes require authentication
router.use(authMiddleware);

/**
 * @route   GET /api/user/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get(
  '/profile',
  generalRateLimit,
  userController.getProfile
);

/**
 * @route   PUT /api/user/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put(
  '/profile',
  generalRateLimit,
  validate(userSchemas.updateProfile),
  userController.updateProfile
);

/**
 * @route   PATCH /api/user/preferences
 * @desc    Update user preferences
 * @access  Private
 */
router.patch(
  '/preferences',
  generalRateLimit,
  validate({
    body: require('joi').object({
      preferences: require('joi').object({
        language: require('joi').string().valid('en', 'es', 'fr', 'de', 'it', 'pt', 'zh', 'ja', 'ko', 'ar', 'hi').optional(),
        timezone: require('joi').string().optional(),
        notifications: require('joi').object({
          email: require('joi').boolean().optional(),
          sms: require('joi').boolean().optional(),
          push: require('joi').boolean().optional(),
          emergency_alerts: require('joi').boolean().optional(),
          location_updates: require('joi').boolean().optional(),
          marketing: require('joi').boolean().optional()
        }).optional(),
        privacy: require('joi').object({
          location_sharing: require('joi').string().valid('public', 'contacts', 'private').optional(),
          profile_visibility: require('joi').string().valid('public', 'contacts', 'private').optional(),
          emergency_contact_access: require('joi').boolean().optional()
        }).optional(),
        safety: require('joi').object({
          auto_emergency_detection: require('joi').boolean().optional(),
          location_tracking_frequency: require('joi').number().integer().min(30).max(3600).optional(), // seconds
          geofence_alerts: require('joi').boolean().optional(),
          panic_button_enabled: require('joi').boolean().optional()
        }).optional(),
        accessibility: require('joi').object({
          high_contrast: require('joi').boolean().optional(),
          large_text: require('joi').boolean().optional(),
          voice_commands: require('joi').boolean().optional(),
          screen_reader: require('joi').boolean().optional()
        }).optional()
      }).required()
    })
  }),
  userController.updatePreferences
);

/**
 * @route   POST /api/user/profile-picture
 * @desc    Upload profile picture
 * @access  Private
 */
router.post(
  '/profile-picture',
  uploadRateLimit,
  upload.single('profile_picture'),
  userController.uploadProfilePicture
);

/**
 * @route   DELETE /api/user/account
 * @desc    Delete user account
 * @access  Private
 */
router.delete(
  '/account',
  validate({
    body: require('joi').object({
      password: require('joi').string().required(),
      confirmation: require('joi').string().valid('DELETE_MY_ACCOUNT').required()
    })
  }),
  userController.deleteAccount
);

// Notification routes

/**
 * @route   GET /api/user/notifications
 * @desc    Get user notifications
 * @access  Private
 */
router.get(
  '/notifications',
  generalRateLimit,
  validate({
    query: require('joi').object({
      page: require('joi').number().integer().min(1).default(1),
      limit: require('joi').number().integer().min(1).max(50).default(20),
      type: require('joi').string().valid(
        'emergency_alert',
        'geofence_violation',
        'location_update',
        'system_notification',
        'security_alert',
        'marketing'
      ).optional(),
      unread_only: require('joi').boolean().optional()
    })
  }),
  userController.getNotifications
);

/**
 * @route   PATCH /api/user/notifications/:notificationId/read
 * @desc    Mark notification as read
 * @access  Private
 */
router.patch(
  '/notifications/:notificationId/read',
  generalRateLimit,
  validate({
    params: require('joi').object({
      notificationId: require('joi').string().uuid().required()
    })
  }),
  userController.markNotificationRead
);

/**
 * @route   PATCH /api/user/notifications/read-all
 * @desc    Mark all notifications as read
 * @access  Private
 */
router.patch(
  '/notifications/read-all',
  generalRateLimit,
  userController.markAllNotificationsRead
);

// Emergency contacts routes

/**
 * @route   GET /api/user/emergency-contacts
 * @desc    Get user's emergency contacts
 * @access  Private
 */
router.get(
  '/emergency-contacts',
  generalRateLimit,
  userController.getEmergencyContacts
);

/**
 * @route   PUT /api/user/emergency-contacts
 * @desc    Update emergency contacts
 * @access  Private
 */
router.put(
  '/emergency-contacts',
  generalRateLimit,
  validate({
    body: require('joi').object({
      emergency_contacts: require('joi').array().items(
        require('joi').object({
          name: require('joi').string().min(2).max(100).required(),
          phone: require('joi').string().pattern(/^\+?[1-9]\d{1,14}$/).required().messages({
            'string.pattern.base': 'Phone number must be in valid international format'
          }),
          relationship: require('joi').string().valid(
            'spouse',
            'parent',
            'child',
            'sibling',
            'friend',
            'colleague',
            'doctor',
            'other'
          ).required(),
          email: require('joi').string().email().optional(),
          is_primary: require('joi').boolean().default(false),
          notes: require('joi').string().max(500).optional()
        })
      ).max(10).required()
    })
  }),
  userController.updateEmergencyContacts
);

// Medical information routes

/**
 * @route   GET /api/user/medical-info
 * @desc    Get user's medical information
 * @access  Private
 */
router.get(
  '/medical-info',
  generalRateLimit,
  userController.getMedicalInfo
);

/**
 * @route   PUT /api/user/medical-info
 * @desc    Update medical information
 * @access  Private
 */
router.put(
  '/medical-info',
  generalRateLimit,
  validate({
    body: require('joi').object({
      medical_info: require('joi').object({
        blood_type: require('joi').string().valid(
          'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'
        ).optional(),
        allergies: require('joi').array().items(
          require('joi').string().max(100)
        ).max(20).optional(),
        medications: require('joi').array().items(
          require('joi').object({
            name: require('joi').string().max(100).required(),
            dosage: require('joi').string().max(50).optional(),
            frequency: require('joi').string().max(50).optional(),
            notes: require('joi').string().max(200).optional()
          })
        ).max(20).optional(),
        medical_conditions: require('joi').array().items(
          require('joi').string().max(100)
        ).max(20).optional(),
        emergency_medical_info: require('joi').string().max(1000).optional(),
        insurance_info: require('joi').object({
          provider: require('joi').string().max(100).optional(),
          policy_number: require('joi').string().max(50).optional(),
          group_number: require('joi').string().max(50).optional()
        }).optional(),
        doctor_contact: require('joi').object({
          name: require('joi').string().max(100).optional(),
          phone: require('joi').string().pattern(/^\+?[1-9]\d{1,14}$/).optional(),
          hospital: require('joi').string().max(100).optional()
        }).optional(),
        organ_donor: require('joi').boolean().optional(),
        medical_alert_bracelet: require('joi').boolean().optional(),
        special_needs: require('joi').string().max(500).optional()
      }).required()
    })
  }),
  userController.updateMedicalInfo
);

// Account security and activity routes

/**
 * @route   GET /api/user/activity
 * @desc    Get user activity log
 * @access  Private
 */
router.get(
  '/activity',
  generalRateLimit,
  validate({
    query: require('joi').object({
      page: require('joi').number().integer().min(1).default(1),
      limit: require('joi').number().integer().min(1).max(50).default(20),
      type: require('joi').string().valid(
        'login',
        'logout',
        'profile_update',
        'password_change',
        'location_update',
        'emergency_alert',
        'geofence_violation'
      ).optional(),
      start_date: require('joi').date().iso().optional(),
      end_date: require('joi').date().iso().min(require('joi').ref('start_date')).optional()
    })
  }),
  async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const { page = 1, limit = 20, type, start_date, end_date } = req.query;
      
      // This would typically query an activity log table
      // For now, return empty results
      res.json({
        success: true,
        data: {
          activities: [],
          pagination: {
            page: Number(page),
            limit: Number(limit),
            total: 0,
            pages: 0
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   GET /api/user/export-data
 * @desc    Export user data (GDPR compliance)
 * @access  Private
 */
router.get(
  '/export-data',
  validate({
    query: require('joi').object({
      format: require('joi').string().valid('json', 'csv').default('json')
    })
  }),
  async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const { format = 'json' } = req.query;
      
      // Get all user data
      const [user, locationHistory, emergencyAlerts, notifications] = await Promise.all([
        require('../config/database').db('users')
          .select('*')
          .where('id', userId)
          .first(),
        require('../config/database').db('location_history')
          .select('*')
          .where('user_id', userId)
          .orderBy('created_at', 'desc'),
        require('../config/database').db('emergency_alerts')
          .select('*')
          .where('user_id', userId)
          .orderBy('created_at', 'desc'),
        require('../config/database').db('notifications')
          .select('*')
          .where('user_id', userId)
          .orderBy('created_at', 'desc')
      ]);
      
      const exportData = {
        user: {
          ...user,
          password: undefined // Never export password
        },
        location_history: locationHistory,
        emergency_alerts: emergencyAlerts,
        notifications: notifications,
        exported_at: new Date().toISOString()
      };
      
      if (format === 'json') {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="user-data-${userId}.json"`);
        res.json(exportData);
      } else {
        // CSV format would require additional processing
        res.status(501).json({
          success: false,
          message: 'CSV export not yet implemented'
        });
      }
    } catch (error) {
      next(error);
    }
  }
);

// Health check for user service
/**
 * @route   GET /api/user/health
 * @desc    User service health check
 * @access  Private
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    service: 'User Management Service',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

export default router;