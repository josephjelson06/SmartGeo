"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const validation_1 = require("../middleware/validation");
const auth_1 = require("../middleware/auth");
const security_1 = require("../middleware/security");
const locationController_1 = require("../controllers/locationController");
const joi_1 = __importDefault(require("joi"));
const router = (0, express_1.Router)();
router.use(auth_1.authMiddleware);
router.post('/update', security_1.locationRateLimit, (0, validation_1.validate)({
    body: joi_1.default.object({
        latitude: joi_1.default.number().min(-90).max(90).required(),
        longitude: joi_1.default.number().min(-180).max(180).required(),
        accuracy: joi_1.default.number().min(0).optional(),
        altitude: joi_1.default.number().optional(),
        heading: joi_1.default.number().min(0).max(360).optional(),
        speed: joi_1.default.number().min(0).optional(),
        timestamp: joi_1.default.date().iso().optional()
    })
}), locationController_1.LocationController.updateLocation);
router.get('/history', security_1.generalRateLimit, (0, validation_1.validate)({
    query: joi_1.default.object({
        page: joi_1.default.number().integer().min(1).default(1),
        limit: joi_1.default.number().integer().min(1).max(100).default(20),
        start_date: joi_1.default.date().iso().optional(),
        end_date: joi_1.default.date().iso().min(joi_1.default.ref('start_date')).optional()
    })
}), locationController_1.LocationController.getLocationHistory);
router.get('/current', security_1.generalRateLimit, locationController_1.LocationController.getCurrentLocation);
router.delete('/history', (0, validation_1.validate)({
    body: joi_1.default.object({
        before_date: joi_1.default.date().iso().optional(),
        confirm: joi_1.default.string().valid('DELETE_LOCATION_HISTORY').required()
    })
}), locationController_1.LocationController.deleteLocationHistory);
router.get('/health', (req, res) => {
    res.json({
        success: true,
        service: 'Location Tracking Service',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});
exports.default = router;
//# sourceMappingURL=location.js.map