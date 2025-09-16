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
export declare class LocationController {
    static updateLocation(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    static getLocationHistory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    static getCurrentLocation(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>>>;
    static deleteLocationHistory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
}
export {};
//# sourceMappingURL=locationController.d.ts.map