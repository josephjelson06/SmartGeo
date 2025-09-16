import { knex, Knex } from 'knex';
import { config } from './config';
import { logger } from '../utils/logger';

// Database configuration
const dbConfig: Knex.Config = {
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
  debug: config.nodeEnv === 'development',
};

// Create database instance
export const db = knex(dbConfig);

// Database connection function
export const connectDatabase = async (): Promise<void> => {
  try {
    // Test the connection
    await db.raw('SELECT 1+1 as result');
    
    logger.info('Database connection established successfully');
    
    // Run migrations in production
    if (config.nodeEnv === 'production') {
      logger.info('Running database migrations...');
      await db.migrate.latest();
      logger.info('Database migrations completed');
    }
    
  } catch (error) {
    logger.error('Database connection failed:', error);
    throw error;
  }
};

// Database health check
export const checkDatabaseHealth = async (): Promise<boolean> => {
  try {
    await db.raw('SELECT 1');
    return true;
  } catch (error) {
    logger.error('Database health check failed:', error);
    return false;
  }
};

// Graceful database shutdown
export const closeDatabaseConnection = async (): Promise<void> => {
  try {
    await db.destroy();
    logger.info('Database connection closed');
  } catch (error) {
    logger.error('Error closing database connection:', error);
  }
};

// Database transaction helper
export const withTransaction = async <T>(
  callback: (trx: Knex.Transaction) => Promise<T>
): Promise<T> => {
  const trx = await db.transaction();
  try {
    const result = await callback(trx);
    await trx.commit();
    return result;
  } catch (error) {
    await trx.rollback();
    throw error;
  }
};

// Common database queries
export const dbQueries = {
  // User queries
  users: {
    findById: (id: string) => db('users').where('id', id).first(),
    findByEmail: (email: string) => db('users').where('email', email).first(),
    findByPhone: (phone: string) => db('users').where('phone', phone).first(),
    create: (userData: any) => db('users').insert(userData).returning('*'),
    update: (id: string, userData: any) => db('users').where('id', id).update(userData).returning('*'),
    delete: (id: string) => db('users').where('id', id).del(),
  },
  
  // Tourist queries
  tourists: {
    findById: (id: string) => db('tourists').where('id', id).first(),
    findByDigitalId: (digitalId: string) => db('tourists').where('digital_id', digitalId).first(),
    findActive: () => db('tourists').where('status', 'active'),
    create: (touristData: any) => db('tourists').insert(touristData).returning('*'),
    update: (id: string, touristData: any) => db('tourists').where('id', id).update(touristData).returning('*'),
    updateLocation: (id: string, location: any) => 
      db('tourists').where('id', id).update({
        current_location: JSON.stringify({longitude: location.longitude, latitude: location.latitude}),
        last_location_update: new Date()
      }),
  },
  
  // Emergency queries
  emergencies: {
    findById: (id: string) => db('emergencies').where('id', id).first(),
    findActive: () => db('emergencies').where('status', 'active'),
    findByTourist: (touristId: string) => db('emergencies').where('tourist_id', touristId),
    create: (emergencyData: any) => db('emergencies').insert(emergencyData).returning('*'),
    update: (id: string, emergencyData: any) => db('emergencies').where('id', id).update(emergencyData).returning('*'),
  },
  
  // Geofence queries
  geofences: {
    findAll: () => db('geofences').where('is_active', true),
    findByType: (type: string) => db('geofences').where('type', type).where('is_active', true),
    findNearLocation: (latitude: number, longitude: number, radiusMeters: number) => 
      db('geofences')
        .where('is_active', true),
    create: (geofenceData: any) => db('geofences').insert(geofenceData).returning('*'),
    update: (id: string, geofenceData: any) => db('geofences').where('id', id).update(geofenceData).returning('*'),
  },
  
  // Location tracking queries
  locationHistory: {
    findByTourist: (touristId: string, limit: number = 100) => 
      db('location_history')
        .where('tourist_id', touristId)
        .orderBy('created_at', 'desc')
        .limit(limit),
    create: (locationData: any) => db('location_history').insert(locationData).returning('*'),
    deleteOld: (daysOld: number) => 
      db('location_history')
        .where('created_at', '<', db.raw('datetime("now", "-? days")', [daysOld]))
        .del(),
  },
  
  // Analytics queries
  analytics: {
    getTouristCount: () => db('tourists').count('* as count').first(),
    getActiveEmergencies: () => db('emergencies').where('status', 'active').count('* as count').first(),
    getTouristsByRegion: () => 
      db('tourists')
        .select('region')
        .count('* as count')
        .groupBy('region'),
    getEmergencyStats: (days: number = 30) => 
      db('emergencies')
        .select('type')
        .count('* as count')
        .where('created_at', '>=', db.raw('datetime("now", "-? days")', [days]))
        .groupBy('type'),
  }
};

// Export default database instance
export default db;