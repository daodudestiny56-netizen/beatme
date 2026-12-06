CREATE TYPE "public"."bounty_mode" AS ENUM('friend', 'open');--> statement-breakpoint
CREATE TYPE "public"."bounty_status" AS ENUM('posted', 'accepted', 'locking', 'locked', 'in_game', 'paid', 'released', 'finished', 'lock_failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."game_id" AS ENUM('chess', 'checkers', 'ayo', 'connect-four', 'ultimate-tic-tac-toe', 'dots-and-boxes', 'reversi', 'rock-paper-scissors', 'battleship', 'ludo');--> statement-breakpoint
CREATE TYPE "public"."game_status" AS ENUM('waiting', 'active', 'finished');--> statement-breakpoint
CREATE TYPE "public"."payment_kind" AS ENUM('invoice', 'send', 'settle', 'cancel', 'poll');--> statement-breakpoint
CREATE TYPE "public"."wallet_txn_kind" AS ENUM('faucet', 'withdraw', 'bounty_locked', 'bounty_released', 'bounty_paid_out', 'bounty_won');--> statement-breakpoint
CREATE TYPE "public"."wallet_txn_status" AS ENUM('pending', 'succeeded', 'failed');--> statement-breakpoint
CREATE TABLE "bounties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" "game_id" NOT NULL,
	"amount" bigint NOT NULL,
	"mode" "bounty_mode" NOT NULL,
	"status" "bounty_status" DEFAULT 'posted' NOT NULL,
	"challenger_id" uuid NOT NULL,
	"opponent_id" uuid,
	"challenger_seat" smallint NOT NULL,
	"payment_hash" text,
	"preimage_enc" text,
	"invoice" text,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bounties_payment_hash_unique" UNIQUE("payment_hash"),
	CONSTRAINT "bounties_amount_nonnegative" CHECK ("bounties"."amount" >= 0),
	CONSTRAINT "bounties_challenger_seat" CHECK ("bounties"."challenger_seat" in (0, 1)),
	CONSTRAINT "bounties_not_self" CHECK ("bounties"."opponent_id" is null or "bounties"."opponent_id" <> "bounties"."challenger_id")
);
--> statement-breakpoint
CREATE TABLE "games" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bounty_id" uuid NOT NULL,
	"game_id" "game_id" NOT NULL,
	"status" "game_status" DEFAULT 'waiting' NOT NULL,
	"seed" text NOT NULL,
	"state" jsonb NOT NULL,
	"moves" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"remaining_ms" integer[] NOT NULL,
	"outcome" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "games_bounty_id_unique" UNIQUE("bounty_id")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bounty_id" uuid NOT NULL,
	"kind" "payment_kind" NOT NULL,
	"fiber_status" text NOT NULL,
	"detail" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"address" text NOT NULL,
	"display_name" text NOT NULL,
	"age_confirmed" boolean DEFAULT false NOT NULL,
	"wallet_node_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_address_unique" UNIQUE("address"),
	CONSTRAINT "users_wallet_node_id_unique" UNIQUE("wallet_node_id")
);
--> statement-breakpoint
CREATE TABLE "wallet_nodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"rpc_url" text NOT NULL,
	"pubkey" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_nodes_name_unique" UNIQUE("name"),
	CONSTRAINT "wallet_nodes_pubkey_unique" UNIQUE("pubkey")
);
--> statement-breakpoint
CREATE TABLE "wallet_txns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" "wallet_txn_kind" NOT NULL,
	"amount" bigint NOT NULL,
	"status" "wallet_txn_status" DEFAULT 'pending' NOT NULL,
	"bounty_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bounties" ADD CONSTRAINT "bounties_challenger_id_users_id_fk" FOREIGN KEY ("challenger_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bounties" ADD CONSTRAINT "bounties_opponent_id_users_id_fk" FOREIGN KEY ("opponent_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_bounty_id_bounties_id_fk" FOREIGN KEY ("bounty_id") REFERENCES "public"."bounties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_bounty_id_bounties_id_fk" FOREIGN KEY ("bounty_id") REFERENCES "public"."bounties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_wallet_node_id_wallet_nodes_id_fk" FOREIGN KEY ("wallet_node_id") REFERENCES "public"."wallet_nodes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet_txns" ADD CONSTRAINT "wallet_txns_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet_txns" ADD CONSTRAINT "wallet_txns_bounty_id_bounties_id_fk" FOREIGN KEY ("bounty_id") REFERENCES "public"."bounties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bounties_status_idx" ON "bounties" USING btree ("status");--> statement-breakpoint
CREATE INDEX "bounties_challenger_idx" ON "bounties" USING btree ("challenger_id");--> statement-breakpoint
CREATE INDEX "bounties_opponent_idx" ON "bounties" USING btree ("opponent_id");--> statement-breakpoint
CREATE INDEX "payments_bounty_idx" ON "payments" USING btree ("bounty_id");--> statement-breakpoint
CREATE INDEX "wallet_txns_user_idx" ON "wallet_txns" USING btree ("user_id","created_at");