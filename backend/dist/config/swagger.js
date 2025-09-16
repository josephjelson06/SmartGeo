"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.specs = exports.setupSwagger = void 0;
const swagger_jsdoc_1 = __importDefault(require("swagger-jsdoc"));
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Smart Tourist Safety Monitoring System API',
            version: '1.0.0',
            description: `
        A comprehensive API for the Smart Tourist Safety Monitoring System that provides:
        - User authentication and profile management
        - Real-time location tracking and geofencing
        - Emergency alert system
        - Push notifications
        - Digital identity management
        - Tourism safety analytics
      `,
            contact: {
                name: 'Smart Tourist Safety Team',
                email: 'support@smarttouristsafety.com',
            },
            license: {
                name: 'MIT',
                url: 'https://opensource.org/licenses/MIT',
            },
        },
        servers: [
            {
                url: 'http://localhost:3000',
                description: 'Development server',
            },
            {
                url: 'https://api.smarttouristsafety.com',
                description: 'Production server',
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description: 'JWT token for authentication',
                },
                apiKey: {
                    type: 'apiKey',
                    in: 'header',
                    name: 'X-API-Key',
                    description: 'API key for service-to-service authentication',
                },
            },
            schemas: {
                User: {
                    type: 'object',
                    required: ['id', 'email', 'name', 'createdAt'],
                    properties: {
                        id: {
                            type: 'string',
                            format: 'uuid',
                            description: 'Unique user identifier',
                        },
                        email: {
                            type: 'string',
                            format: 'email',
                            description: 'User email address',
                        },
                        name: {
                            type: 'string',
                            description: 'User full name',
                        },
                        role: {
                            type: 'string',
                            enum: ['tourist', 'guide', 'admin', 'emergency_responder'],
                            description: 'User role in the system',
                        },
                        digitalId: {
                            type: 'string',
                            description: 'Blockchain-based digital identity',
                        },
                        isActive: {
                            type: 'boolean',
                            description: 'Whether the user account is active',
                        },
                        lastLoginAt: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Last login timestamp',
                        },
                        createdAt: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Account creation timestamp',
                        },
                        updatedAt: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Last update timestamp',
                        },
                    },
                },
                Location: {
                    type: 'object',
                    required: ['latitude', 'longitude', 'timestamp'],
                    properties: {
                        id: {
                            type: 'string',
                            format: 'uuid',
                            description: 'Location record identifier',
                        },
                        userId: {
                            type: 'string',
                            format: 'uuid',
                            description: 'User identifier',
                        },
                        latitude: {
                            type: 'number',
                            format: 'double',
                            minimum: -90,
                            maximum: 90,
                            description: 'Latitude coordinate',
                        },
                        longitude: {
                            type: 'number',
                            format: 'double',
                            minimum: -180,
                            maximum: 180,
                            description: 'Longitude coordinate',
                        },
                        accuracy: {
                            type: 'number',
                            description: 'Location accuracy in meters',
                        },
                        altitude: {
                            type: 'number',
                            description: 'Altitude in meters',
                        },
                        speed: {
                            type: 'number',
                            description: 'Speed in meters per second',
                        },
                        heading: {
                            type: 'number',
                            description: 'Heading in degrees',
                        },
                        timestamp: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Location timestamp',
                        },
                    },
                },
                EmergencyAlert: {
                    type: 'object',
                    required: ['userId', 'type', 'latitude', 'longitude'],
                    properties: {
                        id: {
                            type: 'string',
                            format: 'uuid',
                            description: 'Alert identifier',
                        },
                        userId: {
                            type: 'string',
                            format: 'uuid',
                            description: 'User who triggered the alert',
                        },
                        type: {
                            type: 'string',
                            enum: ['medical', 'security', 'natural_disaster', 'accident', 'other'],
                            description: 'Type of emergency',
                        },
                        severity: {
                            type: 'string',
                            enum: ['low', 'medium', 'high', 'critical'],
                            description: 'Emergency severity level',
                        },
                        status: {
                            type: 'string',
                            enum: ['active', 'acknowledged', 'resolved', 'cancelled'],
                            description: 'Alert status',
                        },
                        latitude: {
                            type: 'number',
                            format: 'double',
                            description: 'Emergency location latitude',
                        },
                        longitude: {
                            type: 'number',
                            format: 'double',
                            description: 'Emergency location longitude',
                        },
                        description: {
                            type: 'string',
                            description: 'Emergency description',
                        },
                        contactInfo: {
                            type: 'string',
                            description: 'Emergency contact information',
                        },
                        createdAt: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Alert creation timestamp',
                        },
                        resolvedAt: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Alert resolution timestamp',
                        },
                    },
                },
                Notification: {
                    type: 'object',
                    required: ['userId', 'title', 'message', 'type'],
                    properties: {
                        id: {
                            type: 'string',
                            format: 'uuid',
                            description: 'Notification identifier',
                        },
                        userId: {
                            type: 'string',
                            format: 'uuid',
                            description: 'Target user identifier',
                        },
                        title: {
                            type: 'string',
                            description: 'Notification title',
                        },
                        message: {
                            type: 'string',
                            description: 'Notification message',
                        },
                        type: {
                            type: 'string',
                            enum: ['emergency', 'geofence', 'system', 'marketing', 'safety_tip'],
                            description: 'Notification type',
                        },
                        priority: {
                            type: 'string',
                            enum: ['low', 'normal', 'high', 'urgent'],
                            description: 'Notification priority',
                        },
                        isRead: {
                            type: 'boolean',
                            description: 'Whether notification has been read',
                        },
                        data: {
                            type: 'object',
                            description: 'Additional notification data',
                        },
                        createdAt: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Notification creation timestamp',
                        },
                        readAt: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Notification read timestamp',
                        },
                    },
                },
                Geofence: {
                    type: 'object',
                    required: ['name', 'type', 'coordinates'],
                    properties: {
                        id: {
                            type: 'string',
                            format: 'uuid',
                            description: 'Geofence identifier',
                        },
                        name: {
                            type: 'string',
                            description: 'Geofence name',
                        },
                        description: {
                            type: 'string',
                            description: 'Geofence description',
                        },
                        type: {
                            type: 'string',
                            enum: ['safe_zone', 'danger_zone', 'tourist_area', 'restricted_area'],
                            description: 'Geofence type',
                        },
                        coordinates: {
                            type: 'array',
                            items: {
                                type: 'array',
                                items: {
                                    type: 'number',
                                },
                                minItems: 2,
                                maxItems: 2,
                            },
                            description: 'Geofence boundary coordinates [longitude, latitude]',
                        },
                        radius: {
                            type: 'number',
                            description: 'Radius in meters for circular geofences',
                        },
                        isActive: {
                            type: 'boolean',
                            description: 'Whether geofence is active',
                        },
                        createdAt: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Geofence creation timestamp',
                        },
                    },
                },
                Error: {
                    type: 'object',
                    required: ['error', 'message'],
                    properties: {
                        error: {
                            type: 'string',
                            description: 'Error type',
                        },
                        message: {
                            type: 'string',
                            description: 'Error message',
                        },
                        details: {
                            type: 'object',
                            description: 'Additional error details',
                        },
                        timestamp: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Error timestamp',
                        },
                    },
                },
                Success: {
                    type: 'object',
                    required: ['success', 'message'],
                    properties: {
                        success: {
                            type: 'boolean',
                            description: 'Success status',
                        },
                        message: {
                            type: 'string',
                            description: 'Success message',
                        },
                        data: {
                            type: 'object',
                            description: 'Response data',
                        },
                    },
                },
            },
            responses: {
                UnauthorizedError: {
                    description: 'Authentication information is missing or invalid',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error',
                            },
                        },
                    },
                },
                ForbiddenError: {
                    description: 'Access forbidden - insufficient permissions',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error',
                            },
                        },
                    },
                },
                NotFoundError: {
                    description: 'Resource not found',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error',
                            },
                        },
                    },
                },
                ValidationError: {
                    description: 'Validation error - invalid input data',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error',
                            },
                        },
                    },
                },
                ServerError: {
                    description: 'Internal server error',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error',
                            },
                        },
                    },
                },
            },
        },
        security: [
            {
                bearerAuth: [],
            },
        ],
    },
    apis: [
        './src/routes/*.ts',
        './src/controllers/*.ts',
        './src/models/*.ts',
    ],
};
const specs = (0, swagger_jsdoc_1.default)(options);
exports.specs = specs;
const setupSwagger = (app) => {
    app.use('/api-docs', swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(specs, {
        explorer: true,
        customCss: '.swagger-ui .topbar { display: none }',
        customSiteTitle: 'Smart Tourist Safety API Documentation',
        swaggerOptions: {
            persistAuthorization: true,
            displayRequestDuration: true,
            filter: true,
            showExtensions: true,
            showCommonExtensions: true,
        },
    }));
    app.get('/api-docs.json', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.send(specs);
    });
};
exports.setupSwagger = setupSwagger;
//# sourceMappingURL=swagger.js.map