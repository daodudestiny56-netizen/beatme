import type { ApiRequest, ApiResponse, ApiRouteName } from "@beatme/shared";

import { api, ApiError } from "../api/client.js";

function shopApiBase(): string | null {
  const configured: unknown = import.meta.env.VITE_STORE_API_URL;
  if (typeof configured === "string" && configured.trim() !== "") return configured.trim();
  return import.meta.env.DEV ? "/api" : null;
}

export const SHOP_API_BASE = shopApiBase();

export function shopApi<N extends ApiRouteName>(
  name: N,
  options: { params?: Record<string, string>; body?: ApiRequest<N> } = {},
): Promise<ApiResponse<N>> {
  if (!SHOP_API_BASE) {
    throw new ApiError(
      503,
      "wallet_unavailable",
      "The testnet shop is not configured for this deployment.",
    );
  }
  return api(name, options, SHOP_API_BASE);
}
