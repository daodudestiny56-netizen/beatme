ALTER TYPE "public"."wallet_txn_kind" ADD VALUE 'deposit' BEFORE 'withdraw';--> statement-breakpoint
CREATE TABLE "deposits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"tx_hash" text NOT NULL,
	"output_index" integer NOT NULL,
	"amount" bigint NOT NULL,
	"credited" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deposits_credited_within_amount" CHECK ("deposits"."credited" between 0 and "deposits"."amount")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "deposit_watch_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "deposits_outpoint_idx" ON "deposits" USING btree ("tx_hash","output_index");--> statement-breakpoint
CREATE INDEX "deposits_user_idx" ON "deposits" USING btree ("user_id");