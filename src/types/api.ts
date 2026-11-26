export interface ApiErrorDetail {
  field?: string;
  code?: string;
  message: string;
}

export interface ApiEnvelope<TData> {
  success: boolean;
  statusCode: number;
  code?: string;
  message: string;
  data?: TData;
  meta?: Record<string, unknown>;
  errors?: ApiErrorDetail[];
  debug?: Record<string, unknown>;
  requestId?: string;
  timestamp: string;
}

export interface Pagination {
  total: number;
  limit: number;
  skip: number;
  hasMore: boolean;
}

