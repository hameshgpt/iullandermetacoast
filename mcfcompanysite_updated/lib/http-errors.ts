export class FrontendApiError extends Error {
    public code: string;
    public status: number;
    public details?: any;

    constructor(message: string, code: string, status: number, details?: any) {
        super(message);
        this.name = 'FrontendApiError';
        this.code = code;
        this.status = status;
        this.details = details;
    }
}

// Global deterministic mapping avoiding manual switch cases natively
export function getErrorMessage(error: unknown, fallback = 'An unexpected error occurred'): string {
    if (error instanceof FrontendApiError) {
        return error.message;
    }
    if (error instanceof Error) {
        return error.message;
    }
    return fallback;
}
