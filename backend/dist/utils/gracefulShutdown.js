"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.gracefulShutdown = void 0;
const logger_1 = require("./logger");
const gracefulShutdown = async (server, db, redis) => {
    logger_1.logger.info('Received shutdown signal, starting graceful shutdown...');
    server.close((err) => {
        if (err) {
            logger_1.logger.error('Error closing server:', err);
        }
        else {
            logger_1.logger.info('Server closed successfully');
        }
    });
    try {
        await db.destroy();
        logger_1.logger.info('Database connections closed');
        if (redis) {
            redis.disconnect();
            logger_1.logger.info('Redis connection closed');
        }
        else {
            logger_1.logger.info('Redis was not connected, skipping Redis cleanup');
        }
        logger_1.logger.info('Graceful shutdown completed');
        process.exit(0);
    }
    catch (error) {
        logger_1.logger.error('Error during graceful shutdown:', error);
        process.exit(1);
    }
};
exports.gracefulShutdown = gracefulShutdown;
exports.default = exports.gracefulShutdown;
//# sourceMappingURL=gracefulShutdown.js.map