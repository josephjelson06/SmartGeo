import supertest from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import knex from 'knex';
import { Express } from 'express';

// Test database configuration
export const getTestDbConfig = () => ({
  client: 'sqlite3',
  connection: {
    filename: ':memory:'
  },
  useNullAsDefault: true,
  migrations: {
    directory: './src/migrations'
  }
});

// Create test database instance
export const createTestDb = () => {
  return knex(getTestDbConfig());
};

// Generate test JWT token
export const generateTestToken = (userId: string, email: string = 'test@example.com') => {
  return jwt.sign(
    { userId, email },
    process.env.JWT_SECRET || 'test-jwt-secret',
    { expiresIn: '1h' }
  );
};

// Create test user data
export const createTestUser = async (db: any, overrides: Partial<any> = {}) => {
  const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const userData = {
    id: userId,
    email: 'test@example.com',
    password: await bcrypt.hash('password123', 10),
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

// Create authenticated request helper
export const createAuthenticatedRequest = (app: Express, token: string) => {
  const agent = supertest(app);
  return {
    get: (url: string) => agent.get(url).set('Authorization', `Bearer ${token}`),
    post: (url: string) => agent.post(url).set('Authorization', `Bearer ${token}`),
    put: (url: string) => agent.put(url).set('Authorization', `Bearer ${token}`),
    delete: (url: string) => agent.delete(url).set('Authorization', `Bearer ${token}`),
    patch: (url: string) => agent.patch(url).set('Authorization', `Bearer ${token}`)
  };
};

// Mock location data
export const mockLocationData = {
  id: `location_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
  latitude: 28.6139,
  longitude: 77.2090,
  accuracy: 10,
  timestamp: new Date().toISOString()
};

// Mock emergency data
export const mockEmergencyData = {
  id: `emergency_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
  type: 'medical',
  description: 'Test emergency',
  location: mockLocationData,
  severity: 'high'
};

// Mock geofence data
export const mockGeofenceData = {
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

// Mock digital ID data
export const mockDigitalIdData = {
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

// Database cleanup helper
export const cleanupDatabase = async (db: knex.Knex) => {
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
    } catch (error) {
      // Table might not exist, ignore error
    }
  }
};

// Wait helper for async operations
export const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Mock request with user context
export const mockRequestWithUser = (userId: string, email: string = 'test@example.com') => {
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

// Mock response object
export const mockResponse = () => {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.cookie = jest.fn().mockReturnValue(res);
  res.clearCookie = jest.fn().mockReturnValue(res);
  return res;
};

// Mock next function
export const mockNext = jest.fn();