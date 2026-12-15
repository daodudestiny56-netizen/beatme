CREATE TYPE "public"."phone_faucet_claim_status" AS ENUM('pending', 'succeeded');--> statement-breakpoint
CREATE TABLE "phone_faucet_claims" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nostr_pubkey" text NOT NULL,
	"address" text NOT NULL,
	"event_id" text NOT NULL,
	"amount" bigint NOT NULL,
	"status" "phone_faucet_claim_status" DEFAULT 'pending' NOT NULL,
	"tx_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "phone_faucet_claims_event_id_unique" UNIQUE("event_id"),
	CONSTRAINT "phone_faucet_claims_amount_positive" CHECK ("phone_faucet_claims"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "phone_faucet_daily_claims" (
	"day" date PRIMARY KEY NOT NULL,
	"claims" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "phone_faucet_claims_pubkey_unique" ON "phone_faucet_claims" USING btree ("nostr_pubkey");--> statement-breakpoint
CREATE UNIQUE INDEX "phone_faucet_claims_address_unique" ON "phone_faucet_claims" USING btree ("address");--> statement-breakpoint
CREATE INDEX "phone_faucet_claims_created_at_idx" ON "phone_faucet_claims" USING btree ("created_at");