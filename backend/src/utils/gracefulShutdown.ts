import { Server } from 'http';
import { Knex } from 'knex';
import Redis from 'ioredis';
import { logger } from './logger';

export const gracefulShutdown = async (
  server: Server,
  db: Knex,
  redis: Redis | null
): Promise<void> => {
  logger.info('Received shutdown signal, starting graceful shutdown...');

  // Close server to stop accepting new connections
  server.close((err) => {
    if (err) {
      logger.error('Error closing server:', err);
    } else {
      logger.info('Server closed successfully');
    }
  });

  try {
    // Close database connections
    await db.destroy();
    logger.info('Database connections closed');

    // Close Redis connection if it exists
    if (redis) {
      redis.disconnect();
      logger.info('Redis connection closed');
    } else {
      logger.info('Redis was not connected, skipping Redis cleanup');
    }

    logger.info('Graceful shutdown completed');
    process.exit(0);
  } catch (error) {
    logger.error('Error during graceful shutdown:', error);
    process.exit(1);
  }
};

export default gracefulShutdown;