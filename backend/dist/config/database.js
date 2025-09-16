"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dbQueries = exports.withTransaction = exports.closeDatabaseConnection = exports.checkDatabaseHealth = exports.connectDatabase = exports.db = void 0;
const knex_1 = require("knex");
const config_1 = require("./config");
const logger_1 = require("../utils/logger");
const dbConfig = {
    client: 'sqlite3',
    connection: {
        filename: './dev.sqlite3'
    },
    useNullAsDefault: true,
    pool: {
        min: 2,
        max: 10,
        acquireTimeoutMillis: 30000,
        createTimeoutMillis: 30000,
        destroyTimeoutMillis: 5000,
        idleTimeoutMillis: 30000,
        reapIntervalMillis: 1000,
        createRetryIntervalMillis: 200,
    },
    migrations: {
        directory: './src/database/migrations',
        extension: 'ts',
        tableName: 'knex_migrations',
    },
    seeds: {
        directory: './src/database/seeds',
        extension: 'ts',
    },
    debug: config_1.config.nodeEnv === 'development',
};
exports.db = (0, knex_1.knex)(dbConfig);
const connectDatabase = async () => {
    try {
        await exports.db.raw('SELECT 1+1 as result');
        logger_1.logger.info('Database connection established successfully');
        if (config_1.config.nodeEnv === 'production') {
            logger_1.logger.info('Running database migrations...');
            await exports.db.migrate.latest();
            logger_1.logger.info('Database migrations completed');
        }
    }
    catch (error) {
        logger_1.logger.error('Database connection failed:', error);
        throw error;
    }
};
exports.connectDatabase = connectDatabase;
const checkDatabaseHealth = async () => {
    try {
        await exports.db.raw('SELECT 1');
        return true;
    }
    catch (error) {
        logger_1.logger.error('Database health check failed:', error);
        return false;
    }
};
exports.checkDatabaseHealth = checkDatabaseHealth;
const closeDatabaseConnection = async () => {
    try {
        await exports.db.destroy();
        logger_1.logger.info('Database connection closed');
    }
    catch (error) {
        logger_1.logger.error('Error closing database connection:', error);
    }
};
exports.closeDatabaseConnection = closeDatabaseConnection;
const withTransaction = async (callback) => {
    const trx = await exports.db.transaction();
    try {
        const result = await callback(trx);
        await trx.commit();
        return result;
    }
    catch (error) {
        await trx.rollback();
        throw error;
    }
};
exports.withTransaction = withTransaction;
exports.dbQueries = {
    users: {
        findById: (id) => (0, exports.db)('users').where('id', id).first(),
        findByEmail: (email) => (0, exports.db)('users').where('email', email).first(),
        findByPhone: (phone) => (0, exports.db)('users').where('phone', phone).first(),
        create: (userData) => (0, exports.db)('users').insert(userData).returning('*'),
        update: (id, userData) => (0, exports.db)('users').where('id', id).update(userData).returning('*'),
        delete: (id) => (0, exports.db)('users').where('id', id).del(),
    },
    tourists: {
        findById: (id) => (0, exports.db)('tourists').where('id', id).first(),
        findByDigitalId: (digitalId) => (0, exports.db)('tourists').where('digital_id', digitalId).first(),
        findActive: () => (0, exports.db)('tourists').where('status', 'active'),
        create: (touristData) => (0, exports.db)('tourists').insert(touristData).returning('*'),
        update: (id, touristData) => (0, exports.db)('tourists').where('id', id).update(touristData).returning('*'),
        updateLocation: (id, location) => (0, exports.db)('tourists').where('id', id).update({
            current_location: JSON.stringify({ longitude: location.longitude, latitude: location.latitude }),
            last_location_update: new Date()
        }),
    },
    emergencies: {
        findById: (id) => (0, exports.db)('emergencies').where('id', id).first(),
        findActive: () => (0, exports.db)('emergencies').where('status', 'active'),
        findByTourist: (touristId) => (0, exports.db)('emergencies').where('tourist_id', touristId),
        create: (emergencyData) => (0, exports.db)('emergencies').insert(emergencyData).returning('*'),
        update: (id, emergencyData) => (0, exports.db)('emergencies').where('id', id).update(emergencyData).returning('*'),
    },
    geofences: {
        findAll: () => (0, exports.db)('geofences').where('is_active', true),
        findByType: (type) => (0, exports.db)('geofences').where('type', type).where('is_active', true),
        findNearLocation: (latitude, longitude, radiusMeters) => (0, exports.db)('geofences')
            .where('is_active', true),
        create: (geofenceData) => (0, exports.db)('geofences').insert(geofenceData).returning('*'),
        update: (id, geofenceData) => (0, exports.db)('geofences').where('id', id).update(geofenceData).returning('*'),
    },
    locationHistory: {
        findByTourist: (touristId, limit = 100) => (0, exports.db)('location_history')
            .where('tourist_id', touristId)
            .orderBy('created_at', 'desc')
            .limit(limit),
        create: (locationData) => (0, exports.db)('location_history').insert(locationData).returning('*'),
        deleteOld: (daysOld) => (0, exports.db)('location_history')
            .where('created_at', '<', exports.db.raw('datetime("now", "-? days")', [daysOld]))
            .del(),
    },
    analytics: {
        getTouristCount: () => (0, exports.db)('tourists').count('* as count').first(),
        getActiveEmergencies: () => (0, exports.db)('emergencies').where('status', 'active').count('* as count').first(),
        getTouristsByRegion: () => (0, exports.db)('tourists')
            .select('region')
            .count('* as count')
            .groupBy('region'),
        getEmergencyStats: (days = 30) => (0, exports.db)('emergencies')
            .select('type')
            .count('* as count')
            .where('created_at', '>=', exports.db.raw('datetime("now", "-? days")', [days]))
            .groupBy('type'),
    }
};
exports.default = exports.db;
//# sourceMappingURL=database.js.map