CREATE TABLE "rebuy_wines" (
	"user_id" uuid NOT NULL,
	"wine_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "rebuy_wines_user_id_wine_id_pk" PRIMARY KEY("user_id","wine_id")
);
--> statement-breakpoint
ALTER TABLE "rebuy_wines" ADD CONSTRAINT "rebuy_wines_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rebuy_wines" ADD CONSTRAINT "rebuy_wines_wine_id_wines_id_fk" FOREIGN KEY ("wine_id") REFERENCES "public"."wines"("id") ON DELETE cascade ON UPDATE no action;