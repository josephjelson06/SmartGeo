import { Server } from 'http';
import { Knex } from 'knex';
import Redis from 'ioredis';
export declare const gracefulShutdown: (server: Server, db: Knex, redis: Redis | null) => Promise<void>;
export default gracefulShutdown;
//# sourceMappingURL=gracefulShutdown.d.ts.map