"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminSchemas = exports.notificationSchemas = exports.fileSchemas = exports.analyticsSchemas = exports.geofenceSchemas = exports.emergencySchemas = exports.locationSchemas = exports.digitalIdSchemas = exports.userSchemas = exports.commonSchemas = exports.validate = void 0;
const joi_1 = __importDefault(require("joi"));
const logger_1 = require("../utils/logger");
const validate = (schema) => {
    return (req, res, next) => {
        const errors = [];
        if (schema.body) {
            const { error } = schema.body.validate(req.body, { abortEarly: false });
            if (error) {
                errors.push(...error.details.map(detail => `Body: ${detail.message}`));
            }
        }
        if (schema.params) {
            const { error } = schema.params.validate(req.params, { abortEarly: false });
            if (error) {
                errors.push(...error.details.map(detail => `Params: ${detail.message}`));
            }
        }
        if (schema.query) {
            const { error } = schema.query.validate(req.query, { abortEarly: false });
            if (error) {
                errors.push(...error.details.map(detail => `Query: ${detail.message}`));
            }
        }
        if (schema.headers) {
            const { error } = schema.headers.validate(req.headers, { abortEarly: false });
            if (error) {
                errors.push(...error.details.map(detail => `Headers: ${detail.message}`));
            }
        }
        if (errors.length > 0) {
            logger_1.logger.warn('Validation failed:', { errors, path: req.path, method: req.method });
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
exports.validate = validate;
exports.commonSchemas = {
    id: joi_1.default.object({
        id: joi_1.default.string().uuid().required().messages({
            'string.guid': 'ID must be a valid UUID',
            'any.required': 'ID is required'
        })
    }),
    pagination: joi_1.default.object({
        page: joi_1.default.number().integer().min(1).default(1),
        limit: joi_1.default.number().integer().min(1).max(100).default(20),
        sort: joi_1.default.string().valid('asc', 'desc').default('desc'),
        sortBy: joi_1.default.string().default('created_at')
    }),
    location: joi_1.default.object({
        latitude: joi_1.default.number().min(-90).max(90).required(),
        longitude: joi_1.default.number().min(-180).max(180).required(),
        accuracy: joi_1.default.number().min(0).optional(),
        altitude: joi_1.default.number().optional(),
        heading: joi_1.default.number().min(0).max(360).optional(),
        speed: joi_1.default.number().min(0).optional()
    }),
    dateRange: joi_1.default.object({
        startDate: joi_1.default.date().iso().optional(),
        endDate: joi_1.default.date().iso().min(joi_1.default.ref('startDate')).optional()
    })
};
exports.userSchemas = {
    register: {
        body: joi_1.default.object({
            email: joi_1.default.string().email().required().messages({
                'string.email': 'Please provide a valid email address',
                'any.required': 'Email is required'
            }),
            password: joi_1.default.string().min(8).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/).required().messages({
                'string.min': 'Password must be at least 8 characters long',
                'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
                'any.required': 'Password is required'
            }),
            firstName: joi_1.default.string().min(2).max(50).required(),
            lastName: joi_1.default.string().min(2).max(50).required(),
            phoneNumber: joi_1.default.string().pattern(/^\+?[1-9]\d{1,14}$/).required().messages({
                'string.pattern.base': 'Please provide a valid phone number'
            }),
            dateOfBirth: joi_1.default.date().max('now').required(),
            nationality: joi_1.default.string().min(2).max(3).required(),
            emergencyContact: joi_1.default.object({
                name: joi_1.default.string().min(2).max(100).required(),
                phoneNumber: joi_1.default.string().pattern(/^\+?[1-9]\d{1,14}$/).required(),
                relationship: joi_1.default.string().min(2).max(50).required()
            }).required()
        })
    },
    login: {
        body: joi_1.default.object({
            email: joi_1.default.string().email().required(),
            password: joi_1.default.string().required(),
            rememberMe: joi_1.default.boolean().default(false)
        })
    },
    updateProfile: {
        body: joi_1.default.object({
            firstName: joi_1.default.string().min(2).max(50).optional(),
            lastName: joi_1.default.string().min(2).max(50).optional(),
            phoneNumber: joi_1.default.string().pattern(/^\+?[1-9]\d{1,14}$/).optional(),
            emergencyContact: joi_1.default.object({
                name: joi_1.default.string().min(2).max(100).required(),
                phoneNumber: joi_1.default.string().pattern(/^\+?[1-9]\d{1,14}$/).required(),
                relationship: joi_1.default.string().min(2).max(50).required()
            }).optional(),
            preferences: joi_1.default.object({
                language: joi_1.default.string().valid('en', 'es', 'fr', 'de', 'it', 'pt', 'zh', 'ja', 'ko', 'ar', 'hi').optional(),
                notifications: joi_1.default.object({
                    email: joi_1.default.boolean().default(true),
                    sms: joi_1.default.boolean().default(true),
                    push: joi_1.default.boolean().default(true)
                }).optional(),
                privacy: joi_1.default.object({
                    shareLocation: joi_1.default.boolean().default(true),
                    shareProfile: joi_1.default.boolean().default(false)
                }).optional()
            }).optional()
        })
    },
    changePassword: {
        body: joi_1.default.object({
            currentPassword: joi_1.default.string().required(),
            newPassword: joi_1.default.string().min(8).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/).required(),
            confirmPassword: joi_1.default.string().valid(joi_1.default.ref('newPassword')).required().messages({
                'any.only': 'Passwords do not match'
            })
        })
    }
};
exports.digitalIdSchemas = {
    verify: {
        body: joi_1.default.object({
            documentType: joi_1.default.string().valid('passport', 'aadhaar', 'driver_license', 'national_id').required(),
            documentNumber: joi_1.default.string().min(5).max(50).required(),
            documentData: joi_1.default.object().required(),
            biometricData: joi_1.default.object({
                fingerprint: joi_1.default.string().optional(),
                faceImage: joi_1.default.string().optional(),
                voicePrint: joi_1.default.string().optional()
            }).optional()
        })
    },
    update: {
        body: joi_1.default.object({
            documentType: joi_1.default.string().valid('passport', 'aadhaar', 'driver_license', 'national_id').optional(),
            documentNumber: joi_1.default.string().min(5).max(50).optional(),
            expiryDate: joi_1.default.date().greater('now').optional(),
            issuingAuthority: joi_1.default.string().min(2).max(100).optional()
        })
    }
};
exports.locationSchemas = {
    updateLocation: {
        body: joi_1.default.object({
            latitude: joi_1.default.number().min(-90).max(90).required(),
            longitude: joi_1.default.number().min(-180).max(180).required(),
            accuracy: joi_1.default.number().min(0).optional(),
            altitude: joi_1.default.number().optional(),
            heading: joi_1.default.number().min(0).max(360).optional(),
            speed: joi_1.default.number().min(0).optional(),
            timestamp: joi_1.default.date().iso().default('now')
        })
    },
    getLocationHistory: {
        query: joi_1.default.object({
            startDate: joi_1.default.date().iso().optional(),
            endDate: joi_1.default.date().iso().min(joi_1.default.ref('startDate')).optional(),
            page: joi_1.default.number().integer().min(1).default(1),
            limit: joi_1.default.number().integer().min(1).max(100).default(20)
        })
    }
};
exports.emergencySchemas = {
    create: {
        body: joi_1.default.object({
            type: joi_1.default.string().valid('medical', 'security', 'fire', 'natural_disaster', 'accident', 'other').required(),
            severity: joi_1.default.string().valid('low', 'medium', 'high', 'critical').required(),
            description: joi_1.default.string().min(10).max(1000).required(),
            location: exports.commonSchemas.location.required(),
            contactNumber: joi_1.default.string().pattern(/^\+?[1-9]\d{1,14}$/).optional(),
            additionalInfo: joi_1.default.object().optional()
        })
    },
    update: {
        body: joi_1.default.object({
            status: joi_1.default.string().valid('pending', 'acknowledged', 'in_progress', 'resolved', 'cancelled').optional(),
            responderNotes: joi_1.default.string().max(1000).optional(),
            estimatedArrival: joi_1.default.date().greater('now').optional(),
            resolution: joi_1.default.string().max(1000).optional()
        })
    },
    search: {
        query: joi_1.default.object({
            type: joi_1.default.string().valid('medical', 'security', 'fire', 'natural_disaster', 'accident', 'other').optional(),
            status: joi_1.default.string().valid('pending', 'acknowledged', 'in_progress', 'resolved', 'cancelled').optional(),
            severity: joi_1.default.string().valid('low', 'medium', 'high', 'critical').optional(),
            startDate: joi_1.default.date().iso().optional(),
            endDate: joi_1.default.date().iso().min(joi_1.default.ref('startDate')).optional(),
            latitude: joi_1.default.number().min(-90).max(90).optional(),
            longitude: joi_1.default.number().min(-180).max(180).optional(),
            radius: joi_1.default.number().min(0).max(50000).default(5000),
            page: joi_1.default.number().integer().min(1).default(1),
            limit: joi_1.default.number().integer().min(1).max(100).default(20)
        })
    }
};
exports.geofenceSchemas = {
    create: {
        body: joi_1.default.object({
            name: joi_1.default.string().min(2).max(100).required(),
            description: joi_1.default.string().max(500).optional(),
            type: joi_1.default.string().valid('safe_zone', 'restricted_area', 'tourist_attraction', 'emergency_zone', 'custom').required(),
            geometry: joi_1.default.object({
                type: joi_1.default.string().valid('Point', 'Polygon', 'Circle').required(),
                coordinates: joi_1.default.array().items(joi_1.default.number()).required(),
                radius: joi_1.default.number().min(0).when('type', { is: 'Circle', then: joi_1.default.required() })
            }).required(),
            isActive: joi_1.default.boolean().default(true),
            alertSettings: joi_1.default.object({
                onEntry: joi_1.default.boolean().default(false),
                onExit: joi_1.default.boolean().default(false),
                message: joi_1.default.string().max(200).optional()
            }).optional()
        })
    },
    update: {
        body: joi_1.default.object({
            name: joi_1.default.string().min(2).max(100).optional(),
            description: joi_1.default.string().max(500).optional(),
            isActive: joi_1.default.boolean().optional(),
            alertSettings: joi_1.default.object({
                onEntry: joi_1.default.boolean().optional(),
                onExit: joi_1.default.boolean().optional(),
                message: joi_1.default.string().max(200).optional()
            }).optional()
        })
    }
};
exports.analyticsSchemas = {
    query: {
        query: joi_1.default.object({
            metric: joi_1.default.string().valid('user_activity', 'emergency_response', 'location_patterns', 'safety_incidents').required(),
            timeframe: joi_1.default.string().valid('1h', '24h', '7d', '30d', '90d', '1y').default('24h'),
            startDate: joi_1.default.date().iso().optional(),
            endDate: joi_1.default.date().iso().min(joi_1.default.ref('startDate')).optional(),
            groupBy: joi_1.default.string().valid('hour', 'day', 'week', 'month').optional(),
            filters: joi_1.default.object().optional()
        })
    }
};
exports.fileSchemas = {
    upload: {
        body: joi_1.default.object({
            category: joi_1.default.string().valid('profile_image', 'document', 'emergency_media', 'report_attachment').required(),
            description: joi_1.default.string().max(200).optional()
        })
    }
};
exports.notificationSchemas = {
    send: {
        body: joi_1.default.object({
            recipients: joi_1.default.array().items(joi_1.default.string().uuid()).min(1).required(),
            type: joi_1.default.string().valid('emergency', 'alert', 'info', 'warning').required(),
            title: joi_1.default.string().min(1).max(100).required(),
            message: joi_1.default.string().min(1).max(500).required(),
            priority: joi_1.default.string().valid('low', 'normal', 'high', 'urgent').default('normal'),
            channels: joi_1.default.array().items(joi_1.default.string().valid('push', 'email', 'sms')).min(1).required(),
            scheduledFor: joi_1.default.date().greater('now').optional(),
            expiresAt: joi_1.default.date().greater('now').optional()
        })
    },
    markAsRead: {
        body: joi_1.default.object({
            notificationIds: joi_1.default.array().items(joi_1.default.string().uuid()).min(1).required()
        })
    }
};
exports.adminSchemas = {
    createUser: {
        body: joi_1.default.object({
            email: joi_1.default.string().email().required(),
            password: joi_1.default.string().min(8).required(),
            firstName: joi_1.default.string().min(2).max(50).required(),
            lastName: joi_1.default.string().min(2).max(50).required(),
            role: joi_1.default.string().valid('tourist', 'admin', 'police', 'medical', 'fire_department').required(),
            permissions: joi_1.default.array().items(joi_1.default.string()).optional(),
            isActive: joi_1.default.boolean().default(true)
        })
    },
    updateUser: {
        body: joi_1.default.object({
            firstName: joi_1.default.string().min(2).max(50).optional(),
            lastName: joi_1.default.string().min(2).max(50).optional(),
            role: joi_1.default.string().valid('tourist', 'admin', 'police', 'medical', 'fire_department').optional(),
            permissions: joi_1.default.array().items(joi_1.default.string()).optional(),
            isActive: joi_1.default.boolean().optional()
        })
    },
    systemSettings: {
        body: joi_1.default.object({
            maintenanceMode: joi_1.default.boolean().optional(),
            emergencyMode: joi_1.default.boolean().optional(),
            maxConcurrentUsers: joi_1.default.number().integer().min(1).optional(),
            locationUpdateInterval: joi_1.default.number().integer().min(5).max(300).optional(),
            emergencyResponseTime: joi_1.default.number().integer().min(60).max(3600).optional(),
            dataRetentionDays: joi_1.default.number().integer().min(30).max(2555).optional()
        })
    }
};
exports.default = exports.validate;
//# sourceMappingURL=validation.js.map