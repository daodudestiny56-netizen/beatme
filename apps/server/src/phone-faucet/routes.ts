import { API_ROUTES, PhoneFaucetClaimRequestSchema, type ApiResponse } from "@beatme/shared";
import type { FastifyInstance } from "fastify";

import type { PhoneFaucetService } from "./service.js";

export function phoneFaucetRoutes(app: FastifyInstance, service: PhoneFaucetService) {
  app.post(
    API_ROUTES.phoneFaucetClaim.path,
    { config: { rateLimit: { max: 3, timeWindow: "1 hour" } } },
    async (request): Promise<ApiResponse<"phoneFaucetClaim">> => {
      const { address, event } = PhoneFaucetClaimRequestSchema.parse(request.body);
      return service.claim(address, event);
    },
  );
}
