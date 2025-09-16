"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const userController_1 = __importDefault(require("../controllers/userController"));
const validation_1 = require("../middleware/validation");
const auth_1 = require("../middleware/auth");
const security_1 = require("../middleware/security");
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const uuid_1 = require("uuid");
const router = (0, express_1.Router)();
const storage = multer_1.default.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = path_1.default.join(process.cwd(), 'uploads', 'profiles');
        const fs = require('fs');
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${(0, uuid_1.v4)()}${path_1.default.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});
const fileFilter = (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    }
    else {
        cb(new Error('Only image files are allowed'), false);
    }
};
const upload = (0, multer_1.default)({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    }
});
router.use(auth_1.authMiddleware);
router.get('/profile', security_1.generalRateLimit, userController_1.default.getProfile);
router.put('/profile', security_1.generalRateLimit, (0, validation_1.validate)(validation_1.userSchemas.updateProfile), userController_1.default.updateProfile);
router.patch('/preferences', security_1.generalRateLimit, (0, validation_1.validate)({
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
                location_tracking_frequency: require('joi').number().integer().min(30).max(3600).optional(),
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
}), userController_1.default.updatePreferences);
router.post('/profile-picture', security_1.uploadRateLimit, upload.single('profile_picture'), userController_1.default.uploadProfilePicture);
router.delete('/account', (0, validation_1.validate)({
    body: require('joi').object({
        password: require('joi').string().required(),
        confirmation: require('joi').string().valid('DELETE_MY_ACCOUNT').required()
    })
}), userController_1.default.deleteAccount);
router.get('/notifications', security_1.generalRateLimit, (0, validation_1.validate)({
    query: require('joi').object({
        page: require('joi').number().integer().min(1).default(1),
        limit: require('joi').number().integer().min(1).max(50).default(20),
        type: require('joi').string().valid('emergency_alert', 'geofence_violation', 'location_update', 'system_notification', 'security_alert', 'marketing').optional(),
        unread_only: require('joi').boolean().optional()
    })
}), userController_1.default.getNotifications);
router.patch('/notifications/:notificationId/read', security_1.generalRateLimit, (0, validation_1.validate)({
    params: require('joi').object({
        notificationId: require('joi').string().uuid().required()
    })
}), userController_1.default.markNotificationRead);
router.patch('/notifications/read-all', security_1.generalRateLimit, userController_1.default.markAllNotificationsRead);
router.get('/emergency-contacts', security_1.generalRateLimit, userController_1.default.getEmergencyContacts);
router.put('/emergency-contacts', security_1.generalRateLimit, (0, validation_1.validate)({
    body: require('joi').object({
        emergency_contacts: require('joi').array().items(require('joi').object({
            name: require('joi').string().min(2).max(100).required(),
            phone: require('joi').string().pattern(/^\+?[1-9]\d{1,14}$/).required().messages({
                'string.pattern.base': 'Phone number must be in valid international format'
            }),
            relationship: require('joi').string().valid('spouse', 'parent', 'child', 'sibling', 'friend', 'colleague', 'doctor', 'other').required(),
            email: require('joi').string().email().optional(),
            is_primary: require('joi').boolean().default(false),
            notes: require('joi').string().max(500).optional()
        })).max(10).required()
    })
}), userController_1.default.updateEmergencyContacts);
router.get('/medical-info', security_1.generalRateLimit, userController_1.default.getMedicalInfo);
router.put('/medical-info', security_1.generalRateLimit, (0, validation_1.validate)({
    body: require('joi').object({
        medical_info: require('joi').object({
            blood_type: require('joi').string().valid('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown').optional(),
            allergies: require('joi').array().items(require('joi').string().max(100)).max(20).optional(),
            medications: require('joi').array().items(require('joi').object({
                name: require('joi').string().max(100).required(),
                dosage: require('joi').string().max(50).optional(),
                frequency: require('joi').string().max(50).optional(),
                notes: require('joi').string().max(200).optional()
            })).max(20).optional(),
            medical_conditions: require('joi').array().items(require('joi').string().max(100)).max(20).optional(),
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
}), userController_1.default.updateMedicalInfo);
router.get('/activity', security_1.generalRateLimit, (0, validation_1.validate)({
    query: require('joi').object({
        page: require('joi').number().integer().min(1).default(1),
        limit: require('joi').number().integer().min(1).max(50).default(20),
        type: require('joi').string().valid('login', 'logout', 'profile_update', 'password_change', 'location_update', 'emergency_alert', 'geofence_violation').optional(),
        start_date: require('joi').date().iso().optional(),
        end_date: require('joi').date().iso().min(require('joi').ref('start_date')).optional()
    })
}), async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { page = 1, limit = 20, type, start_date, end_date } = req.query;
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
    }
    catch (error) {
        next(error);
    }
});
router.get('/export-data', (0, validation_1.validate)({
    query: require('joi').object({
        format: require('joi').string().valid('json', 'csv').default('json')
    })
}), async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { format = 'json' } = req.query;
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
                password: undefined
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
        }
        else {
            res.status(501).json({
                success: false,
                message: 'CSV export not yet implemented'
            });
        }
    }
    catch (error) {
        next(error);
    }
});
router.get('/health', (req, res) => {
    res.json({
        success: true,
        service: 'User Management Service',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});
exports.default = router;
//# sourceMappingURL=user.js.map