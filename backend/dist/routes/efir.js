"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const validation_1 = require("../middleware/validation");
const auth_1 = require("../middleware/auth");
const security_1 = require("../middleware/security");
const efirController_1 = require("../controllers/efirController");
const joi_1 = __importDefault(require("joi"));
const router = (0, express_1.Router)();
router.use(auth_1.authMiddleware);
const createEFirSchema = joi_1.default.object({
    incident_type: joi_1.default.string().valid('theft', 'burglary', 'robbery', 'assault', 'fraud', 'cybercrime', 'domestic_violence', 'harassment', 'vandalism', 'missing_person', 'accident', 'cheating', 'forgery', 'extortion', 'other').required(),
    incident_date: joi_1.default.date().max('now').required(),
    incident_time: joi_1.default.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).required(),
    incident_location: joi_1.default.string().max(500).required(),
    incident_description: joi_1.default.string().max(2000).required(),
    complainant_name: joi_1.default.string().max(100).required(),
    complainant_father_name: joi_1.default.string().max(100).required(),
    complainant_age: joi_1.default.number().integer().min(1).max(150).required(),
    complainant_gender: joi_1.default.string().valid('male', 'female', 'other').required(),
    complainant_address: joi_1.default.string().max(500).required(),
    complainant_phone: joi_1.default.string().pattern(/^[6-9]\d{9}$/).required(),
    complainant_email: joi_1.default.string().email().optional(),
    complainant_occupation: joi_1.default.string().max(100).optional(),
    complainant_relation_to_accused: joi_1.default.string().max(100).optional(),
    accused_name: joi_1.default.string().max(100).optional(),
    accused_father_name: joi_1.default.string().max(100).optional(),
    accused_age: joi_1.default.number().integer().min(1).max(150).optional(),
    accused_gender: joi_1.default.string().valid('male', 'female', 'other').optional(),
    accused_address: joi_1.default.string().max(500).optional(),
    accused_phone: joi_1.default.string().pattern(/^[6-9]\d{9}$/).optional(),
    accused_description: joi_1.default.string().max(500).optional(),
    witness_name: joi_1.default.string().max(100).optional(),
    witness_phone: joi_1.default.string().pattern(/^[6-9]\d{9}$/).optional(),
    witness_address: joi_1.default.string().max(500).optional(),
    evidence_description: joi_1.default.string().max(1000).optional(),
    property_stolen_description: joi_1.default.string().max(1000).optional(),
    estimated_loss_amount: joi_1.default.number().min(0).optional(),
    police_station: joi_1.default.string().max(100).required(),
    district: joi_1.default.string().max(100).required(),
    state: joi_1.default.string().max(100).required(),
    priority: joi_1.default.string().valid('low', 'medium', 'high', 'urgent').default('medium'),
    additional_info: joi_1.default.string().max(1000).optional(),
    latitude: joi_1.default.number().min(-90).max(90).optional(),
    longitude: joi_1.default.number().min(-180).max(180).optional()
});
const updateEFirSchema = joi_1.default.object({
    incident_type: joi_1.default.string().valid('theft', 'burglary', 'robbery', 'assault', 'fraud', 'cybercrime', 'domestic_violence', 'harassment', 'vandalism', 'missing_person', 'accident', 'cheating', 'forgery', 'extortion', 'other').optional(),
    incident_date: joi_1.default.date().max('now').optional(),
    incident_time: joi_1.default.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
    incident_location: joi_1.default.string().max(500).optional(),
    incident_description: joi_1.default.string().max(2000).optional(),
    complainant_name: joi_1.default.string().max(100).optional(),
    complainant_father_name: joi_1.default.string().max(100).optional(),
    complainant_age: joi_1.default.number().integer().min(1).max(150).optional(),
    complainant_gender: joi_1.default.string().valid('male', 'female', 'other').optional(),
    complainant_address: joi_1.default.string().max(500).optional(),
    complainant_phone: joi_1.default.string().pattern(/^[6-9]\d{9}$/).optional(),
    complainant_email: joi_1.default.string().email().optional(),
    complainant_occupation: joi_1.default.string().max(100).optional(),
    complainant_relation_to_accused: joi_1.default.string().max(100).optional(),
    accused_name: joi_1.default.string().max(100).optional(),
    accused_father_name: joi_1.default.string().max(100).optional(),
    accused_age: joi_1.default.number().integer().min(1).max(150).optional(),
    accused_gender: joi_1.default.string().valid('male', 'female', 'other').optional(),
    accused_address: joi_1.default.string().max(500).optional(),
    accused_phone: joi_1.default.string().pattern(/^[6-9]\d{9}$/).optional(),
    accused_description: joi_1.default.string().max(500).optional(),
    witness_name: joi_1.default.string().max(100).optional(),
    witness_phone: joi_1.default.string().pattern(/^[6-9]\d{9}$/).optional(),
    witness_address: joi_1.default.string().max(500).optional(),
    evidence_description: joi_1.default.string().max(1000).optional(),
    property_stolen_description: joi_1.default.string().max(1000).optional(),
    estimated_loss_amount: joi_1.default.number().min(0).optional(),
    police_station: joi_1.default.string().max(100).optional(),
    district: joi_1.default.string().max(100).optional(),
    state: joi_1.default.string().max(100).optional(),
    priority: joi_1.default.string().valid('low', 'medium', 'high', 'urgent').optional(),
    additional_info: joi_1.default.string().max(1000).optional(),
    latitude: joi_1.default.number().min(-90).max(90).optional(),
    longitude: joi_1.default.number().min(-180).max(180).optional()
});
const updateStatusSchema = joi_1.default.object({
    status: joi_1.default.string().valid('draft', 'submitted', 'under_review', 'investigating', 'closed', 'rejected').required(),
    remarks: joi_1.default.string().max(500).optional()
});
router.post('/', security_1.generalRateLimit, (0, validation_1.validate)({ body: createEFirSchema }), efirController_1.EFirController.createEFir);
router.get('/my', security_1.generalRateLimit, efirController_1.EFirController.getUserEFirs);
router.get('/all', security_1.generalRateLimit, efirController_1.EFirController.getAllEFirs);
router.get('/statistics', security_1.generalRateLimit, efirController_1.EFirController.getEFirStatistics);
router.get('/:id', security_1.generalRateLimit, efirController_1.EFirController.getEFirById);
router.put('/:id', security_1.generalRateLimit, (0, validation_1.validate)({ body: updateEFirSchema }), efirController_1.EFirController.updateEFir);
router.delete('/:id', security_1.generalRateLimit, efirController_1.EFirController.deleteEFir);
router.post('/:id/submit', security_1.generalRateLimit, efirController_1.EFirController.submitEFir);
router.put('/:id/status', security_1.generalRateLimit, (0, validation_1.validate)({ body: updateStatusSchema }), efirController_1.EFirController.updateEFirStatus);
router.get('/fir/:firNumber', security_1.generalRateLimit, efirController_1.EFirController.getEFirByFirNumber);
router.get('/ref/:referenceId', security_1.generalRateLimit, efirController_1.EFirController.getEFirByReferenceId);
exports.default = router;
//# sourceMappingURL=efir.js.map