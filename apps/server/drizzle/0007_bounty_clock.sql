ALTER TABLE "bounties" ADD COLUMN "clock_initial_ms" integer DEFAULT 300000 NOT NULL;--> statement-breakpoint
ALTER TABLE "bounties" ADD COLUMN "clock_increment_ms" integer DEFAULT 3000 NOT NULL;