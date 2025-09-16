import knex, { Knex } from 'knex';
export declare const createDatabase: () => Knex;
export declare const testDatabaseConnection: (db: Knex) => Promise<boolean>;
export declare const runMigrations: (db: Knex) => Promise<void>;
export declare const rollbackMigrations: (db: Knex) => Promise<void>;
export declare const runSeeds: (db: Knex) => Promise<void>;
export declare const getDatabaseHealth: (db: Knex) => Promise<{
    status: "healthy" | "unhealthy";
    details: {
        connected: boolean;
        poolSize: number;
        freeConnections: number;
        usedConnections: number;
        pendingAcquires: number;
        pendingCreates: number;
    };
}>;
export declare const closeDatabaseConnection: (db: Knex) => Promise<void>;
export declare const withTransaction: <T>(db: Knex, callback: (trx: Knex.Transaction) => Promise<T>) => Promise<T>;
export declare const queryHelpers: {
    paginate: (query: Knex.QueryBuilder, page?: number, limit?: number) => knex.Knex.QueryBuilder<any, any>;
    search: (query: Knex.QueryBuilder, searchTerm: string, columns: string[]) => knex.Knex.QueryBuilder<any, any>;
    sort: (query: Knex.QueryBuilder, sortBy?: string, sortOrder?: "asc" | "desc") => knex.Knex.QueryBuilder<any, any>;
    dateRange: (query: Knex.QueryBuilder, column: string, startDate?: string, endDate?: string) => knex.Knex.QueryBuilder<any, any>;
    notDeleted: (query: Knex.QueryBuilder, deletedAtColumn?: string) => knex.Knex.QueryBuilder<any, any>;
};
export declare const dbOperations: {
    findById: <T>(db: Knex, table: string, id: string | number) => Promise<T | null>;
    create: <T>(db: Knex, table: string, data: Partial<T>) => Promise<T>;
    updateById: <T>(db: Knex, table: string, id: string | number, data: Partial<T>) => Promise<T | null>;
    softDeleteById: (db: Knex, table: string, id: string | number) => Promise<boolean>;
    deleteById: (db: Knex, table: string, id: string | number) => Promise<boolean>;
    exists: (db: Knex, table: string, conditions: Record<string, any>) => Promise<boolean>;
    count: (db: Knex, table: string, conditions?: Record<string, any>) => Promise<number>;
};
declare const _default: {
    createDatabase: () => Knex;
    testDatabaseConnection: (db: Knex) => Promise<boolean>;
    runMigrations: (db: Knex) => Promise<void>;
    rollbackMigrations: (db: Knex) => Promise<void>;
    runSeeds: (db: Knex) => Promise<void>;
    getDatabaseHealth: (db: Knex) => Promise<{
        status: "healthy" | "unhealthy";
        details: {
            connected: boolean;
            poolSize: number;
            freeConnections: number;
            usedConnections: number;
            pendingAcquires: number;
            pendingCreates: number;
        };
    }>;
    closeDatabaseConnection: (db: Knex) => Promise<void>;
    withTransaction: <T>(db: Knex, callback: (trx: Knex.Transaction) => Promise<T>) => Promise<T>;
    queryHelpers: {
        paginate: (query: Knex.QueryBuilder, page?: number, limit?: number) => knex.Knex.QueryBuilder<any, any>;
        search: (query: Knex.QueryBuilder, searchTerm: string, columns: string[]) => knex.Knex.QueryBuilder<any, any>;
        sort: (query: Knex.QueryBuilder, sortBy?: string, sortOrder?: "asc" | "desc") => knex.Knex.QueryBuilder<any, any>;
        dateRange: (query: Knex.QueryBuilder, column: string, startDate?: string, endDate?: string) => knex.Knex.QueryBuilder<any, any>;
        notDeleted: (query: Knex.QueryBuilder, deletedAtColumn?: string) => knex.Knex.QueryBuilder<any, any>;
    };
    dbOperations: {
        findById: <T>(db: Knex, table: string, id: string | number) => Promise<T | null>;
        create: <T>(db: Knex, table: string, data: Partial<T>) => Promise<T>;
        updateById: <T>(db: Knex, table: string, id: string | number, data: Partial<T>) => Promise<T | null>;
        softDeleteById: (db: Knex, table: string, id: string | number) => Promise<boolean>;
        deleteById: (db: Knex, table: string, id: string | number) => Promise<boolean>;
        exists: (db: Knex, table: string, conditions: Record<string, any>) => Promise<boolean>;
        count: (db: Knex, table: string, conditions?: Record<string, any>) => Promise<number>;
    };
};
export default _default;
//# sourceMappingURL=database.d.ts.map