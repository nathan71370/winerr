CREATE TABLE "expert_ratings" (
	"wine_id" uuid PRIMARY KEY NOT NULL,
	"score" numeric(4, 1) NOT NULL,
	"scale" integer NOT NULL,
	"critic" text NOT NULL,
	"source_url" text,
	"origin" text NOT NULL,
	"fetched_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "expert_ratings" ADD CONSTRAINT "expert_ratings_wine_id_wines_id_fk" FOREIGN KEY ("wine_id") REFERENCES "public"."wines"("id") ON DELETE cascade ON UPDATE no action;