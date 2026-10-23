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

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export function unwrapApiData<T = unknown>(payload: ApiResponse<T> | T): T {
  if (payload && typeof payload === "object" && "success" in payload) {
    if (!payload.success) {
      throw new Error(payload.error || "Request failed");
    }
    return payload.data;
  }

  return payload as T;
}

export function getApiErrorMessage(error: unknown, fallback = "Request failed"): string {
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
