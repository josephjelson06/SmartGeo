"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EFirController = void 0;
const EFir_1 = require("../models/EFir");
const logger_1 = require("../utils/logger");
const express_validator_1 = require("express-validator");
class EFirController {
    static async createEFir(req, res, next) {
        try {
            const errors = (0, express_validator_1.validationResult)(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }
            const userId = parseInt(req.user.id);
            const efirData = {
                user_id: userId,
                ...req.body
            };
            const efir = await EFir_1.eFirModel.create(efirData);
            logger_1.logger.info('e-FIR created successfully', {
                efirId: efir.id,
                firNumber: efir.fir_number,
                userId
            });
            res.status(201).json({
                success: true,
                message: 'e-FIR created successfully',
                data: {
                    id: efir.id,
                    fir_number: efir.fir_number,
                    reference_id: efir.reference_id,
                    status: efir.status,
                    created_at: efir.created_at
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Error creating e-FIR:', error);
            next(error);
        }
    }
    static async getEFirById(req, res, next) {
        try {
            const { id } = req.params;
            const userId = parseInt(req.user.id);
            const userRole = req.user.role;
            const efir = await EFir_1.eFirModel.findById(parseInt(id));
            if (!efir) {
                return res.status(404).json({
                    success: false,
                    message: 'e-FIR not found'
                });
            }
            if (efir.user_id !== userId && !['admin', 'police', 'super_admin'].includes(userRole)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
            res.json({
                success: true,
                data: efir
            });
        }
        catch (error) {
            logger_1.logger.error('Error getting e-FIR by ID:', error);
            next(error);
        }
    }
    static async getEFirByFirNumber(req, res, next) {
        try {
            const { firNumber } = req.params;
            const userId = parseInt(req.user.id);
            const userRole = req.user.role;
            const efir = await EFir_1.eFirModel.findByFirNumber(firNumber);
            if (!efir) {
                return res.status(404).json({
                    success: false,
                    message: 'e-FIR not found'
                });
            }
            if (efir.user_id !== userId && !['admin', 'police', 'super_admin'].includes(userRole)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
            res.json({
                success: true,
                data: efir
            });
        }
        catch (error) {
            logger_1.logger.error('Error getting e-FIR by FIR number:', error);
            next(error);
        }
    }
    static async getEFirByReferenceId(req, res, next) {
        try {
            const { referenceId } = req.params;
            const userId = parseInt(req.user.id);
            const userRole = req.user.role;
            const efir = await EFir_1.eFirModel.findByReferenceId(referenceId);
            if (!efir) {
                return res.status(404).json({
                    success: false,
                    message: 'e-FIR not found'
                });
            }
            if (efir.user_id !== userId && !['admin', 'police', 'super_admin'].includes(userRole)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
            res.json({
                success: true,
                data: efir
            });
        }
        catch (error) {
            logger_1.logger.error('Error getting e-FIR by reference ID:', error);
            next(error);
        }
    }
    static async getUserEFirs(req, res, next) {
        try {
            const userId = parseInt(req.user.id);
            const options = {
                page: parseInt(req.query.page) || 1,
                limit: parseInt(req.query.limit) || 10,
                sort: req.query.sort || 'desc',
                sortBy: req.query.sortBy || 'created_at',
                status: req.query.status,
                priority: req.query.priority
            };
            const result = await EFir_1.eFirModel.findByUserId(userId, options);
            res.json({
                success: true,
                data: result.efirs,
                pagination: {
                    page: options.page,
                    limit: options.limit,
                    total: result.total,
                    pages: Math.ceil(result.total / options.limit)
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Error getting user e-FIRs:', error);
            next(error);
        }
    }
    static async getAllEFirs(req, res, next) {
        try {
            const userRole = req.user.role;
            if (!['admin', 'police', 'super_admin'].includes(userRole)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
            const options = {
                page: parseInt(req.query.page) || 1,
                limit: parseInt(req.query.limit) || 10,
                sort: req.query.sort || 'desc',
                sortBy: req.query.sortBy || 'created_at',
                status: req.query.status,
                priority: req.query.priority,
                police_station: req.query.police_station,
                district: req.query.district,
                state: req.query.state,
                search: req.query.search
            };
            if (req.query.date_from) {
                options.date_from = new Date(req.query.date_from);
            }
            if (req.query.date_to) {
                options.date_to = new Date(req.query.date_to);
            }
            const result = await EFir_1.eFirModel.findAll(options);
            res.json({
                success: true,
                data: result.efirs,
                pagination: {
                    page: options.page,
                    limit: options.limit,
                    total: result.total,
                    pages: Math.ceil(result.total / options.limit)
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Error getting all e-FIRs:', error);
            next(error);
        }
    }
    static async updateEFir(req, res, next) {
        try {
            const errors = (0, express_validator_1.validationResult)(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }
            const { id } = req.params;
            const userId = parseInt(req.user.id);
            const userRole = req.user.role;
            const existingEFir = await EFir_1.eFirModel.findById(parseInt(id));
            if (!existingEFir) {
                return res.status(404).json({
                    success: false,
                    message: 'e-FIR not found'
                });
            }
            if (existingEFir.user_id !== userId && !['admin', 'police', 'super_admin'].includes(userRole)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
            if (existingEFir.user_id === userId && existingEFir.status !== 'draft') {
                return res.status(400).json({
                    success: false,
                    message: 'Cannot update e-FIR that has been submitted'
                });
            }
            const updateData = {
                ...req.body,
                updated_by: userId.toString()
            };
            const updatedEFir = await EFir_1.eFirModel.update(parseInt(id), updateData);
            if (!updatedEFir) {
                return res.status(404).json({
                    success: false,
                    message: 'e-FIR not found'
                });
            }
            logger_1.logger.info('e-FIR updated successfully', {
                efirId: parseInt(id),
                userId
            });
            res.json({
                success: true,
                message: 'e-FIR updated successfully',
                data: updatedEFir
            });
        }
        catch (error) {
            logger_1.logger.error('Error updating e-FIR:', error);
            next(error);
        }
    }
    static async submitEFir(req, res, next) {
        try {
            const { id } = req.params;
            const userId = parseInt(req.user.id);
            const submittedEFir = await EFir_1.eFirModel.submit(parseInt(id), userId);
            if (!submittedEFir) {
                return res.status(404).json({
                    success: false,
                    message: 'e-FIR not found or cannot be submitted'
                });
            }
            logger_1.logger.info('e-FIR submitted successfully', {
                efirId: parseInt(id),
                firNumber: submittedEFir.fir_number,
                userId
            });
            res.json({
                success: true,
                message: 'e-FIR submitted successfully',
                data: {
                    id: submittedEFir.id,
                    fir_number: submittedEFir.fir_number,
                    status: submittedEFir.status,
                    submitted_at: submittedEFir.submitted_at
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Error submitting e-FIR:', error);
            next(error);
        }
    }
    static async updateEFirStatus(req, res, next) {
        try {
            const { id } = req.params;
            const { status, remarks } = req.body;
            const userId = req.user.id;
            const userRole = req.user.role;
            if (!['admin', 'police', 'super_admin'].includes(userRole)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
            const officerName = `${req.user.email}`;
            const updatedEFir = await EFir_1.eFirModel.updateStatus(parseInt(id), status, userId, officerName, remarks);
            if (!updatedEFir) {
                return res.status(404).json({
                    success: false,
                    message: 'e-FIR not found'
                });
            }
            logger_1.logger.info('e-FIR status updated successfully', {
                efirId: parseInt(id),
                newStatus: status,
                officerId: userId
            });
            res.json({
                success: true,
                message: 'e-FIR status updated successfully',
                data: {
                    id: updatedEFir.id,
                    fir_number: updatedEFir.fir_number,
                    status: updatedEFir.status,
                    assigned_officer_name: updatedEFir.assigned_officer_name,
                    status_remarks: updatedEFir.status_remarks,
                    updated_at: updatedEFir.updated_at
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Error updating e-FIR status:', error);
            next(error);
        }
    }
    static async deleteEFir(req, res, next) {
        try {
            const { id } = req.params;
            const userId = parseInt(req.user.id);
            const deleted = await EFir_1.eFirModel.delete(parseInt(id), userId);
            if (!deleted) {
                return res.status(404).json({
                    success: false,
                    message: 'e-FIR not found or cannot be deleted'
                });
            }
            logger_1.logger.info('e-FIR deleted successfully', {
                efirId: parseInt(id),
                userId
            });
            res.json({
                success: true,
                message: 'e-FIR deleted successfully'
            });
        }
        catch (error) {
            logger_1.logger.error('Error deleting e-FIR:', error);
            next(error);
        }
    }
    static async getEFirStatistics(req, res, next) {
        try {
            const userRole = req.user.role;
            if (!['admin', 'police', 'super_admin'].includes(userRole)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
            const filters = {};
            if (req.query.police_station) {
                filters.police_station = req.query.police_station;
            }
            if (req.query.district) {
                filters.district = req.query.district;
            }
            if (req.query.state) {
                filters.state = req.query.state;
            }
            if (req.query.date_from) {
                filters.date_from = new Date(req.query.date_from);
            }
            if (req.query.date_to) {
                filters.date_to = new Date(req.query.date_to);
            }
            const statistics = await EFir_1.eFirModel.getStatistics(filters);
            res.json({
                success: true,
                data: statistics
            });
        }
        catch (error) {
            logger_1.logger.error('Error getting e-FIR statistics:', error);
            next(error);
        }
    }
}
exports.EFirController = EFirController;
//# sourceMappingURL=efirController.js.map