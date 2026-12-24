DROP INDEX "bookings_not_cancelled_starts_at_unique";--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "event_type_id" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "ends_at" timestamp with time zone;--> statement-breakpoint
-- Every earlier booking was a 30-minute call.
UPDATE "bookings" SET "event_type_id" = 'call', "ends_at" = "starts_at" + interval '30 minutes';--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "event_type_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "ends_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_event_type_id_event_types_id_fk" FOREIGN KEY ("event_type_id") REFERENCES "public"."event_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Prevents overlapping bookings, while the time of a cancelled one can be booked again.
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlap" EXCLUDE USING gist (tstzrange("starts_at", "ends_at") WITH &&) WHERE ("cancelled_at" IS NULL);
