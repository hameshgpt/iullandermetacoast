import { z } from 'zod';

export type ApiSuccess<T> = {
  ok: true;
  data: T;
  meta?: {
    page?: number;
    pageSize?: number;
    total?: number;
  };
};

export type ApiError = {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export const AppErrorCodes = {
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
} as const;

export class ApiErrorResponse extends Error {
    public code: string;
    public status: number;
    public details?: unknown;
    
    constructor(message: string, code: string, status: number = 400, details?: unknown) {
        super(message);
        this.code = code;
        this.status = status;
        this.details = details;
    }
}

export const paginationQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  pageSize: z.coerce.number().min(1).max(100).default(50),
  // Strict Closed Identifier Boundary preventing explicit symbol/sql injection through sorting keys
  sortBy: z.string().regex(/^[a-zA-Z0-9_]+$/, 'Sort identifier must be strictly alphanumeric snake_case').optional(),
  sortDir: z.enum(['asc', 'desc']).default('desc')
});

export const dateRangeQuerySchema = z.object({
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional()
});

export const uuidParamSchema = z.object({
  id: z.string().uuid()
});
