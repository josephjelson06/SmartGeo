import supertest from 'supertest';
import express from 'express';
import { createTestDb, cleanupDatabase, createTestUser, generateTestToken, mockLocationData } from '../utils/testHelpers';
import routes from '../../routes';
import { errorHandler } from '../../middleware/errorHandler';

describe('Location Integration Tests', () => {
  let app: express.Application;
  let db: any;
  let user: any;
  let token: string;

  beforeAll(async () => {
    // Setup test app
    app = express();
    app.use(express.json());
    app.use('/api', routes);
    app.use(errorHandler);

    // Setup test database
    db = createTestDb();
    await db.migrate.latest();
  });

  afterAll(async () => {
    await db.destroy();
  });

  beforeEach(async () => {
    await cleanupDatabase(db);
    user = await createTestUser(db);
    token = generateTestToken(user.id, user.email);
  });

  describe('POST /api/location/update', () => {
    const validLocationData = {
      latitude: 28.6139,
      longitude: 77.2090,
      accuracy: 10,
      altitude: 200,
      speed: 5.5,
      heading: 45,
      timestamp: new Date().toISOString()
    };

    it('should update location successfully', async () => {
      const response = await supertest(app)
        .post('/api/location/update')
        .set('Authorization', `Bearer ${token}`)
        .send(validLocationData)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('location');
      expect(response.body.data.location.latitude).toBe(validLocationData.latitude);
      expect(response.body.data.location.longitude).toBe(validLocationData.longitude);
      expect(response.body.data.location.userId).toBe(user.id);
    });

    it('should return 400 for invalid latitude', async () => {
      const invalidData = {
        ...validLocationData,
        latitude: 91 // Invalid latitude
      };

      const response = await supertest(app)
        .post('/api/location/update')
        .set('Authorization', `Bearer ${token}`)
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.message).toContain('Invalid latitude');
    });

    it('should return 400 for invalid longitude', async () => {
      const invalidData = {
        ...validLocationData,
        longitude: 181 // Invalid longitude
      };

      const response = await supertest(app)
        .post('/api/location/update')
        .set('Authorization', `Bearer ${token}`)
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.message).toContain('Invalid longitude');
    });

    it('should return 400 for missing required fields', async () => {
      const incompleteData = {
        latitude: 28.6139
        // Missing longitude
      };

      const response = await supertest(app)
        .post('/api/location/update')
        .set('Authorization', `Bearer ${token}`)
        .send(incompleteData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 401 for missing authentication', async () => {
      const response = await supertest(app)
        .post('/api/location/update')
        .send(validLocationData)
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should handle optional fields correctly', async () => {
      const minimalData = {
        latitude: 28.6139,
        longitude: 77.2090,
        accuracy: 10
      };

      const response = await supertest(app)
        .post('/api/location/update')
        .set('Authorization', `Bearer ${token}`)
        .send(minimalData)
        .expect(200);

      expect(response.body.data.location.latitude).toBe(minimalData.latitude);
      expect(response.body.data.location.longitude).toBe(minimalData.longitude);
    });

    it('should validate accuracy range', async () => {
      const invalidAccuracy = {
        ...validLocationData,
        accuracy: -5 // Negative accuracy
      };

      const response = await supertest(app)
        .post('/api/location/update')
        .set('Authorization', `Bearer ${token}`)
        .send(invalidAccuracy)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('GET /api/location/history', () => {
    beforeEach(async () => {
      // Create test location history
      const locations = [
        {
          userId: user.id,
          latitude: 28.6139,
          longitude: 77.2090,
          accuracy: 10,
          created_at: new Date(Date.now() - 3600000) // 1 hour ago
        },
        {
          userId: user.id,
          latitude: 28.6149,
          longitude: 77.2100,
          accuracy: 15,
          created_at: new Date(Date.now() - 1800000) // 30 minutes ago
        },
        {
          userId: user.id,
          latitude: 28.6159,
          longitude: 77.2110,
          accuracy: 8,
          created_at: new Date() // Now
        }
      ];

      await db('location_history').insert(locations);
    });

    it('should get location history', async () => {
      const response = await supertest(app)
        .get('/api/location/history')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data.locations).toHaveLength(3);
      expect(response.body.data.locations[0].latitude).toBe(28.6159); // Most recent first
    });

    it('should filter by date range', async () => {
      const startDate = new Date(Date.now() - 2700000).toISOString(); // 45 minutes ago
      const endDate = new Date().toISOString();

      const response = await supertest(app)
        .get('/api/location/history')
        .query({ startDate, endDate })
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data.locations).toHaveLength(2); // Last 2 locations
    });

    it('should limit results', async () => {
      const response = await supertest(app)
        .get('/api/location/history')
        .query({ limit: 2 })
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data.locations).toHaveLength(2);
    });

    it('should return 401 for missing authentication', async () => {
      const response = await supertest(app)
        .get('/api/location/history')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return empty array for user with no history', async () => {
      const newUser = await createTestUser(db, {
        id: 'new-user',
        email: 'new@example.com'
      });
      const newToken = generateTestToken(newUser.id, newUser.email);

      const response = await supertest(app)
        .get('/api/location/history')
        .set('Authorization', `Bearer ${newToken}`)
        .expect(200);

      expect(response.body.data.locations).toHaveLength(0);
    });
  });

  describe('GET /api/location/current', () => {
    beforeEach(async () => {
      // Create current location
      await db('location_history').insert({
        userId: user.id,
        latitude: 28.6139,
        longitude: 77.2090,
        accuracy: 10,
        altitude: 200,
        speed: 5.5,
        heading: 45,
        created_at: new Date()
      });
    });

    it('should get current location', async () => {
      const response = await supertest(app)
        .get('/api/location/current')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('location');
      expect(response.body.data.location.latitude).toBe(28.6139);
      expect(response.body.data.location.longitude).toBe(77.2090);
    });

    it('should return 404 for user with no location data', async () => {
      const newUser = await createTestUser(db, {
        id: 'new-user',
        email: 'new@example.com'
      });
      const newToken = generateTestToken(newUser.id, newUser.email);

      const response = await supertest(app)
        .get('/api/location/current')
        .set('Authorization', `Bearer ${newToken}`)
        .expect(404);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.message).toContain('No location data found');
    });

    it('should return 401 for missing authentication', async () => {
      const response = await supertest(app)
        .get('/api/location/current')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('GET /api/location/nearby-users', () => {
    let otherUser: any;

    beforeEach(async () => {
      otherUser = await createTestUser(db, {
        id: 'other-user',
        email: 'other@example.com'
      });

      // Create locations for both users
      await db('location_history').insert([
        {
          userId: user.id,
          latitude: 28.6139,
          longitude: 77.2090,
          accuracy: 10,
          created_at: new Date()
        },
        {
          userId: otherUser.id,
          latitude: 28.6140, // Very close
          longitude: 77.2091,
          accuracy: 15,
          created_at: new Date()
        }
      ]);
    });

    it('should get nearby users', async () => {
      const response = await supertest(app)
        .get('/api/location/nearby-users')
        .query({
          latitude: 28.6139,
          longitude: 77.2090,
          radius: 500 // 500m
        })
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data.users).toHaveLength(1); // Other user only
      expect(response.body.data.users[0]).toHaveProperty('distance');
      expect(response.body.data.users[0].id).toBe(otherUser.id);
    });

    it('should filter by radius', async () => {
      const response = await supertest(app)
        .get('/api/location/nearby-users')
        .query({
          latitude: 28.6139,
          longitude: 77.2090,
          radius: 10 // 10m - should exclude other user
        })
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data.users).toHaveLength(0);
    });

    it('should return 400 for missing location parameters', async () => {
      const response = await supertest(app)
        .get('/api/location/nearby-users')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 400 for invalid coordinates', async () => {
      const response = await supertest(app)
        .get('/api/location/nearby-users')
        .query({
          latitude: 91, // Invalid
          longitude: 77.2090,
          radius: 1000
        })
        .set('Authorization', `Bearer ${token}`)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 401 for missing authentication', async () => {
      const response = await supertest(app)
        .get('/api/location/nearby-users')
        .query({
          latitude: 28.6139,
          longitude: 77.2090,
          radius: 1000
        })
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('POST /api/location/share', () => {
    let otherUser: any;

    beforeEach(async () => {
      otherUser = await createTestUser(db, {
        id: 'other-user',
        email: 'other@example.com'
      });
    });

    it('should share location with another user', async () => {
      const shareData = {
        targetUserId: otherUser.id,
        duration: 3600, // 1 hour
        message: 'Sharing my location for safety'
      };

      const response = await supertest(app)
        .post('/api/location/share')
        .set('Authorization', `Bearer ${token}`)
        .send(shareData)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('share');
      expect(response.body.data.share.fromUserId).toBe(user.id);
      expect(response.body.data.share.toUserId).toBe(otherUser.id);
    });

    it('should return 400 for invalid target user', async () => {
      const shareData = {
        targetUserId: 'non-existent-user',
        duration: 3600
      };

      const response = await supertest(app)
        .post('/api/location/share')
        .set('Authorization', `Bearer ${token}`)
        .send(shareData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 400 for sharing with self', async () => {
      const shareData = {
        targetUserId: user.id,
        duration: 3600
      };

      const response = await supertest(app)
        .post('/api/location/share')
        .set('Authorization', `Bearer ${token}`)
        .send(shareData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.message).toContain('Cannot share location with yourself');
    });

    it('should return 400 for invalid duration', async () => {
      const shareData = {
        targetUserId: otherUser.id,
        duration: -100 // Negative duration
      };

      const response = await supertest(app)
        .post('/api/location/share')
        .set('Authorization', `Bearer ${token}`)
        .send(shareData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 401 for missing authentication', async () => {
      const response = await supertest(app)
        .post('/api/location/share')
        .send({ targetUserId: otherUser.id, duration: 3600 })
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('DELETE /api/location/share/:shareId', () => {
    let shareId: string;
    let otherUser: any;

    beforeEach(async () => {
      otherUser = await createTestUser(db, {
        id: 'other-user',
        email: 'other@example.com'
      });

      const [share] = await db('location_shares').insert({
        fromUserId: user.id,
        toUserId: otherUser.id,
        expiresAt: new Date(Date.now() + 3600000), // 1 hour from now
        isActive: true,
        created_at: new Date()
      }).returning('*');
      shareId = share.id;
    });

    it('should stop location sharing', async () => {
      const response = await supertest(app)
        .delete(`/api/location/share/${shareId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.message).toContain('Location sharing stopped');
    });

    it('should return 404 for non-existent share', async () => {
      const response = await supertest(app)
        .delete('/api/location/share/non-existent-id')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 403 for unauthorized access', async () => {
      const otherToken = generateTestToken(otherUser.id, otherUser.email);

      const response = await supertest(app)
        .delete(`/api/location/share/${shareId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 401 for missing authentication', async () => {
      const response = await supertest(app)
        .delete(`/api/location/share/${shareId}`)
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });
});