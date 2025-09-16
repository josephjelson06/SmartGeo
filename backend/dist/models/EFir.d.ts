export interface IEFir {
    id: number;
    fir_number: string;
    reference_id: string;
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
    status: 'draft' | 'submitted' | 'under_review' | 'registered' | 'under_investigation' | 'closed' | 'rejected';
    assigned_officer_id?: string;
    assigned_officer_name?: string;
    status_remarks?: string;
    submitted_at?: Date;
    registered_at?: Date;
    closed_at?: Date;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    is_emergency: boolean;
    additional_info?: any;
    internal_notes?: string;
    created_at: Date;
    updated_at: Date;
    created_by?: string;
    updated_by?: string;
}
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
export declare class EFirModel {
    private tableName;
    private generateFirNumber;
    private generateReferenceId;
    create(efirData: ICreateEFir): Promise<IEFir>;
    findById(id: number): Promise<IEFir | null>;
    findByFirNumber(firNumber: string): Promise<IEFir | null>;
    findByReferenceId(referenceId: string): Promise<IEFir | null>;
    findByUserId(userId: number, options?: IEFirQueryOptions): Promise<{
        efirs: IEFir[];
        total: number;
    }>;
    update(id: number, updateData: IUpdateEFir): Promise<IEFir | null>;
    submit(id: number, userId: number): Promise<IEFir | null>;
    updateStatus(id: number, status: IEFir['status'], officerId?: string, officerName?: string, remarks?: string): Promise<IEFir | null>;
    findAll(options?: IEFirQueryOptions): Promise<{
        efirs: IEFir[];
        total: number;
    }>;
    delete(id: number, userId: number): Promise<boolean>;
    getStatistics(filters?: {
        police_station?: string;
        district?: string;
        state?: string;
        date_from?: Date;
        date_to?: Date;
    }): Promise<any>;
}
export declare const eFirModel: EFirModel;
//# sourceMappingURL=EFir.d.ts.map