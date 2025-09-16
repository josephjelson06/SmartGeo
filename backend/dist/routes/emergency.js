"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const validation_1 = require("../middleware/validation");
const auth_1 = require("../middleware/auth");
const security_1 = require("../middleware/security");
const emergencyController_1 = require("../controllers/emergencyController");
const joi_1 = __importDefault(require("joi"));
const router = (0, express_1.Router)();
router.use(auth_1.authMiddleware);
router.post('/alert', security_1.emergencyRateLimit, (0, validation_1.validate)({
    body: joi_1.default.object({
        type: joi_1.default.string().valid('panic_button', 'medical_emergency', 'accident', 'crime', 'natural_disaster', 'fire', 'other').required(),
        severity: joi_1.default.string().valid('low', 'medium', 'high', 'critical').required(),
        description: joi_1.default.string().max(1000).optional(),
        latitude: joi_1.default.number().min(-90).max(90).required(),
        longitude: joi_1.default.number().min(-180).max(180).required(),
        address: joi_1.default.string().max(500).optional(),
        contact_emergency_services: joi_1.default.boolean().default(true),
        notify_emergency_contacts: joi_1.default.boolean().default(true),
        additional_info: joi_1.default.object({
            medical_conditions: joi_1.default.array().items(joi_1.default.string()).optional(),
            medications: joi_1.default.array().items(joi_1.default.string()).optional(),
            allergies: joi_1.default.array().items(joi_1.default.string()).optional(),
            special_needs: joi_1.default.string().max(500).optional()
        }).optional()
    })
}), emergencyController_1.EmergencyController.createEmergencyAlert);
router.get('/alerts', security_1.generalRateLimit, (0, validation_1.validate)({
    query: joi_1.default.object({
        page: joi_1.default.number().integer().min(1).default(1),
        limit: joi_1.default.number().integer().min(1).max(50).default(20),
        status: joi_1.default.string().valid('active', 'resolved', 'cancelled').optional(),
        type: joi_1.default.string().valid('panic_button', 'medical_emergency', 'accident', 'crime', 'natural_disaster', 'fire', 'other').optional(),
        start_date: joi_1.default.date().iso().optional(),
        end_date: joi_1.default.date().iso().min(joi_1.default.ref('start_date')).optional()
    })
}), emergencyController_1.EmergencyController.getEmergencyAlerts);
router.patch('/alerts/:alertId/status', security_1.generalRateLimit, (0, validation_1.validate)({
    params: joi_1.default.object({
        alertId: joi_1.default.string().uuid().required()
    }),
    body: joi_1.default.object({
        status: joi_1.default.string().valid('active', 'resolved', 'cancelled').required(),
        resolution_notes: joi_1.default.string().max(1000).optional()
    })
}), emergencyController_1.EmergencyController.updateEmergencyAlert);
router.post('/panic', (0, validation_1.validate)({
    body: joi_1.default.object({
        latitude: joi_1.default.number().min(-90).max(90).required(),
        longitude: joi_1.default.number().min(-180).max(180).required(),
        message: joi_1.default.string().max(500).optional()
    })
}), emergencyController_1.EmergencyController.panicButton);
router.get('/contacts', security_1.generalRateLimit, emergencyController_1.EmergencyController.getEmergencyContacts);
router.get('/health', (req, res) => {
    res.json({
        success: true,
        service: 'Emergency Services',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});
exports.default = router;
//# sourceMappingURL=emergency.js.map