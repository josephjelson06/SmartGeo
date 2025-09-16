import { Request, Response, NextFunction } from 'express';
import { logger, securityLogger } from '../utils/logger';
import crypto from 'crypto';

// Security audit interface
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

// Security metrics tracking
class SecurityMetrics {
  private static instance: SecurityMetrics;
  private events: SecurityEvent[] = [];
  private suspiciousIPs: Map<string, number> = new Map();
  private failedAttempts: Map<string, number> = new Map();

  static getInstance(): SecurityMetrics {
    if (!SecurityMetrics.instance) {
      SecurityMetrics.instance = new SecurityMetrics();
    }
    return SecurityMetrics.instance;
  }

  addEvent(event: SecurityEvent): void {
    this.events.push(event);
    
    // Keep only last 1000 events in memory
    if (this.events.length > 1000) {
      this.events = this.events.slice(-1000);
    }

    // Track suspicious IPs
    if (event.severity === 'high' || event.severity === 'critical') {
      const count = this.suspiciousIPs.get(event.ip) || 0;
      this.suspiciousIPs.set(event.ip, count + 1);
    }

    // Track failed attempts
    if (event.type === 'authentication' && event.details.success === false) {
      const key = `${event.ip}:${event.userId || 'unknown'}`;
      const count = this.failedAttempts.get(key) || 0;
      this.failedAttempts.set(key, count + 1);
    }
  }

  getRecentEvents(limit: number = 100): SecurityEvent[] {
    return this.events.slice(-limit);
  }

  getSuspiciousIPs(): Map<string, number> {
    return this.suspiciousIPs;
  }

  getFailedAttempts(): Map<string, number> {
    return this.failedAttempts;
  }

  clearOldData(): void {
    const oneHourAgo = Date.now() - (60 * 60 * 1000);
    this.events = this.events.filter(event => 
      new Date(event.timestamp).getTime() > oneHourAgo
    );
  }
}

const securityMetrics = SecurityMetrics.getInstance();

// Security audit middleware
export const securityAudit = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = Date.now();
  const requestId = req.headers['x-request-id'] as string || crypto.randomUUID();
  
  // Store original res.json to intercept responses
  const originalJson = res.json;
  let responseData: any;
  
  res.json = function(data: any) {
    responseData = data;
    return originalJson.call(this, data);
  };

  // Log request details
  const requestEvent: SecurityEvent = {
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

  // Monitor for suspicious patterns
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
      const suspiciousEvent: SecurityEvent = {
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
      securityLogger.suspiciousActivity(
        req.user?.id || '',
        `Suspicious pattern detected: ${name}`,
        req.ip || 'unknown',
        suspiciousEvent.details
      );
    }
  }

  // Monitor response
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const statusCode = res.statusCode;
    
    // Determine severity based on status code and duration
    let severity: SecurityEvent['severity'] = 'low';
    if (statusCode >= 500) severity = 'high';
    else if (statusCode >= 400) severity = 'medium';
    else if (duration > 5000) severity = 'medium'; // Slow response

    const responseEvent: SecurityEvent = {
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

    // Log authentication events
    if (req.path.includes('/auth/')) {
      const authEvent: SecurityEvent = {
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

// Security dashboard data endpoint middleware
export const getSecurityMetrics = (req: Request, res: Response): void => {
  try {
    const recentEvents = securityMetrics.getRecentEvents(50);
    const suspiciousIPs = Array.from(securityMetrics.getSuspiciousIPs().entries())
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10);
    const failedAttempts = Array.from(securityMetrics.getFailedAttempts().entries())
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10);

    // Calculate security score
    const totalEvents = recentEvents.length;
    const highSeverityEvents = recentEvents.filter(e => e.severity === 'high' || e.severity === 'critical').length;
    const securityScore = Math.max(0, 100 - (highSeverityEvents / totalEvents * 100));

    res.json({
      success: true,
      data: {
        securityScore: Math.round(securityScore),
        recentEvents: recentEvents.slice(-20), // Last 20 events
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
  } catch (error) {
    logger.error('Security metrics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve security metrics'
    });
  }
};

// Clean up old security data periodically
setInterval(() => {
  securityMetrics.clearOldData();
}, 60 * 60 * 1000); // Every hour

export { SecurityMetrics, securityMetrics };
export default {
  securityAudit,
  getSecurityMetrics,
  securityMetrics
};