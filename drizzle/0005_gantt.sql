ALTER TABLE "version" ADD COLUMN "target_date" date;--> statement-breakpoint
-- P-28 → D-60. Tasks saved before this check with a start after their due date get their two dates swapped (both
-- values kept), so that the constraint can be added. Written by hand, not by drizzle-kit.
UPDATE "task" SET "start_date" = "due_date", "due_date" = "start_date" WHERE "start_date" > "due_date";--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_dates_check" CHECK ("task"."start_date" <= "task"."due_date");
