"use strict";
var __extends = (this && this.__extends) || (function () {
    var extendStatics = function (d, b) {
        extendStatics = Object.setPrototypeOf ||
            ({ __proto__: [] } instanceof Array && function (d, b) { d.__proto__ = b; }) ||
            function (d, b) { for (var p in b) if (Object.prototype.hasOwnProperty.call(b, p)) d[p] = b[p]; };
        return extendStatics(d, b);
    };
    return function (d, b) {
        if (typeof b !== "function" && b !== null)
            throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
        extendStatics(d, b);
        function __() { this.constructor = d; }
        d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.uuidParamSchema = exports.dateRangeQuerySchema = exports.paginationQuerySchema = exports.ApiErrorResponse = exports.AppErrorCodes = void 0;
var zod_1 = require("zod");
exports.AppErrorCodes = {
    VALIDATION_ERROR: 'VALIDATION_ERROR',
    UNAUTHORIZED: 'UNAUTHORIZED',
    FORBIDDEN: 'FORBIDDEN',
    NOT_FOUND: 'NOT_FOUND',
    CONFLICT: 'CONFLICT',
    BUSINESS_RULE_VIOLATION: 'BUSINESS_RULE_VIOLATION',
    DB_CONSTRAINT_ERROR: 'DB_CONSTRAINT_ERROR',
    INTERNAL_ERROR: 'INTERNAL_ERROR',
    UNPROCESSABLE_ENTITY: 'UNPROCESSABLE_ENTITY',
    TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
};
var ApiErrorResponse = /** @class */ (function (_super) {
    __extends(ApiErrorResponse, _super);
    function ApiErrorResponse(message, code, status, details) {
        if (status === void 0) { status = 400; }
        var _this = _super.call(this, message) || this;
        _this.code = code;
        _this.status = status;
        _this.details = details;
        return _this;
    }
    return ApiErrorResponse;
}(Error));
exports.ApiErrorResponse = ApiErrorResponse;
exports.paginationQuerySchema = zod_1.z.object({
    page: zod_1.z.coerce.number().min(1).default(1),
    pageSize: zod_1.z.coerce.number().min(1).max(100).default(50),
    // Strict Closed Identifier Boundary preventing explicit symbol/sql injection through sorting keys
    sortBy: zod_1.z.string().regex(/^[a-zA-Z0-9_]+$/, 'Sort identifier must be strictly alphanumeric snake_case').optional(),
    sortDir: zod_1.z.enum(['asc', 'desc']).default('desc')
});
exports.dateRangeQuerySchema = zod_1.z.object({
    dateFrom: zod_1.z.string().datetime().optional(),
    dateTo: zod_1.z.string().datetime().optional()
});
exports.uuidParamSchema = zod_1.z.object({
    id: zod_1.z.string().uuid()
});
