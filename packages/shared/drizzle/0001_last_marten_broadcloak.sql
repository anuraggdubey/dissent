ALTER TABLE "proposals" ADD COLUMN "result_seq" bigint;--> statement-breakpoint
ALTER TABLE "proposals" ADD COLUMN "signatures" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "proposals" ADD COLUMN "executed_tx" text;--> statement-breakpoint
ALTER TABLE "proposals" ADD COLUMN "lease_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "proposals" ADD COLUMN "error" text;