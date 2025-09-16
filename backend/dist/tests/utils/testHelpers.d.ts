import supertest from 'supertest';
import knex from 'knex';
import { Express } from 'express';
export declare const getTestDbConfig: () => {
    client: string;
    connection: {
        filename: string;
    };
    useNullAsDefault: boolean;
    migrations: {
        directory: string;
    };
};
export declare const createTestDb: () => knex.Knex<any, unknown[]>;
export declare const generateTestToken: (userId: string, email?: string) => string;
export declare const createTestUser: (db: any, overrides?: Partial<any>) => Promise<{
    id: string;
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone: string;
    isVerified: boolean;
    created_at: Date;
    updated_at: Date;
}>;
export declare const createAuthenticatedRequest: (app: Express, token: string) => {
    get: (url: string) => supertest.Test;
    post: (url: string) => supertest.Test;
    put: (url: string) => supertest.Test;
    delete: (url: string) => supertest.Test;
    patch: (url: string) => supertest.Test;
};
export declare const mockLocationData: {
    id: string;
    latitude: number;
    longitude: number;
    accuracy: number;
    timestamp: string;
};
export declare const mockEmergencyData: {
    id: string;
    type: string;
    description: string;
    location: {
        id: string;
        latitude: number;
        longitude: number;
        accuracy: number;
        timestamp: string;
    };
    severity: string;
};
export declare const mockGeofenceData: {
    id: string;
    name: string;
    type: string;
    coordinates: number[][];
    isActive: boolean;
};
export declare const mockDigitalIdData: {
    id: string;
    fullName: string;
    dateOfBirth: string;
    nationality: string;
    passportNumber: string;
    emergencyContact: {
        name: string;
        phone: string;
        relationship: string;
    };
    medicalInfo: {
        bloodType: string;
        allergies: string[];
        medications: string[];
        conditions: string[];
    };
};
export declare const cleanupDatabase: (db: knex.Knex) => Promise<void>;
export declare const wait: (ms: number) => Promise<unknown>;
export declare const mockRequestWithUser: (userId: string, email?: string) => {
    user: {
        id: string;
        email: string;
        firstName: string;
        lastName: string;
    };
    body: {};
    params: {};
    query: {};
    headers: {};
};
export declare const mockResponse: () => any;
export declare const mockNext: jest.Mock<any, any, any>;
//# sourceMappingURL=testHelpers.d.ts.map