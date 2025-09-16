import { Request, Response, NextFunction } from 'express';
interface SecurityEvent {
    type: 'authentication' | 'authorization' | 'suspicious_activity' | 'data_access' | 'system_event';
    severity: 'low' | 'medium' | 'high' | 'critical';
    userId?: string;
    ip: string;
    userAgent: string;
    endpoint: string;
    method: string;
    timestamp: string;
    details: Record<string, any>;
    requestId: string;
}
declare class SecurityMetrics {
    private static instance;
    private events;
    private suspiciousIPs;
    private failedAttempts;
    static getInstance(): SecurityMetrics;
    addEvent(event: SecurityEvent): void;
    getRecentEvents(limit?: number): SecurityEvent[];
    getSuspiciousIPs(): Map<string, number>;
    getFailedAttempts(): Map<string, number>;
    clearOldData(): void;
}
declare const securityMetrics: SecurityMetrics;
export declare const securityAudit: (req: Request, res: Response, next: NextFunction) => void;
export declare const getSecurityMetrics: (req: Request, res: Response) => void;
export { SecurityMetrics, securityMetrics };
declare const _default: {
    securityAudit: (req: Request, res: Response, next: NextFunction) => void;
    getSecurityMetrics: (req: Request, res: Response) => void;
    securityMetrics: SecurityMetrics;
};
export default _default;
//# sourceMappingURL=securityAudit.d.ts.map