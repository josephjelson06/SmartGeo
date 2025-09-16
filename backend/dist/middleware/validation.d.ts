import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
export declare const validate: (schema: {
    body?: Joi.ObjectSchema;
    params?: Joi.ObjectSchema;
    query?: Joi.ObjectSchema;
    headers?: Joi.ObjectSchema;
}) => (req: Request, res: Response, next: NextFunction) => void;
export declare const commonSchemas: {
    id: Joi.ObjectSchema<any>;
    pagination: Joi.ObjectSchema<any>;
    location: Joi.ObjectSchema<any>;
    dateRange: Joi.ObjectSchema<any>;
};
export declare const userSchemas: {
    register: {
        body: Joi.ObjectSchema<any>;
    };
    login: {
        body: Joi.ObjectSchema<any>;
    };
    updateProfile: {
        body: Joi.ObjectSchema<any>;
    };
    changePassword: {
        body: Joi.ObjectSchema<any>;
    };
};
export declare const digitalIdSchemas: {
    verify: {
        body: Joi.ObjectSchema<any>;
    };
    update: {
        body: Joi.ObjectSchema<any>;
    };
};
export declare const locationSchemas: {
    updateLocation: {
        body: Joi.ObjectSchema<any>;
    };
    getLocationHistory: {
        query: Joi.ObjectSchema<any>;
    };
};
export declare const emergencySchemas: {
    create: {
        body: Joi.ObjectSchema<any>;
    };
    update: {
        body: Joi.ObjectSchema<any>;
    };
    search: {
        query: Joi.ObjectSchema<any>;
    };
};
export declare const geofenceSchemas: {
    create: {
        body: Joi.ObjectSchema<any>;
    };
    update: {
        body: Joi.ObjectSchema<any>;
    };
};
export declare const analyticsSchemas: {
    query: {
        query: Joi.ObjectSchema<any>;
    };
};
export declare const fileSchemas: {
    upload: {
        body: Joi.ObjectSchema<any>;
    };
};
export declare const notificationSchemas: {
    send: {
        body: Joi.ObjectSchema<any>;
    };
    markAsRead: {
        body: Joi.ObjectSchema<any>;
    };
};
export declare const adminSchemas: {
    createUser: {
        body: Joi.ObjectSchema<any>;
    };
    updateUser: {
        body: Joi.ObjectSchema<any>;
    };
    systemSettings: {
        body: Joi.ObjectSchema<any>;
    };
};
export default validate;
//# sourceMappingURL=validation.d.ts.map