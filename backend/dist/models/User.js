"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserModel = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const crypto_1 = __importDefault(require("crypto"));
const database_1 = require("../config/database");
const logger_1 = require("../utils/logger");
class UserModel {
    tableName = 'users';
    static async createTable(knex) {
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
                table.index(['email']);
                table.index(['role']);
                table.index(['is_active']);
                table.index(['is_verified']);
                table.index(['created_at']);
                table.index(['deleted_at']);
            });
        }
    }
    async create(userData) {
        try {
            const saltRounds = 12;
            const password_hash = await bcryptjs_1.default.hash(userData.password, saltRounds);
            const email_verification_token = crypto_1.default.randomBytes(32).toString('hex');
            const phone_verification_token = crypto_1.default.randomInt(100000, 999999).toString();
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
            delete userToCreate.password;
            const [user] = await (0, database_1.db)(this.tableName)
                .insert(userToCreate)
                .returning('*');
            logger_1.logger.info('User created successfully', { userId: user.id, email: user.email });
            return user;
        }
        catch (error) {
            logger_1.logger.error('Error creating user:', error);
            throw error;
        }
    }
    async findById(id) {
        try {
            const user = await (0, database_1.db)(this.tableName)
                .where({ id })
                .whereNull('deleted_at')
                .first();
            return user || null;
        }
        catch (error) {
            logger_1.logger.error('Error finding user by ID:', error);
            throw error;
        }
    }
    async findByEmail(email) {
        try {
            const user = await (0, database_1.db)(this.tableName)
                .where({ email: email.toLowerCase() })
                .whereNull('deleted_at')
                .first();
            return user || null;
        }
        catch (error) {
            logger_1.logger.error('Error finding user by email:', error);
            throw error;
        }
    }
    async findByPhoneNumber(phoneNumber) {
        try {
            const user = await (0, database_1.db)(this.tableName)
                .where({ phone_number: phoneNumber })
                .whereNull('deleted_at')
                .first();
            return user || null;
        }
        catch (error) {
            logger_1.logger.error('Error finding user by phone number:', error);
            throw error;
        }
    }
    async update(id, updateData) {
        try {
            const [user] = await (0, database_1.db)(this.tableName)
                .where({ id })
                .whereNull('deleted_at')
                .update({
                ...updateData,
                updated_at: new Date()
            })
                .returning('*');
            if (user) {
                logger_1.logger.info('User updated successfully', { userId: id });
            }
            return user || null;
        }
        catch (error) {
            logger_1.logger.error('Error updating user:', error);
            throw error;
        }
    }
    async updatePassword(id, newPassword) {
        try {
            const saltRounds = 12;
            const password_hash = await bcryptjs_1.default.hash(newPassword, saltRounds);
            const result = await (0, database_1.db)(this.tableName)
                .where({ id })
                .whereNull('deleted_at')
                .update({
                password_hash,
                password_reset_token: null,
                password_reset_expires: null,
                updated_at: new Date()
            });
            logger_1.logger.info('Password updated successfully', { userId: id });
            return result > 0;
        }
        catch (error) {
            logger_1.logger.error('Error updating password:', error);
            throw error;
        }
    }
    async verifyPassword(user, password) {
        try {
            return await bcryptjs_1.default.compare(password, user.password_hash);
        }
        catch (error) {
            logger_1.logger.error('Error verifying password:', error);
            return false;
        }
    }
    async updateLoginInfo(id, ip) {
        try {
            await (0, database_1.db)(this.tableName)
                .where({ id })
                .update({
                last_login_at: new Date(),
                last_login_ip: ip,
                failed_login_attempts: 0,
                locked_until: null
            });
        }
        catch (error) {
            logger_1.logger.error('Error updating login info:', error);
            throw error;
        }
    }
    async incrementFailedLoginAttempts(id) {
        try {
            const user = await this.findById(id);
            if (!user)
                return;
            const failedAttempts = user.failed_login_attempts + 1;
            const updateData = {
                failed_login_attempts: failedAttempts,
                updated_at: new Date()
            };
            if (failedAttempts >= 5) {
                updateData.locked_until = new Date(Date.now() + 30 * 60 * 1000);
            }
            await (0, database_1.db)(this.tableName)
                .where({ id })
                .update(updateData);
            logger_1.logger.warn('Failed login attempt recorded', { userId: id, attempts: failedAttempts });
        }
        catch (error) {
            logger_1.logger.error('Error incrementing failed login attempts:', error);
            throw error;
        }
    }
    async isLocked(user) {
        if (!user.locked_until)
            return false;
        return new Date() < new Date(user.locked_until);
    }
    async verifyEmail(token) {
        try {
            const [user] = await (0, database_1.db)(this.tableName)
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
                logger_1.logger.info('Email verified successfully', { userId: user.id });
            }
            return user || null;
        }
        catch (error) {
            logger_1.logger.error('Error verifying email:', error);
            throw error;
        }
    }
    async verifyPhone(userId, token) {
        try {
            const result = await (0, database_1.db)(this.tableName)
                .where({ id: userId, phone_verification_token: token })
                .whereNull('deleted_at')
                .update({
                phone_verified_at: new Date(),
                phone_verification_token: null,
                updated_at: new Date()
            });
            if (result > 0) {
                logger_1.logger.info('Phone verified successfully', { userId });
            }
            return result > 0;
        }
        catch (error) {
            logger_1.logger.error('Error verifying phone:', error);
            throw error;
        }
    }
    async setPasswordResetToken(email) {
        try {
            const token = crypto_1.default.randomBytes(32).toString('hex');
            const expires = new Date(Date.now() + 60 * 60 * 1000);
            const result = await (0, database_1.db)(this.tableName)
                .where({ email: email.toLowerCase() })
                .whereNull('deleted_at')
                .update({
                password_reset_token: token,
                password_reset_expires: expires,
                updated_at: new Date()
            });
            return result > 0 ? token : null;
        }
        catch (error) {
            logger_1.logger.error('Error setting password reset token:', error);
            throw error;
        }
    }
    async findByPasswordResetToken(token) {
        try {
            const user = await (0, database_1.db)(this.tableName)
                .where({ password_reset_token: token })
                .where('password_reset_expires', '>', new Date())
                .whereNull('deleted_at')
                .first();
            return user || null;
        }
        catch (error) {
            logger_1.logger.error('Error finding user by password reset token:', error);
            throw error;
        }
    }
    async findMany(options = {}) {
        try {
            const { page = 1, limit = 20, sort = 'desc', sortBy = 'created_at', role, isActive, isVerified, search } = options;
            const offset = (page - 1) * limit;
            let query = (0, database_1.db)(this.tableName)
                .whereNull('deleted_at');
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
                query = query.where(function () {
                    this.where('first_name', 'ilike', `%${search}%`)
                        .orWhere('last_name', 'ilike', `%${search}%`)
                        .orWhere('email', 'ilike', `%${search}%`);
                });
            }
            const [{ count }] = await query.clone().count('* as count');
            const total = parseInt(count);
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
        }
        catch (error) {
            logger_1.logger.error('Error finding users:', error);
            throw error;
        }
    }
    async softDelete(id) {
        try {
            const result = await (0, database_1.db)(this.tableName)
                .where({ id })
                .whereNull('deleted_at')
                .update({
                deleted_at: new Date(),
                is_active: false,
                updated_at: new Date()
            });
            if (result > 0) {
                logger_1.logger.info('User soft deleted', { userId: id });
            }
            return result > 0;
        }
        catch (error) {
            logger_1.logger.error('Error soft deleting user:', error);
            throw error;
        }
    }
    async restore(id) {
        try {
            const result = await (0, database_1.db)(this.tableName)
                .where({ id })
                .whereNotNull('deleted_at')
                .update({
                deleted_at: null,
                is_active: true,
                updated_at: new Date()
            });
            if (result > 0) {
                logger_1.logger.info('User restored', { userId: id });
            }
            return result > 0;
        }
        catch (error) {
            logger_1.logger.error('Error restoring user:', error);
            throw error;
        }
    }
    getDefaultPermissions(role) {
        const permissions = {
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
exports.UserModel = UserModel;
exports.default = new UserModel();
//# sourceMappingURL=User.js.map