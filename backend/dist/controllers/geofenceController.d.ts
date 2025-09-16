import { Request, Response, NextFunction } from 'express';
interface AuthenticatedRequest extends Request {
    user?: {
        id: string;
        email: string;
        role: string;
        permissions: string[];
        sessionId: string;
    };
}
interface GeofenceGeometry {
    type: 'circle' | 'polygon';
    coordinates: {
        center?: {
            latitude: number;
            longitude: number;
        };
        radius?: number;
        points?: Array<{
            latitude: number;
            longitude: number;
        }>;
    };
}
export declare class GeofenceController {
    static createGeofence(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    static getGeofences(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    static getGeofence(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>>>;
    static updateGeofence(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>>>;
    static deleteGeofence(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>>>;
    static getViolations(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    static checkPointInGeofence(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    static isPointInGeofence(point: {
        latitude: number;
        longitude: number;
    }, geometry: GeofenceGeometry): boolean;
}
export {};
//# sourceMappingURL=geofenceController.d.ts.map