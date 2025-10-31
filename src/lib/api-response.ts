import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError } from '@/lib/api/errors';
import { RateLimitError } from '@/lib/rate-limit';

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: Record<string, any>;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    requestId?: string;
    details?: any;
  };
}

export function jsonSuccess<T>(data: T, status = 200, meta?: Record<string, any>) {
  return NextResponse.json<ApiSuccessResponse<T>>(
    {
      success: true,
      data,
      meta,
    },
    { status }
  );
}

export function jsonError(message: string, code = 'BAD_REQUEST', status = 400, details?: any) {
  return NextResponse.json<ApiErrorResponse>(
    {
      success: false,
      error: {
        code,
        message,
        details,
      },
    },
    { status }
  );
}

// ---- Account-flow helpers (same JSON envelope as above) ----

export const successResponse = <T>(data: T, status = 200) => jsonSuccess(data, status);
export const errorResponse = (message: string, status = 400, code = 'BAD_REQUEST', details?: unknown) =>
  jsonError(message, code, status, details);

export function handleApiError(err: unknown) {
  if (err instanceof AppError) return errorResponse(err.message, err.status, err.code, err.details);
  if (err instanceof RateLimitError) {
    const res = errorResponse(err.message, 429, 'RATE_LIMITED');
    res.headers.set('Retry-After', String(err.retryAfterSeconds));
    return res;
  }
  if (err instanceof ZodError) {
    return errorResponse(
      err.issues[0]?.message || 'Validation failed',
      422,
      'VALIDATION_FAILED',
      err.issues.map((e) => ({ path: e.path.join('.'), message: e.message }))
    );
  }
  console.error('API Error:', err);
  return errorResponse('An unexpected server error occurred', 500, 'INTERNAL_SERVER_ERROR');
}
