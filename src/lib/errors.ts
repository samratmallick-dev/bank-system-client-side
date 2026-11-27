import type { ApiErrorDetail } from "@/types/api";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: ApiErrorDetail[];
  readonly requestId?: string;
  /** Parsed from the Retry-After response header when the API supplies one. */
  readonly retryAfterSeconds?: number;

  constructor(options: {
    message: string;
    status: number;
    code: string;
    fieldErrors?: ApiErrorDetail[];
    requestId?: string;
    retryAfterSeconds?: number;
  }) {
    super(options.message);
    this.name = "ApiClientError";
    this.status = options.status;
    this.code = options.code;
    this.fieldErrors = options.fieldErrors ?? [];
    this.requestId = options.requestId;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  get isNetwork(): boolean {
    return this.code === "NETWORK_ERROR" || this.code === "TIMEOUT";
  }
}

export function toClientError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) return error;
  return new ApiClientError({
    message: "Something went wrong. Please try again.",
    status: 0,
    code: "UNKNOWN_ERROR",
  });
}

export function fieldErrorsToForm<T extends string>(
  errors: ApiErrorDetail[],
): Array<{ name: T; message: string }> {
  const seen = new Set<string>();
  const result: Array<{ name: T; message: string }> = [];
  for (const issue of errors) {
    if (!issue.field || seen.has(issue.field)) continue;
    seen.add(issue.field);
    result.push({ name: issue.field as T, message: issue.message });
  }
  return result;
}
