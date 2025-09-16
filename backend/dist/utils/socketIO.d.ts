import { Server as SocketIOServer } from 'socket.io';
interface LocationData {
    latitude: number;
    longitude: number;
    accuracy?: number;
    timestamp: string;
    speed?: number;
    heading?: number;
}
interface EmergencyAlert {
    id: string;
    type: 'panic' | 'medical' | 'security' | 'natural_disaster' | 'accident';
    severity: 'low' | 'medium' | 'high' | 'critical';
    location: LocationData;
    description?: string;
    userId: string;
    timestamp: string;
}
export declare function setupSocketIO(io: SocketIOServer): void;
export declare function broadcastToRole(io: SocketIOServer, role: string, event: string, data: any): void;
export declare function broadcastToUser(io: SocketIOServer, userId: string, event: string, data: any): void;
export declare function broadcastEmergencyAlert(io: SocketIOServer, alert: EmergencyAlert): void;
declare const _default: {
    setupSocketIO: typeof setupSocketIO;
    broadcastToRole: typeof broadcastToRole;
    broadcastToUser: typeof broadcastToUser;
    broadcastEmergencyAlert: typeof broadcastEmergencyAlert;
};
export default _default;
//# sourceMappingURL=socketIO.d.ts.map