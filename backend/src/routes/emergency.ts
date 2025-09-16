import { Router } from 'express';
import { validate } from '../middleware/validation';
import { authMiddleware } from '../middleware/auth';
import { generalRateLimit, emergencyRateLimit } from '../middleware/security';
import { EmergencyController } from '../controllers/emergencyController';
import Joi from 'joi';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

/**
 * @swagger
 * /api/emergency/alert:
 *   post:
 *     tags:
 *       - Emergency
 *     summary: Create emergency alert
 *     description: Create a new emergency alert with location and severity information
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - type
 *               - severity
 *               - latitude
 *               - longitude
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [panic_button, medical_emergency, accident, crime, natural_disaster, fire, other]
 *                 description: Type of emergency
 *                 example: medical_emergency
 *               severity:
 *                 type: string
 *                 enum: [low, medium, high, critical]
 *                 description: Emergency severity level
 *                 example: high
 *               description:
 *                 type: string
 *                 maxLength: 1000
 *                 description: Detailed description of the emergency
 *                 example: Tourist fell and injured leg, needs medical assistance
 *               latitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *                 description: Emergency location latitude
 *                 example: 40.7128
 *               longitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *                 description: Emergency location longitude
 *                 example: -74.0060
 *               address:
 *                 type: string
 *                 maxLength: 500
 *                 description: Human-readable address
 *                 example: Times Square, New York, NY
 *               contact_emergency_services:
 *                 type: boolean
 *                 default: true
 *                 description: Whether to contact emergency services
 *               notify_emergency_contacts:
 *                 type: boolean
 *                 default: true
 *                 description: Whether to notify emergency contacts
 *               additional_info:
 *                 type: object
 *                 description: Additional medical and emergency information
 *                 properties:
 *                   medical_conditions:
 *                     type: array
 *                     items:
 *                       type: string
 *                     description: Known medical conditions
 *                     example: [diabetes, hypertension]
 *                   medications:
 *                     type: array
 *                     items:
 *                       type: string
 *                     description: Current medications
 *                     example: [insulin, lisinopril]
 *                   allergies:
 *                     type: array
 *                     items:
 *                       type: string
 *                     description: Known allergies
 *                     example: [penicillin, shellfish]
 *                   special_needs:
 *                     type: string
 *                     maxLength: 500
 *                     description: Special needs or requirements
 *                     example: Wheelchair accessible transport needed
 *     responses:
 *       201:
 *         description: Emergency alert created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Emergency alert created successfully
 *                 data:
 *                   $ref: '#/components/schemas/EmergencyAlert'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       429:
 *         description: Too many emergency alerts
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */
router.post(
  '/alert',
  emergencyRateLimit,
  validate({
    body: Joi.object({
      type: Joi.string().valid(
        'panic_button',
        'medical_emergency',
        'accident',
        'crime',
        'natural_disaster',
        'fire',
        'other'
      ).required(),
      severity: Joi.string().valid('low', 'medium', 'high', 'critical').required(),
      description: Joi.string().max(1000).optional(),
      latitude: Joi.number().min(-90).max(90).required(),
      longitude: Joi.number().min(-180).max(180).required(),
      address: Joi.string().max(500).optional(),
      contact_emergency_services: Joi.boolean().default(true),
      notify_emergency_contacts: Joi.boolean().default(true),
      additional_info: Joi.object({
        medical_conditions: Joi.array().items(Joi.string()).optional(),
        medications: Joi.array().items(Joi.string()).optional(),
        allergies: Joi.array().items(Joi.string()).optional(),
        special_needs: Joi.string().max(500).optional()
      }).optional()
    })
  }),
  EmergencyController.createEmergencyAlert
);

/**
 * @route   GET /api/emergency/alerts
 * @desc    Get user's emergency alerts
 * @access  Private
 */
router.get(
  '/alerts',
  generalRateLimit,
  validate({
    query: Joi.object({
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(50).default(20),
      status: Joi.string().valid('active', 'resolved', 'cancelled').optional(),
      type: Joi.string().valid(
        'panic_button',
        'medical_emergency',
        'accident',
        'crime',
        'natural_disaster',
        'fire',
        'other'
      ).optional(),
      start_date: Joi.date().iso().optional(),
      end_date: Joi.date().iso().min(Joi.ref('start_date')).optional()
    })
  }),
  EmergencyController.getEmergencyAlerts
);

/**
 * @route   PATCH /api/emergency/alerts/:alertId/status
 * @desc    Update emergency alert status
 * @access  Private
 */
router.patch(
  '/alerts/:alertId/status',
  generalRateLimit,
  validate({
    params: Joi.object({
      alertId: Joi.string().uuid().required()
    }),
    body: Joi.object({
      status: Joi.string().valid('active', 'resolved', 'cancelled').required(),
      resolution_notes: Joi.string().max(1000).optional()
    })
  }),
  EmergencyController.updateEmergencyAlert
);

/**
 * @route   POST /api/emergency/panic
 * @desc    Panic button - immediate emergency alert
 * @access  Private
 */
router.post(
  '/panic',
  validate({
    body: Joi.object({
      latitude: Joi.number().min(-90).max(90).required(),
      longitude: Joi.number().min(-180).max(180).required(),
      message: Joi.string().max(500).optional()
    })
  }),
  EmergencyController.panicButton
);

/**
 * @route   GET /api/emergency/contacts
 * @desc    Get emergency contacts for quick access
 * @access  Private
 */
router.get(
  '/contacts',
  generalRateLimit,
  EmergencyController.getEmergencyContacts
);

/**
 * @route   GET /api/emergency/health
 * @desc    Emergency service health check
 * @access  Private
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    service: 'Emergency Services',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

export default router;