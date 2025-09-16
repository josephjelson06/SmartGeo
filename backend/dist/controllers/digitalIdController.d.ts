import { Request, Response, NextFunction } from 'express';
export declare class DigitalIdController {
    static createDigitalId: (req: Request, res: Response, next: NextFunction) => void;
    static getDigitalId: (req: Request, res: Response, next: NextFunction) => void;
    static verifyDigitalId: (req: Request, res: Response, next: NextFunction) => void;
    static deactivateDigitalId: (req: Request, res: Response, next: NextFunction) => void;
    static renewDigitalId: (req: Request, res: Response, next: NextFunction) => void;
    static verifyQRCode: (req: Request, res: Response, next: NextFunction) => void;
    static getDigitalIdStats: (req: Request, res: Response, next: NextFunction) => void;
}
//# sourceMappingURL=digitalIdController.d.ts.map