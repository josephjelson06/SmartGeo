import { Knex } from 'knex';
import crypto from 'crypto';
import { db } from '../config/database';
import { logger } from '../utils/logger';

// e-FIR interface
export interface IEFir {
  id: number;
  fir_number: string;
  reference_id: string;
  user_id: number;
  
  // Incident details
  incident_type: string;
  incident_description: string;
  incident_date_time: Date;
  incident_location: string;
  incident_latitude?: number;
  incident_longitude?: number;
  
  // Complainant information
  complainant_name: string;
  complainant_phone: string;
  complainant_email?: string;
  complainant_address: string;
  complainant_id_type?: string;
  complainant_id_number?: string;
  
  // Accused and witness information
  accused_details?: any[];
  witness_details?: any[];
  
  // Evidence
  evidence_files?: string[];
  evidence_descriptions?: string[];
  
  // Police station and jurisdiction
  police_station: string;
  jurisdiction: string;
  district: string;
  state: string;
  
  // Status and processing
  status: 'draft' | 'submitted' | 'under_review' | 'registered' | 'under_investigation' | 'closed' | 'rejected';
  assigned_officer_id?: string;
  assigned_officer_name?: string;
  status_remarks?: string;
  submitted_at?: Date;
  registered_at?: Date;
  closed_at?: Date;
  
  // Priority
  priority: 'low' | 'medium' | 'high' | 'urgent';
  is_emergency: boolean;
  
  // Additional information
  additional_info?: any;
  internal_notes?: string;
  
  // Audit fields
  created_at: Date;
  updated_at: Date;
  created_by?: string;
  updated_by?: string;
}

// e-FIR creation interface
export interface ICreateEFir {
  user_id: number;
  incident_type: string;
  incident_description: string;
  incident_date_time: Date;
  incident_location: string;
  incident_latitude?: number;
  incident_longitude?: number;
  
  complainant_name: string;
  complainant_phone: string;
  complainant_email?: string;
  complainant_address: string;
  complainant_id_type?: string;
  complainant_id_number?: string;
  
  accused_details?: any[];
  witness_details?: any[];
  evidence_files?: string[];
  evidence_descriptions?: string[];
  
  police_station: string;
  jurisdiction: string;
  district: string;
  state: string;
  
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  is_emergency?: boolean;
  additional_info?: any;
}

// e-FIR update interface
export interface IUpdateEFir {
  incident_type?: string;
  incident_description?: string;
  incident_date_time?: Date;
  incident_location?: string;
  incident_latitude?: number;
  incident_longitude?: number;
  
  complainant_name?: string;
  complainant_phone?: string;
  complainant_email?: string;
  complainant_address?: string;
  complainant_id_type?: string;
  complainant_id_number?: string;
  
  accused_details?: any[];
  witness_details?: any[];
  evidence_files?: string[];
  evidence_descriptions?: string[];
  
  police_station?: string;
  jurisdiction?: string;
  district?: string;
  state?: string;
  
  status?: 'draft' | 'submitted' | 'under_review' | 'registered' | 'under_investigation' | 'closed' | 'rejected';
  assigned_officer_id?: string;
  assigned_officer_name?: string;
  status_remarks?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  is_emergency?: boolean;
  additional_info?: any;
  internal_notes?: string;
  updated_by?: string;
}

// e-FIR query options
export interface IEFirQueryOptions {
  page?: number;
  limit?: number;
  sort?: 'asc' | 'desc';
  sortBy?: string;
  status?: string;
  priority?: string;
  user_id?: number;
  police_station?: string;
  district?: string;
  state?: string;
  date_from?: Date;
  date_to?: Date;
  search?: string;
}

export class EFirModel {
  private tableName = 'efirs';

  // Generate unique FIR number
  private generateFirNumber(): string {
    const year = new Date().getFullYear();
    const timestamp = Date.now().toString().slice(-6);
    const random = crypto.randomInt(1000, 9999);
    return `FIR${year}${timestamp}${random}`;
  }

  // Generate reference ID
  private generateReferenceId(): string {
    return crypto.randomBytes(16).toString('hex').toUpperCase();
  }

  // Create a new e-FIR
  async create(efirData: ICreateEFir): Promise<IEFir> {
    try {
      const efirToCreate = {
        ...efirData,
        fir_number: this.generateFirNumber(),
        reference_id: this.generateReferenceId(),
        status: 'draft' as const,
        priority: efirData.priority || 'medium',
        is_emergency: efirData.is_emergency || false,
        created_by: efirData.user_id.toString()
      };

      const [efir] = await db(this.tableName)
        .insert(efirToCreate)
        .returning('*');

      logger.info('e-FIR created successfully', { 
        efirId: efir.id, 
        firNumber: efir.fir_number,
        userId: efir.user_id 
      });
      
      return efir;
    } catch (error) {
      logger.error('Error creating e-FIR:', error);
      throw error;
    }
  }

  // Find e-FIR by ID
  async findById(id: number): Promise<IEFir | null> {
    try {
      const efir = await db(this.tableName)
        .where({ id })
        .first();

      return efir || null;
    } catch (error) {
      logger.error('Error finding e-FIR by ID:', error);
      throw error;
    }
  }

  // Find e-FIR by FIR number
  async findByFirNumber(firNumber: string): Promise<IEFir | null> {
    try {
      const efir = await db(this.tableName)
        .where({ fir_number: firNumber })
        .first();

      return efir || null;
    } catch (error) {
      logger.error('Error finding e-FIR by FIR number:', error);
      throw error;
    }
  }

  // Find e-FIR by reference ID
  async findByReferenceId(referenceId: string): Promise<IEFir | null> {
    try {
      const efir = await db(this.tableName)
        .where({ reference_id: referenceId })
        .first();

      return efir || null;
    } catch (error) {
      logger.error('Error finding e-FIR by reference ID:', error);
      throw error;
    }
  }

  // Find e-FIRs by user ID
  async findByUserId(userId: number, options: IEFirQueryOptions = {}): Promise<{ efirs: IEFir[], total: number }> {
    try {
      const {
        page = 1,
        limit = 10,
        sort = 'desc',
        sortBy = 'created_at',
        status,
        priority
      } = options;

      const offset = (page - 1) * limit;

      let query = db(this.tableName)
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
        total: parseInt(total?.count as string) || 0
      };
    } catch (error) {
      logger.error('Error finding e-FIRs by user ID:', error);
      throw error;
    }
  }

  // Update e-FIR
  async update(id: number, updateData: IUpdateEFir): Promise<IEFir | null> {
    try {
      const [efir] = await db(this.tableName)
        .where({ id })
        .update({
          ...updateData,
          updated_at: new Date()
        })
        .returning('*');

      if (efir) {
        logger.info('e-FIR updated successfully', { efirId: id });
      }

      return efir || null;
    } catch (error) {
      logger.error('Error updating e-FIR:', error);
      throw error;
    }
  }

  // Submit e-FIR (change status from draft to submitted)
  async submit(id: number, userId: number): Promise<IEFir | null> {
    try {
      const [efir] = await db(this.tableName)
        .where({ id, user_id: userId, status: 'draft' })
        .update({
          status: 'submitted',
          submitted_at: new Date(),
          updated_at: new Date(),
          updated_by: userId.toString()
        })
        .returning('*');

      if (efir) {
        logger.info('e-FIR submitted successfully', { 
          efirId: id, 
          firNumber: efir.fir_number 
        });
      }

      return efir || null;
    } catch (error) {
      logger.error('Error submitting e-FIR:', error);
      throw error;
    }
  }

  // Update status (for police/admin use)
  async updateStatus(
    id: number, 
    status: IEFir['status'], 
    officerId?: string, 
    officerName?: string, 
    remarks?: string
  ): Promise<IEFir | null> {
    try {
      const updateData: any = {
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

      const [efir] = await db(this.tableName)
        .where({ id })
        .update(updateData)
        .returning('*');

      if (efir) {
        logger.info('e-FIR status updated successfully', { 
          efirId: id, 
          newStatus: status,
          officerId 
        });
      }

      return efir || null;
    } catch (error) {
      logger.error('Error updating e-FIR status:', error);
      throw error;
    }
  }

  // Get all e-FIRs with filtering and pagination
  async findAll(options: IEFirQueryOptions = {}): Promise<{ efirs: IEFir[], total: number }> {
    try {
      const {
        page = 1,
        limit = 10,
        sort = 'desc',
        sortBy = 'created_at',
        status,
        priority,
        police_station,
        district,
        state,
        date_from,
        date_to,
        search
      } = options;

      const offset = (page - 1) * limit;

      let query = db(this.tableName);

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
        query = query.where(function() {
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
        total: parseInt(total?.count as string) || 0
      };
    } catch (error) {
      logger.error('Error finding all e-FIRs:', error);
      throw error;
    }
  }

  // Delete e-FIR (soft delete by updating status)
  async delete(id: number, userId: number): Promise<boolean> {
    try {
      const result = await db(this.tableName)
        .where({ id, user_id: userId, status: 'draft' })
        .del();

      if (result > 0) {
        logger.info('e-FIR deleted successfully', { efirId: id });
        return true;
      }

      return false;
    } catch (error) {
      logger.error('Error deleting e-FIR:', error);
      throw error;
    }
  }

  // Get statistics
  async getStatistics(filters: { 
    police_station?: string;
    district?: string;
    state?: string;
    date_from?: Date;
    date_to?: Date;
  } = {}): Promise<any> {
    try {
      let query = db(this.tableName);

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
        total: parseInt(totalCount?.total as string) || 0,
        by_status: statusStats.reduce((acc: any, item: any) => {
          acc[item.status] = parseInt(item.count);
          return acc;
        }, {}),
        by_priority: priorityStats.reduce((acc: any, item: any) => {
          acc[item.priority] = parseInt(item.count);
          return acc;
        }, {})
      };
    } catch (error) {
      logger.error('Error getting e-FIR statistics:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const eFirModel = new EFirModel();