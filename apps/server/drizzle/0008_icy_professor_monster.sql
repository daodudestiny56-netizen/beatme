CREATE TYPE "public"."shop_purchase_status" AS ENUM('pending', 'paid', 'expired');--> statement-breakpoint
CREATE TABLE "shop_purchases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nostr_pubkey" text NOT NULL,
	"event_id" text NOT NULL,
	"item_id" text NOT NULL,
	"amount" bigint NOT NULL,
	"invoice" text NOT NULL,
	"payment_hash" text NOT NULL,
	"status" "shop_purchase_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shop_purchases_event_id_unique" UNIQUE("event_id"),
	CONSTRAINT "shop_purchases_payment_hash_unique" UNIQUE("payment_hash")
);
--> statement-breakpoint
CREATE INDEX "shop_purchases_owner_status_idx" ON "shop_purchases" USING btree ("nostr_pubkey","status");--> statement-breakpoint
CREATE INDEX "shop_purchases_created_at_idx" ON "shop_purchases" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "shop_purchases_owner_item_active_idx" ON "shop_purchases" USING btree ("nostr_pubkey","item_id") WHERE "shop_purchases"."status" in ('pending', 'paid');