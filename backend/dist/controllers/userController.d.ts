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
declare class UserController {
    getProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    updatePreferences(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    uploadProfilePicture(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    deleteAccount(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    private getUserStats;
    getNotifications(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    markNotificationRead(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    markAllNotificationsRead(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    getEmergencyContacts(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    updateEmergencyContacts(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    getMedicalInfo(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
    updateMedicalInfo(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void>;
}
declare const _default: UserController;
export default _default;
//# sourceMappingURL=userController.d.ts.map