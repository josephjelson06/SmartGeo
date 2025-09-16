import { Router } from 'express';
import { validate } from '../middleware/validation';
import { authMiddleware } from '../middleware/auth';
import { GeofenceController } from '../controllers/geofenceController';
import { generalRateLimit } from '../middleware/security';
import Joi from 'joi';

const router = Router();

// All routes require authentication
router.use(authMiddleware);



/**
 * @route   POST /api/geofence
 * @desc    Create a new geofence
 * @access  Private
 */
router.post(
  '/',
  generalRateLimit,
  validate({
    body: Joi.object({
      name: Joi.string().min(2).max(100).required(),
      description: Joi.string().max(500).optional(),
      type: Joi.string().valid('safe_zone', 'restricted_zone', 'alert_zone', 'custom').required(),
      geometry: Joi.object({
        type: Joi.string().valid('circle', 'polygon').required(),
        coordinates: Joi.when('type', {
          is: 'circle',
          then: Joi.object({
            center: Joi.object({
              latitude: Joi.number().min(-90).max(90).required(),
              longitude: Joi.number().min(-180).max(180).required()
            }).required(),
            radius: Joi.number().min(10).max(50000).required() // meters
          }).required(),
          otherwise: Joi.object({
            points: Joi.array().items(
              Joi.object({
                latitude: Joi.number().min(-90).max(90).required(),
                longitude: Joi.number().min(-180).max(180).required()
              })
            ).min(3).max(100).required()
          }).required()
        })
      }).required(),
      alert_settings: Joi.object({
        entry_alert: Joi.boolean().default(false),
        exit_alert: Joi.boolean().default(false),
        notify_emergency_contacts: Joi.boolean().default(false),
        custom_message: Joi.string().max(200).optional()
      }).optional(),
      active: Joi.boolean().default(true),
      schedule: Joi.object({
        enabled: Joi.boolean().default(false),
        start_time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
        end_time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
        days: Joi.array().items(
          Joi.string().valid('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
        ).optional()
      }).optional()
    })
  }),
  GeofenceController.createGeofence
);

/**
 * @route   GET /api/geofence
 * @desc    Get user's geofences
 * @access  Private
 */
router.get(
  '/',
  generalRateLimit,
  validate({
    query: Joi.object({
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(50).default(20),
      type: Joi.string().valid('safe_zone', 'restricted_zone', 'alert_zone', 'custom').optional(),
      active: Joi.boolean().optional()
    })
  }),
  GeofenceController.getGeofences
);

/**
 * @route   GET /api/geofence/:geofenceId
 * @desc    Get specific geofence
 * @access  Private
 */
router.get(
  '/:geofenceId',
  generalRateLimit,
  validate({
    params: Joi.object({
      geofenceId: Joi.string().uuid().required()
    })
  }),
  GeofenceController.getGeofence
);

/**
 * @route   PUT /api/geofence/:geofenceId
 * @desc    Update geofence
 * @access  Private
 */
router.put(
  '/:geofenceId',
  generalRateLimit,
  validate({
    params: Joi.object({
      geofenceId: Joi.string().uuid().required()
    }),
    body: Joi.object({
      name: Joi.string().min(2).max(100).optional(),
      description: Joi.string().max(500).optional(),
      type: Joi.string().valid('safe_zone', 'restricted_zone', 'alert_zone', 'custom').optional(),
      geometry: Joi.object({
        type: Joi.string().valid('circle', 'polygon').required(),
        coordinates: Joi.when('type', {
          is: 'circle',
          then: Joi.object({
            center: Joi.object({
              latitude: Joi.number().min(-90).max(90).required(),
              longitude: Joi.number().min(-180).max(180).required()
            }).required(),
            radius: Joi.number().min(10).max(50000).required()
          }).required(),
          otherwise: Joi.object({
            points: Joi.array().items(
              Joi.object({
                latitude: Joi.number().min(-90).max(90).required(),
                longitude: Joi.number().min(-180).max(180).required()
              })
            ).min(3).max(100).required()
          }).required()
        })
      }).optional(),
      alert_settings: Joi.object({
        entry_alert: Joi.boolean().optional(),
        exit_alert: Joi.boolean().optional(),
        notify_emergency_contacts: Joi.boolean().optional(),
        custom_message: Joi.string().max(200).optional()
      }).optional(),
      active: Joi.boolean().optional(),
      schedule: Joi.object({
        enabled: Joi.boolean().optional(),
        start_time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
        end_time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
        days: Joi.array().items(
          Joi.string().valid('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
        ).optional()
      }).optional()
    })
  }),
  GeofenceController.updateGeofence
);

/**
 * @route   DELETE /api/geofence/:geofenceId
 * @desc    Delete geofence
 * @access  Private
 */
router.delete(
  '/:geofenceId',
  generalRateLimit,
  validate({
    params: Joi.object({
      geofenceId: Joi.string().uuid().required()
    })
  }),
  GeofenceController.deleteGeofence
);

/**
 * @route   GET /api/geofence/violations
 * @desc    Get geofence violations
 * @access  Private
 */
router.get(
  '/violations',
  generalRateLimit,
  validate({
    query: Joi.object({
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(50).default(20),
      geofence_id: Joi.string().uuid().optional(),
      violation_type: Joi.string().valid('entry', 'exit').optional(),
      start_date: Joi.date().iso().optional(),
      end_date: Joi.date().iso().min(Joi.ref('start_date')).optional()
    })
  }),
  GeofenceController.getViolations
);

/**
 * @route   POST /api/geofence/check-point
 * @desc    Check if a point is inside any geofence
 * @access  Private
 */
router.post(
  '/check-point',
  generalRateLimit,
  validate({
    body: Joi.object({
      latitude: Joi.number().min(-90).max(90).required(),
      longitude: Joi.number().min(-180).max(180).required()
    })
  }),
  GeofenceController.checkPointInGeofence
);

/**
 * @route   GET /api/geofence/health
 * @desc    Geofence service health check
 * @access  Private
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    service: 'Geofencing Service',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

export default router;