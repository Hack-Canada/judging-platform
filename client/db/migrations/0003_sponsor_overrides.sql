ALTER TABLE "sponsors" ADD COLUMN "max_picks" integer;--> statement-breakpoint
ALTER TABLE "sponsors" ADD COLUMN "extra_minutes" integer DEFAULT 0 NOT NULL;