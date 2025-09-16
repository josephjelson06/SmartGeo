export declare function validateEnv(): void;
export declare function getEnvVar<T = string>(key: string, defaultValue?: T, type?: 'string' | 'number' | 'boolean'): T;
export declare function validateSingleEnv(key: string, value: string): boolean;
export declare function getEnvSummary(): Record<string, any>;
declare const _default: {
    validateEnv: typeof validateEnv;
    getEnvVar: typeof getEnvVar;
    validateSingleEnv: typeof validateSingleEnv;
    getEnvSummary: typeof getEnvSummary;
};
export default _default;
//# sourceMappingURL=validation.d.ts.map