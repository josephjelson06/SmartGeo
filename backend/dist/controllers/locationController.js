"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocationController = void 0;
const database_1 = require("../config/database");
const logger_1 = require("../utils/logger");
const uuid_1 = require("uuid");
class LocationController {
    static async updateLocation(req, res, next) {
        try {
            const userId = req.user.id;
            const { latitude, longitude, accuracy, altitude, heading, speed } = req.body;
            const locationData = {
                id: (0, uuid_1.v4)(),
                user_id: userId,
                latitude,
                longitude,
                accuracy: accuracy || null,
                altitude: altitude || null,
                heading: heading || null,
                speed: speed || null,
                timestamp: new Date(),
                created_at: new Date()
            };
            await (0, database_1.db)('user_locations').insert(locationData);
            await (0, database_1.db)('users')
                .where('id', userId)
                .update({
                current_latitude: latitude,
                current_longitude: longitude,
                last_location_update: new Date(),
                updated_at: new Date()
            });
            logger_1.logger.info('Location updated', {
                userId,
                latitude,
                longitude,
                accuracy
            });
            res.json({
                success: true,
                message: 'Location updated successfully',
                data: {
                    location_id: locationData.id,
                    timestamp: locationData.timestamp
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
    static async getLocationHistory(req, res, next) {
        try {
            const userId = req.user.id;
            const { page = 1, limit = 50, start_date, end_date } = req.query;
            let query = (0, database_1.db)('user_locations')
                .select('*')
                .where('user_id', userId)
                .orderBy('timestamp', 'desc');
            if (start_date) {
                query = query.where('timestamp', '>=', start_date);
            }
            if (end_date) {
                query = query.where('timestamp', '<=', end_date);
            }
            const offset = (Number(page) - 1) * Number(limit);
            const locations = await query.limit(Number(limit)).offset(offset);
            let countQuery = (0, database_1.db)('user_locations')
                .count('* as count')
                .where('user_id', userId);
            if (start_date) {
                countQuery = countQuery.where('timestamp', '>=', start_date);
            }
            if (end_date) {
                countQuery = countQuery.where('timestamp', '<=', end_date);
            }
            const [{ count }] = await countQuery;
            const total = Number(count);
            const pages = Math.ceil(total / Number(limit));
            res.json({
                success: true,
                data: {
                    locations,
                    pagination: {
                        page: Number(page),
                        limit: Number(limit),
                        total,
                        pages
                    }
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
    static async getCurrentLocation(req, res, next) {
        try {
            const userId = req.user.id;
            const user = await (0, database_1.db)('users')
                .select('current_latitude', 'current_longitude', 'last_location_update')
                .where('id', userId)
                .first();
            if (!user || !user.current_latitude || !user.current_longitude) {
                return res.status(404).json({
                    success: false,
                    message: 'No location data available'
                });
            }
            res.json({
                success: true,
                data: {
                    latitude: user.current_latitude,
                    longitude: user.current_longitude,
                    last_update: user.last_location_update
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
    static async deleteLocationHistory(req, res, next) {
        try {
            const userId = req.user.id;
            const { before_date } = req.query;
            let query = (0, database_1.db)('user_locations').where('user_id', userId);
            if (before_date) {
                query = query.where('timestamp', '<', before_date);
            }
            const deletedCount = await query.del();
            logger_1.logger.info('Location history deleted', {
                userId,
                deletedCount,
                beforeDate: before_date
            });
            res.json({
                success: true,
                message: `Deleted ${deletedCount} location records`,
                data: {
                    deleted_count: deletedCount
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.LocationController = LocationController;
//# sourceMappingURL=locationController.js.map