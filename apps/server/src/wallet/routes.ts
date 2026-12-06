import { API_ROUTES, WithdrawRequestSchema, type ApiResponse } from "@beatme/shared";
import type { FastifyInstance } from "fastify";

import { currentUser, requireUser } from "../auth/routes.js";
import type { Db } from "../db/client.js";
import type { WalletService } from "./service.js";

export function walletRoutes(
  app: FastifyInstance,
  { db, wallet }: { db: Db; wallet: WalletService },
) {
  const authenticated = { preHandler: requireUser(db) };

  app.get(API_ROUTES.wallet.path, authenticated, (request): Promise<ApiResponse<"wallet">> =>
    wallet.getWallet(currentUser(request)),
  );

  app.post(
    API_ROUTES.faucet.path,
    authenticated,
    async (request): Promise<ApiResponse<"faucet">> => ({
      txn: await wallet.claimFaucet(currentUser(request)),
    }),
  );

  app.post(
    API_ROUTES.withdraw.path,
    authenticated,
    async (request): Promise<ApiResponse<"withdraw">> => {
      const { amount } = WithdrawRequestSchema.parse(request.body);
      return { txn: await wallet.withdraw(currentUser(request), BigInt(amount)) };
    },
  );
}
