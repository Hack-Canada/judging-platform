CREATE TABLE "sponsor_project_picks" (
	"sponsor_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sponsor_project_picks_sponsor_id_project_id_pk" PRIMARY KEY("sponsor_id","project_id")
);
--> statement-breakpoint
ALTER TABLE "sponsors" ADD COLUMN "track" text;--> statement-breakpoint
ALTER TABLE "sponsors" ADD COLUMN "picks_locked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sponsor_project_picks" ADD CONSTRAINT "sponsor_project_picks_sponsor_id_sponsors_id_fk" FOREIGN KEY ("sponsor_id") REFERENCES "public"."sponsors"("id") ON DELETE cascade ON UPDATE no action;