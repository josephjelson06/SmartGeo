import QRCode from 'qrcode';
import crypto from 'crypto';
import { db } from '../config/database';
import { logger } from '../utils/logger';

export interface DigitalIdData {
  userId: string;
  digitalId: string;
  firstName: string;
  lastName: string;
  nationality: string;
  issuedAt: Date;
  expiresAt: Date;
  type: 'standard' | 'premium' | 'vip';
  emergencyContact?: {
    name: string;
    phone: string;
    relationship: string;
  };
}

export interface DigitalIdMetadata {
  issuer: string;
  version: string;
  securityLevel: string;
  verificationUrl: string;
}

export class DigitalIdService {
  private static readonly ID_PREFIX = 'TST'; // Tourist Safety Token
  private static readonly CURRENT_VERSION = '1.0';
  private static readonly DEFAULT_VALIDITY_DAYS = 365;

  /**
   * Generate a unique digital ID
   */
  private static generateDigitalId(): string {
    const timestamp = Date.now().toString(36);
    const randomBytes = crypto.randomBytes(6).toString('hex').toUpperCase();
    return `${this.ID_PREFIX}-${timestamp}-${randomBytes}`;
  }

  /**
   * Create digital ID for a user
   */
  static async createDigitalId(
    userId: string,
    type: 'standard' | 'premium' | 'vip' = 'standard'
  ): Promise<{
    digitalId: string;
    qrCodeData: string;
    expiresAt: Date;
  }> {
    try {
      // Get user data
      const user = await db('users')
        .select(
          'id',
          'first_name',
          'last_name',
          'nationality',
          'emergency_contacts'
        )
        .where('id', userId)
        .first();

      if (!user) {
        throw new Error('User not found');
      }

      // Check if user already has an active digital ID
      const existingId = await db('users')
        .select('digital_id', 'digital_id_active', 'digital_id_expires_at')
        .where('id', userId)
        .where('digital_id_active', true)
        .first();

      if (existingId && new Date(existingId.digital_id_expires_at) > new Date()) {
        throw new Error('User already has an active digital ID');
      }

      // Generate new digital ID
      const digitalId = this.generateDigitalId();
      const issuedAt = new Date();
      const expiresAt = new Date();
      expiresAt.setDate(issuedAt.getDate() + this.DEFAULT_VALIDITY_DAYS);

      // Prepare digital ID data for QR code
      const digitalIdData: DigitalIdData = {
        userId: user.id,
        digitalId,
        firstName: user.first_name,
        lastName: user.last_name,
        nationality: user.nationality || 'Unknown',
        issuedAt,
        expiresAt,
        type,
        emergencyContact: user.emergency_contacts?.[0] || undefined
      };

      // Create metadata
      const metadata: DigitalIdMetadata = {
        issuer: 'Smart Tourist Safety System',
        version: this.CURRENT_VERSION,
        securityLevel: type === 'vip' ? 'high' : type === 'premium' ? 'medium' : 'standard',
        verificationUrl: `${process.env.API_BASE_URL || 'http://localhost:3000'}/api/digital-id/verify/${digitalId}`
      };

      // Generate QR code
      const qrData = {
        ...digitalIdData,
        metadata
      };

      const qrCodeDataUrl = await QRCode.toDataURL(JSON.stringify(qrData), {
        errorCorrectionLevel: 'H',
        type: 'image/png',
        margin: 1,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        },
        width: 256
      }) as string;

      // Update user record
      await db('users')
        .where('id', userId)
        .update({
          digital_id: digitalId,
          qr_code_data: qrCodeDataUrl,
          digital_id_issued_at: issuedAt,
          digital_id_expires_at: expiresAt,
          digital_id_active: true,
          digital_id_type: type,
          digital_id_metadata: JSON.stringify(metadata),
          updated_at: new Date()
        });

      logger.info('Digital ID created successfully', {
        userId,
        digitalId,
        type,
        expiresAt
      });

      return {
        digitalId,
        qrCodeData: qrCodeDataUrl,
        expiresAt
      };
    } catch (error) {
      logger.error('Error creating digital ID:', error);
      throw error;
    }
  }

  /**
   * Verify digital ID
   */
  static async verifyDigitalId(digitalId: string): Promise<{
    isValid: boolean;
    user?: any;
    metadata?: DigitalIdMetadata;
    expiresAt?: Date;
    error?: string;
  }> {
    try {
      const user = await db('users')
        .select(
          'id',
          'first_name',
          'last_name',
          'nationality',
          'digital_id',
          'digital_id_active',
          'digital_id_expires_at',
          'digital_id_type',
          'digital_id_metadata',
          'emergency_contacts'
        )
        .where('digital_id', digitalId)
        .first();

      if (!user) {
        return {
          isValid: false,
          error: 'Digital ID not found'
        };
      }

      if (!user.digital_id_active) {
        return {
          isValid: false,
          error: 'Digital ID is inactive'
        };
      }

      const expiresAt = new Date(user.digital_id_expires_at);
      if (expiresAt < new Date()) {
        return {
          isValid: false,
          error: 'Digital ID has expired'
        };
      }

      const metadata = user.digital_id_metadata 
        ? JSON.parse(user.digital_id_metadata) 
        : null;

      return {
        isValid: true,
        user: {
          id: user.id,
          firstName: user.first_name,
          lastName: user.last_name,
          nationality: user.nationality,
          type: user.digital_id_type,
          emergencyContact: user.emergency_contacts?.[0] || null
        },
        metadata,
        expiresAt
      };
    } catch (error) {
      logger.error('Error verifying digital ID:', error);
      return {
        isValid: false,
        error: 'Verification failed'
      };
    }
  }

  /**
   * Get user's digital ID information
   */
  static async getUserDigitalId(userId: string): Promise<{
    hasDigitalId: boolean;
    digitalId?: string;
    qrCodeData?: string;
    isActive?: boolean;
    expiresAt?: Date;
    type?: string;
  }> {
    try {
      const user = await db('users')
        .select(
          'digital_id',
          'qr_code_data',
          'digital_id_active',
          'digital_id_expires_at',
          'digital_id_type'
        )
        .where('id', userId)
        .first();

      if (!user || !user.digital_id) {
        return { hasDigitalId: false };
      }

      return {
        hasDigitalId: true,
        digitalId: user.digital_id,
        qrCodeData: user.qr_code_data,
        isActive: user.digital_id_active,
        expiresAt: new Date(user.digital_id_expires_at),
        type: user.digital_id_type
      };
    } catch (error) {
      logger.error('Error getting user digital ID:', error);
      return { hasDigitalId: false };
    }
  }

  /**
   * Deactivate digital ID
   */
  static async deactivateDigitalId(userId: string): Promise<boolean> {
    try {
      const result = await db('users')
        .where('id', userId)
        .update({
          digital_id_active: false,
          updated_at: new Date()
        });

      logger.info('Digital ID deactivated', { userId });
      return result > 0;
    } catch (error) {
      logger.error('Error deactivating digital ID:', error);
      return false;
    }
  }

  /**
   * Renew digital ID (extend expiration)
   */
  static async renewDigitalId(userId: string, additionalDays: number = 365): Promise<{
    success: boolean;
    newExpiresAt?: Date;
    error?: string;
  }> {
    try {
      const user = await db('users')
        .select('digital_id', 'digital_id_active', 'digital_id_expires_at')
        .where('id', userId)
        .first();

      if (!user || !user.digital_id) {
        return {
          success: false,
          error: 'No digital ID found'
        };
      }

      if (!user.digital_id_active) {
        return {
          success: false,
          error: 'Digital ID is inactive'
        };
      }

      const currentExpiry = new Date(user.digital_id_expires_at);
      const newExpiry = new Date(Math.max(currentExpiry.getTime(), Date.now()));
      newExpiry.setDate(newExpiry.getDate() + additionalDays);

      await db('users')
        .where('id', userId)
        .update({
          digital_id_expires_at: newExpiry,
          updated_at: new Date()
        });

      logger.info('Digital ID renewed', { userId, newExpiresAt: newExpiry });

      return {
        success: true,
        newExpiresAt: newExpiry
      };
    } catch (error) {
      logger.error('Error renewing digital ID:', error);
      return {
        success: false,
        error: 'Renewal failed'
      };
    }
  }
}