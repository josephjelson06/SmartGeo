import { Server as SocketIOServer } from 'socket.io';
import Redis from 'ioredis';
import knex from 'knex';
declare const app: import("express-serve-static-core").Express;
declare const server: import("http").Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse>;
declare const io: SocketIOServer<import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, any>;
export declare const db: knex.Knex<any, unknown[]>;
declare let redis: Redis | null;
export { redis };
export { app, server, io };
export default app;
//# sourceMappingURL=server.d.ts.map