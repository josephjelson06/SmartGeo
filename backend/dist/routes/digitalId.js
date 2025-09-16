"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.digitalIdPublicRouter = exports.digitalIdRouter = void 0;
const express_1 = require("express");
const digitalIdController_1 = require("../controllers/digitalIdController");
const auth_1 = require("../middleware/auth");
const security_1 = require("../middleware/security");
const validation_1 = require("../middleware/validation");
const joi_1 = __importDefault(require("joi"));
const router = (0, express_1.Router)();
exports.digitalIdRouter = router;
const createDigitalIdValidation = (0, validation_1.validate)({
    body: joi_1.default.object({
        type: joi_1.default.string().valid('standard', 'premium', 'vip').optional()
    })
});
const renewDigitalIdValidation = (0, validation_1.validate)({
    body: joi_1.default.object({
        additionalDays: joi_1.default.number().integer().min(1).max(1095).optional()
    })
});
const verifyDigitalIdValidation = (0, validation_1.validate)({
    params: joi_1.default.object({
        digitalId: joi_1.default.string().pattern(/^TST-[a-z0-9]+-[A-F0-9]{12}$/i).required()
    })
});
const verifyQRCodeValidation = (0, validation_1.validate)({
    body: joi_1.default.object({
        qrData: joi_1.default.string().required()
    })
});
router.use(auth_1.authMiddleware);
router.post('/create', security_1.authRateLimit, createDigitalIdValidation, digitalIdController_1.DigitalIdController.createDigitalId);
router.get('/me', security_1.generalRateLimit, digitalIdController_1.DigitalIdController.getDigitalId);
router.put('/deactivate', security_1.authRateLimit, digitalIdController_1.DigitalIdController.deactivateDigitalId);
router.put('/renew', security_1.authRateLimit, renewDigitalIdValidation, digitalIdController_1.DigitalIdController.renewDigitalId);
router.get('/stats', security_1.generalRateLimit, digitalIdController_1.DigitalIdController.getDigitalIdStats);
const publicRouter = (0, express_1.Router)();
exports.digitalIdPublicRouter = publicRouter;
publicRouter.get('/verify/:digitalId', security_1.generalRateLimit, verifyDigitalIdValidation, digitalIdController_1.DigitalIdController.verifyDigitalId);
publicRouter.post('/verify-qr', security_1.generalRateLimit, verifyQRCodeValidation, digitalIdController_1.DigitalIdController.verifyQRCode);
exports.default = router;
//# sourceMappingURL=digitalId.js.map