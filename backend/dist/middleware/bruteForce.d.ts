import { Request, Response, NextFunction } from 'express';
export declare const authBruteForce: any;
export declare const passwordResetBruteForce: any;
export declare const generalBruteForce: any;
export declare const createBruteForceMiddleware: (options: {
    name: string;
    freeRetries?: number;
    minWait?: number;
    maxWait?: number;
    keyGenerator?: (req: Request) => string;
}) => {
    prevent: any;
    reset: (req: Request, res: Response, next: NextFunction) => void;
};
export declare const handleBruteForceError: (error: any, req: Request, res: Response, next: NextFunction) => void;
declare const _default: {
    authBruteForce: any;
    passwordResetBruteForce: any;
    generalBruteForce: any;
    createBruteForceMiddleware: (options: {
        name: string;
        freeRetries?: number;
        minWait?: number;
        maxWait?: number;
        keyGenerator?: (req: Request) => string;
    }) => {
        prevent: any;
        reset: (req: Request, res: Response, next: NextFunction) => void;
    };
    handleBruteForceError: (error: any, req: Request, res: Response, next: NextFunction) => void;
};
export default _default;
//# sourceMappingURL=bruteForce.d.ts.map