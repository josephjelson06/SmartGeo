"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const knex_1 = __importDefault(require("knex"));
const path_1 = __importDefault(require("path"));
const globalSetup = async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'sqlite::memory:';
    process.env.REDIS_ENABLED = 'false';
    process.env.JWT_SECRET = 'test-jwt-secret';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
    const testDbConfig = {
        client: 'sqlite3',
        connection: {
            filename: ':memory:'
        },
        useNullAsDefault: true,
        migrations: {
            directory: path_1.default.join(__dirname, '../migrations')
        },
        seeds: {
            directory: path_1.default.join(__dirname, '../seeds')
        }
    };
    const testDb = (0, knex_1.default)(testDbConfig);
    try {
        await testDb.migrate.latest();
        console.log('Test database migrations completed');
        await testDb.destroy();
    }
    catch (error) {
        console.error('Failed to setup test database:', error);
        await testDb.destroy();
        throw error;
    }
};
exports.default = globalSetup;
//# sourceMappingURL=globalSetup.js.map