import { Request, Response, NextFunction } from 'express';
import { eFirModel, ICreateEFir, IUpdateEFir, IEFirQueryOptions } from '../models/EFir';
import { logger } from '../utils/logger';
import { validationResult } from 'express-validator';

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    permissions: string[];
    sessionId: string;
  };
}

export class EFirController {
  /**
   * Create new e-FIR
   */
  static async createEFir(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const userId = parseInt(req.user!.id);
      const efirData: ICreateEFir = {
        user_id: userId,
        ...req.body
      };

      const efir = await eFirModel.create(efirData);

      logger.info('e-FIR created successfully', {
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
    } catch (error) {
      logger.error('Error creating e-FIR:', error);
      next(error);
    }
  }

  /**
   * Get e-FIR by ID
   */
  static async getEFirById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const userId = parseInt(req.user!.id);
      const userRole = req.user!.role;

      const efir = await eFirModel.findById(parseInt(id));

      if (!efir) {
        return res.status(404).json({
          success: false,
          message: 'e-FIR not found'
        });
      }

      // Check if user has permission to view this e-FIR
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
    } catch (error) {
      logger.error('Error getting e-FIR by ID:', error);
      next(error);
    }
  }

  /**
   * Get e-FIR by FIR number
   */
  static async getEFirByFirNumber(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { firNumber } = req.params;
      const userId = parseInt(req.user!.id);
      const userRole = req.user!.role;

      const efir = await eFirModel.findByFirNumber(firNumber);

      if (!efir) {
        return res.status(404).json({
          success: false,
          message: 'e-FIR not found'
        });
      }

      // Check if user has permission to view this e-FIR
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
    } catch (error) {
      logger.error('Error getting e-FIR by FIR number:', error);
      next(error);
    }
  }

  /**
   * Get e-FIR by reference ID
   */
  static async getEFirByReferenceId(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { referenceId } = req.params;
      const userId = parseInt(req.user!.id);
      const userRole = req.user!.role;

      const efir = await eFirModel.findByReferenceId(referenceId);

      if (!efir) {
        return res.status(404).json({
          success: false,
          message: 'e-FIR not found'
        });
      }

      // Check if user has permission to view this e-FIR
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
    } catch (error) {
      logger.error('Error getting e-FIR by reference ID:', error);
      next(error);
    }
  }

  /**
   * Get user's e-FIRs
   */
  static async getUserEFirs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = parseInt(req.user!.id);
      const options: IEFirQueryOptions = {
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 10,
        sort: (req.query.sort as 'asc' | 'desc') || 'desc',
        sortBy: (req.query.sortBy as string) || 'created_at',
        status: req.query.status as string,
        priority: req.query.priority as string
      };

      const result = await eFirModel.findByUserId(userId, options);

      res.json({
        success: true,
        data: result.efirs,
        pagination: {
          page: options.page,
          limit: options.limit,
          total: result.total,
          pages: Math.ceil(result.total / options.limit!)
        }
      });
    } catch (error) {
      logger.error('Error getting user e-FIRs:', error);
      next(error);
    }
  }

  /**
   * Get all e-FIRs (admin/police only)
   */
  static async getAllEFirs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userRole = req.user!.role;

      // Check if user has permission to view all e-FIRs
      if (!['admin', 'police', 'super_admin'].includes(userRole)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      const options: IEFirQueryOptions = {
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 10,
        sort: (req.query.sort as 'asc' | 'desc') || 'desc',
        sortBy: (req.query.sortBy as string) || 'created_at',
        status: req.query.status as string,
        priority: req.query.priority as string,
        police_station: req.query.police_station as string,
        district: req.query.district as string,
        state: req.query.state as string,
        search: req.query.search as string
      };

      if (req.query.date_from) {
        options.date_from = new Date(req.query.date_from as string);
      }

      if (req.query.date_to) {
        options.date_to = new Date(req.query.date_to as string);
      }

      const result = await eFirModel.findAll(options);

      res.json({
        success: true,
        data: result.efirs,
        pagination: {
          page: options.page,
          limit: options.limit,
          total: result.total,
          pages: Math.ceil(result.total / options.limit!)
        }
      });
    } catch (error) {
      logger.error('Error getting all e-FIRs:', error);
      next(error);
    }
  }

  /**
   * Update e-FIR
   */
  static async updateEFir(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const { id } = req.params;
      const userId = parseInt(req.user!.id);
      const userRole = req.user!.role;

      const existingEFir = await eFirModel.findById(parseInt(id));

      if (!existingEFir) {
        return res.status(404).json({
          success: false,
          message: 'e-FIR not found'
        });
      }

      // Check if user has permission to update this e-FIR
      if (existingEFir.user_id !== userId && !['admin', 'police', 'super_admin'].includes(userRole)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Users can only update draft e-FIRs
      if (existingEFir.user_id === userId && existingEFir.status !== 'draft') {
        return res.status(400).json({
          success: false,
          message: 'Cannot update e-FIR that has been submitted'
        });
      }

      const updateData: IUpdateEFir = {
        ...req.body,
        updated_by: userId.toString()
      };

      const updatedEFir = await eFirModel.update(parseInt(id), updateData);

      if (!updatedEFir) {
        return res.status(404).json({
          success: false,
          message: 'e-FIR not found'
        });
      }

      logger.info('e-FIR updated successfully', {
        efirId: parseInt(id),
        userId
      });

      res.json({
        success: true,
        message: 'e-FIR updated successfully',
        data: updatedEFir
      });
    } catch (error) {
      logger.error('Error updating e-FIR:', error);
      next(error);
    }
  }

  /**
   * Submit e-FIR
   */
  static async submitEFir(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const userId = parseInt(req.user!.id);

      const submittedEFir = await eFirModel.submit(parseInt(id), userId);

      if (!submittedEFir) {
        return res.status(404).json({
          success: false,
          message: 'e-FIR not found or cannot be submitted'
        });
      }

      logger.info('e-FIR submitted successfully', {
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
    } catch (error) {
      logger.error('Error submitting e-FIR:', error);
      next(error);
    }
  }

  /**
   * Update e-FIR status (admin/police only)
   */
  static async updateEFirStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status, remarks } = req.body;
      const userId = req.user!.id;
      const userRole = req.user!.role;

      // Check if user has permission to update status
      if (!['admin', 'police', 'super_admin'].includes(userRole)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Get officer name from user data (you might need to fetch this from user table)
      const officerName = `${req.user!.email}`; // Placeholder - should get actual name

      const updatedEFir = await eFirModel.updateStatus(
        parseInt(id),
        status,
        userId,
        officerName,
        remarks
      );

      if (!updatedEFir) {
        return res.status(404).json({
          success: false,
          message: 'e-FIR not found'
        });
      }

      logger.info('e-FIR status updated successfully', {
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
    } catch (error) {
      logger.error('Error updating e-FIR status:', error);
      next(error);
    }
  }

  /**
   * Delete e-FIR
   */
  static async deleteEFir(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const userId = parseInt(req.user!.id);

      const deleted = await eFirModel.delete(parseInt(id), userId);

      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: 'e-FIR not found or cannot be deleted'
        });
      }

      logger.info('e-FIR deleted successfully', {
        efirId: parseInt(id),
        userId
      });

      res.json({
        success: true,
        message: 'e-FIR deleted successfully'
      });
    } catch (error) {
      logger.error('Error deleting e-FIR:', error);
      next(error);
    }
  }

  /**
   * Get e-FIR statistics (admin/police only)
   */
  static async getEFirStatistics(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userRole = req.user!.role;

      // Check if user has permission to view statistics
      if (!['admin', 'police', 'super_admin'].includes(userRole)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      const filters: any = {};

      if (req.query.police_station) {
        filters.police_station = req.query.police_station as string;
      }

      if (req.query.district) {
        filters.district = req.query.district as string;
      }

      if (req.query.state) {
        filters.state = req.query.state as string;
      }

      if (req.query.date_from) {
        filters.date_from = new Date(req.query.date_from as string);
      }

      if (req.query.date_to) {
        filters.date_to = new Date(req.query.date_to as string);
      }

      const statistics = await eFirModel.getStatistics(filters);

      res.json({
        success: true,
        data: statistics
      });
    } catch (error) {
      logger.error('Error getting e-FIR statistics:', error);
      next(error);
    }
  }
}