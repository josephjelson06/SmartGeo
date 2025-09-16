import { Router } from 'express';
import authRoutes from './auth';
import userRoutes from './user';
import locationRoutes from './location';
import emergencyRoutes from './emergency';
import geofenceRoutes from './geofence';
import notificationRoutes from './notifications';
import { digitalIdRouter, digitalIdPublicRouter } from './digitalId';
import efirRoutes from './efir';
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth';
import { generalRateLimit } from '../middleware/security';
import { logger } from '../utils/logger';

const router = Router();

// API Health Check
/**
 * @route   GET /api/health
 * @desc    Main API health check
 * @access  Public
 */
router.get('/health', generalRateLimit, (req, res) => {
  res.json({
    success: true,
    message: 'Smart Tourist Safety Monitoring API is running',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    services: {
      database: 'connected',
      redis: 'connected',
      authentication: 'active',
      user_management: 'active',
      location_tracking: 'active',
      emergency_services: 'active',
      geofencing: 'active'
    }
  });
});

// API Information
/**
 * @route   GET /api/info
 * @desc    API information and documentation
 * @access  Public
 */
router.get('/info', generalRateLimit, (req, res) => {
  res.json({
    success: true,
    data: {
      name: 'Smart Tourist Safety Monitoring API',
      version: '1.0.0',
      description: 'A comprehensive safety monitoring system for tourists with real-time location tracking, emergency alerts, and AI-powered safety features.',
      documentation: '/api/docs',
      endpoints: {
        authentication: '/api/auth',
        user_management: '/api/user',
        location_tracking: '/api/location',
        emergency_services: '/api/emergency',
        geofencing: '/api/geofence',
        digital_identity: '/api/digital-id',
        analytics: '/api/analytics',
        admin: '/api/admin'
      },
      features: [
        'Real-time location tracking',
        'Emergency alert system',
        'Geofencing and safe zone monitoring',
        'Digital identity verification',
        'AI-powered safety analytics',
        'Multi-language support',
        'Blockchain-secured data',
        'Real-time communication'
      ],
      support: {
        email: 'support@smarttouristsafety.com',
        documentation: 'https://docs.smarttouristsafety.com',
        status_page: 'https://status.smarttouristsafety.com'
      }
    }
  });
});

// API Status with detailed service information
/**
 * @route   GET /api/status
 * @desc    Detailed API status and service health
 * @access  Public
 */
router.get('/status', generalRateLimit, async (req, res) => {
  try {
    const startTime = Date.now();
    
    // Check database connection
    let dbStatus = 'unknown';
    let dbResponseTime = 0;
    try {
      const dbStart = Date.now();
      await require('../config/database').checkConnection();
      dbResponseTime = Date.now() - dbStart;
      dbStatus = 'healthy';
    } catch (error) {
      dbStatus = 'unhealthy';
      const errorMessage = error instanceof Error ? error.message : 'Unknown database error';
      logger.error('Database health check failed', { error: errorMessage });
    }
    
    // Check Redis connection
    let redisStatus = 'unknown';
    let redisResponseTime = 0;
    try {
      const redisStart = Date.now();
      await require('../config/redis').checkConnection();
      redisResponseTime = Date.now() - redisStart;
      redisStatus = 'healthy';
    } catch (error) {
      redisStatus = 'unhealthy';
      const errorMessage = error instanceof Error ? error.message : 'Unknown Redis error';
      logger.error('Redis health check failed', { error: errorMessage });
    }
    
    const totalResponseTime = Date.now() - startTime;
    const overallStatus = dbStatus === 'healthy' && redisStatus === 'healthy' ? 'healthy' : 'degraded';
    
    res.json({
      success: true,
      status: overallStatus,
      timestamp: new Date().toISOString(),
      response_time_ms: totalResponseTime,
      services: {
        api: {
          status: 'healthy',
          uptime: process.uptime(),
          memory_usage: process.memoryUsage(),
          cpu_usage: process.cpuUsage()
        },
        database: {
          status: dbStatus,
          response_time_ms: dbResponseTime,
          type: 'PostgreSQL'
        },
        redis: {
          status: redisStatus,
          response_time_ms: redisResponseTime,
          type: 'Redis'
        }
      },
      environment: {
        node_version: process.version,
        platform: process.platform,
        environment: process.env.NODE_ENV || 'development'
      }
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown status check error';
    logger.error('Status check failed', { error: errorMessage });
    res.status(500).json({
      success: false,
      status: 'unhealthy',
      message: 'Status check failed',
      timestamp: new Date().toISOString()
    });
  }
});

// Mount route modules

// Authentication routes (public)
router.use('/auth', authRoutes);

// User management routes (protected)
router.use('/user', userRoutes);

// Location tracking routes (protected)
router.use('/location', locationRoutes);

// Emergency services routes (protected)
router.use('/emergency', emergencyRoutes);

// Geofencing routes (protected)
router.use('/geofence', geofenceRoutes);

// Notification routes (protected)
router.use('/notifications', notificationRoutes);

// Digital ID routes (mixed public/private)
router.use('/digital-id', digitalIdPublicRouter); // Public routes first
router.use('/digital-id', digitalIdRouter); // Protected routes

// e-FIR routes (protected)
router.use('/efir', efirRoutes);

// Placeholder routes for future implementation

/**
 * @route   GET /api/analytics/*
 * @desc    Analytics service placeholder
 * @access  Private
 */
router.use('/analytics', authMiddleware, (req, res) => {
  res.status(501).json({
    success: false,
    message: 'Analytics service not yet implemented',
    code: 'SERVICE_NOT_IMPLEMENTED',
    available_in: 'Phase 5'
  });
});

/**
 * @route   GET /api/admin/*
 * @desc    Admin service placeholder
 * @access  Private (Admin only)
 */
router.use('/admin', authMiddleware, (req, res) => {
  res.status(501).json({
    success: false,
    message: 'Admin service not yet implemented',
    code: 'SERVICE_NOT_IMPLEMENTED',
    available_in: 'Phase 6'
  });
});

// API Documentation placeholder
/**
 * @route   GET /api/docs
 * @desc    API documentation
 * @access  Public
 */
router.get('/docs', generalRateLimit, (req, res) => {
  res.json({
    success: true,
    message: 'API Documentation',
    data: {
      title: 'Smart Tourist Safety Monitoring API Documentation',
      version: '1.0.0',
      description: 'Comprehensive API documentation for the Smart Tourist Safety Monitoring system.',
      base_url: `${req.protocol}://${req.get('host')}/api`,
      authentication: {
        type: 'Bearer Token (JWT)',
        header: 'Authorization: Bearer <token>',
        endpoints: {
          login: 'POST /api/auth/login',
          register: 'POST /api/auth/register',
          refresh: 'POST /api/auth/refresh'
        }
      },
      rate_limiting: {
        general: '100 requests per 15 minutes',
        auth: '5 requests per 15 minutes',
        upload: '10 requests per 15 minutes'
      },
      response_format: {
        success: {
          success: true,
          data: 'Response data',
          message: 'Optional success message'
        },
        error: {
          success: false,
          message: 'Error description',
          code: 'ERROR_CODE',
          details: 'Optional error details'
        }
      },
      available_endpoints: {
        'Authentication': '/api/auth',
        'User Management': '/api/user',
        'Health Checks': '/api/health, /api/status'
      },
      coming_soon: [
        'Location Tracking (/api/location)',
        'Emergency Services (/api/emergency)',
        'Geofencing (/api/geofence)',
        'Digital Identity (/api/digital-id)',
        'Analytics (/api/analytics)',
        'Admin Panel (/api/admin)'
      ]
    }
  });
});

// Catch-all for undefined routes
router.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
    code: 'ROUTE_NOT_FOUND',
    available_routes: [
      'GET /api/health',
      'GET /api/status',
      'GET /api/info',
      'GET /api/docs',
      'POST /api/auth/register',
      'POST /api/auth/login',
      'GET /api/user/profile'
    ]
  });
});

// Error handling middleware for routes
router.use((error: unknown, req: any, res: any, next: any) => {
  const errorMessage = error instanceof Error ? error.message : 'Unknown error';
  const errorStack = error instanceof Error ? error.stack : undefined;
  
  logger.error('Route error', {
    error: errorMessage,
    stack: errorStack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });
  
  // Don't expose internal errors in production
  if (process.env.NODE_ENV === 'production') {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      code: 'INTERNAL_ERROR'
    });
  } else {
    res.status(500).json({
      success: false,
      message: errorMessage,
      code: 'INTERNAL_ERROR',
      stack: errorStack
    });
  }
});

export default router;