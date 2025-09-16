import { Knex } from 'knex';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db } from '../config/database';
import { logger } from '../utils/logger';

// User interface
export interface IUser {
  id: string;
  email: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  date_of_birth: Date;
  nationality: string;
  role: 'tourist' | 'admin' | 'super_admin' | 'police' | 'medical' | 'fire_department';
  permissions: string[];
  is_active: boolean;
  is_verified: boolean;
  email_verified_at?: Date;
  phone_verified_at?: Date;
  last_login_at?: Date;
  last_login_ip?: string;
  failed_login_attempts: number;
  locked_until?: Date;
  password_reset_token?: string;
  password_reset_expires?: Date;
  email_verification_token?: string;
  phone_verification_token?: string;
  two_factor_secret?: string;
  two_factor_enabled: boolean;
  emergency_contact: {
    name: string;
    phone_number: string;
    relationship: string;
  };
  preferences: {
    language: string;
    notifications: {
      email: boolean;
      sms: boolean;
      push: boolean;
    };
    privacy: {
      share_location: boolean;
      share_profile: boolean;
    };
  };
  profile_image_url?: string;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

// User creation interface
export interface ICreateUser {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  date_of_birth: Date;
  nationality: string;
  role?: string;
  emergency_contact: {
    name: string;
    phone_number: string;
    relationship: string;
  };
  preferences?: {
    language?: string;
    notifications?: {
      email?: boolean;
      sms?: boolean;
      push?: boolean;
    };
    privacy?: {
      share_location?: boolean;
      share_profile?: boolean;
    };
  };
}

// User update interface
export interface IUpdateUser {
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  emergency_contact?: {
    name: string;
    phone_number: string;
    relationship: string;
  };
  preferences?: {
    language?: string;
    notifications?: {
      email?: boolean;
      sms?: boolean;
      push?: boolean;
    };
    privacy?: {
      share_location?: boolean;
      share_profile?: boolean;
    };
  };
  profile_image_url?: string;
}

// User query options
export interface IUserQueryOptions {
  page?: number;
  limit?: number;
  sort?: 'asc' | 'desc';
  sortBy?: string;
  role?: string;
  isActive?: boolean;
  isVerified?: boolean;
  search?: string;
}

export class UserModel {
  private tableName = 'users';

  // Create user table
  static async createTable(knex: Knex): Promise<void> {
    const exists = await knex.schema.hasTable('users');
    if (!exists) {
      await knex.schema.createTable('users', (table) => {
        table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
        table.string('email').unique().notNullable();
        table.string('password_hash').notNullable();
        table.string('first_name').notNullable();
        table.string('last_name').notNullable();
        table.string('phone_number').notNullable();
        table.date('date_of_birth').notNullable();
        table.string('nationality', 3).notNullable();
        table.enum('role', ['tourist', 'admin', 'super_admin', 'police', 'medical', 'fire_department']).defaultTo('tourist');
        table.json('permissions').defaultTo('[]');
        table.boolean('is_active').defaultTo(true);
        table.boolean('is_verified').defaultTo(false);
        table.timestamp('email_verified_at').nullable();
        table.timestamp('phone_verified_at').nullable();
        table.timestamp('last_login_at').nullable();
        table.string('last_login_ip').nullable();
        table.integer('failed_login_attempts').defaultTo(0);
        table.timestamp('locked_until').nullable();
        table.string('password_reset_token').nullable();
        table.timestamp('password_reset_expires').nullable();
        table.string('email_verification_token').nullable();
        table.string('phone_verification_token').nullable();
        table.string('two_factor_secret').nullable();
        table.boolean('two_factor_enabled').defaultTo(false);
        table.json('emergency_contact').notNullable();
        table.json('preferences').defaultTo(JSON.stringify({
          language: 'en',
          notifications: { email: true, sms: true, push: true },
          privacy: { share_location: true, share_profile: false }
        }));
        table.string('profile_image_url').nullable();
        table.timestamps(true, true);
        table.timestamp('deleted_at').nullable();
        
        // Indexes
        table.index(['email']);
        table.index(['role']);
        table.index(['is_active']);
        table.index(['is_verified']);
        table.index(['created_at']);
        table.index(['deleted_at']);
      });
    }
  }

  // Create a new user
  async create(userData: ICreateUser): Promise<IUser> {
    try {
      // Hash password
      const saltRounds = 12;
      const password_hash = await bcrypt.hash(userData.password, saltRounds);

      // Generate verification tokens
      const email_verification_token = crypto.randomBytes(32).toString('hex');
      const phone_verification_token = crypto.randomInt(100000, 999999).toString();

      // Prepare user data
      const userToCreate = {
        ...userData,
        password_hash,
        email_verification_token,
        phone_verification_token,
        role: userData.role || 'tourist',
        permissions: this.getDefaultPermissions(userData.role || 'tourist'),
        preferences: {
          language: userData.preferences?.language || 'en',
          notifications: {
            email: userData.preferences?.notifications?.email ?? true,
            sms: userData.preferences?.notifications?.sms ?? true,
            push: userData.preferences?.notifications?.push ?? true
          },
          privacy: {
            share_location: userData.preferences?.privacy?.share_location ?? true,
            share_profile: userData.preferences?.privacy?.share_profile ?? false
          }
        }
      };

      // Remove password from object
      delete (userToCreate as any).password;

      const [user] = await db(this.tableName)
        .insert(userToCreate)
        .returning('*');

      logger.info('User created successfully', { userId: user.id, email: user.email });
      return user;
    } catch (error) {
      logger.error('Error creating user:', error);
      throw error;
    }
  }

  // Find user by ID
  async findById(id: string): Promise<IUser | null> {
    try {
      const user = await db(this.tableName)
        .where({ id })
        .whereNull('deleted_at')
        .first();

      return user || null;
    } catch (error) {
      logger.error('Error finding user by ID:', error);
      throw error;
    }
  }

  // Find user by email
  async findByEmail(email: string): Promise<IUser | null> {
    try {
      const user = await db(this.tableName)
        .where({ email: email.toLowerCase() })
        .whereNull('deleted_at')
        .first();

      return user || null;
    } catch (error) {
      logger.error('Error finding user by email:', error);
      throw error;
    }
  }

  // Find user by phone number
  async findByPhoneNumber(phoneNumber: string): Promise<IUser | null> {
    try {
      const user = await db(this.tableName)
        .where({ phone_number: phoneNumber })
        .whereNull('deleted_at')
        .first();

      return user || null;
    } catch (error) {
      logger.error('Error finding user by phone number:', error);
      throw error;
    }
  }

  // Update user
  async update(id: string, updateData: IUpdateUser): Promise<IUser | null> {
    try {
      const [user] = await db(this.tableName)
        .where({ id })
        .whereNull('deleted_at')
        .update({
          ...updateData,
          updated_at: new Date()
        })
        .returning('*');

      if (user) {
        logger.info('User updated successfully', { userId: id });
      }

      return user || null;
    } catch (error) {
      logger.error('Error updating user:', error);
      throw error;
    }
  }

  // Update password
  async updatePassword(id: string, newPassword: string): Promise<boolean> {
    try {
      const saltRounds = 12;
      const password_hash = await bcrypt.hash(newPassword, saltRounds);

      const result = await db(this.tableName)
        .where({ id })
        .whereNull('deleted_at')
        .update({
          password_hash,
          password_reset_token: null,
          password_reset_expires: null,
          updated_at: new Date()
        });

      logger.info('Password updated successfully', { userId: id });
      return result > 0;
    } catch (error) {
      logger.error('Error updating password:', error);
      throw error;
    }
  }

  // Verify password
  async verifyPassword(user: IUser, password: string): Promise<boolean> {
    try {
      return await bcrypt.compare(password, user.password_hash);
    } catch (error) {
      logger.error('Error verifying password:', error);
      return false;
    }
  }

  // Update login information
  async updateLoginInfo(id: string, ip: string): Promise<void> {
    try {
      await db(this.tableName)
        .where({ id })
        .update({
          last_login_at: new Date(),
          last_login_ip: ip,
          failed_login_attempts: 0,
          locked_until: null
        });
    } catch (error) {
      logger.error('Error updating login info:', error);
      throw error;
    }
  }

  // Increment failed login attempts
  async incrementFailedLoginAttempts(id: string): Promise<void> {
    try {
      const user = await this.findById(id);
      if (!user) return;

      const failedAttempts = user.failed_login_attempts + 1;
      const updateData: any = {
        failed_login_attempts: failedAttempts,
        updated_at: new Date()
      };

      // Lock account after 5 failed attempts for 30 minutes
      if (failedAttempts >= 5) {
        updateData.locked_until = new Date(Date.now() + 30 * 60 * 1000);
      }

      await db(this.tableName)
        .where({ id })
        .update(updateData);

      logger.warn('Failed login attempt recorded', { userId: id, attempts: failedAttempts });
    } catch (error) {
      logger.error('Error incrementing failed login attempts:', error);
      throw error;
    }
  }

  // Check if user is locked
  async isLocked(user: IUser): Promise<boolean> {
    if (!user.locked_until) return false;
    return new Date() < new Date(user.locked_until);
  }

  // Verify email
  async verifyEmail(token: string): Promise<IUser | null> {
    try {
      const [user] = await db(this.tableName)
        .where({ email_verification_token: token })
        .whereNull('deleted_at')
        .update({
          is_verified: true,
          email_verified_at: new Date(),
          email_verification_token: null,
          updated_at: new Date()
        })
        .returning('*');

      if (user) {
        logger.info('Email verified successfully', { userId: user.id });
      }

      return user || null;
    } catch (error) {
      logger.error('Error verifying email:', error);
      throw error;
    }
  }

  // Verify phone
  async verifyPhone(userId: string, token: string): Promise<boolean> {
    try {
      const result = await db(this.tableName)
        .where({ id: userId, phone_verification_token: token })
        .whereNull('deleted_at')
        .update({
          phone_verified_at: new Date(),
          phone_verification_token: null,
          updated_at: new Date()
        });

      if (result > 0) {
        logger.info('Phone verified successfully', { userId });
      }

      return result > 0;
    } catch (error) {
      logger.error('Error verifying phone:', error);
      throw error;
    }
  }

  // Set password reset token
  async setPasswordResetToken(email: string): Promise<string | null> {
    try {
      const token = crypto.randomBytes(32).toString('hex');
      const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      const result = await db(this.tableName)
        .where({ email: email.toLowerCase() })
        .whereNull('deleted_at')
        .update({
          password_reset_token: token,
          password_reset_expires: expires,
          updated_at: new Date()
        });

      return result > 0 ? token : null;
    } catch (error) {
      logger.error('Error setting password reset token:', error);
      throw error;
    }
  }

  // Find user by password reset token
  async findByPasswordResetToken(token: string): Promise<IUser | null> {
    try {
      const user = await db(this.tableName)
        .where({ password_reset_token: token })
        .where('password_reset_expires', '>', new Date())
        .whereNull('deleted_at')
        .first();

      return user || null;
    } catch (error) {
      logger.error('Error finding user by password reset token:', error);
      throw error;
    }
  }

  // Get users with pagination and filters
  async findMany(options: IUserQueryOptions = {}): Promise<{ users: IUser[]; total: number; page: number; limit: number }> {
    try {
      const {
        page = 1,
        limit = 20,
        sort = 'desc',
        sortBy = 'created_at',
        role,
        isActive,
        isVerified,
        search
      } = options;

      const offset = (page - 1) * limit;

      let query = db(this.tableName)
        .whereNull('deleted_at');

      // Apply filters
      if (role) {
        query = query.where({ role });
      }

      if (isActive !== undefined) {
        query = query.where({ is_active: isActive });
      }

      if (isVerified !== undefined) {
        query = query.where({ is_verified: isVerified });
      }

      if (search) {
        query = query.where(function() {
          this.where('first_name', 'ilike', `%${search}%`)
            .orWhere('last_name', 'ilike', `%${search}%`)
            .orWhere('email', 'ilike', `%${search}%`);
        });
      }

      // Get total count
      const [{ count }] = await query.clone().count('* as count');
      const total = parseInt(count as string);

      // Get users
      const users = await query
        .orderBy(sortBy, sort)
        .limit(limit)
        .offset(offset)
        .select('*');

      return {
        users,
        total,
        page,
        limit
      };
    } catch (error) {
      logger.error('Error finding users:', error);
      throw error;
    }
  }

  // Soft delete user
  async softDelete(id: string): Promise<boolean> {
    try {
      const result = await db(this.tableName)
        .where({ id })
        .whereNull('deleted_at')
        .update({
          deleted_at: new Date(),
          is_active: false,
          updated_at: new Date()
        });

      if (result > 0) {
        logger.info('User soft deleted', { userId: id });
      }

      return result > 0;
    } catch (error) {
      logger.error('Error soft deleting user:', error);
      throw error;
    }
  }

  // Restore soft deleted user
  async restore(id: string): Promise<boolean> {
    try {
      const result = await db(this.tableName)
        .where({ id })
        .whereNotNull('deleted_at')
        .update({
          deleted_at: null,
          is_active: true,
          updated_at: new Date()
        });

      if (result > 0) {
        logger.info('User restored', { userId: id });
      }

      return result > 0;
    } catch (error) {
      logger.error('Error restoring user:', error);
      throw error;
    }
  }

  // Get default permissions for role
  private getDefaultPermissions(role: string): string[] {
    const permissions: { [key: string]: string[] } = {
      tourist: [
        'profile:read',
        'profile:update',
        'location:update',
        'emergency:create',
        'notifications:read'
      ],
      admin: [
        'users:read',
        'users:update',
        'emergencies:read',
        'emergencies:update',
        'analytics:read',
        'geofences:manage',
        'notifications:send'
      ],
      super_admin: [
        'users:manage',
        'system:manage',
        'emergencies:manage',
        'analytics:full',
        'geofences:manage',
        'notifications:manage'
      ],
      police: [
        'emergencies:read',
        'emergencies:respond',
        'users:read',
        'location:track',
        'reports:create'
      ],
      medical: [
        'emergencies:read',
        'emergencies:respond',
        'medical:access',
        'location:track'
      ],
      fire_department: [
        'emergencies:read',
        'emergencies:respond',
        'location:track',
        'evacuation:manage'
      ]
    };

    return permissions[role] || permissions.tourist;
  }
}

export default new UserModel();