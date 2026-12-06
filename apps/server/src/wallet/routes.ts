import { API_ROUTES, WithdrawRequestSchema, type ApiResponse } from "@beatme/shared";
import type { FastifyInstance } from "fastify";

import { currentUser, requireUser } from "../auth/routes.js";
import type { Db } from "../db/client.js";
import { AppError } from "../errors.js";
import type { DepositService } from "./deposits.js";
import type { WalletService } from "./service.js";

export function walletRoutes(
  app: FastifyInstance,
  { db, wallet, deposits }: { db: Db; wallet: WalletService; deposits: DepositService | null },
) {
  const authenticated = { preHandler: requireUser(db) };

  app.get(API_ROUTES.wallet.path, authenticated, (request): Promise<ApiResponse<"wallet">> =>
    wallet.getWallet(currentUser(request)),
  );

  app.post(
    API_ROUTES.faucet.path,
    // Per IP as well as per account, so throwaway accounts cannot drain the faucet.
    { ...authenticated, config: { rateLimit: { max: 5, timeWindow: "1 hour" } } },
    async (request): Promise<ApiResponse<"faucet">> => ({
      txn: await wallet.claimFaucet(currentUser(request)),
    }),
  );

  app.get(
    API_ROUTES.deposit.path,
    authenticated,
    async (request): Promise<ApiResponse<"deposit">> => {
      if (!deposits) {
        throw new AppError("wallet_unavailable", "Deposits are switched off on this server.");
      }
      return { deposit: await deposits.info(currentUser(request)) };
    },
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
