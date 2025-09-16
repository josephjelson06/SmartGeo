import { Router } from 'express';
import { validate } from '../middleware/validation';
import { authMiddleware } from '../middleware/auth';
import { generalRateLimit, locationRateLimit } from '../middleware/security';
import { LocationController } from '../controllers/locationController';
import Joi from 'joi';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

/**
 * @route   POST /api/location/update
 * @desc    Update user's current location
 * @access  Private
 */
router.post(
  '/update',
  locationRateLimit,
  validate({
    body: Joi.object({
      latitude: Joi.number().min(-90).max(90).required(),
      longitude: Joi.number().min(-180).max(180).required(),
      accuracy: Joi.number().min(0).optional(),
      altitude: Joi.number().optional(),
      heading: Joi.number().min(0).max(360).optional(),
      speed: Joi.number().min(0).optional(),
      timestamp: Joi.date().iso().optional()
    })
  }),
  LocationController.updateLocation
);

/**
 * @route   GET /api/location/history
 * @desc    Get user's location history
 * @access  Private
 */
router.get(
  '/history',
  generalRateLimit,
  validate({
    query: Joi.object({
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(100).default(20),
      start_date: Joi.date().iso().optional(),
      end_date: Joi.date().iso().min(Joi.ref('start_date')).optional()
    })
  }),
  LocationController.getLocationHistory
);

/**
 * @route   GET /api/location/current
 * @desc    Get user's current location
 * @access  Private
 */
router.get(
  '/current',
  generalRateLimit,
  LocationController.getCurrentLocation
);

/**
 * @route   DELETE /api/location/history
 * @desc    Delete location history
 * @access  Private
 */
router.delete(
  '/history',
  validate({
    body: Joi.object({
      before_date: Joi.date().iso().optional(),
      confirm: Joi.string().valid('DELETE_LOCATION_HISTORY').required()
    })
  }),
  LocationController.deleteLocationHistory
);

/**
 * @route   GET /api/location/health
 * @desc    Location service health check
 * @access  Private
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    service: 'Location Tracking Service',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

export default router;