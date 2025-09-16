import knex, { Knex } from 'knex';
import { logger } from './logger';

/**
 * Database configuration based on environment
 */
const getDatabaseConfig = (): Knex.Config => {
  const environment = process.env.NODE_ENV || 'development';
  
  const baseConfig: Knex.Config = {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'tourist_safety_db',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
    },
    pool: {
      min: parseInt(process.env.DB_POOL_MIN || '2'),
      max: parseInt(process.env.DB_POOL_MAX || '10'),
      acquireTimeoutMillis: parseInt(process.env.DB_ACQUIRE_TIMEOUT || '30000'),
      createTimeoutMillis: parseInt(process.env.DB_CREATE_TIMEOUT || '30000'),
      destroyTimeoutMillis: parseInt(process.env.DB_DESTROY_TIMEOUT || '5000'),
      idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT || '30000'),
      reapIntervalMillis: parseInt(process.env.DB_REAP_INTERVAL || '1000'),
      createRetryIntervalMillis: parseInt(process.env.DB_CREATE_RETRY_INTERVAL || '200')
    },
    migrations: {
      directory: './migrations',
      tableName: 'knex_migrations',
      extension: 'ts'
    },
    seeds: {
      directory: './seeds',
      extension: 'ts'
    },
    debug: environment === 'development' && process.env.DB_DEBUG === 'true'
  };

  // Environment-specific configurations
  switch (environment) {
    case 'production':
      return {
        ...baseConfig,
        pool: {
          ...baseConfig.pool,
          min: parseInt(process.env.DB_POOL_MIN || '5'),
          max: parseInt(process.env.DB_POOL_MAX || '20')
        },
        debug: false
      };
    
    case 'test':
      return {
        ...baseConfig,
        connection: {
          ...(baseConfig.connection as object),
          database: process.env.DB_TEST_NAME || 'tourist_safety_test_db'
        },
        pool: {
          ...baseConfig.pool,
          min: 1,
          max: 5
        },
        debug: false
      };
    
    default: // development
      return baseConfig;
  }
};

/**
 * Create database instance
 */
export const createDatabase = (): Knex => {
  const config = getDatabaseConfig();
  const db = knex(config);
  
  // Add query logging in development
  if (process.env.NODE_ENV === 'development' && process.env.DB_QUERY_LOG === 'true') {
    db.on('query', (query) => {
      logger.debug('Database query', {
        sql: query.sql,
        bindings: query.bindings,
        duration: query.duration || 0
      });
    });
  }
  
  // Add error logging
  db.on('query-error', (error, query) => {
    logger.error('Database query error', {
      error: error.message,
      sql: query.sql,
      bindings: query.bindings
    });
  });
  
  return db;
};

/**
 * Test database connection
 */
export const testDatabaseConnection = async (db: Knex): Promise<boolean> => {
  try {
    await db.raw('SELECT 1+1 as result');
    logger.info('Database connection successful');
    return true;
  } catch (error) {
    logger.error('Database connection failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      database: process.env.DB_NAME
    });
    return false;
  }
};

/**
 * Run database migrations
 */
export const runMigrations = async (db: Knex): Promise<void> => {
  try {
    logger.info('Running database migrations...');
    const [batchNo, migrations] = await db.migrate.latest();
    
    if (migrations.length === 0) {
      logger.info('Database is already up to date');
    } else {
      logger.info('Database migrations completed', {
        batchNo,
        migrationsRun: migrations.length,
        migrations: migrations
      });
    }
  } catch (error) {
    logger.error('Database migration failed', {
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    throw error;
  }
};

/**
 * Rollback database migrations
 */
export const rollbackMigrations = async (db: Knex): Promise<void> => {
  try {
    logger.info('Rolling back database migrations...');
    const [batchNo, migrations] = await db.migrate.rollback();
    
    if (migrations.length === 0) {
      logger.info('No migrations to rollback');
    } else {
      logger.info('Database migrations rolled back', {
        batchNo,
        migrationsRolledBack: migrations.length,
        migrations: migrations
      });
    }
  } catch (error) {
    logger.error('Database migration rollback failed', {
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    throw error;
  }
};

/**
 * Run database seeds
 */
export const runSeeds = async (db: Knex): Promise<void> => {
  try {
    logger.info('Running database seeds...');
    const seedFiles = await db.seed.run();
    
    logger.info('Database seeds completed', {
      seedsRun: seedFiles[0].length,
      seeds: seedFiles[0]
    });
  } catch (error) {
    logger.error('Database seeding failed', {
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    throw error;
  }
};

/**
 * Get database health status
 */
export const getDatabaseHealth = async (db: Knex): Promise<{
  status: 'healthy' | 'unhealthy';
  details: {
    connected: boolean;
    poolSize: number;
    freeConnections: number;
    usedConnections: number;
    pendingAcquires: number;
    pendingCreates: number;
  };
}> => {
  try {
    // Test connection
    await db.raw('SELECT 1');
    
    // Get pool statistics
    const pool = (db as any).client.pool;
    
    return {
      status: 'healthy',
      details: {
        connected: true,
        poolSize: pool.size || 0,
        freeConnections: pool.available || 0,
        usedConnections: pool.borrowed || 0,
        pendingAcquires: pool.pending || 0,
        pendingCreates: pool.pendingCreates || 0
      }
    };
  } catch (error) {
    logger.error('Database health check failed', {
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    
    return {
      status: 'unhealthy',
      details: {
        connected: false,
        poolSize: 0,
        freeConnections: 0,
        usedConnections: 0,
        pendingAcquires: 0,
        pendingCreates: 0
      }
    };
  }
};

/**
 * Close database connection
 */
export const closeDatabaseConnection = async (db: Knex): Promise<void> => {
  try {
    await db.destroy();
    logger.info('Database connection closed successfully');
  } catch (error) {
    logger.error('Error closing database connection', {
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    throw error;
  }
};

/**
 * Database transaction wrapper
 */
export const withTransaction = async <T>(
  db: Knex,
  callback: (trx: Knex.Transaction) => Promise<T>
): Promise<T> => {
  const trx = await db.transaction();
  
  try {
    const result = await callback(trx);
    await trx.commit();
    return result;
  } catch (error) {
    await trx.rollback();
    logger.error('Transaction rolled back', {
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    throw error;
  }
};

/**
 * Database query builder helpers
 */
export const queryHelpers = {
  /**
   * Add pagination to query
   */
  paginate: (query: Knex.QueryBuilder, page: number = 1, limit: number = 10) => {
    const offset = (page - 1) * limit;
    return query.offset(offset).limit(limit);
  },
  
  /**
   * Add search functionality
   */
  search: (query: Knex.QueryBuilder, searchTerm: string, columns: string[]) => {
    if (!searchTerm || columns.length === 0) return query;
    
    return query.where((builder) => {
      columns.forEach((column, index) => {
        if (index === 0) {
          builder.where(column, 'ILIKE', `%${searchTerm}%`);
        } else {
          builder.orWhere(column, 'ILIKE', `%${searchTerm}%`);
        }
      });
    });
  },
  
  /**
   * Add sorting to query
   */
  sort: (query: Knex.QueryBuilder, sortBy: string = 'created_at', sortOrder: 'asc' | 'desc' = 'desc') => {
    return query.orderBy(sortBy, sortOrder);
  },
  
  /**
   * Add date range filter
   */
  dateRange: (query: Knex.QueryBuilder, column: string, startDate?: string, endDate?: string) => {
    if (startDate) {
      query.where(column, '>=', startDate);
    }
    if (endDate) {
      query.where(column, '<=', endDate);
    }
    return query;
  },
  
  /**
   * Add soft delete filter
   */
  notDeleted: (query: Knex.QueryBuilder, deletedAtColumn: string = 'deleted_at') => {
    return query.whereNull(deletedAtColumn);
  }
};

/**
 * Common database operations
 */
export const dbOperations = {
  /**
   * Find record by ID
   */
  findById: async <T>(db: Knex, table: string, id: string | number): Promise<T | null> => {
    const result = await db(table).where('id', id).first();
    return result || null;
  },
  
  /**
   * Create new record
   */
  create: async <T>(db: Knex, table: string, data: Partial<T>): Promise<T> => {
    const [result] = await db(table).insert(data).returning('*');
    return result;
  },
  
  /**
   * Update record by ID
   */
  updateById: async <T>(db: Knex, table: string, id: string | number, data: Partial<T>): Promise<T | null> => {
    const [result] = await db(table)
      .where('id', id)
      .update({ ...data, updated_at: new Date() })
      .returning('*');
    return result || null;
  },
  
  /**
   * Soft delete record by ID
   */
  softDeleteById: async (db: Knex, table: string, id: string | number): Promise<boolean> => {
    const result = await db(table)
      .where('id', id)
      .update({ deleted_at: new Date(), updated_at: new Date() });
    return result > 0;
  },
  
  /**
   * Hard delete record by ID
   */
  deleteById: async (db: Knex, table: string, id: string | number): Promise<boolean> => {
    const result = await db(table).where('id', id).del();
    return result > 0;
  },
  
  /**
   * Check if record exists
   */
  exists: async (db: Knex, table: string, conditions: Record<string, any>): Promise<boolean> => {
    const result = await db(table).where(conditions).first();
    return !!result;
  },
  
  /**
   * Count records
   */
  count: async (db: Knex, table: string, conditions?: Record<string, any>): Promise<number> => {
    const query = db(table).count('* as count');
    if (conditions) {
      query.where(conditions);
    }
    const [result] = await query;
    return parseInt(result.count as string);
  }
};

export default {
  createDatabase,
  testDatabaseConnection,
  runMigrations,
  rollbackMigrations,
  runSeeds,
  getDatabaseHealth,
  closeDatabaseConnection,
  withTransaction,
  queryHelpers,
  dbOperations
};