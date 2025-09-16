"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const validation_1 = require("../middleware/validation");
const auth_1 = require("../middleware/auth");
const geofenceController_1 = require("../controllers/geofenceController");
const security_1 = require("../middleware/security");
const joi_1 = __importDefault(require("joi"));
const router = (0, express_1.Router)();
router.use(auth_1.authMiddleware);
router.post('/', security_1.generalRateLimit, (0, validation_1.validate)({
    body: joi_1.default.object({
        name: joi_1.default.string().min(2).max(100).required(),
        description: joi_1.default.string().max(500).optional(),
        type: joi_1.default.string().valid('safe_zone', 'restricted_zone', 'alert_zone', 'custom').required(),
        geometry: joi_1.default.object({
            type: joi_1.default.string().valid('circle', 'polygon').required(),
            coordinates: joi_1.default.when('type', {
                is: 'circle',
                then: joi_1.default.object({
                    center: joi_1.default.object({
                        latitude: joi_1.default.number().min(-90).max(90).required(),
                        longitude: joi_1.default.number().min(-180).max(180).required()
                    }).required(),
                    radius: joi_1.default.number().min(10).max(50000).required()
                }).required(),
                otherwise: joi_1.default.object({
                    points: joi_1.default.array().items(joi_1.default.object({
                        latitude: joi_1.default.number().min(-90).max(90).required(),
                        longitude: joi_1.default.number().min(-180).max(180).required()
                    })).min(3).max(100).required()
                }).required()
            })
        }).required(),
        alert_settings: joi_1.default.object({
            entry_alert: joi_1.default.boolean().default(false),
            exit_alert: joi_1.default.boolean().default(false),
            notify_emergency_contacts: joi_1.default.boolean().default(false),
            custom_message: joi_1.default.string().max(200).optional()
        }).optional(),
        active: joi_1.default.boolean().default(true),
        schedule: joi_1.default.object({
            enabled: joi_1.default.boolean().default(false),
            start_time: joi_1.default.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
            end_time: joi_1.default.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
            days: joi_1.default.array().items(joi_1.default.string().valid('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')).optional()
        }).optional()
    })
}), geofenceController_1.GeofenceController.createGeofence);
router.get('/', security_1.generalRateLimit, (0, validation_1.validate)({
    query: joi_1.default.object({
        page: joi_1.default.number().integer().min(1).default(1),
        limit: joi_1.default.number().integer().min(1).max(50).default(20),
        type: joi_1.default.string().valid('safe_zone', 'restricted_zone', 'alert_zone', 'custom').optional(),
        active: joi_1.default.boolean().optional()
    })
}), geofenceController_1.GeofenceController.getGeofences);
router.get('/:geofenceId', security_1.generalRateLimit, (0, validation_1.validate)({
    params: joi_1.default.object({
        geofenceId: joi_1.default.string().uuid().required()
    })
}), geofenceController_1.GeofenceController.getGeofence);
router.put('/:geofenceId', security_1.generalRateLimit, (0, validation_1.validate)({
    params: joi_1.default.object({
        geofenceId: joi_1.default.string().uuid().required()
    }),
    body: joi_1.default.object({
        name: joi_1.default.string().min(2).max(100).optional(),
        description: joi_1.default.string().max(500).optional(),
        type: joi_1.default.string().valid('safe_zone', 'restricted_zone', 'alert_zone', 'custom').optional(),
        geometry: joi_1.default.object({
            type: joi_1.default.string().valid('circle', 'polygon').required(),
            coordinates: joi_1.default.when('type', {
                is: 'circle',
                then: joi_1.default.object({
                    center: joi_1.default.object({
                        latitude: joi_1.default.number().min(-90).max(90).required(),
                        longitude: joi_1.default.number().min(-180).max(180).required()
                    }).required(),
                    radius: joi_1.default.number().min(10).max(50000).required()
                }).required(),
                otherwise: joi_1.default.object({
                    points: joi_1.default.array().items(joi_1.default.object({
                        latitude: joi_1.default.number().min(-90).max(90).required(),
                        longitude: joi_1.default.number().min(-180).max(180).required()
                    })).min(3).max(100).required()
                }).required()
            })
        }).optional(),
        alert_settings: joi_1.default.object({
            entry_alert: joi_1.default.boolean().optional(),
            exit_alert: joi_1.default.boolean().optional(),
            notify_emergency_contacts: joi_1.default.boolean().optional(),
            custom_message: joi_1.default.string().max(200).optional()
        }).optional(),
        active: joi_1.default.boolean().optional(),
        schedule: joi_1.default.object({
            enabled: joi_1.default.boolean().optional(),
            start_time: joi_1.default.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
            end_time: joi_1.default.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
            days: joi_1.default.array().items(joi_1.default.string().valid('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')).optional()
        }).optional()
    })
}), geofenceController_1.GeofenceController.updateGeofence);
router.delete('/:geofenceId', security_1.generalRateLimit, (0, validation_1.validate)({
    params: joi_1.default.object({
        geofenceId: joi_1.default.string().uuid().required()
    })
}), geofenceController_1.GeofenceController.deleteGeofence);
router.get('/violations', security_1.generalRateLimit, (0, validation_1.validate)({
    query: joi_1.default.object({
        page: joi_1.default.number().integer().min(1).default(1),
        limit: joi_1.default.number().integer().min(1).max(50).default(20),
        geofence_id: joi_1.default.string().uuid().optional(),
        violation_type: joi_1.default.string().valid('entry', 'exit').optional(),
        start_date: joi_1.default.date().iso().optional(),
        end_date: joi_1.default.date().iso().min(joi_1.default.ref('start_date')).optional()
    })
}), geofenceController_1.GeofenceController.getViolations);
router.post('/check-point', security_1.generalRateLimit, (0, validation_1.validate)({
    body: joi_1.default.object({
        latitude: joi_1.default.number().min(-90).max(90).required(),
        longitude: joi_1.default.number().min(-180).max(180).required()
    })
}), geofenceController_1.GeofenceController.checkPointInGeofence);
router.get('/health', (req, res) => {
    res.json({
        success: true,
        service: 'Geofencing Service',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});
exports.default = router;
//# sourceMappingURL=geofence.js.map