import knex from 'knex';
import path from 'path';
import fs from 'fs';

const globalSetup = async () => {
  // Set test environment
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'sqlite::memory:';
  process.env.REDIS_ENABLED = 'false';
  process.env.JWT_SECRET = 'test-jwt-secret';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  
  // Create test database configuration
  const testDbConfig = {
    client: 'sqlite3',
    connection: {
      filename: ':memory:'
    },
    useNullAsDefault: true,
    migrations: {
      directory: path.join(__dirname, '../migrations')
    },
    seeds: {
      directory: path.join(__dirname, '../seeds')
    }
  };

  // Initialize test database
  const testDb = knex(testDbConfig);
  
  try {
    // Run migrations
    await testDb.migrate.latest();
    console.log('Test database migrations completed');
    
    // Close the connection
    await testDb.destroy();
  } catch (error) {
    console.error('Failed to setup test database:', error);
    await testDb.destroy();
    throw error;
  }
};

export default globalSetup;