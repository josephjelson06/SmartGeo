"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const database_1 = require("../config/database");
const errorHandler_1 = require("../middleware/errorHandler");
const logger_1 = require("../utils/logger");
class UserController {
    async getProfile(req, res, next) {
        try {
            const userId = req.user.id;
            const user = await (0, database_1.db)('users')
                .select('id', 'email', 'phone', 'first_name', 'last_name', 'date_of_birth', 'gender', 'nationality', 'profile_picture', 'is_email_verified', 'is_phone_verified', 'two_factor_enabled', 'emergency_contacts', 'medical_info', 'preferences', 'created_at', 'updated_at', 'last_login_at')
                .where('id', userId)
                .first();
            if (!user) {
                throw new errorHandler_1.AppError('User not found', 404, 'USER_NOT_FOUND');
            }
            const stats = await this.getUserStats(userId);
            res.json({
                success: true,
                data: {
                    user: {
                        ...user,
                        emergency_contacts: user.emergency_contacts || [],
                        medical_info: user.medical_info || {},
                        preferences: user.preferences || {}
                    },
                    stats
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
    async updateProfile(req, res, next) {
        try {
            const userId = req.user.id;
            const { first_name, last_name, date_of_birth, gender, nationality, emergency_contacts, medical_info, preferences } = req.body;
            if (emergency_contacts) {
                for (const contact of emergency_contacts) {
                    if (!contact.name || !contact.phone || !contact.relationship) {
                        throw new errorHandler_1.ValidationError('Invalid emergency contact format');
                    }
                }
            }
            const updateData = {
                updated_at: new Date()
            };
            if (first_name !== undefined)
                updateData.first_name = first_name;
            if (last_name !== undefined)
                updateData.last_name = last_name;
            if (date_of_birth !== undefined)
                updateData.date_of_birth = date_of_birth;
            if (gender !== undefined)
                updateData.gender = gender;
            if (nationality !== undefined)
                updateData.nationality = nationality;
            if (emergency_contacts !== undefined)
                updateData.emergency_contacts = JSON.stringify(emergency_contacts);
            if (medical_info !== undefined)
                updateData.medical_info = JSON.stringify(medical_info);
            if (preferences !== undefined)
                updateData.preferences = JSON.stringify(preferences);
            await (0, database_1.db)('users')
                .where('id', userId)
                .update(updateData);
            logger_1.logger.info('User profile updated', {
                userId,
                updatedFields: Object.keys(updateData).filter(key => key !== 'updated_at'),
                ip: req.ip,
                userAgent: req.get('User-Agent')
            });
            res.json({
                success: true,
                message: 'Profile updated successfully'
            });
        }
        catch (error) {
            next(error);
        }
    }
    async updatePreferences(req, res, next) {
        try {
            const userId = req.user.id;
            const { preferences } = req.body;
            const currentUser = await (0, database_1.db)('users')
                .select('preferences')
                .where('id', userId)
                .first();
            if (!currentUser) {
                throw new errorHandler_1.AppError('User not found', 404, 'USER_NOT_FOUND');
            }
            const currentPreferences = currentUser.preferences ? JSON.parse(currentUser.preferences) : {};
            const updatedPreferences = { ...currentPreferences, ...preferences };
            await (0, database_1.db)('users')
                .where('id', userId)
                .update({
                preferences: JSON.stringify(updatedPreferences),
                updated_at: new Date()
            });
            res.json({
                success: true,
                message: 'Preferences updated successfully',
                data: { preferences: updatedPreferences }
            });
        }
        catch (error) {
            next(error);
        }
    }
    async uploadProfilePicture(req, res, next) {
        try {
            const userId = req.user.id;
            if (!req.file) {
                throw new errorHandler_1.ValidationError('No file uploaded');
            }
            const profilePictureUrl = `/uploads/profiles/${req.file.filename}`;
            const currentUser = await (0, database_1.db)('users')
                .select('profile_picture')
                .where('id', userId)
                .first();
            await (0, database_1.db)('users')
                .where('id', userId)
                .update({
                profile_picture: profilePictureUrl,
                updated_at: new Date()
            });
            if (currentUser?.profile_picture) {
                const fs = require('fs').promises;
                const path = require('path');
                const oldFilePath = path.join(process.cwd(), 'uploads', currentUser.profile_picture.replace('/uploads/', ''));
                try {
                    await fs.unlink(oldFilePath);
                }
                catch (error) {
                }
            }
            logger_1.logger.info('Profile picture updated', {
                userId,
                filename: req.file.filename,
                ip: req.ip
            });
            res.json({
                success: true,
                message: 'Profile picture updated successfully',
                data: {
                    profile_picture: profilePictureUrl
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
    async deleteAccount(req, res, next) {
        try {
            const userId = req.user.id;
            const { password, confirmation } = req.body;
            if (confirmation !== 'DELETE_MY_ACCOUNT') {
                throw new errorHandler_1.ValidationError('Invalid confirmation text');
            }
            const user = await (0, database_1.db)('users')
                .select('password')
                .where('id', userId)
                .first();
            if (!user) {
                throw new errorHandler_1.AppError('User not found', 404, 'USER_NOT_FOUND');
            }
            const isValidPassword = await bcryptjs_1.default.compare(password, user.password);
            if (!isValidPassword) {
                throw new errorHandler_1.AppError('Invalid password', 401, 'INVALID_PASSWORD');
            }
            await database_1.db.transaction(async (trx) => {
                await trx('location_history').where('user_id', userId).del();
                await trx('emergency_alerts').where('user_id', userId).del();
                await trx('geofence_violations').where('user_id', userId).del();
                await trx('notifications').where('user_id', userId).del();
                await trx('user_sessions').where('user_id', userId).del();
                await trx('users')
                    .where('id', userId)
                    .update({
                    email: `deleted_${userId}@deleted.com`,
                    phone: null,
                    first_name: 'Deleted',
                    last_name: 'User',
                    password: null,
                    profile_picture: null,
                    emergency_contacts: null,
                    medical_info: null,
                    preferences: null,
                    is_active: false,
                    deleted_at: new Date(),
                    updated_at: new Date()
                });
            });
            logger_1.securityLogger.accountDeleted(userId, req.ip, {
                userAgent: req.get('User-Agent'),
                timestamp: new Date().toISOString()
            });
            res.json({
                success: true,
                message: 'Account deleted successfully'
            });
        }
        catch (error) {
            next(error);
        }
    }
    async getUserStats(userId) {
        try {
            const [locationCount, emergencyCount, geofenceCount] = await Promise.all([
                (0, database_1.db)('location_history').where('user_id', userId).count('* as count').first(),
                (0, database_1.db)('emergency_alerts').where('user_id', userId).count('* as count').first(),
                (0, database_1.db)('geofence_violations').where('user_id', userId).count('* as count').first()
            ]);
            return {
                total_locations: parseInt(locationCount?.count) || 0,
                total_emergencies: parseInt(emergencyCount?.count) || 0,
                total_geofence_violations: parseInt(geofenceCount?.count) || 0
            };
        }
        catch (error) {
            logger_1.logger.error('Error fetching user stats', { userId, error: error.message });
            return {
                total_locations: 0,
                total_emergencies: 0,
                total_geofence_violations: 0
            };
        }
    }
    async getNotifications(req, res, next) {
        try {
            const userId = req.user.id;
            const { page = 1, limit = 20, type, unread_only } = req.query;
            const offset = (Number(page) - 1) * Number(limit);
            let query = (0, database_1.db)('notifications')
                .where('user_id', userId)
                .orderBy('created_at', 'desc');
            if (type) {
                query = query.where('type', type);
            }
            if (unread_only === 'true') {
                query = query.where('is_read', false);
            }
            const [notifications, totalCount] = await Promise.all([
                query.clone().limit(Number(limit)).offset(offset),
                query.clone().count('* as count').first()
            ]);
            res.json({
                success: true,
                data: {
                    notifications,
                    pagination: {
                        page: Number(page),
                        limit: Number(limit),
                        total: parseInt(totalCount?.count) || 0,
                        pages: Math.ceil((parseInt(totalCount?.count) || 0) / Number(limit))
                    }
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
    async markNotificationRead(req, res, next) {
        try {
            const userId = req.user.id;
            const { notificationId } = req.params;
            const updated = await (0, database_1.db)('notifications')
                .where({
                id: notificationId,
                user_id: userId
            })
                .update({
                is_read: true,
                read_at: new Date()
            });
            if (!updated) {
                throw new errorHandler_1.AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
            }
            res.json({
                success: true,
                message: 'Notification marked as read'
            });
        }
        catch (error) {
            next(error);
        }
    }
    async markAllNotificationsRead(req, res, next) {
        try {
            const userId = req.user.id;
            await (0, database_1.db)('notifications')
                .where('user_id', userId)
                .where('is_read', false)
                .update({
                is_read: true,
                read_at: new Date()
            });
            res.json({
                success: true,
                message: 'All notifications marked as read'
            });
        }
        catch (error) {
            next(error);
        }
    }
    async getEmergencyContacts(req, res, next) {
        try {
            const userId = req.user.id;
            const user = await (0, database_1.db)('users')
                .select('emergency_contacts')
                .where('id', userId)
                .first();
            if (!user) {
                throw new errorHandler_1.AppError('User not found', 404, 'USER_NOT_FOUND');
            }
            const emergencyContacts = user.emergency_contacts ? JSON.parse(user.emergency_contacts) : [];
            res.json({
                success: true,
                data: {
                    emergency_contacts: emergencyContacts
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
    async updateEmergencyContacts(req, res, next) {
        try {
            const userId = req.user.id;
            const { emergency_contacts } = req.body;
            if (!Array.isArray(emergency_contacts)) {
                throw new errorHandler_1.ValidationError('Emergency contacts must be an array');
            }
            for (const contact of emergency_contacts) {
                if (!contact.name || !contact.phone || !contact.relationship) {
                    throw new errorHandler_1.ValidationError('Each emergency contact must have name, phone, and relationship');
                }
            }
            await (0, database_1.db)('users')
                .where('id', userId)
                .update({
                emergency_contacts: JSON.stringify(emergency_contacts),
                updated_at: new Date()
            });
            logger_1.logger.info('Emergency contacts updated', {
                userId,
                contactCount: emergency_contacts.length,
                ip: req.ip
            });
            res.json({
                success: true,
                message: 'Emergency contacts updated successfully'
            });
        }
        catch (error) {
            next(error);
        }
    }
    async getMedicalInfo(req, res, next) {
        try {
            const userId = req.user.id;
            const user = await (0, database_1.db)('users')
                .select('medical_info')
                .where('id', userId)
                .first();
            if (!user) {
                throw new errorHandler_1.AppError('User not found', 404, 'USER_NOT_FOUND');
            }
            const medicalInfo = user.medical_info ? JSON.parse(user.medical_info) : {};
            res.json({
                success: true,
                data: {
                    medical_info: medicalInfo
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
    async updateMedicalInfo(req, res, next) {
        try {
            const userId = req.user.id;
            const { medical_info } = req.body;
            await (0, database_1.db)('users')
                .where('id', userId)
                .update({
                medical_info: JSON.stringify(medical_info),
                updated_at: new Date()
            });
            logger_1.logger.info('Medical information updated', {
                userId,
                ip: req.ip
            });
            res.json({
                success: true,
                message: 'Medical information updated successfully'
            });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.default = new UserController();
//# sourceMappingURL=userController.js.map