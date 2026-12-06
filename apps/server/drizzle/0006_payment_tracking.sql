ALTER TABLE "deposits" ADD COLUMN "crediting_txn_id" uuid;--> statement-breakpoint
ALTER TABLE "wallet_txns" ADD COLUMN "payment_hash" text;