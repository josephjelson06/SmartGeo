import { Request, Response, NextFunction } from 'express';
import * as jwt from 'jsonwebtoken';
import { config } from '../config/config';
import { logger, securityLogger } from '../utils/logger';
// import { redisUtils } from '../utils/redis'; // TODO: Fix Redis integration
import { dbQueries } from '../config/database';

// Extend Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
        permissions: string[];
        sessionId: string;
      };
    }
  }
}

interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  sessionId: string;
  iat: number;
  exp: number;
}

// Main authentication middleware
export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractToken(req);
    
    if (!token) {
      securityLogger.loginFailure('', 'No token provided', req.ip, req.get('User-Agent'));
      res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.',
        code: 'NO_TOKEN'
      });
      return;
    }

    // Verify JWT token
    const decoded = jwt.verify(token, config.jwt.secret) as JWTPayload;
    
    // Check if session exists in Redis
    // TODO: Get session data from Redis
    // TODO: Get session data from Redis
    // const sessionData = await redisUtils.session.get(decoded.sessionId);
    const sessionData = null; // Temporarily skip session validation
    if (!sessionData) {
      securityLogger.loginFailure(decoded.email, 'Session expired', req.ip, req.get('User-Agent'));
      res.status(401).json({
        success: false,
        message: 'Session expired. Please login again.',
        code: 'SESSION_EXPIRED'
      });
      return;
    }

    // Verify user still exists and is active
    const user = await dbQueries.users.findById(decoded.userId);
    if (!user || !user.is_active) {
      securityLogger.suspiciousActivity(
        decoded.userId, 
        'Inactive user attempted access', 
        req.ip, 
        { email: decoded.email }
      );
      res.status(401).json({
        success: false,
        message: 'User account is inactive.',
        code: 'USER_INACTIVE'
      });
      return;
    }

    // Check if user role/permissions have changed
    if (user.role !== decoded.role) {
      securityLogger.suspiciousActivity(
        decoded.userId, 
        'Role mismatch in token', 
        req.ip, 
        { tokenRole: decoded.role, actualRole: user.role }
      );
      res.status(401).json({
        success: false,
        message: 'User permissions have changed. Please login again.',
        code: 'ROLE_CHANGED'
      });
      return;
    }

    // TODO: Implement Redis session management
    // const sessionTTL = await redisUtils.session.get(`${decoded.sessionId}:ttl`);
    // if (sessionTTL && sessionTTL < Date.now() + 3600000) { // If less than 1 hour remaining
    //   await redisUtils.session.extend(decoded.sessionId, 86400); // Extend by 24 hours
    // }

    // Attach user info to request
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      permissions: user.permissions || [],
      sessionId: decoded.sessionId
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      securityLogger.loginFailure('', `Invalid token: ${error.message}`, req.ip || 'unknown', req.get('User-Agent'));
      res.status(401).json({
        success: false,
        message: 'Invalid token.',
        code: 'INVALID_TOKEN'
      });
      return;
    }

    if (error instanceof jwt.TokenExpiredError) {
      securityLogger.loginFailure('', 'Token expired', req.ip || 'unknown', req.get('User-Agent'));
      res.status(401).json({
        success: false,
        message: 'Token expired. Please login again.',
        code: 'TOKEN_EXPIRED'
      });
      return;
    }

    logger.error('Authentication middleware error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error during authentication.',
      code: 'AUTH_ERROR'
    });
  }
};

// Optional authentication middleware (doesn't fail if no token)
export const optionalAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractToken(req);
    
    if (!token) {
      next();
      return;
    }

    // Try to verify token, but don't fail if invalid
    const decoded = jwt.verify(token, config.jwt.secret) as JWTPayload;
    // TODO: Implement Redis session validation
    // const sessionData = await redisUtils.session.get(decoded.sessionId);
    
    // Temporarily skip session validation
    if (true) { // if (sessionData) {
      const user = await dbQueries.users.findById(decoded.userId);
      if (user && user.is_active) {
        req.user = {
          id: decoded.userId,
          email: decoded.email,
          role: decoded.role,
          permissions: user.permissions || [],
          sessionId: decoded.sessionId
        };
      }
    }

    next();
  } catch (error) {
    // Ignore authentication errors in optional middleware
    next();
  }
};

// Role-based authorization middleware
export const requireRole = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required.',
        code: 'AUTH_REQUIRED'
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      securityLogger.suspiciousActivity(
        req.user.id,
        'Unauthorized role access attempt',
        req.ip || 'unknown',
        { userRole: req.user.role, requiredRoles: allowedRoles, endpoint: req.path }
      );
      res.status(403).json({
        success: false,
        message: 'Insufficient permissions.',
        code: 'INSUFFICIENT_PERMISSIONS'
      });
      return;
    }

    next();
  };
};

// Permission-based authorization middleware
export const requirePermission = (requiredPermissions: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required.',
        code: 'AUTH_REQUIRED'
      });
      return;
    }

    const hasPermission = requiredPermissions.every(permission => 
      req.user!.permissions.includes(permission)
    );

    if (!hasPermission) {
      securityLogger.suspiciousActivity(
        req.user.id,
        'Unauthorized permission access attempt',
        req.ip || 'unknown',
        { 
          userPermissions: req.user.permissions, 
          requiredPermissions, 
          endpoint: req.path 
        }
      );
      res.status(403).json({
        success: false,
        message: 'Insufficient permissions.',
        code: 'INSUFFICIENT_PERMISSIONS'
      });
      return;
    }

    next();
  };
};

// Admin only middleware
export const requireAdmin = requireRole(['admin', 'super_admin']);

// Emergency responder middleware
export const requireEmergencyResponder = requireRole(['admin', 'police', 'medical', 'fire_department']);

// Tourist or admin middleware
export const requireTouristOrAdmin = requireRole(['tourist', 'admin', 'super_admin']);

// Self or admin access middleware (for accessing own data)
export const requireSelfOrAdmin = (userIdParam: string = 'id') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required.',
        code: 'AUTH_REQUIRED'
      });
      return;
    }

    const targetUserId = req.params[userIdParam];
    const isAdmin = ['admin', 'super_admin'].includes(req.user.role);
    const isSelf = req.user.id === targetUserId;

    if (!isAdmin && !isSelf) {
      securityLogger.suspiciousActivity(
        req.user.id,
        'Unauthorized access to other user data',
        req.ip || 'unknown',
        { targetUserId, endpoint: req.path }
      );
      res.status(403).json({
        success: false,
        message: 'You can only access your own data.',
        code: 'ACCESS_DENIED'
      });
      return;
    }

    next();
  };
};

// API key authentication middleware (for external services)
export const requireApiKey = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const apiKey = req.headers['x-api-key'] as string;
    
    if (!apiKey) {
      res.status(401).json({
        success: false,
        message: 'API key required.',
        code: 'API_KEY_REQUIRED'
      });
      return;
    }

    // Validate API key (implement your API key validation logic)
    const isValidApiKey = await validateApiKey(apiKey);
    
    if (!isValidApiKey) {
      securityLogger.suspiciousActivity(
        '',
        'Invalid API key used',
        req.ip || 'unknown',
        { apiKey: apiKey.substring(0, 8) + '...', endpoint: req.path }
      );
      res.status(401).json({
        success: false,
        message: 'Invalid API key.',
        code: 'INVALID_API_KEY'
      });
      return;
    }

    next();
  } catch (error) {
    logger.error('API key authentication error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error during API key authentication.',
      code: 'API_KEY_ERROR'
    });
  }
};

// Helper function to extract token from request
function extractToken(req: Request): string | null {
  // Check Authorization header
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  // Check query parameter (for WebSocket connections)
  if (req.query.token && typeof req.query.token === 'string') {
    return req.query.token;
  }

  // Check cookie (if using cookie-based auth)
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }

  return null;
}

// Helper function to validate API key
async function validateApiKey(apiKey: string): Promise<boolean> {
  try {
    // TODO: Check cached API key
    // const cachedKey = await redisUtils.cache.get(`apikey:${apiKey}`);
    // if (cachedKey) {
    //   return cachedKey === 'valid';
    // }

    // Validate against database (implement your logic)
    // For now, return false as placeholder
    const isValid = false; // Replace with actual validation
    
    // TODO: Cache the API key validation result
    // await redisUtils.cache.set(`apikey:${apiKey}`, isValid ? 'valid' : 'invalid', 3600);
    
    return isValid;
  } catch (error) {
    logger.error('API key validation error:', error);
    return false;
  }
}

export default authMiddleware;