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
export declare class EmergencyController {
    static createEmergencyAlert(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    static getEmergencyAlerts(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    static updateEmergencyAlert(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>>>;
    static panicButton(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    static getEmergencyContacts(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
}
export {};
//# sourceMappingURL=emergencyController.d.ts.map