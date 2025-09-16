import { Router } from 'express';
import { validate } from '../middleware/validation';
import { authMiddleware } from '../middleware/auth';
import { generalRateLimit } from '../middleware/security';
import { EFirController } from '../controllers/efirController';
import Joi from 'joi';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// Validation schemas
const createEFirSchema = Joi.object({
  incident_type: Joi.string().valid(
    'theft', 'burglary', 'robbery', 'assault', 'fraud', 'cybercrime',
    'domestic_violence', 'harassment', 'vandalism', 'missing_person',
    'accident', 'cheating', 'forgery', 'extortion', 'other'
  ).required(),
  incident_date: Joi.date().max('now').required(),
  incident_time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).required(),
  incident_location: Joi.string().max(500).required(),
  incident_description: Joi.string().max(2000).required(),
  
  // Complainant details
  complainant_name: Joi.string().max(100).required(),
  complainant_father_name: Joi.string().max(100).required(),
  complainant_age: Joi.number().integer().min(1).max(150).required(),
  complainant_gender: Joi.string().valid('male', 'female', 'other').required(),
  complainant_address: Joi.string().max(500).required(),
  complainant_phone: Joi.string().pattern(/^[6-9]\d{9}$/).required(),
  complainant_email: Joi.string().email().optional(),
  complainant_occupation: Joi.string().max(100).optional(),
  complainant_relation_to_accused: Joi.string().max(100).optional(),
  
  // Accused details (optional)
  accused_name: Joi.string().max(100).optional(),
  accused_father_name: Joi.string().max(100).optional(),
  accused_age: Joi.number().integer().min(1).max(150).optional(),
  accused_gender: Joi.string().valid('male', 'female', 'other').optional(),
  accused_address: Joi.string().max(500).optional(),
  accused_phone: Joi.string().pattern(/^[6-9]\d{9}$/).optional(),
  accused_description: Joi.string().max(500).optional(),
  
  // Witness details (optional)
  witness_name: Joi.string().max(100).optional(),
  witness_phone: Joi.string().pattern(/^[6-9]\d{9}$/).optional(),
  witness_address: Joi.string().max(500).optional(),
  
  // Evidence and additional info
  evidence_description: Joi.string().max(1000).optional(),
  property_stolen_description: Joi.string().max(1000).optional(),
  estimated_loss_amount: Joi.number().min(0).optional(),
  
  // Police jurisdiction
  police_station: Joi.string().max(100).required(),
  district: Joi.string().max(100).required(),
  state: Joi.string().max(100).required(),
  
  // Priority and additional info
  priority: Joi.string().valid('low', 'medium', 'high', 'urgent').default('medium'),
  additional_info: Joi.string().max(1000).optional(),
  
  // Location coordinates (optional)
  latitude: Joi.number().min(-90).max(90).optional(),
  longitude: Joi.number().min(-180).max(180).optional()
});

const updateEFirSchema = Joi.object({
  incident_type: Joi.string().valid(
    'theft', 'burglary', 'robbery', 'assault', 'fraud', 'cybercrime',
    'domestic_violence', 'harassment', 'vandalism', 'missing_person',
    'accident', 'cheating', 'forgery', 'extortion', 'other'
  ).optional(),
  incident_date: Joi.date().max('now').optional(),
  incident_time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  incident_location: Joi.string().max(500).optional(),
  incident_description: Joi.string().max(2000).optional(),
  
  // Complainant details
  complainant_name: Joi.string().max(100).optional(),
  complainant_father_name: Joi.string().max(100).optional(),
  complainant_age: Joi.number().integer().min(1).max(150).optional(),
  complainant_gender: Joi.string().valid('male', 'female', 'other').optional(),
  complainant_address: Joi.string().max(500).optional(),
  complainant_phone: Joi.string().pattern(/^[6-9]\d{9}$/).optional(),
  complainant_email: Joi.string().email().optional(),
  complainant_occupation: Joi.string().max(100).optional(),
  complainant_relation_to_accused: Joi.string().max(100).optional(),
  
  // Accused details
  accused_name: Joi.string().max(100).optional(),
  accused_father_name: Joi.string().max(100).optional(),
  accused_age: Joi.number().integer().min(1).max(150).optional(),
  accused_gender: Joi.string().valid('male', 'female', 'other').optional(),
  accused_address: Joi.string().max(500).optional(),
  accused_phone: Joi.string().pattern(/^[6-9]\d{9}$/).optional(),
  accused_description: Joi.string().max(500).optional(),
  
  // Witness details
  witness_name: Joi.string().max(100).optional(),
  witness_phone: Joi.string().pattern(/^[6-9]\d{9}$/).optional(),
  witness_address: Joi.string().max(500).optional(),
  
  // Evidence and additional info
  evidence_description: Joi.string().max(1000).optional(),
  property_stolen_description: Joi.string().max(1000).optional(),
  estimated_loss_amount: Joi.number().min(0).optional(),
  
  // Police jurisdiction
  police_station: Joi.string().max(100).optional(),
  district: Joi.string().max(100).optional(),
  state: Joi.string().max(100).optional(),
  
  // Priority and additional info
  priority: Joi.string().valid('low', 'medium', 'high', 'urgent').optional(),
  additional_info: Joi.string().max(1000).optional(),
  
  // Location coordinates
  latitude: Joi.number().min(-90).max(90).optional(),
  longitude: Joi.number().min(-180).max(180).optional()
});

const updateStatusSchema = Joi.object({
  status: Joi.string().valid(
    'draft', 'submitted', 'under_review', 'investigating', 'closed', 'rejected'
  ).required(),
  remarks: Joi.string().max(500).optional()
});

/**
 * @swagger
 * /api/efir:
 *   post:
 *     tags:
 *       - e-FIR
 *     summary: Create new e-FIR
 *     description: Create a new electronic First Information Report
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateEFir'
 *     responses:
 *       201:
 *         description: e-FIR created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post('/', generalRateLimit, validate({ body: createEFirSchema }), EFirController.createEFir);

/**
 * @swagger
 * /api/efir/my:
 *   get:
 *     tags:
 *       - e-FIR
 *     summary: Get user's e-FIRs
 *     description: Get all e-FIRs created by the authenticated user
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [draft, submitted, under_review, investigating, closed, rejected]
 *         description: Filter by status
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *           enum: [low, medium, high, urgent]
 *         description: Filter by priority
 *     responses:
 *       200:
 *         description: User's e-FIRs retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/my', generalRateLimit, EFirController.getUserEFirs);

/**
 * @swagger
 * /api/efir/all:
 *   get:
 *     tags:
 *       - e-FIR
 *     summary: Get all e-FIRs (Admin/Police only)
 *     description: Get all e-FIRs with filtering options - requires admin or police role
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [draft, submitted, under_review, investigating, closed, rejected]
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *           enum: [low, medium, high, urgent]
 *       - in: query
 *         name: police_station
 *         schema:
 *           type: string
 *       - in: query
 *         name: district
 *         schema:
 *           type: string
 *       - in: query
 *         name: state
 *         schema:
 *           type: string
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search in FIR number, complainant name, or description
 *     responses:
 *       200:
 *         description: e-FIRs retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 */
router.get('/all', generalRateLimit, EFirController.getAllEFirs);

/**
 * @swagger
 * /api/efir/statistics:
 *   get:
 *     tags:
 *       - e-FIR
 *     summary: Get e-FIR statistics (Admin/Police only)
 *     description: Get statistical data about e-FIRs - requires admin or police role
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: police_station
 *         schema:
 *           type: string
 *       - in: query
 *         name: district
 *         schema:
 *           type: string
 *       - in: query
 *         name: state
 *         schema:
 *           type: string
 *       - in: query
 *         name: date_from
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: date_to
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 */
router.get('/statistics', generalRateLimit, EFirController.getEFirStatistics);

/**
 * @swagger
 * /api/efir/{id}:
 *   get:
 *     tags:
 *       - e-FIR
 *     summary: Get e-FIR by ID
 *     description: Get a specific e-FIR by its ID
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: e-FIR ID
 *     responses:
 *       200:
 *         description: e-FIR retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: e-FIR not found
 */
router.get('/:id', generalRateLimit, EFirController.getEFirById);

/**
 * @swagger
 * /api/efir/{id}:
 *   put:
 *     tags:
 *       - e-FIR
 *     summary: Update e-FIR
 *     description: Update an existing e-FIR (only draft e-FIRs can be updated by users)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: e-FIR ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateEFir'
 *     responses:
 *       200:
 *         description: e-FIR updated successfully
 *       400:
 *         description: Validation error or cannot update submitted e-FIR
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: e-FIR not found
 */
router.put('/:id', generalRateLimit, validate({ body: updateEFirSchema }), EFirController.updateEFir);

/**
 * @swagger
 * /api/efir/{id}:
 *   delete:
 *     tags:
 *       - e-FIR
 *     summary: Delete e-FIR
 *     description: Delete an e-FIR (only draft e-FIRs can be deleted)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: e-FIR ID
 *     responses:
 *       200:
 *         description: e-FIR deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: e-FIR not found or cannot be deleted
 */
router.delete('/:id', generalRateLimit, EFirController.deleteEFir);

/**
 * @swagger
 * /api/efir/{id}/submit:
 *   post:
 *     tags:
 *       - e-FIR
 *     summary: Submit e-FIR
 *     description: Submit a draft e-FIR for processing
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: e-FIR ID
 *     responses:
 *       200:
 *         description: e-FIR submitted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: e-FIR not found or cannot be submitted
 */
router.post('/:id/submit', generalRateLimit, EFirController.submitEFir);

/**
 * @swagger
 * /api/efir/{id}/status:
 *   put:
 *     tags:
 *       - e-FIR
 *     summary: Update e-FIR status (Admin/Police only)
 *     description: Update the status of an e-FIR - requires admin or police role
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: e-FIR ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [submitted, under_review, investigating, closed, rejected]
 *               remarks:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: e-FIR status updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: e-FIR not found
 */
router.put('/:id/status', generalRateLimit, validate({ body: updateStatusSchema }), EFirController.updateEFirStatus);

/**
 * @swagger
 * /api/efir/fir/{firNumber}:
 *   get:
 *     tags:
 *       - e-FIR
 *     summary: Get e-FIR by FIR number
 *     description: Get a specific e-FIR by its FIR number
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: firNumber
 *         required: true
 *         schema:
 *           type: string
 *         description: FIR number
 *     responses:
 *       200:
 *         description: e-FIR retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: e-FIR not found
 */
router.get('/fir/:firNumber', generalRateLimit, EFirController.getEFirByFirNumber);

/**
 * @swagger
 * /api/efir/ref/{referenceId}:
 *   get:
 *     tags:
 *       - e-FIR
 *     summary: Get e-FIR by reference ID
 *     description: Get a specific e-FIR by its reference ID
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: referenceId
 *         required: true
 *         schema:
 *           type: string
 *         description: Reference ID
 *     responses:
 *       200:
 *         description: e-FIR retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: e-FIR not found
 */
router.get('/ref/:referenceId', generalRateLimit, EFirController.getEFirByReferenceId);

export default router;