import { API_ROUTES, CreateBountyRequestSchema, IdSchema, type ApiResponse } from "@beatme/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { currentUser, requireUser } from "../auth/routes.js";
import type { Db } from "../db/client.js";
import type { BountyService } from "./service.js";

const Params = z.object({ id: IdSchema });

export function bountyRoutes(
  app: FastifyInstance,
  { db, bounties }: { db: Db; bounties: BountyService },
) {
  const authenticated = { preHandler: requireUser(db) };

  app.post(
    API_ROUTES.createBounty.path,
    authenticated,
    async (request): Promise<ApiResponse<"createBounty">> => ({
      bounty: await bounties.create(
        currentUser(request),
        CreateBountyRequestSchema.parse(request.body),
      ),
    }),
  );

  app.get(API_ROUTES.openBounties.path, async (): Promise<ApiResponse<"openBounties">> => ({
    bounties: await bounties.listOpen(),
  }));

  app.get(
    API_ROUTES.myBounties.path,
    authenticated,
    async (request): Promise<ApiResponse<"myBounties">> => ({
      bounties: await bounties.listMine(currentUser(request)),
    }),
  );

  app.get(API_ROUTES.getBounty.path, async (request): Promise<ApiResponse<"getBounty">> => ({
    bounty: await bounties.get(Params.parse(request.params).id),
  }));

  app.get(
    API_ROUTES.bountyReceipt.path,
    async (request): Promise<ApiResponse<"bountyReceipt">> => ({
      receipt: await bounties.receipt(Params.parse(request.params).id),
    }),
  );

  app.post(
    API_ROUTES.acceptBounty.path,
    authenticated,
    async (request): Promise<ApiResponse<"acceptBounty">> => ({
      bounty: await bounties.accept(currentUser(request), Params.parse(request.params).id),
    }),
  );

  app.post(
    API_ROUTES.cancelBounty.path,
    authenticated,
    async (request): Promise<ApiResponse<"cancelBounty">> => ({
      bounty: await bounties.cancel(currentUser(request), Params.parse(request.params).id),
    }),
  );
}
