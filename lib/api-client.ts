import { ApiErrorResponse } from './validators/shared';

// Unified Fetch Utility explicitly locking backend `ok` envelopes globally avoiding drift.
export const apiClient = async <T>(url: string, options: RequestInit = {}): Promise<T> => {
    // Inject standard explicit content types safely
    const defaultHeaders: Record<string, string> = {};
    if (!(options.body instanceof FormData)) {
        defaultHeaders['Content-Type'] = 'application/json';
    }

    const res = await fetch(url, {
        ...options,
        headers: {
            ...defaultHeaders,
            ...options.headers,
        },
    });

    let json;
    try {
        json = await res.json();
    } catch (e) {
        throw new ApiErrorResponse('Invalid JSON response from server', 'INTERNAL_ERROR', res.status);
    }

    // Exact Server Contract mapping enforcing strict UI limits
    if (!json.ok || !res.ok) {
        // Enforce fallback UI behaviors globally avoiding silent failures
        const errPayload = json.error || {};
        if (res.status === 401) {
            // Hard Auth Kick sequence
            if (typeof window !== 'undefined') window.location.href = '/login';
        }
        throw new ApiErrorResponse(
            errPayload.message || 'An unexpected error occurred.',
            errPayload.code || 'UNKNOWN_ERROR',
            res.status,
            errPayload.details
        );
    }

    return json as T; // Safely unpack { ok: true, data, meta } natively dynamically mapped downstream
};
