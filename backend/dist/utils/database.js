"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.dbOperations = exports.queryHelpers = exports.withTransaction = exports.closeDatabaseConnection = exports.getDatabaseHealth = exports.runSeeds = exports.rollbackMigrations = exports.runMigrations = exports.testDatabaseConnection = exports.createDatabase = void 0;
const knex_1 = __importDefault(require("knex"));
const logger_1 = require("./logger");
const getDatabaseConfig = () => {
    const environment = process.env.NODE_ENV || 'development';
    const baseConfig = {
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
                    ...baseConfig.connection,
                    database: process.env.DB_TEST_NAME || 'tourist_safety_test_db'
                },
                pool: {
                    ...baseConfig.pool,
                    min: 1,
                    max: 5
                },
                debug: false
            };
        default:
            return baseConfig;
    }
};
const createDatabase = () => {
    const config = getDatabaseConfig();
    const db = (0, knex_1.default)(config);
    if (process.env.NODE_ENV === 'development' && process.env.DB_QUERY_LOG === 'true') {
        db.on('query', (query) => {
            logger_1.logger.debug('Database query', {
                sql: query.sql,
                bindings: query.bindings,
                duration: query.duration || 0
            });
        });
    }
    db.on('query-error', (error, query) => {
        logger_1.logger.error('Database query error', {
            error: error.message,
            sql: query.sql,
            bindings: query.bindings
        });
    });
    return db;
};
exports.createDatabase = createDatabase;
const testDatabaseConnection = async (db) => {
    try {
        await db.raw('SELECT 1+1 as result');
        logger_1.logger.info('Database connection successful');
        return true;
    }
    catch (error) {
        logger_1.logger.error('Database connection failed', {
            error: error instanceof Error ? error.message : 'Unknown error',
            host: process.env.DB_HOST,
            port: process.env.DB_PORT,
            database: process.env.DB_NAME
        });
        return false;
    }
};
exports.testDatabaseConnection = testDatabaseConnection;
const runMigrations = async (db) => {
    try {
        logger_1.logger.info('Running database migrations...');
        const [batchNo, migrations] = await db.migrate.latest();
        if (migrations.length === 0) {
            logger_1.logger.info('Database is already up to date');
        }
        else {
            logger_1.logger.info('Database migrations completed', {
                batchNo,
                migrationsRun: migrations.length,
                migrations: migrations
            });
        }
    }
    catch (error) {
        logger_1.logger.error('Database migration failed', {
            error: error instanceof Error ? error.message : 'Unknown error'
        });
        throw error;
    }
};
exports.runMigrations = runMigrations;
const rollbackMigrations = async (db) => {
    try {
        logger_1.logger.info('Rolling back database migrations...');
        const [batchNo, migrations] = await db.migrate.rollback();
        if (migrations.length === 0) {
            logger_1.logger.info('No migrations to rollback');
        }
        else {
            logger_1.logger.info('Database migrations rolled back', {
                batchNo,
                migrationsRolledBack: migrations.length,
                migrations: migrations
            });
        }
    }
    catch (error) {
        logger_1.logger.error('Database migration rollback failed', {
            error: error instanceof Error ? error.message : 'Unknown error'
        });
        throw error;
    }
};
exports.rollbackMigrations = rollbackMigrations;
const runSeeds = async (db) => {
    try {
        logger_1.logger.info('Running database seeds...');
        const seedFiles = await db.seed.run();
        logger_1.logger.info('Database seeds completed', {
            seedsRun: seedFiles[0].length,
            seeds: seedFiles[0]
        });
    }
    catch (error) {
        logger_1.logger.error('Database seeding failed', {
            error: error instanceof Error ? error.message : 'Unknown error'
        });
        throw error;
    }
};
exports.runSeeds = runSeeds;
const getDatabaseHealth = async (db) => {
    try {
        await db.raw('SELECT 1');
        const pool = db.client.pool;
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
    }
    catch (error) {
        logger_1.logger.error('Database health check failed', {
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
exports.getDatabaseHealth = getDatabaseHealth;
const closeDatabaseConnection = async (db) => {
    try {
        await db.destroy();
        logger_1.logger.info('Database connection closed successfully');
    }
    catch (error) {
        logger_1.logger.error('Error closing database connection', {
            error: error instanceof Error ? error.message : 'Unknown error'
        });
        throw error;
    }
};
exports.closeDatabaseConnection = closeDatabaseConnection;
const withTransaction = async (db, callback) => {
    const trx = await db.transaction();
    try {
        const result = await callback(trx);
        await trx.commit();
        return result;
    }
    catch (error) {
        await trx.rollback();
        logger_1.logger.error('Transaction rolled back', {
            error: error instanceof Error ? error.message : 'Unknown error'
        });
        throw error;
    }
};
exports.withTransaction = withTransaction;
exports.queryHelpers = {
    paginate: (query, page = 1, limit = 10) => {
        const offset = (page - 1) * limit;
        return query.offset(offset).limit(limit);
    },
    search: (query, searchTerm, columns) => {
        if (!searchTerm || columns.length === 0)
            return query;
        return query.where((builder) => {
            columns.forEach((column, index) => {
                if (index === 0) {
                    builder.where(column, 'ILIKE', `%${searchTerm}%`);
                }
                else {
                    builder.orWhere(column, 'ILIKE', `%${searchTerm}%`);
                }
            });
        });
    },
    sort: (query, sortBy = 'created_at', sortOrder = 'desc') => {
        return query.orderBy(sortBy, sortOrder);
    },
    dateRange: (query, column, startDate, endDate) => {
        if (startDate) {
            query.where(column, '>=', startDate);
        }
        if (endDate) {
            query.where(column, '<=', endDate);
        }
        return query;
    },
    notDeleted: (query, deletedAtColumn = 'deleted_at') => {
        return query.whereNull(deletedAtColumn);
    }
};
exports.dbOperations = {
    findById: async (db, table, id) => {
        const result = await db(table).where('id', id).first();
        return result || null;
    },
    create: async (db, table, data) => {
        const [result] = await db(table).insert(data).returning('*');
        return result;
    },
    updateById: async (db, table, id, data) => {
        const [result] = await db(table)
            .where('id', id)
            .update({ ...data, updated_at: new Date() })
            .returning('*');
        return result || null;
    },
    softDeleteById: async (db, table, id) => {
        const result = await db(table)
            .where('id', id)
            .update({ deleted_at: new Date(), updated_at: new Date() });
        return result > 0;
    },
    deleteById: async (db, table, id) => {
        const result = await db(table).where('id', id).del();
        return result > 0;
    },
    exists: async (db, table, conditions) => {
        const result = await db(table).where(conditions).first();
        return !!result;
    },
    count: async (db, table, conditions) => {
        const query = db(table).count('* as count');
        if (conditions) {
            query.where(conditions);
        }
        const [result] = await query;
        return parseInt(result.count);
    }
};
exports.default = {
    createDatabase: exports.createDatabase,
    testDatabaseConnection: exports.testDatabaseConnection,
    runMigrations: exports.runMigrations,
    rollbackMigrations: exports.rollbackMigrations,
    runSeeds: exports.runSeeds,
    getDatabaseHealth: exports.getDatabaseHealth,
    closeDatabaseConnection: exports.closeDatabaseConnection,
    withTransaction: exports.withTransaction,
    queryHelpers: exports.queryHelpers,
    dbOperations: exports.dbOperations
};
//# sourceMappingURL=database.js.map