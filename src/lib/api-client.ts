import axios, { type AxiosRequestConfig } from "axios";

export type ApiSuccess<T> = {
  success: true;
  data: T;
  message?: string;
};

export type ApiFailure = {
  success: false;
  error: string;
  details?: unknown;
};

export type ApiEnvelope<T> = ApiSuccess<T> | ApiFailure;

/**
 * Every failure raised by the API — validation errors, auth errors, network
 * errors — is normalized into this single error type so callers never have to
 * reach into `error.response.data`.
 */
export class ApiError extends Error {
  readonly status: number | null;
  readonly details: unknown;
  readonly code: string | null;

  constructor(
    message: string,
    { status = null, details = undefined, code = null }: {
      status?: number | null;
      details?: unknown;
      code?: string | null;
    } = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

function isEnvelope<T>(payload: unknown): payload is ApiEnvelope<T> {
  return payload !== null && typeof payload === "object" && "success" in payload;
}

export function unwrapApiData<T = unknown>(payload: ApiEnvelope<T> | T): T {
  if (isEnvelope<T>(payload)) {
    if (!payload.success) {
      throw new ApiError(payload.error || "Request failed", {
        details: payload.details,
      });
    }
    return payload.data;
  }

  return payload as T;
}

export function getApiErrorMessage(error: unknown, fallback = "Request failed"): string {
  if (error instanceof ApiError && error.message) {
    return error.message;
  }

  if (error && typeof error === "object") {
    const response = "response" in error ? error.response : undefined;
    if (response && typeof response === "object" && "data" in response) {
      const data = response.data;
      if (data && typeof data === "object") {
        if ("error" in data && typeof data.error === "string" && data.error) {
          return data.error;
        }
        if ("message" in data && typeof data.message === "string" && data.message) {
          return data.message;
        }
      }
    }
    if ("message" in error && typeof error.message === "string" && error.message) {
      return error.message;
    }
  }

  return fallback;
}

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await axios.request<ApiEnvelope<T> | T>(config);
    return unwrapApiData<T>(response.data);
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const payload = error.response?.data as Partial<ApiFailure> | undefined;
      if (payload && typeof payload === "object") {
        throw new ApiError(payload.error || error.message, {
          status: error.response?.status ?? null,
          details: payload.details,
        });
      }
      throw new ApiError(error.message, {
        status: error.response?.status ?? null,
        code: error.code ?? null,
      });
    }

    if (error instanceof ApiError) throw error;

    throw new ApiError(
      error instanceof Error ? error.message : "Request failed"
    );
  }
}

type RequestConfig = Omit<AxiosRequestConfig, "url" | "method" | "data">;

/**
 * Typed HTTP client.
 *
 * Usage:
 *   const visits = await api.get<CashierVisitsResponse>("/api/cashier");
 *   await api.patch<ManageOrderResponse, ManageOrderRequest>(url, body);
 *
 * `TResponse` is the unwrapped `data` payload, never the transport envelope.
 */
export const api = {
  get<TResponse>(url: string, config?: RequestConfig): Promise<TResponse> {
    return request<TResponse>({ ...config, method: "GET", url });
  },

  post<TResponse, TBody = unknown>(
    url: string,
    body?: TBody,
    config?: RequestConfig
  ): Promise<TResponse> {
    return request<TResponse>({ ...config, method: "POST", url, data: body });
  },

  put<TResponse, TBody = unknown>(
    url: string,
    body?: TBody,
    config?: RequestConfig
  ): Promise<TResponse> {
    return request<TResponse>({ ...config, method: "PUT", url, data: body });
  },

  patch<TResponse, TBody = unknown>(
    url: string,
    body?: TBody,
    config?: RequestConfig
  ): Promise<TResponse> {
    return request<TResponse>({ ...config, method: "PATCH", url, data: body });
  },

  delete<TResponse = null>(url: string, config?: RequestConfig): Promise<TResponse> {
    return request<TResponse>({ ...config, method: "DELETE", url });
  },
};
