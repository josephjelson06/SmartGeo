import { Request, Response } from 'express';
import { AuthUtils, PasswordValidator } from '../utils/auth';
import { dbQueries } from '../config/database';
import { logger, securityLogger } from '../utils/logger';
import { redisUtils } from '../config/redis';
// Validation will be handled by middleware

// Registration request interface
interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role?: string;
}

// Login request interface
interface LoginRequest {
  email: string;
  password: string;
}

// Refresh token request interface
interface RefreshTokenRequest {
  refreshToken: string;
}

// Auth Controller Class
export class AuthController {
  // User registration
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const { email, password, firstName, lastName, phone, role = 'tourist' }: RegisterRequest = req.body;

      // Input validation is handled by middleware

      // Validate password strength
      const passwordValidation = PasswordValidator.validate(password);
      if (!passwordValidation.isValid) {
        res.status(400).json({
          success: false,
          message: 'Password does not meet security requirements',
          errors: passwordValidation.errors
        });
        return;
      }

      // Check if user already exists
      const existingUser = await dbQueries.users.findByEmail(email);
      if (existingUser) {
        securityLogger.loginFailure(email, 'Registration attempt with existing email', req.ip, req.get('User-Agent'));
        res.status(409).json({
          success: false,
          message: 'User with this email already exists',
          code: 'USER_EXISTS'
        });
        return;
      }

      // Hash password
      const hashedPassword = await AuthUtils.hashPassword(password);

      // Create user
      const userData = {
        email: email.toLowerCase(),
        password: hashedPassword,
        first_name: firstName,
        last_name: lastName,
        phone: phone || null,
        role: role,
        status: 'active',
        email_verified: false,
        token_version: 1,
        created_at: new Date(),
        updated_at: new Date()
      };

      const [newUser] = await dbQueries.users.create(userData);

      // Generate tokens
      const tokenPair = AuthUtils.generateTokenPair({
        userId: newUser.id,
        email: newUser.email,
        role: newUser.role
      }, newUser.token_version);

      // Store refresh token in Redis (optional)
      try {
        await redisUtils.session.set(
          `refresh_token:${newUser.id}`,
          { refreshToken: tokenPair.refreshToken, tokenVersion: newUser.token_version },
          7 * 24 * 60 * 60 // 7 days
        );
      } catch (redisError) {
        logger.warn('Failed to store refresh token in Redis:', redisError);
      }

      // Log successful registration
      securityLogger.loginSuccess(newUser.email, req.ip, req.get('User-Agent'));
      logger.info(`New user registered: ${newUser.email}`);

      res.status(201).json({
        success: true,
        message: 'User registered successfully',
        data: {
          user: {
            id: newUser.id,
            email: newUser.email,
            firstName: newUser.first_name,
            lastName: newUser.last_name,
            role: newUser.role,
            status: newUser.status,
            emailVerified: newUser.email_verified
          },
          tokens: tokenPair
        }
      });
    } catch (error) {
      logger.error('Registration error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during registration',
        code: 'REGISTRATION_ERROR'
      });
    }
  }

  // User login
  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password }: LoginRequest = req.body;

      // Input validation is handled by middleware

      // Find user by email
      const user = await dbQueries.users.findByEmail(email.toLowerCase());
      if (!user) {
        securityLogger.loginFailure(email, 'User not found', req.ip, req.get('User-Agent'));
        res.status(401).json({
          success: false,
          message: 'Invalid email or password',
          code: 'INVALID_CREDENTIALS'
        });
        return;
      }

      // Check if user is active
      if (user.status !== 'active') {
        securityLogger.loginFailure(email, `User status: ${user.status}`, req.ip, req.get('User-Agent'));
        res.status(401).json({
          success: false,
          message: 'Account is not active',
          code: 'ACCOUNT_INACTIVE'
        });
        return;
      }

      // Verify password
      const isPasswordValid = await AuthUtils.comparePassword(password, user.password);
      if (!isPasswordValid) {
        securityLogger.loginFailure(email, 'Invalid password', req.ip, req.get('User-Agent'));
        res.status(401).json({
          success: false,
          message: 'Invalid email or password',
          code: 'INVALID_CREDENTIALS'
        });
        return;
      }

      // Generate tokens
      const tokenPair = AuthUtils.generateTokenPair({
        userId: user.id,
        email: user.email,
        role: user.role
      }, user.token_version);

      // Store refresh token in Redis (optional)
      try {
        await redisUtils.session.set(
          `refresh_token:${user.id}`,
          { refreshToken: tokenPair.refreshToken, tokenVersion: user.token_version },
          7 * 24 * 60 * 60 // 7 days
        );
      } catch (redisError) {
        logger.warn('Failed to store refresh token in Redis:', redisError);
      }

      // Update last login
      await dbQueries.users.update(user.id.toString(), {
        last_login: new Date(),
        updated_at: new Date()
      });

      // Log successful login
      securityLogger.loginSuccess(user.email, req.ip, req.get('User-Agent'));
      logger.info(`User logged in: ${user.email}`);

      res.status(200).json({
        success: true,
        message: 'Login successful',
        data: {
          user: {
            id: user.id,
            email: user.email,
            firstName: user.first_name,
            lastName: user.last_name,
            role: user.role,
            status: user.status,
            emailVerified: user.email_verified,
            lastLogin: user.last_login
          },
          tokens: tokenPair
        }
      });
    } catch (error) {
      logger.error('Login error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during login',
        code: 'LOGIN_ERROR'
      });
    }
  }

  // Refresh access token
  static async refreshToken(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken }: RefreshTokenRequest = req.body;

      if (!refreshToken) {
        res.status(400).json({
          success: false,
          message: 'Refresh token is required',
          code: 'REFRESH_TOKEN_MISSING'
        });
        return;
      }

      // Verify refresh token
      const decoded = AuthUtils.verifyRefreshToken(refreshToken);
      
      // Find user
      const user = await dbQueries.users.findById(decoded.userId.toString());
      if (!user) {
        res.status(401).json({
          success: false,
          message: 'User not found',
          code: 'USER_NOT_FOUND'
        });
        return;
      }

      // Check if user is active
      if (user.status !== 'active') {
        res.status(401).json({
          success: false,
          message: 'Account is not active',
          code: 'ACCOUNT_INACTIVE'
        });
        return;
      }

      // Check token version (for token revocation)
      if (user.token_version !== decoded.tokenVersion) {
        res.status(401).json({
          success: false,
          message: 'Refresh token has been revoked',
          code: 'TOKEN_REVOKED'
        });
        return;
      }

      // Generate new access token
      const newAccessToken = AuthUtils.generateAccessToken({
        userId: user.id,
        email: user.email,
        role: user.role
      });

      logger.info(`Access token refreshed for user: ${user.email}`);

      res.status(200).json({
        success: true,
        message: 'Token refreshed successfully',
        data: {
          accessToken: newAccessToken,
          expiresIn: '15m' // Access token expiry
        }
      });
    } catch (error) {
      logger.error('Token refresh error:', error);
      
      if (error instanceof Error) {
        if (error.message.includes('expired')) {
          res.status(401).json({
            success: false,
            message: 'Refresh token expired',
            code: 'REFRESH_TOKEN_EXPIRED'
          });
          return;
        }
        
        if (error.message.includes('invalid')) {
          res.status(401).json({
            success: false,
            message: 'Invalid refresh token',
            code: 'REFRESH_TOKEN_INVALID'
          });
          return;
        }
      }

      res.status(500).json({
        success: false,
        message: 'Internal server error during token refresh',
        code: 'TOKEN_REFRESH_ERROR'
      });
    }
  }

  // Logout user
  static async logout(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        res.status(400).json({
          success: false,
          message: 'User ID not found in request',
          code: 'USER_ID_MISSING'
        });
        return;
      }

      // Remove refresh token from Redis (optional)
      try {
        await redisUtils.session.delete(`refresh_token:${userId}`);
      } catch (redisError) {
        logger.warn('Failed to remove refresh token from Redis:', redisError);
      }

      // Get current user to increment token version
      const currentUser = await dbQueries.users.findById(userId.toString());
      if (!currentUser) {
        res.status(404).json({
          success: false,
          message: 'User not found',
          code: 'USER_NOT_FOUND'
        });
        return;
      }

      // Increment token version to invalidate all existing tokens
      await dbQueries.users.update(userId.toString(), {
        token_version: currentUser.token_version + 1,
        updated_at: new Date()
      });

      logger.info(`User logged out: ${req.user?.email}`);

      res.status(200).json({
        success: true,
        message: 'Logout successful'
      });
    } catch (error) {
      logger.error('Logout error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during logout',
        code: 'LOGOUT_ERROR'
      });
    }
  }

  // Get current user profile
  static async getProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        res.status(400).json({
          success: false,
          message: 'User ID not found in request',
          code: 'USER_ID_MISSING'
        });
        return;
      }

      const user = await dbQueries.users.findById(userId.toString());
      if (!user) {
        res.status(404).json({
          success: false,
          message: 'User not found',
          code: 'USER_NOT_FOUND'
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Profile retrieved successfully',
        data: {
          user: {
            id: user.id,
            email: user.email,
            firstName: user.first_name,
            lastName: user.last_name,
            phone: user.phone,
            role: user.role,
            status: user.status,
            emailVerified: user.email_verified,
            createdAt: user.created_at,
            lastLogin: user.last_login
          }
        }
      });
    } catch (error) {
      logger.error('Get profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error while retrieving profile',
        code: 'PROFILE_ERROR'
      });
    }
  }

  // Change password
  static async changePassword(req: Request, res: Response): Promise<void> {
    try {
      const { currentPassword, newPassword } = req.body;
      const userId = req.user?.id;
      
      if (!userId) {
        res.status(400).json({
          success: false,
          message: 'User ID not found in request',
          code: 'USER_ID_MISSING'
        });
        return;
      }

      // Input validation is handled by middleware

      // Validate new password strength
      const passwordValidation = PasswordValidator.validate(newPassword);
      if (!passwordValidation.isValid) {
        res.status(400).json({
          success: false,
          message: 'New password does not meet security requirements',
          errors: passwordValidation.errors
        });
        return;
      }

      // Get user
      const user = await dbQueries.users.findById(userId.toString());
      if (!user) {
        res.status(404).json({
          success: false,
          message: 'User not found',
          code: 'USER_NOT_FOUND'
        });
        return;
      }

      // Verify current password
      const isCurrentPasswordValid = await AuthUtils.comparePassword(currentPassword, user.password);
      if (!isCurrentPasswordValid) {
        res.status(400).json({
          success: false,
          message: 'Current password is incorrect',
          code: 'INVALID_CURRENT_PASSWORD'
        });
        return;
      }

      // Hash new password
      const hashedNewPassword = await AuthUtils.hashPassword(newPassword);

      // Update password and increment token version
      await dbQueries.users.update(userId.toString(), {
        password: hashedNewPassword,
        token_version: user.token_version + 1,
        updated_at: new Date()
      });

      // Remove all refresh tokens from Redis
      try {
        await redisUtils.session.delete(`refresh_token:${userId}`);
      } catch (redisError) {
        logger.warn('Failed to remove refresh tokens from Redis:', redisError);
      }

      logger.info(`Password changed for user: ${user.email}`);
      securityLogger.loginSuccess(user.email, req.ip, req.get('User-Agent'), 'Password changed');

      res.status(200).json({
        success: true,
        message: 'Password changed successfully. Please login again with your new password.'
      });
    } catch (error) {
      logger.error('Change password error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error while changing password',
        code: 'PASSWORD_CHANGE_ERROR'
      });
    }
  }
}

export default AuthController;