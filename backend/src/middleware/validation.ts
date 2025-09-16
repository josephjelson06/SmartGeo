import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { logger } from '../utils/logger';

// Validation middleware factory
export const validate = (schema: {
  body?: Joi.ObjectSchema;
  params?: Joi.ObjectSchema;
  query?: Joi.ObjectSchema;
  headers?: Joi.ObjectSchema;
}) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const errors: string[] = [];

    // Validate request body
    if (schema.body) {
      const { error } = schema.body.validate(req.body, { abortEarly: false });
      if (error) {
        errors.push(...error.details.map(detail => `Body: ${detail.message}`));
      }
    }

    // Validate request parameters
    if (schema.params) {
      const { error } = schema.params.validate(req.params, { abortEarly: false });
      if (error) {
        errors.push(...error.details.map(detail => `Params: ${detail.message}`));
      }
    }

    // Validate query parameters
    if (schema.query) {
      const { error } = schema.query.validate(req.query, { abortEarly: false });
      if (error) {
        errors.push(...error.details.map(detail => `Query: ${detail.message}`));
      }
    }

    // Validate headers
    if (schema.headers) {
      const { error } = schema.headers.validate(req.headers, { abortEarly: false });
      if (error) {
        errors.push(...error.details.map(detail => `Headers: ${detail.message}`));
      }
    }

    if (errors.length > 0) {
      logger.warn('Validation failed:', { errors, path: req.path, method: req.method });
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
        code: 'VALIDATION_ERROR'
      });
      return;
    }

    next();
  };
};

// Common validation schemas
export const commonSchemas = {
  // ID parameter validation
  id: Joi.object({
    id: Joi.string().uuid().required().messages({
      'string.guid': 'ID must be a valid UUID',
      'any.required': 'ID is required'
    })
  }),

  // Pagination query validation
  pagination: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    sort: Joi.string().valid('asc', 'desc').default('desc'),
    sortBy: Joi.string().default('created_at')
  }),

  // Location validation
  location: Joi.object({
    latitude: Joi.number().min(-90).max(90).required(),
    longitude: Joi.number().min(-180).max(180).required(),
    accuracy: Joi.number().min(0).optional(),
    altitude: Joi.number().optional(),
    heading: Joi.number().min(0).max(360).optional(),
    speed: Joi.number().min(0).optional()
  }),

  // Date range validation
  dateRange: Joi.object({
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().min(Joi.ref('startDate')).optional()
  })
};

// User validation schemas
export const userSchemas = {
  register: {
    body: Joi.object({
      email: Joi.string().email().required().messages({
        'string.email': 'Please provide a valid email address',
        'any.required': 'Email is required'
      }),
      password: Joi.string().min(8).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/).required().messages({
        'string.min': 'Password must be at least 8 characters long',
        'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
        'any.required': 'Password is required'
      }),
      firstName: Joi.string().min(2).max(50).required(),
      lastName: Joi.string().min(2).max(50).required(),
      phoneNumber: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).required().messages({
        'string.pattern.base': 'Please provide a valid phone number'
      }),
      dateOfBirth: Joi.date().max('now').required(),
      nationality: Joi.string().min(2).max(3).required(),
      emergencyContact: Joi.object({
        name: Joi.string().min(2).max(100).required(),
        phoneNumber: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).required(),
        relationship: Joi.string().min(2).max(50).required()
      }).required()
    })
  },

  login: {
    body: Joi.object({
      email: Joi.string().email().required(),
      password: Joi.string().required(),
      rememberMe: Joi.boolean().default(false)
    })
  },

  updateProfile: {
    body: Joi.object({
      firstName: Joi.string().min(2).max(50).optional(),
      lastName: Joi.string().min(2).max(50).optional(),
      phoneNumber: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).optional(),
      emergencyContact: Joi.object({
        name: Joi.string().min(2).max(100).required(),
        phoneNumber: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).required(),
        relationship: Joi.string().min(2).max(50).required()
      }).optional(),
      preferences: Joi.object({
        language: Joi.string().valid('en', 'es', 'fr', 'de', 'it', 'pt', 'zh', 'ja', 'ko', 'ar', 'hi').optional(),
        notifications: Joi.object({
          email: Joi.boolean().default(true),
          sms: Joi.boolean().default(true),
          push: Joi.boolean().default(true)
        }).optional(),
        privacy: Joi.object({
          shareLocation: Joi.boolean().default(true),
          shareProfile: Joi.boolean().default(false)
        }).optional()
      }).optional()
    })
  },

  changePassword: {
    body: Joi.object({
      currentPassword: Joi.string().required(),
      newPassword: Joi.string().min(8).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/).required(),
      confirmPassword: Joi.string().valid(Joi.ref('newPassword')).required().messages({
        'any.only': 'Passwords do not match'
      })
    })
  }
};

// Digital ID validation schemas
export const digitalIdSchemas = {
  verify: {
    body: Joi.object({
      documentType: Joi.string().valid('passport', 'aadhaar', 'driver_license', 'national_id').required(),
      documentNumber: Joi.string().min(5).max(50).required(),
      documentData: Joi.object().required(), // Specific validation based on document type
      biometricData: Joi.object({
        fingerprint: Joi.string().optional(),
        faceImage: Joi.string().optional(),
        voicePrint: Joi.string().optional()
      }).optional()
    })
  },

  update: {
    body: Joi.object({
      documentType: Joi.string().valid('passport', 'aadhaar', 'driver_license', 'national_id').optional(),
      documentNumber: Joi.string().min(5).max(50).optional(),
      expiryDate: Joi.date().greater('now').optional(),
      issuingAuthority: Joi.string().min(2).max(100).optional()
    })
  }
};

// Location tracking validation schemas
export const locationSchemas = {
  updateLocation: {
    body: Joi.object({
      latitude: Joi.number().min(-90).max(90).required(),
      longitude: Joi.number().min(-180).max(180).required(),
      accuracy: Joi.number().min(0).optional(),
      altitude: Joi.number().optional(),
      heading: Joi.number().min(0).max(360).optional(),
      speed: Joi.number().min(0).optional(),
      timestamp: Joi.date().iso().default('now')
    })
  },

  getLocationHistory: {
    query: Joi.object({
      startDate: Joi.date().iso().optional(),
      endDate: Joi.date().iso().min(Joi.ref('startDate')).optional(),
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(100).default(20)
    })
  }
};

// Emergency validation schemas
export const emergencySchemas = {
  create: {
    body: Joi.object({
      type: Joi.string().valid('medical', 'security', 'fire', 'natural_disaster', 'accident', 'other').required(),
      severity: Joi.string().valid('low', 'medium', 'high', 'critical').required(),
      description: Joi.string().min(10).max(1000).required(),
      location: commonSchemas.location.required(),
      contactNumber: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).optional(),
      additionalInfo: Joi.object().optional()
    })
  },

  update: {
    body: Joi.object({
      status: Joi.string().valid('pending', 'acknowledged', 'in_progress', 'resolved', 'cancelled').optional(),
      responderNotes: Joi.string().max(1000).optional(),
      estimatedArrival: Joi.date().greater('now').optional(),
      resolution: Joi.string().max(1000).optional()
    })
  },

  search: {
    query: Joi.object({
      type: Joi.string().valid('medical', 'security', 'fire', 'natural_disaster', 'accident', 'other').optional(),
      status: Joi.string().valid('pending', 'acknowledged', 'in_progress', 'resolved', 'cancelled').optional(),
      severity: Joi.string().valid('low', 'medium', 'high', 'critical').optional(),
      startDate: Joi.date().iso().optional(),
      endDate: Joi.date().iso().min(Joi.ref('startDate')).optional(),
      latitude: Joi.number().min(-90).max(90).optional(),
      longitude: Joi.number().min(-180).max(180).optional(),
      radius: Joi.number().min(0).max(50000).default(5000), // 5km default radius
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(100).default(20)
    })
  }
};

// Geofence validation schemas
export const geofenceSchemas = {
  create: {
    body: Joi.object({
      name: Joi.string().min(2).max(100).required(),
      description: Joi.string().max(500).optional(),
      type: Joi.string().valid('safe_zone', 'restricted_area', 'tourist_attraction', 'emergency_zone', 'custom').required(),
      geometry: Joi.object({
        type: Joi.string().valid('Point', 'Polygon', 'Circle').required(),
        coordinates: Joi.array().items(Joi.number()).required(),
        radius: Joi.number().min(0).when('type', { is: 'Circle', then: Joi.required() })
      }).required(),
      isActive: Joi.boolean().default(true),
      alertSettings: Joi.object({
        onEntry: Joi.boolean().default(false),
        onExit: Joi.boolean().default(false),
        message: Joi.string().max(200).optional()
      }).optional()
    })
  },

  update: {
    body: Joi.object({
      name: Joi.string().min(2).max(100).optional(),
      description: Joi.string().max(500).optional(),
      isActive: Joi.boolean().optional(),
      alertSettings: Joi.object({
        onEntry: Joi.boolean().optional(),
        onExit: Joi.boolean().optional(),
        message: Joi.string().max(200).optional()
      }).optional()
    })
  }
};

// Analytics validation schemas
export const analyticsSchemas = {
  query: {
    query: Joi.object({
      metric: Joi.string().valid('user_activity', 'emergency_response', 'location_patterns', 'safety_incidents').required(),
      timeframe: Joi.string().valid('1h', '24h', '7d', '30d', '90d', '1y').default('24h'),
      startDate: Joi.date().iso().optional(),
      endDate: Joi.date().iso().min(Joi.ref('startDate')).optional(),
      groupBy: Joi.string().valid('hour', 'day', 'week', 'month').optional(),
      filters: Joi.object().optional()
    })
  }
};

// File upload validation schemas
export const fileSchemas = {
  upload: {
    body: Joi.object({
      category: Joi.string().valid('profile_image', 'document', 'emergency_media', 'report_attachment').required(),
      description: Joi.string().max(200).optional()
    })
  }
};

// Notification validation schemas
export const notificationSchemas = {
  send: {
    body: Joi.object({
      recipients: Joi.array().items(Joi.string().uuid()).min(1).required(),
      type: Joi.string().valid('emergency', 'alert', 'info', 'warning').required(),
      title: Joi.string().min(1).max(100).required(),
      message: Joi.string().min(1).max(500).required(),
      priority: Joi.string().valid('low', 'normal', 'high', 'urgent').default('normal'),
      channels: Joi.array().items(Joi.string().valid('push', 'email', 'sms')).min(1).required(),
      scheduledFor: Joi.date().greater('now').optional(),
      expiresAt: Joi.date().greater('now').optional()
    })
  },

  markAsRead: {
    body: Joi.object({
      notificationIds: Joi.array().items(Joi.string().uuid()).min(1).required()
    })
  }
};

// Admin validation schemas
export const adminSchemas = {
  createUser: {
    body: Joi.object({
      email: Joi.string().email().required(),
      password: Joi.string().min(8).required(),
      firstName: Joi.string().min(2).max(50).required(),
      lastName: Joi.string().min(2).max(50).required(),
      role: Joi.string().valid('tourist', 'admin', 'police', 'medical', 'fire_department').required(),
      permissions: Joi.array().items(Joi.string()).optional(),
      isActive: Joi.boolean().default(true)
    })
  },

  updateUser: {
    body: Joi.object({
      firstName: Joi.string().min(2).max(50).optional(),
      lastName: Joi.string().min(2).max(50).optional(),
      role: Joi.string().valid('tourist', 'admin', 'police', 'medical', 'fire_department').optional(),
      permissions: Joi.array().items(Joi.string()).optional(),
      isActive: Joi.boolean().optional()
    })
  },

  systemSettings: {
    body: Joi.object({
      maintenanceMode: Joi.boolean().optional(),
      emergencyMode: Joi.boolean().optional(),
      maxConcurrentUsers: Joi.number().integer().min(1).optional(),
      locationUpdateInterval: Joi.number().integer().min(5).max(300).optional(), // 5 seconds to 5 minutes
      emergencyResponseTime: Joi.number().integer().min(60).max(3600).optional(), // 1 minute to 1 hour
      dataRetentionDays: Joi.number().integer().min(30).max(2555).optional() // 30 days to 7 years
    })
  }
};

export default validate;