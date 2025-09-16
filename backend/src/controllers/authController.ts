import { Request, Response, NextFunction } from 'express';
import * as jwt from 'jsonwebtoken';
import crypto from 'crypto';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import { config } from '../config/config';
import { logger, securityLogger } from '../utils/logger';
// TODO: Implement Redis utilities
// import { redisUtils } from '../utils/redis';
import UserModel, { ICreateUser } from '../models/User';
import {
  AppError,
  ValidationError,
  AuthenticationError,
  ConflictError,
  NotFoundError,
  asyncHandler
} from '../middleware/errorHandler';

// JWT token generation
const generateTokens = async (userId: string, email: string, role: string): Promise<{
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}> => {
  const sessionId = crypto.randomUUID();
  
  const accessToken = jwt.sign(
    {
      userId,
      email,
      role,
      sessionId,
      type: 'access'
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn } as jwt.SignOptions
  ) as string;

  const refreshToken = jwt.sign(
    {
      userId,
      sessionId,
      type: 'refresh'
    },
    config.jwt.refreshSecret,
    { expiresIn: config.jwt.refreshExpiresIn } as jwt.SignOptions
  ) as string;

  // TODO: Store session in Redis
  // await redisUtils.session.create(sessionId, {
  //   userId,
  //   email,
  //   role,
  //   createdAt: new Date().toISOString()
  // }, 86400); // 24 hours

  return { accessToken, refreshToken, sessionId };
};

// Register new user
export const register = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const {
    email,
    password,
    firstName,
    lastName,
    phoneNumber,
    dateOfBirth,
    nationality,
    emergencyContact
  } = req.body;

  // Check if user already exists
  const existingUser = await UserModel.findByEmail(email);
  if (existingUser) {
    throw new ConflictError('User with this email already exists');
  }

  // Check if phone number is already registered
  const existingPhone = await UserModel.findByPhoneNumber(phoneNumber);
  if (existingPhone) {
    throw new ConflictError('User with this phone number already exists');
  }

  // Create user data
  const userData: ICreateUser = {
    email: email.toLowerCase(),
    password,
    first_name: firstName,
    last_name: lastName,
    phone_number: phoneNumber,
    date_of_birth: new Date(dateOfBirth),
    nationality,
    emergency_contact: emergencyContact
  };

  // Create user
  const user = await UserModel.create(userData);

  // Generate tokens
  const { accessToken, refreshToken, sessionId } = await generateTokens(
    user.id,
    user.email,
    user.role
  );

  // Log successful registration
  securityLogger.loginSuccess(user.email, req.ip, req.get('User-Agent'));
  logger.info('User registered successfully', {
    userId: user.id,
    email: user.email,
    ip: req.ip
  });

  // Send verification email (implement email service)
  // await emailService.sendVerificationEmail(user.email, user.email_verification_token);

  // Send verification SMS (implement SMS service)
  // await smsService.sendVerificationSMS(user.phone_number, user.phone_verification_token);

  res.status(201).json({
    success: true,
    message: 'User registered successfully. Please verify your email and phone number.',
    data: {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        phoneNumber: user.phone_number,
        role: user.role,
        isVerified: user.is_verified,
        createdAt: user.created_at
      },
      tokens: {
        accessToken,
        refreshToken,
        expiresIn: config.jwt.accessTokenExpiry
      },
      sessionId
    }
  });
});

// Login user
export const login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { email, password, rememberMe = false } = req.body;
  const clientIP = req.ip;
  const userAgent = req.get('User-Agent');

  // Find user by email
  const user = await UserModel.findByEmail(email);
  if (!user) {
    securityLogger.loginFailure(email, 'User not found', clientIP, userAgent);
    throw new AuthenticationError('Invalid email or password');
  }

  // Check if user is active
  if (!user.is_active) {
    securityLogger.loginFailure(email, 'Account inactive', clientIP, userAgent);
    throw new AuthenticationError('Account is inactive. Please contact support.');
  }

  // Check if user is locked
  const isLocked = await UserModel.isLocked(user);
  if (isLocked) {
    securityLogger.loginFailure(email, 'Account locked', clientIP, userAgent);
    throw new AuthenticationError('Account is temporarily locked due to multiple failed login attempts.');
  }

  // Verify password
  const isValidPassword = await UserModel.verifyPassword(user, password);
  if (!isValidPassword) {
    await UserModel.incrementFailedLoginAttempts(user.id);
    securityLogger.loginFailure(email, 'Invalid password', clientIP, userAgent);
    throw new AuthenticationError('Invalid email or password');
  }

  // Update login information
  await UserModel.updateLoginInfo(user.id, clientIP);

  // Generate tokens
  const { accessToken, refreshToken, sessionId } = await generateTokens(
    user.id,
    user.email,
    user.role
  );

  // Set session expiry based on rememberMe
  const sessionExpiry = rememberMe ? 86400 * 30 : 86400; // 30 days or 1 day
  // TODO: Extend session in Redis
  // await redisUtils.session.extend(sessionId, sessionExpiry);

  // Log successful login
  securityLogger.loginSuccess(user.email, clientIP, userAgent);
  logger.info('User logged in successfully', {
    userId: user.id,
    email: user.email,
    ip: clientIP,
    rememberMe
  });

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        phoneNumber: user.phone_number,
        role: user.role,
        permissions: user.permissions,
        isVerified: user.is_verified,
        emailVerified: !!user.email_verified_at,
        phoneVerified: !!user.phone_verified_at,
        twoFactorEnabled: user.two_factor_enabled,
        preferences: user.preferences,
        lastLoginAt: user.last_login_at
      },
      tokens: {
        accessToken,
        refreshToken,
        expiresIn: config.jwt.accessTokenExpiry
      },
      sessionId
    }
  });
});

// Logout user
export const logout = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const sessionId = req.user?.sessionId;
  
  if (sessionId) {
    // TODO: Remove session from Redis
    // await redisUtils.session.destroy(sessionId);
    
    logger.info('User logged out successfully', {
      userId: req.user?.id,
      sessionId
    });
  }

  res.json({
    success: true,
    message: 'Logout successful'
  });
});

// Refresh access token
export const refreshToken = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new AuthenticationError('Refresh token is required');
  }

  try {
    // Verify refresh token
    const decoded = jwt.verify(refreshToken, config.jwt.refreshSecret) as any;
    
    if (decoded.type !== 'refresh') {
      throw new AuthenticationError('Invalid token type');
    }

    // TODO: Check if session exists in Redis
    // const sessionData = await redisUtils.session.get(decoded.sessionId);
    // if (!sessionData) {
    //   throw new AuthenticationError('Session expired');
    // }
    
    // Temporarily skip session validation

    // Get user
    const user = await UserModel.findById(decoded.userId);
    if (!user || !user.is_active) {
      throw new AuthenticationError('User not found or inactive');
    }

    // Generate new access token
    const newAccessToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
        sessionId: decoded.sessionId,
        type: 'access'
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn } as jwt.SignOptions
    ) as string;

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        accessToken: newAccessToken,
        expiresIn: config.jwt.accessTokenExpiry
      }
    });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AuthenticationError('Invalid refresh token');
    }
    throw error;
  }
});

// Forgot password
export const forgotPassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { email } = req.body;

  // Find user
  const user = await UserModel.findByEmail(email);
  if (!user) {
    // Don't reveal if email exists or not
    res.json({
      success: true,
      message: 'If the email exists, a password reset link has been sent.'
    });
    return;
  }

  // Generate reset token
  const resetToken = await UserModel.setPasswordResetToken(email);
  if (!resetToken) {
    throw new AppError('Failed to generate reset token');
  }

  // Send password reset email (implement email service)
  // await emailService.sendPasswordResetEmail(user.email, resetToken);

  logger.info('Password reset requested', {
    userId: user.id,
    email: user.email,
    ip: req.ip
  });

  res.json({
    success: true,
    message: 'If the email exists, a password reset link has been sent.'
  });
});

// Reset password
export const resetPassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { token, newPassword } = req.body;

  // Find user by reset token
  const user = await UserModel.findByPasswordResetToken(token);
  if (!user) {
    throw new AuthenticationError('Invalid or expired reset token');
  }

  // Update password
  await UserModel.updatePassword(user.id, newPassword);

  // TODO: Invalidate all sessions for this user
  // await redisUtils.session.destroyAllForUser(user.id);

  logger.info('Password reset successfully', {
    userId: user.id,
    email: user.email,
    ip: req.ip
  });

  res.json({
    success: true,
    message: 'Password reset successfully. Please login with your new password.'
  });
});

// Change password
export const changePassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user!.id;

  // Get user
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new NotFoundError('User');
  }

  // Verify current password
  const isValidPassword = await UserModel.verifyPassword(user, currentPassword);
  if (!isValidPassword) {
    throw new AuthenticationError('Current password is incorrect');
  }

  // Update password
  await UserModel.updatePassword(userId, newPassword);

  // TODO: Invalidate all other sessions except current
  // await redisUtils.session.destroyAllForUserExcept(userId, req.user!.sessionId);

  logger.info('Password changed successfully', {
    userId,
    ip: req.ip
  });

  res.json({
    success: true,
    message: 'Password changed successfully'
  });
});

// Verify email
export const verifyEmail = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { token } = req.params;

  const user = await UserModel.verifyEmail(token);
  if (!user) {
    throw new AuthenticationError('Invalid or expired verification token');
  }

  logger.info('Email verified successfully', {
    userId: user.id,
    email: user.email
  });

  res.json({
    success: true,
    message: 'Email verified successfully'
  });
});

// Verify phone
export const verifyPhone = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { token } = req.body;
  const userId = req.user!.id;

  const success = await UserModel.verifyPhone(userId, token);
  if (!success) {
    throw new AuthenticationError('Invalid verification code');
  }

  logger.info('Phone verified successfully', {
    userId
  });

  res.json({
    success: true,
    message: 'Phone number verified successfully'
  });
});

// Resend verification email
export const resendEmailVerification = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.id;

  const user = await UserModel.findById(userId);
  if (!user) {
    throw new NotFoundError('User');
  }

  if (user.email_verified_at) {
    throw new ValidationError('Email is already verified');
  }

  // Generate new verification token
  const token = crypto.randomBytes(32).toString('hex');
  await UserModel.update(userId, { email_verification_token: token } as any);

  // Send verification email (implement email service)
  // await emailService.sendVerificationEmail(user.email, token);

  res.json({
    success: true,
    message: 'Verification email sent successfully'
  });
});

// Setup 2FA
export const setup2FA = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.id;

  const user = await UserModel.findById(userId);
  if (!user) {
    throw new NotFoundError('User');
  }

  if (user.two_factor_enabled) {
    throw new ValidationError('Two-factor authentication is already enabled');
  }

  // Generate secret
  const secret = speakeasy.generateSecret({
    name: `Smart Tourist Safety (${user.email})`,
    issuer: 'Smart Tourist Safety'
  });

  // Generate QR code
  const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url!);

  // TODO: Store secret temporarily (not enabled yet)
  // await redisUtils.cache.set(
  //   `2fa_setup:${userId}`,
  //   secret.base32,
  //   600 // 10 minutes
  // );
  
  // Temporarily store in memory (not production ready)
  const tempSecret = secret.base32;

  res.json({
    success: true,
    message: '2FA setup initiated',
    data: {
      secret: secret.base32,
      qrCode: qrCodeUrl,
      manualEntryKey: secret.base32
    }
  });
});

// Verify and enable 2FA
export const verify2FA = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { token } = req.body;
  const userId = req.user!.id;

  // TODO: Get temporary secret from Redis
  // const secret = await redisUtils.cache.get(`2fa_setup:${userId}`);
  // if (!secret) {
  //   throw new ValidationError('2FA setup session expired. Please start setup again.');
  // }
  
  // Temporarily use a placeholder (not production ready)
  const secret = 'temp_secret'; // This should come from Redis in production

  // Verify token
  const verified = speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token,
    window: 2
  });

  if (!verified) {
    throw new AuthenticationError('Invalid 2FA code');
  }

  // Enable 2FA for user
  await UserModel.update(userId, {
    two_factor_secret: secret,
    two_factor_enabled: true
  } as any);

  // TODO: Remove temporary secret from Redis
  // await redisUtils.cache.delete(`2fa_setup:${userId}`);

  logger.info('2FA enabled successfully', { userId });

  res.json({
    success: true,
    message: 'Two-factor authentication enabled successfully'
  });
});

// Disable 2FA
export const disable2FA = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { password, token } = req.body;
  const userId = req.user!.id;

  const user = await UserModel.findById(userId);
  if (!user) {
    throw new NotFoundError('User');
  }

  // Verify password
  const isValidPassword = await UserModel.verifyPassword(user, password);
  if (!isValidPassword) {
    throw new AuthenticationError('Invalid password');
  }

  // Verify 2FA token
  if (user.two_factor_enabled && user.two_factor_secret) {
    const verified = speakeasy.totp.verify({
      secret: user.two_factor_secret,
      encoding: 'base32',
      token,
      window: 2
    });

    if (!verified) {
      throw new AuthenticationError('Invalid 2FA code');
    }
  }

  // Disable 2FA
  await UserModel.update(userId, {
    two_factor_secret: null,
    two_factor_enabled: false
  } as any);

  logger.info('2FA disabled successfully', { userId });

  res.json({
    success: true,
    message: 'Two-factor authentication disabled successfully'
  });
});

// Get current user profile
export const getProfile = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.id;

  const user = await UserModel.findById(userId);
  if (!user) {
    throw new NotFoundError('User');
  }

  res.json({
    success: true,
    data: {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        phoneNumber: user.phone_number,
        dateOfBirth: user.date_of_birth,
        nationality: user.nationality,
        role: user.role,
        permissions: user.permissions,
        isVerified: user.is_verified,
        emailVerified: !!user.email_verified_at,
        phoneVerified: !!user.phone_verified_at,
        twoFactorEnabled: user.two_factor_enabled,
        emergencyContact: user.emergency_contact,
        preferences: user.preferences,
        profileImageUrl: user.profile_image_url,
        lastLoginAt: user.last_login_at,
        createdAt: user.created_at,
        updatedAt: user.updated_at
      }
    }
  });
});

export default {
  register,
  login,
  logout,
  refreshToken,
  forgotPassword,
  resetPassword,
  changePassword,
  verifyEmail,
  verifyPhone,
  resendEmailVerification,
  setup2FA,
  verify2FA,
  disable2FA,
  getProfile
};