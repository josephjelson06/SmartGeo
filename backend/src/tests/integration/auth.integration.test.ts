import supertest from 'supertest';
import express from 'express';
import { createTestDb, cleanupDatabase, createTestUser, generateTestToken } from '../utils/testHelpers';
import routes from '../../routes';
import { errorHandler } from '../../middleware/errorHandler';
import bcrypt from 'bcryptjs';

describe('Auth Integration Tests', () => {
  let app: express.Application;
  let db: any;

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
  });

  describe('POST /api/auth/register', () => {
    const validUserData = {
      email: 'test@example.com',
      password: 'password123',
      firstName: 'Test',
      lastName: 'User',
      phone: '+1234567890'
    };

    it('should register a new user successfully', async () => {
      const response = await supertest(app)
        .post('/api/auth/register')
        .send(validUserData)
        .expect(201);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('user');
      expect(response.body.data).toHaveProperty('token');
      expect(response.body.data).toHaveProperty('refreshToken');
      expect(response.body.data.user.email).toBe(validUserData.email);
      expect(response.body.data.user).not.toHaveProperty('password');
    });

    it('should return 400 for invalid email format', async () => {
      const invalidData = {
        ...validUserData,
        email: 'invalid-email'
      };

      const response = await supertest(app)
        .post('/api/auth/register')
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('message');
    });

    it('should return 400 for weak password', async () => {
      const invalidData = {
        ...validUserData,
        password: '123' // Too short
      };

      const response = await supertest(app)
        .post('/api/auth/register')
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 409 for duplicate email', async () => {
      // First registration
      await supertest(app)
        .post('/api/auth/register')
        .send(validUserData)
        .expect(201);

      // Second registration with same email
      const response = await supertest(app)
        .post('/api/auth/register')
        .send(validUserData)
        .expect(409);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.message).toContain('already registered');
    });

    it('should return 400 for missing required fields', async () => {
      const incompleteData = {
        email: 'test@example.com'
        // Missing other required fields
      };

      const response = await supertest(app)
        .post('/api/auth/register')
        .send(incompleteData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await createTestUser(db, {
        email: 'test@example.com',
        password: await bcrypt.hash('password123', 10),
        isVerified: true
      });
    });

    it('should login with valid credentials', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'password123'
      };

      const response = await supertest(app)
        .post('/api/auth/login')
        .send(loginData)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('user');
      expect(response.body.data).toHaveProperty('token');
      expect(response.body.data).toHaveProperty('refreshToken');
      expect(response.body.data.user.email).toBe(loginData.email);
    });

    it('should return 401 for invalid credentials', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'wrongpassword'
      };

      const response = await supertest(app)
        .post('/api/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.message).toContain('Invalid credentials');
    });

    it('should return 401 for unverified user', async () => {
      await db('users')
        .where({ email: 'test@example.com' })
        .update({ isVerified: false });

      const loginData = {
        email: 'test@example.com',
        password: 'password123'
      };

      const response = await supertest(app)
        .post('/api/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.message).toContain('verify your email');
    });

    it('should return 400 for missing credentials', async () => {
      const response = await supertest(app)
        .post('/api/auth/login')
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('POST /api/auth/refresh', () => {
    let user: any;
    let validRefreshToken: string;

    beforeEach(async () => {
      user = await createTestUser(db);
      const jwt = require('jsonwebtoken');
      validRefreshToken = jwt.sign(
        { userId: user.id, type: 'refresh' },
        process.env.JWT_REFRESH_SECRET || 'test-refresh-secret',
        { expiresIn: '7d' }
      );
    });

    it('should refresh tokens with valid refresh token', async () => {
      const response = await supertest(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: validRefreshToken })
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('token');
      expect(response.body.data).toHaveProperty('refreshToken');
      expect(response.body.data).toHaveProperty('user');
    });

    it('should return 401 for invalid refresh token', async () => {
      const response = await supertest(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid.token.here' })
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.message).toContain('Invalid refresh token');
    });

    it('should return 400 for missing refresh token', async () => {
      const response = await supertest(app)
        .post('/api/auth/refresh')
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('POST /api/auth/logout', () => {
    let user: any;
    let token: string;

    beforeEach(async () => {
      user = await createTestUser(db);
      token = generateTestToken(user.id, user.email);
    });

    it('should logout successfully with valid token', async () => {
      const response = await supertest(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.message).toContain('Logged out successfully');
    });

    it('should return 401 for missing token', async () => {
      const response = await supertest(app)
        .post('/api/auth/logout')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 401 for invalid token', async () => {
      const response = await supertest(app)
        .post('/api/auth/logout')
        .set('Authorization', 'Bearer invalid.token.here')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('GET /api/auth/profile', () => {
    let user: any;
    let token: string;

    beforeEach(async () => {
      user = await createTestUser(db);
      token = generateTestToken(user.id, user.email);
    });

    it('should get user profile with valid token', async () => {
      const response = await supertest(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('user');
      expect(response.body.data.user.id).toBe(user.id);
      expect(response.body.data.user.email).toBe(user.email);
      expect(response.body.data.user).not.toHaveProperty('password');
    });

    it('should return 401 for missing token', async () => {
      const response = await supertest(app)
        .get('/api/auth/profile')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 401 for invalid token', async () => {
      const response = await supertest(app)
        .get('/api/auth/profile')
        .set('Authorization', 'Bearer invalid.token.here')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('PUT /api/auth/profile', () => {
    let user: any;
    let token: string;

    beforeEach(async () => {
      user = await createTestUser(db);
      token = generateTestToken(user.id, user.email);
    });

    it('should update user profile successfully', async () => {
      const updateData = {
      firstName: 'Updated',
      lastName: 'Name',
      phone: '+9876543210'
    };

      const response = await supertest(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .send(updateData)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data.user.firstName).toBe(updateData.firstName);
    expect(response.body.data.user.lastName).toBe(updateData.lastName);
    expect(response.body.data.user.phone).toBe(updateData.phone);
    });

    it('should return 400 for invalid phone number format', async () => {
      const updateData = {
      phone: 'invalid-phone'
    };

      const response = await supertest(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .send(updateData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should return 401 for missing token', async () => {
      const response = await supertest(app)
        .put('/api/auth/profile')
        .send({ firstName: 'Test' })
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });
});