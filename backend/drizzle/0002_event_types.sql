CREATE TABLE "event_types" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
INSERT INTO "event_types" ("id", "name", "description", "duration_minutes", "created_at")
VALUES ('call', 'Звонок', 'Разговор с владельцем календаря.', 30, now());
