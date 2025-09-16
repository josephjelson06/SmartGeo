import { knex, Knex } from 'knex';
export declare const db: knex.Knex<any, unknown[]>;
export declare const connectDatabase: () => Promise<void>;
export declare const checkDatabaseHealth: () => Promise<boolean>;
export declare const closeDatabaseConnection: () => Promise<void>;
export declare const withTransaction: <T>(callback: (trx: Knex.Transaction) => Promise<T>) => Promise<T>;
export declare const dbQueries: {
    users: {
        findById: (id: string) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: undefined;
        }>;
        findByEmail: (email: string) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: undefined;
        }>;
        findByPhone: (phone: string) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: undefined;
        }>;
        create: (userData: any) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        update: (id: string, userData: any) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        delete: (id: string) => knex.Knex.QueryBuilder<any, number>;
    };
    tourists: {
        findById: (id: string) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: undefined;
        }>;
        findByDigitalId: (digitalId: string) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: undefined;
        }>;
        findActive: () => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        create: (touristData: any) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        update: (id: string, touristData: any) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        updateLocation: (id: string, location: any) => knex.Knex.QueryBuilder<any, number>;
    };
    emergencies: {
        findById: (id: string) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: undefined;
        }>;
        findActive: () => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        findByTourist: (touristId: string) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        create: (emergencyData: any) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        update: (id: string, emergencyData: any) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
    };
    geofences: {
        findAll: () => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        findByType: (type: string) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        findNearLocation: (latitude: number, longitude: number, radiusMeters: number) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        create: (geofenceData: any) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        update: (id: string, geofenceData: any) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
    };
    locationHistory: {
        findByTourist: (touristId: string, limit?: number) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        create: (locationData: any) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: false;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {};
            _unionProps: never;
        }[]>;
        deleteOld: (daysOld: number) => knex.Knex.QueryBuilder<any, number>;
    };
    analytics: {
        getTouristCount: () => knex.Knex.QueryBuilder<any, {
            _base: {};
            _hasSelection: true;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {
                [k: string]: string | number;
            };
            _unionProps: undefined;
        }>;
        getActiveEmergencies: () => knex.Knex.QueryBuilder<any, {
            _base: {};
            _hasSelection: true;
            _keys: never;
            _aliases: {};
            _single: false;
            _intersectProps: {
                [k: string]: string | number;
            };
            _unionProps: undefined;
        }>;
        getTouristsByRegion: () => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: true;
            _keys: "region";
            _aliases: {};
            _single: false;
            _intersectProps: {
                [k: string]: string | number;
            };
            _unionProps: never;
        }[]>;
        getEmergencyStats: (days?: number) => knex.Knex.QueryBuilder<any, {
            _base: any;
            _hasSelection: true;
            _keys: "type";
            _aliases: {};
            _single: false;
            _intersectProps: {
                [k: string]: string | number;
            };
            _unionProps: never;
        }[]>;
    };
};
export default db;
//# sourceMappingURL=database.d.ts.map