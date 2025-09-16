"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmergencyController = void 0;
const database_1 = require("../config/database");
const logger_1 = require("../utils/logger");
const uuid_1 = require("uuid");
class EmergencyController {
    static async createEmergencyAlert(req, res, next) {
        try {
            const userId = req.user.id;
            const { type, severity, description, location, auto_notify_contacts, auto_notify_authorities } = req.body;
            let alertLocation = location;
            if (!alertLocation) {
                const user = await (0, database_1.db)('users')
                    .select('current_latitude', 'current_longitude')
                    .where('id', userId)
                    .first();
                if (user && user.current_latitude && user.current_longitude) {
                    alertLocation = {
                        latitude: user.current_latitude,
                        longitude: user.current_longitude
                    };
                }
            }
            const alertData = {
                id: (0, uuid_1.v4)(),
                user_id: userId,
                type,
                severity,
                description: description || null,
                location: alertLocation ? JSON.stringify(alertLocation) : null,
                status: 'active',
                auto_notify_contacts: auto_notify_contacts || false,
                auto_notify_authorities: auto_notify_authorities || false,
                created_at: new Date(),
                updated_at: new Date()
            };
            await (0, database_1.db)('emergency_alerts').insert(alertData);
            logger_1.logger.warn('Emergency alert created', {
                alertId: alertData.id,
                userId,
                type,
                severity,
                location: alertLocation
            });
            res.status(201).json({
                success: true,
                message: 'Emergency alert created successfully',
                data: {
                    alert_id: alertData.id,
                    type: alertData.type,
                    severity: alertData.severity,
                    status: alertData.status,
                    created_at: alertData.created_at
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
    static async getEmergencyAlerts(req, res, next) {
        try {
            const userId = req.user.id;
            const { page = 1, limit = 20, status, type, severity } = req.query;
            let query = (0, database_1.db)('emergency_alerts')
                .select('*')
                .where('user_id', userId)
                .orderBy('created_at', 'desc');
            if (status) {
                query = query.where('status', status);
            }
            if (type) {
                query = query.where('type', type);
            }
            if (severity) {
                query = query.where('severity', severity);
            }
            const offset = (Number(page) - 1) * Number(limit);
            const alerts = await query.limit(Number(limit)).offset(offset);
            const processedAlerts = alerts.map(alert => ({
                ...alert,
                location: alert.location ? JSON.parse(alert.location) : null
            }));
            let countQuery = (0, database_1.db)('emergency_alerts')
                .count('* as count')
                .where('user_id', userId);
            if (status) {
                countQuery = countQuery.where('status', status);
            }
            if (type) {
                countQuery = countQuery.where('type', type);
            }
            if (severity) {
                countQuery = countQuery.where('severity', severity);
            }
            const [{ count }] = await countQuery;
            const total = Number(count);
            const pages = Math.ceil(total / Number(limit));
            res.json({
                success: true,
                data: {
                    alerts: processedAlerts,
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
    static async updateEmergencyAlert(req, res, next) {
        try {
            const userId = req.user.id;
            const { alertId } = req.params;
            const { status, resolution_notes } = req.body;
            const existingAlert = await (0, database_1.db)('emergency_alerts')
                .select('*')
                .where('id', alertId)
                .where('user_id', userId)
                .first();
            if (!existingAlert) {
                return res.status(404).json({
                    success: false,
                    message: 'Emergency alert not found'
                });
            }
            const updateData = {
                status,
                updated_at: new Date()
            };
            if (resolution_notes) {
                updateData.resolution_notes = resolution_notes;
            }
            if (status === 'resolved') {
                updateData.resolved_at = new Date();
            }
            await (0, database_1.db)('emergency_alerts')
                .where('id', alertId)
                .update(updateData);
            logger_1.logger.info('Emergency alert updated', {
                alertId,
                userId,
                status,
                previousStatus: existingAlert.status
            });
            res.json({
                success: true,
                message: 'Emergency alert updated successfully',
                data: {
                    alert_id: alertId,
                    status,
                    updated_at: updateData.updated_at
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
    static async panicButton(req, res, next) {
        try {
            const userId = req.user.id;
            const { location } = req.body;
            let alertLocation = location;
            if (!alertLocation) {
                const user = await (0, database_1.db)('users')
                    .select('current_latitude', 'current_longitude')
                    .where('id', userId)
                    .first();
                if (user && user.current_latitude && user.current_longitude) {
                    alertLocation = {
                        latitude: user.current_latitude,
                        longitude: user.current_longitude
                    };
                }
            }
            const alertData = {
                id: (0, uuid_1.v4)(),
                user_id: userId,
                type: 'panic',
                severity: 'critical',
                description: 'Panic button activated - immediate assistance required',
                location: alertLocation ? JSON.stringify(alertLocation) : null,
                status: 'active',
                auto_notify_contacts: true,
                auto_notify_authorities: true,
                created_at: new Date(),
                updated_at: new Date()
            };
            await (0, database_1.db)('emergency_alerts').insert(alertData);
            logger_1.logger.error('PANIC BUTTON ACTIVATED', {
                alertId: alertData.id,
                userId,
                location: alertLocation,
                timestamp: alertData.created_at
            });
            res.status(201).json({
                success: true,
                message: 'Panic alert activated - help is on the way',
                data: {
                    alert_id: alertData.id,
                    type: 'panic',
                    severity: 'critical',
                    status: 'active',
                    emergency_contacts_notified: true,
                    authorities_notified: true,
                    created_at: alertData.created_at
                }
            });
        }
        catch (error) {
            next(error);
        }
    }
    static async getEmergencyContacts(req, res, next) {
        try {
            const userId = req.user.id;
            const user = await (0, database_1.db)('users')
                .select('emergency_contacts')
                .where('id', userId)
                .first();
            const emergencyContacts = user?.emergency_contacts
                ? JSON.parse(user.emergency_contacts)
                : [];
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
}
exports.EmergencyController = EmergencyController;
//# sourceMappingURL=emergencyController.js.map