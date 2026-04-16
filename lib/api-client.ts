import { ApiErrorResponse } from './validators/shared';

type ApiEnvelope<T> = {
  ok?: boolean;
  data?: T;
  error?: {
    message?: string;
    code?: string;
    details?: unknown;
  };
  meta?: unknown;
};

export const apiClient = async <T>(
  url: string,
  options: RequestInit = {}
): Promise<T> => {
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

  // Handle empty responses safely
  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ApiErrorResponse(
      'Invalid response type from server',
      'INTERNAL_ERROR',
      res.status
    );
  }

  let json: ApiEnvelope<T> | T;
  try {
    json = await res.json();
  } catch {
    throw new ApiErrorResponse(
      'Invalid JSON response from server',
      'INTERNAL_ERROR',
      res.status
    );
  }

  // Support both enveloped and raw JSON responses
  const isEnvelope =
    typeof json === 'object' &&
    json !== null &&
    ('ok' in json || 'data' in json || 'error' in json);

  if (!res.ok) {
    const errPayload =
      isEnvelope && (json as Record<string, any>).error ? (json as Record<string, any>).error : {};

    if (res.status === 401 && typeof window !== 'undefined') {
      window.location.href = '/auth';
    }

    throw new ApiErrorResponse(
      (errPayload as any).message || 'An unexpected error occurred.',
      (errPayload as any).code || 'UNKNOWN_ERROR',
      res.status,
      (errPayload as any).details
    );
  }

  if (isEnvelope) {
    const env = json as ApiEnvelope<T>;

    if (env.ok === false) {
      throw new ApiErrorResponse(
        env.error?.message || 'An unexpected error occurred.',
        env.error?.code || 'UNKNOWN_ERROR',
        res.status,
        env.error?.details
      );
    }

    return (env.data !== undefined ? env.data : (json as T)) as T;
  }

  return json as T;
};
