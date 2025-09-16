"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.securityMetrics = exports.SecurityMetrics = exports.getSecurityMetrics = exports.securityAudit = void 0;
const logger_1 = require("../utils/logger");
const crypto_1 = __importDefault(require("crypto"));
class SecurityMetrics {
    static instance;
    events = [];
    suspiciousIPs = new Map();
    failedAttempts = new Map();
    static getInstance() {
        if (!SecurityMetrics.instance) {
            SecurityMetrics.instance = new SecurityMetrics();
        }
        return SecurityMetrics.instance;
    }
    addEvent(event) {
        this.events.push(event);
        if (this.events.length > 1000) {
            this.events = this.events.slice(-1000);
        }
        if (event.severity === 'high' || event.severity === 'critical') {
            const count = this.suspiciousIPs.get(event.ip) || 0;
            this.suspiciousIPs.set(event.ip, count + 1);
        }
        if (event.type === 'authentication' && event.details.success === false) {
            const key = `${event.ip}:${event.userId || 'unknown'}`;
            const count = this.failedAttempts.get(key) || 0;
            this.failedAttempts.set(key, count + 1);
        }
    }
    getRecentEvents(limit = 100) {
        return this.events.slice(-limit);
    }
    getSuspiciousIPs() {
        return this.suspiciousIPs;
    }
    getFailedAttempts() {
        return this.failedAttempts;
    }
    clearOldData() {
        const oneHourAgo = Date.now() - (60 * 60 * 1000);
        this.events = this.events.filter(event => new Date(event.timestamp).getTime() > oneHourAgo);
    }
}
exports.SecurityMetrics = SecurityMetrics;
const securityMetrics = SecurityMetrics.getInstance();
exports.securityMetrics = securityMetrics;
const securityAudit = (req, res, next) => {
    const startTime = Date.now();
    const requestId = req.headers['x-request-id'] || crypto_1.default.randomUUID();
    const originalJson = res.json;
    let responseData;
    res.json = function (data) {
        responseData = data;
        return originalJson.call(this, data);
    };
    const requestEvent = {
        type: 'system_event',
        severity: 'low',
        userId: req.user?.id,
        ip: req.ip || 'unknown',
        userAgent: req.get('User-Agent') || 'unknown',
        endpoint: req.path,
        method: req.method,
        timestamp: new Date().toISOString(),
        requestId,
        details: {
            query: req.query,
            bodySize: JSON.stringify(req.body || {}).length,
            headers: {
                'content-type': req.get('Content-Type'),
                'authorization': req.get('Authorization') ? '[REDACTED]' : undefined,
                'x-forwarded-for': req.get('X-Forwarded-For')
            }
        }
    };
    const suspiciousPatterns = [
        { pattern: /\.\.[\/\\]/g, name: 'Path Traversal' },
        { pattern: /<script[^>]*>/gi, name: 'XSS Script Tag' },
        { pattern: /javascript:/gi, name: 'JavaScript Protocol' },
        { pattern: /on\w+\s*=/gi, name: 'Event Handler' },
        { pattern: /(union|select|insert|delete|update|drop|create|alter)\s/gi, name: 'SQL Keywords' },
        { pattern: /\$\{.*\}/g, name: 'Template Injection' },
        { pattern: /\{\{.*\}\}/g, name: 'Template Expression' }
    ];
    const requestString = JSON.stringify({
        url: req.url,
        body: req.body,
        query: req.query
    });
    for (const { pattern, name } of suspiciousPatterns) {
        if (pattern.test(requestString)) {
            const suspiciousEvent = {
                type: 'suspicious_activity',
                severity: 'high',
                userId: req.user?.id,
                ip: req.ip || 'unknown',
                userAgent: req.get('User-Agent') || 'unknown',
                endpoint: req.path,
                method: req.method,
                timestamp: new Date().toISOString(),
                requestId,
                details: {
                    pattern: name,
                    matchedContent: requestString.match(pattern)?.[0] || 'unknown'
                }
            };
            securityMetrics.addEvent(suspiciousEvent);
            logger_1.securityLogger.suspiciousActivity(req.user?.id || '', `Suspicious pattern detected: ${name}`, req.ip || 'unknown', suspiciousEvent.details);
        }
    }
    res.on('finish', () => {
        const duration = Date.now() - startTime;
        const statusCode = res.statusCode;
        let severity = 'low';
        if (statusCode >= 500)
            severity = 'high';
        else if (statusCode >= 400)
            severity = 'medium';
        else if (duration > 5000)
            severity = 'medium';
        const responseEvent = {
            type: 'system_event',
            severity,
            userId: req.user?.id,
            ip: req.ip || 'unknown',
            userAgent: req.get('User-Agent') || 'unknown',
            endpoint: req.path,
            method: req.method,
            timestamp: new Date().toISOString(),
            requestId,
            details: {
                statusCode,
                duration,
                responseSize: res.get('Content-Length') || 0,
                success: statusCode < 400,
                error: responseData?.error || responseData?.message
            }
        };
        securityMetrics.addEvent(responseEvent);
        if (req.path.includes('/auth/')) {
            const authEvent = {
                type: 'authentication',
                severity: statusCode === 401 || statusCode === 403 ? 'medium' : 'low',
                userId: req.user?.id,
                ip: req.ip || 'unknown',
                userAgent: req.get('User-Agent') || 'unknown',
                endpoint: req.path,
                method: req.method,
                timestamp: new Date().toISOString(),
                requestId,
                details: {
                    success: statusCode < 400,
                    statusCode,
                    email: req.body?.email || 'unknown'
                }
            };
            securityMetrics.addEvent(authEvent);
        }
    });
    next();
};
exports.securityAudit = securityAudit;
const getSecurityMetrics = (req, res) => {
    try {
        const recentEvents = securityMetrics.getRecentEvents(50);
        const suspiciousIPs = Array.from(securityMetrics.getSuspiciousIPs().entries())
            .sort(([, a], [, b]) => b - a)
            .slice(0, 10);
        const failedAttempts = Array.from(securityMetrics.getFailedAttempts().entries())
            .sort(([, a], [, b]) => b - a)
            .slice(0, 10);
        const totalEvents = recentEvents.length;
        const highSeverityEvents = recentEvents.filter(e => e.severity === 'high' || e.severity === 'critical').length;
        const securityScore = Math.max(0, 100 - (highSeverityEvents / totalEvents * 100));
        res.json({
            success: true,
            data: {
                securityScore: Math.round(securityScore),
                recentEvents: recentEvents.slice(-20),
                suspiciousIPs: suspiciousIPs.map(([ip, count]) => ({ ip, count })),
                failedAttempts: failedAttempts.map(([key, count]) => ({ key, count })),
                summary: {
                    totalEvents,
                    highSeverityEvents,
                    uniqueIPs: new Set(recentEvents.map(e => e.ip)).size,
                    authenticationEvents: recentEvents.filter(e => e.type === 'authentication').length
                }
            }
        });
    }
    catch (error) {
        logger_1.logger.error('Security metrics error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve security metrics'
        });
    }
};
exports.getSecurityMetrics = getSecurityMetrics;
setInterval(() => {
    securityMetrics.clearOldData();
}, 60 * 60 * 1000);
exports.default = {
    securityAudit: exports.securityAudit,
    getSecurityMetrics: exports.getSecurityMetrics,
    securityMetrics
};
//# sourceMappingURL=securityAudit.js.map