import {
  API_ROUTES,
  apiPath,
  type ApiRequest,
  type ApiResponse,
  type ApiRouteName,
  type ErrorCode,
} from "@beatme/shared";

/** A failed API call, with the server's user-safe message. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | "network",
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface CallOptions<N extends ApiRouteName> {
  params?: Record<string, string>;
  body?: ApiRequest<N>;
}

/** Calls one route from the shared route table. Defaults to the same-origin /api proxy. */
export async function api<N extends ApiRouteName>(
  name: N,
  options: CallOptions<N> = {},
  apiBase = "/api",
): Promise<ApiResponse<N>> {
  const route = API_ROUTES[name];
  let response: Response;
  try {
    response = await fetch(`${apiBase.replace(/\/+$/, "")}${apiPath(route.path, options.params)}`, {
      method: route.method,
      credentials: apiBase.startsWith("/") ? "same-origin" : "omit",
      headers: options.body === undefined ? {} : { "content-type": "application/json" },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
  } catch {
    throw new ApiError(
      0,
      "network",
      "You seem to be offline. Check your connection and try again.",
    );
  }
  if (response.status === 204) return undefined as ApiResponse<N>;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (data as { error?: { code: ErrorCode; message: string } } | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "internal",
      error?.message ?? "Something went wrong.",
    );
  }
  return data as ApiResponse<N>;
}
