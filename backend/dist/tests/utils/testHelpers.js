"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.mockNext = exports.mockResponse = exports.mockRequestWithUser = exports.wait = exports.cleanupDatabase = exports.mockDigitalIdData = exports.mockGeofenceData = exports.mockEmergencyData = exports.mockLocationData = exports.createAuthenticatedRequest = exports.createTestUser = exports.generateTestToken = exports.createTestDb = exports.getTestDbConfig = void 0;
const supertest_1 = __importDefault(require("supertest"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const knex_1 = __importDefault(require("knex"));
const getTestDbConfig = () => ({
    client: 'sqlite3',
    connection: {
        filename: ':memory:'
    },
    useNullAsDefault: true,
    migrations: {
        directory: './src/migrations'
    }
});
exports.getTestDbConfig = getTestDbConfig;
const createTestDb = () => {
    return (0, knex_1.default)((0, exports.getTestDbConfig)());
};
exports.createTestDb = createTestDb;
const generateTestToken = (userId, email = 'test@example.com') => {
    return jsonwebtoken_1.default.sign({ userId, email }, process.env.JWT_SECRET || 'test-jwt-secret', { expiresIn: '1h' });
};
exports.generateTestToken = generateTestToken;
const createTestUser = async (db, overrides = {}) => {
    const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const userData = {
        id: userId,
        email: 'test@example.com',
        password: await bcryptjs_1.default.hash('password123', 10),
        firstName: 'Test',
        lastName: 'User',
        phone: '+1234567890',
        isVerified: true,
        created_at: new Date(),
        updated_at: new Date(),
        ...overrides
    };
    if (db) {
        await db('users').insert(userData);
    }
    return userData;
};
exports.createTestUser = createTestUser;
const createAuthenticatedRequest = (app, token) => {
    const agent = (0, supertest_1.default)(app);
    return {
        get: (url) => agent.get(url).set('Authorization', `Bearer ${token}`),
        post: (url) => agent.post(url).set('Authorization', `Bearer ${token}`),
        put: (url) => agent.put(url).set('Authorization', `Bearer ${token}`),
        delete: (url) => agent.delete(url).set('Authorization', `Bearer ${token}`),
        patch: (url) => agent.patch(url).set('Authorization', `Bearer ${token}`)
    };
};
exports.createAuthenticatedRequest = createAuthenticatedRequest;
exports.mockLocationData = {
    id: `location_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    latitude: 28.6139,
    longitude: 77.2090,
    accuracy: 10,
    timestamp: new Date().toISOString()
};
exports.mockEmergencyData = {
    id: `emergency_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type: 'medical',
    description: 'Test emergency',
    location: exports.mockLocationData,
    severity: 'high'
};
exports.mockGeofenceData = {
    id: `geofence_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    name: 'Test Safe Zone',
    type: 'safe_zone',
    coordinates: [
        [77.2090, 28.6139],
        [77.2100, 28.6139],
        [77.2100, 28.6149],
        [77.2090, 28.6149],
        [77.2090, 28.6139]
    ],
    isActive: true
};
exports.mockDigitalIdData = {
    id: `digital_id_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    fullName: 'Test User',
    dateOfBirth: '1990-01-01',
    nationality: 'Indian',
    passportNumber: 'A1234567',
    emergencyContact: {
        name: 'Emergency Contact',
        phone: '+1234567890',
        relationship: 'Family'
    },
    medicalInfo: {
        bloodType: 'O+',
        allergies: ['None'],
        medications: ['None'],
        conditions: ['None']
    }
};
const cleanupDatabase = async (db) => {
    const tables = [
        'digital_ids',
        'emergency_alerts',
        'geofences',
        'user_locations',
        'notifications',
        'users'
    ];
    for (const table of tables) {
        try {
            await db(table).del();
        }
        catch (error) {
        }
    }
};
exports.cleanupDatabase = cleanupDatabase;
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
exports.wait = wait;
const mockRequestWithUser = (userId, email = 'test@example.com') => {
    return {
        user: {
            id: userId,
            email,
            firstName: 'Test',
            lastName: 'User'
        },
        body: {},
        params: {},
        query: {},
        headers: {}
    };
};
exports.mockRequestWithUser = mockRequestWithUser;
const mockResponse = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    res.send = jest.fn().mockReturnValue(res);
    res.cookie = jest.fn().mockReturnValue(res);
    res.clearCookie = jest.fn().mockReturnValue(res);
    return res;
};
exports.mockResponse = mockResponse;
exports.mockNext = jest.fn();
//# sourceMappingURL=testHelpers.js.map