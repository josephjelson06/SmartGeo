import supertest from 'supertest';
import express from 'express';
import { createTestDb, cleanupDatabase, createTestUser, generateTestToken, mockLocationData, mockEmergencyData } from '../utils/testHelpers';
import authRoutes from '../../routes/auth';
import emergencyRoutes from '../../routes/emergency';
import bcrypt from 'bcryptjs';

describe('Emergency Integration Tests', () => {
  let app: express.Application;
  let db: any;
  let user: any;
  let token: string;

  beforeAll(async () => {
    db = createTestDb();
    await db.migrate.latest();

    app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use('/api/emergency', emergencyRoutes);
  });

  afterAll(async () => {
    await db.destroy();
  });

  beforeEach(async () => {
    await cleanupDatabase(db);
    
    user = await createTestUser(db, {
      email: 'emergency@example.com',
      password: await bcrypt.hash('password123', 10),
      isVerified: true
    });
    
    token = generateTestToken(user.id);
  });

  describe('POST /api/emergency/alert', () => {
    const validEmergencyData = {
      type: 'medical',
      description: 'Test emergency alert',
      severity: 'high',
      latitude: 28.6139,
      longitude: 77.2090
    };

    it('should create emergency alert successfully', async () => {
      const response = await supertest(app)
        .post('/api/emergency/alert')
        .set('Authorization', `Bearer ${token}`)
        .send(validEmergencyData)
        .expect(201);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.type).toBe(validEmergencyData.type);
      expect(response.body.data.description).toBe(validEmergencyData.description);
    });

    it('should return 400 for invalid emergency type', async () => {
      const invalidData = {
        ...validEmergencyData,
        type: 'invalid_type'
      };

      const response = await supertest(app)
        .post('/api/emergency/alert')
        .set('Authorization', `Bearer ${token}`)
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.message).toContain('Invalid emergency type');
    });

    it('should return 400 for invalid severity level', async () => {
      const invalidData = {
        ...validEmergencyData,
        severity: 'invalid_severity'
      };

      const response = await supertest(app)
        .post('/api/emergency/alert')
        .set('Authorization', `Bearer ${token}`)
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.message).toContain('Invalid severity level');
    });

    it('should return 400 for missing required fields', async () => {
      const incompleteData = {
        type: 'medical'
        // Missing other required fields
      };

      const response = await supertest(app)
        .post('/api/emergency/alert')
        .set('Authorization', `Bearer ${token}`)
        .send(incompleteData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 401 for missing authentication', async () => {
      const response = await supertest(app)
        .post('/api/emergency/alert')
        .send(validEmergencyData)
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 400 for invalid coordinates', async () => {
      const invalidData = {
        ...validEmergencyData,
        latitude: 'invalid',
        longitude: 'invalid'
      };

      const response = await supertest(app)
        .post('/api/emergency/alert')
        .set('Authorization', `Bearer ${token}`)
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('GET /api/emergency/alerts', () => {
    beforeEach(async () => {
      // Create test emergency alerts
      await db('emergency_alerts').insert([
        {
          id: 'alert-1',
          userId: user.id,
          type: 'medical',
          description: 'Medical emergency',
          severity: 'high',
          latitude: 28.6139,
          longitude: 77.2090,
          status: 'active',
          created_at: new Date(),
          updated_at: new Date()
        },
        {
          id: 'alert-2',
          userId: user.id,
          type: 'security',
          description: 'Security threat',
          severity: 'medium',
          latitude: 28.6140,
          longitude: 77.2091,
          status: 'resolved',
          created_at: new Date(Date.now() - 3600000), // 1 hour ago
          updated_at: new Date()
        }
      ]);
    });

    it('should get all emergency alerts for user', async () => {
      const response = await supertest(app)
        .get('/api/emergency/alerts')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.data[0]).toHaveProperty('type');
      expect(response.body.data[0]).toHaveProperty('description');
    });

    it('should filter alerts by status', async () => {
      const response = await supertest(app)
        .get('/api/emergency/alerts?status=active')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].status).toBe('active');
    });

    it('should filter alerts by type', async () => {
      const response = await supertest(app)
        .get('/api/emergency/alerts?type=medical')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].type).toBe('medical');
    });

    it('should return 401 for missing authentication', async () => {
      const response = await supertest(app)
        .get('/api/emergency/alerts')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('PUT /api/emergency/alerts/:id/status', () => {
    let alertId: string;

    beforeEach(async () => {
      const alert = await db('emergency_alerts').insert({
        id: 'test-alert',
        userId: user.id,
        type: 'medical',
        description: 'Test alert',
        severity: 'high',
        latitude: 28.6139,
        longitude: 77.2090,
        status: 'active',
        created_at: new Date(),
        updated_at: new Date()
      });
      alertId = 'test-alert';
    });

    it('should update alert status successfully', async () => {
      const response = await supertest(app)
        .put(`/api/emergency/alerts/${alertId}/status`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'resolved' })
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data.status).toBe('resolved');
    });

    it('should return 400 for invalid status', async () => {
      const response = await supertest(app)
        .put(`/api/emergency/alerts/${alertId}/status`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'invalid_status' })
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 404 for non-existent alert', async () => {
      const response = await supertest(app)
        .put('/api/emergency/alerts/non-existent/status')
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'resolved' })
        .expect(404);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 401 for missing authentication', async () => {
      const response = await supertest(app)
        .put(`/api/emergency/alerts/${alertId}/status`)
        .send({ status: 'resolved' })
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('GET /api/emergency/nearby', () => {
    let otherUser: any;

    beforeEach(async () => {
      otherUser = await createTestUser(db, {
        id: 'other-user',
        email: 'other@example.com'
      });

      // Create emergency alerts from different users
      await db('emergency_alerts').insert([
        {
          id: 'nearby-1',
          userId: user.id,
          type: 'medical',
          description: 'Nearby emergency 1',
          severity: 'high',
          latitude: 28.6139,
          longitude: 77.2090,
          status: 'active',
          created_at: new Date(),
          updated_at: new Date()
        },
        {
          id: 'nearby-2',
          userId: otherUser.id,
          type: 'security',
          description: 'Nearby emergency 2',
          severity: 'medium',
          latitude: 28.6140, // Very close coordinates
          longitude: 77.2091,
          status: 'active',
          created_at: new Date(),
          updated_at: new Date()
        },
        {
          id: 'far-away',
          userId: otherUser.id,
          type: 'accident',
          description: 'Far away emergency',
          severity: 'low',
          latitude: 40.7128, // New York coordinates (far from Delhi)
          longitude: -74.0060,
          status: 'active',
          created_at: new Date(),
          updated_at: new Date()
        }
      ]);
    });

    it('should get nearby emergency alerts', async () => {
      const response = await supertest(app)
        .get('/api/emergency/nearby')
        .query({
          latitude: 28.6139,
          longitude: 77.2090,
          radius: 5000 // 5km radius
        })
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data.length).toBeGreaterThanOrEqual(2);
      expect(response.body.data.some((alert: any) => alert.id === 'nearby-1')).toBe(true);
      expect(response.body.data.some((alert: any) => alert.id === 'nearby-2')).toBe(true);
      expect(response.body.data.some((alert: any) => alert.id === 'far-away')).toBe(false);
    });

    it('should filter by emergency type', async () => {
      const response = await supertest(app)
        .get('/api/emergency/nearby')
        .query({
          latitude: 28.6139,
          longitude: 77.2090,
          radius: 5000,
          type: 'medical'
        })
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].type).toBe('medical');
    });

    it('should return 400 for missing coordinates', async () => {
      const response = await supertest(app)
        .get('/api/emergency/nearby')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 401 for missing authentication', async () => {
      const response = await supertest(app)
        .get('/api/emergency/nearby')
        .query({
          latitude: 28.6139,
          longitude: 77.2090,
          radius: 5000
        })
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('POST /api/emergency/test-alert', () => {
    it('should send test emergency alert', async () => {
      const response = await supertest(app)
        .post('/api/emergency/test-alert')
        .set('Authorization', `Bearer ${token}`)
        .send({
          message: 'This is a test emergency alert',
          type: 'test'
        })
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.message).toContain('Test alert sent');
    });

    it('should return 401 for missing authentication', async () => {
      const response = await supertest(app)
        .post('/api/emergency/test-alert')
        .send({
          message: 'This is a test emergency alert',
          type: 'test'
        })
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });
});