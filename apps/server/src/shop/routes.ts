import {
  API_ROUTES,
  ConfirmShopPurchaseRequestSchema,
  CreateShopPurchaseRequestSchema,
  ShopLibraryRequestSchema,
  type ApiResponse,
} from "@beatme/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";

import type { ShopService } from "./service.js";

const Params = z.object({ id: z.string().uuid() });

export function shopRoutes(app: FastifyInstance, shop: ShopService) {
  app.get(API_ROUTES.shopCatalog.path, (): ApiResponse<"shopCatalog"> => shop.catalog());
  app.post(API_ROUTES.shopLibrary.path, async (request): Promise<ApiResponse<"shopLibrary">> => {
    const { event } = ShopLibraryRequestSchema.parse(request.body);
    return shop.library(event);
  });
  app.post(
    API_ROUTES.createShopPurchase.path,
    async (request): Promise<ApiResponse<"createShopPurchase">> => {
      const { itemId, event } = CreateShopPurchaseRequestSchema.parse(request.body);
      return shop.createPurchase(itemId, event);
    },
  );
  app.post(
    API_ROUTES.confirmShopPurchase.path,
    async (request): Promise<ApiResponse<"confirmShopPurchase">> => {
      const { event } = ConfirmShopPurchaseRequestSchema.parse(request.body);
      return shop.confirmPurchase(Params.parse(request.params).id, event);
    },
  );
}
