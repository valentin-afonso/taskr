CREATE TABLE "demo_sandbox" (
	"workspace_id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "demo_template" (
	"singleton" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"workspace_id" text NOT NULL,
	"visitor_id" text NOT NULL,
	"version" integer NOT NULL,
	"anchored_at" timestamp with time zone NOT NULL,
	CONSTRAINT "demo_template_singleton_check" CHECK ("demo_template"."singleton")
);
--> statement-breakpoint
ALTER TABLE "task_event" DROP CONSTRAINT "task_event_task_id_task_id_fk";
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "is_anonymous" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "is_bot" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "demo_sandbox" ADD CONSTRAINT "demo_sandbox_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_sandbox" ADD CONSTRAINT "demo_sandbox_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_template" ADD CONSTRAINT "demo_template_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_template" ADD CONSTRAINT "demo_template_visitor_id_user_id_fk" FOREIGN KEY ("visitor_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "demo_sandbox_user_id_idx" ON "demo_sandbox" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "demo_sandbox_created_at_idx" ON "demo_sandbox" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "user_anonymous_created_at_idx" ON "user" USING btree ("created_at") WHERE "user"."is_anonymous";