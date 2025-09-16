"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.eFirModel = exports.EFirModel = void 0;
const crypto_1 = __importDefault(require("crypto"));
const database_1 = require("../config/database");
const logger_1 = require("../utils/logger");
class EFirModel {
    tableName = 'efirs';
    generateFirNumber() {
        const year = new Date().getFullYear();
        const timestamp = Date.now().toString().slice(-6);
        const random = crypto_1.default.randomInt(1000, 9999);
        return `FIR${year}${timestamp}${random}`;
    }
    generateReferenceId() {
        return crypto_1.default.randomBytes(16).toString('hex').toUpperCase();
    }
    async create(efirData) {
        try {
            const efirToCreate = {
                ...efirData,
                fir_number: this.generateFirNumber(),
                reference_id: this.generateReferenceId(),
                status: 'draft',
                priority: efirData.priority || 'medium',
                is_emergency: efirData.is_emergency || false,
                created_by: efirData.user_id.toString()
            };
            const [efir] = await (0, database_1.db)(this.tableName)
                .insert(efirToCreate)
                .returning('*');
            logger_1.logger.info('e-FIR created successfully', {
                efirId: efir.id,
                firNumber: efir.fir_number,
                userId: efir.user_id
            });
            return efir;
        }
        catch (error) {
            logger_1.logger.error('Error creating e-FIR:', error);
            throw error;
        }
    }
    async findById(id) {
        try {
            const efir = await (0, database_1.db)(this.tableName)
                .where({ id })
                .first();
            return efir || null;
        }
        catch (error) {
            logger_1.logger.error('Error finding e-FIR by ID:', error);
            throw error;
        }
    }
    async findByFirNumber(firNumber) {
        try {
            const efir = await (0, database_1.db)(this.tableName)
                .where({ fir_number: firNumber })
                .first();
            return efir || null;
        }
        catch (error) {
            logger_1.logger.error('Error finding e-FIR by FIR number:', error);
            throw error;
        }
    }
    async findByReferenceId(referenceId) {
        try {
            const efir = await (0, database_1.db)(this.tableName)
                .where({ reference_id: referenceId })
                .first();
            return efir || null;
        }
        catch (error) {
            logger_1.logger.error('Error finding e-FIR by reference ID:', error);
            throw error;
        }
    }
    async findByUserId(userId, options = {}) {
        try {
            const { page = 1, limit = 10, sort = 'desc', sortBy = 'created_at', status, priority } = options;
            const offset = (page - 1) * limit;
            let query = (0, database_1.db)(this.tableName)
                .where({ user_id: userId });
            if (status) {
                query = query.where({ status });
            }
            if (priority) {
                query = query.where({ priority });
            }
            const total = await query.clone().count('* as count').first();
            const efirs = await query
                .orderBy(sortBy, sort)
                .limit(limit)
                .offset(offset)
                .select('*');
            return {
                efirs,
                total: parseInt(total?.count) || 0
            };
        }
        catch (error) {
            logger_1.logger.error('Error finding e-FIRs by user ID:', error);
            throw error;
        }
    }
    async update(id, updateData) {
        try {
            const [efir] = await (0, database_1.db)(this.tableName)
                .where({ id })
                .update({
                ...updateData,
                updated_at: new Date()
            })
                .returning('*');
            if (efir) {
                logger_1.logger.info('e-FIR updated successfully', { efirId: id });
            }
            return efir || null;
        }
        catch (error) {
            logger_1.logger.error('Error updating e-FIR:', error);
            throw error;
        }
    }
    async submit(id, userId) {
        try {
            const [efir] = await (0, database_1.db)(this.tableName)
                .where({ id, user_id: userId, status: 'draft' })
                .update({
                status: 'submitted',
                submitted_at: new Date(),
                updated_at: new Date(),
                updated_by: userId.toString()
            })
                .returning('*');
            if (efir) {
                logger_1.logger.info('e-FIR submitted successfully', {
                    efirId: id,
                    firNumber: efir.fir_number
                });
            }
            return efir || null;
        }
        catch (error) {
            logger_1.logger.error('Error submitting e-FIR:', error);
            throw error;
        }
    }
    async updateStatus(id, status, officerId, officerName, remarks) {
        try {
            const updateData = {
                status,
                updated_at: new Date(),
                updated_by: officerId
            };
            if (status === 'registered') {
                updateData.registered_at = new Date();
                updateData.assigned_officer_id = officerId;
                updateData.assigned_officer_name = officerName;
            }
            if (status === 'closed') {
                updateData.closed_at = new Date();
            }
            if (remarks) {
                updateData.status_remarks = remarks;
            }
            const [efir] = await (0, database_1.db)(this.tableName)
                .where({ id })
                .update(updateData)
                .returning('*');
            if (efir) {
                logger_1.logger.info('e-FIR status updated successfully', {
                    efirId: id,
                    newStatus: status,
                    officerId
                });
            }
            return efir || null;
        }
        catch (error) {
            logger_1.logger.error('Error updating e-FIR status:', error);
            throw error;
        }
    }
    async findAll(options = {}) {
        try {
            const { page = 1, limit = 10, sort = 'desc', sortBy = 'created_at', status, priority, police_station, district, state, date_from, date_to, search } = options;
            const offset = (page - 1) * limit;
            let query = (0, database_1.db)(this.tableName);
            if (status) {
                query = query.where({ status });
            }
            if (priority) {
                query = query.where({ priority });
            }
            if (police_station) {
                query = query.where({ police_station });
            }
            if (district) {
                query = query.where({ district });
            }
            if (state) {
                query = query.where({ state });
            }
            if (date_from) {
                query = query.where('incident_date_time', '>=', date_from);
            }
            if (date_to) {
                query = query.where('incident_date_time', '<=', date_to);
            }
            if (search) {
                query = query.where(function () {
                    this.where('fir_number', 'ilike', `%${search}%`)
                        .orWhere('complainant_name', 'ilike', `%${search}%`)
                        .orWhere('incident_description', 'ilike', `%${search}%`)
                        .orWhere('incident_location', 'ilike', `%${search}%`);
                });
            }
            const total = await query.clone().count('* as count').first();
            const efirs = await query
                .orderBy(sortBy, sort)
                .limit(limit)
                .offset(offset)
                .select('*');
            return {
                efirs,
                total: parseInt(total?.count) || 0
            };
        }
        catch (error) {
            logger_1.logger.error('Error finding all e-FIRs:', error);
            throw error;
        }
    }
    async delete(id, userId) {
        try {
            const result = await (0, database_1.db)(this.tableName)
                .where({ id, user_id: userId, status: 'draft' })
                .del();
            if (result > 0) {
                logger_1.logger.info('e-FIR deleted successfully', { efirId: id });
                return true;
            }
            return false;
        }
        catch (error) {
            logger_1.logger.error('Error deleting e-FIR:', error);
            throw error;
        }
    }
    async getStatistics(filters = {}) {
        try {
            let query = (0, database_1.db)(this.tableName);
            if (filters.police_station) {
                query = query.where({ police_station: filters.police_station });
            }
            if (filters.district) {
                query = query.where({ district: filters.district });
            }
            if (filters.state) {
                query = query.where({ state: filters.state });
            }
            if (filters.date_from) {
                query = query.where('created_at', '>=', filters.date_from);
            }
            if (filters.date_to) {
                query = query.where('created_at', '<=', filters.date_to);
            }
            const [statusStats, priorityStats, totalCount] = await Promise.all([
                query.clone().select('status').count('* as count').groupBy('status'),
                query.clone().select('priority').count('* as count').groupBy('priority'),
                query.clone().count('* as total').first()
            ]);
            return {
                total: parseInt(totalCount?.total) || 0,
                by_status: statusStats.reduce((acc, item) => {
                    acc[item.status] = parseInt(item.count);
                    return acc;
                }, {}),
                by_priority: priorityStats.reduce((acc, item) => {
                    acc[item.priority] = parseInt(item.count);
                    return acc;
                }, {})
            };
        }
        catch (error) {
            logger_1.logger.error('Error getting e-FIR statistics:', error);
            throw error;
        }
    }
}
exports.EFirModel = EFirModel;
exports.eFirModel = new EFirModel();
//# sourceMappingURL=EFir.js.map