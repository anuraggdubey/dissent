CREATE TABLE "benchmark_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contender" text NOT NULL,
	"scenario_id" text NOT NULL,
	"expected" text NOT NULL,
	"result" text NOT NULL,
	"hcs_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "executions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"tx_id" text,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feed_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"author_name" text NOT NULL,
	"text" text NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "juror_stats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"juror_id" uuid NOT NULL,
	"source" text NOT NULL,
	"votes" integer DEFAULT 0 NOT NULL,
	"dissents" integer DEFAULT 0 NOT NULL,
	"dissents_right" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jurors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ens_name" text NOT NULL,
	"role" text NOT NULL,
	"model" text,
	"fallback_model" text,
	"endpoint" text,
	"hedera_public_key" text,
	"evm_address" text,
	"uaid" text,
	CONSTRAINT "jurors_ens_name_unique" UNIQUE("ens_name")
);
--> statement-breakpoint
CREATE TABLE "outcomes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_id" uuid NOT NULL,
	"source" text NOT NULL,
	"price_at_decision" double precision,
	"price_later" double precision,
	"drop_pct" double precision,
	"label" text,
	"scored_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vault_id" uuid NOT NULL,
	"chain" text DEFAULT 'hedera' NOT NULL,
	"action" text NOT NULL,
	"token" text NOT NULL,
	"amount" text NOT NULL,
	"structured_claim_json" jsonb NOT NULL,
	"agent_trace" text,
	"trigger_ref" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"schedule_id" text,
	"step" integer DEFAULT 0 NOT NULL,
	"hcs_seq" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vaults" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ens_name" text NOT NULL,
	"hedera_account" text NOT NULL,
	"petty_account" text,
	"trading_account" text,
	"hcs_topic" text NOT NULL,
	"bloxchain_account" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vaults_ens_name_unique" UNIQUE("ens_name")
);
--> statement-breakpoint
CREATE TABLE "votes_view" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_id" uuid NOT NULL,
	"juror_id" uuid NOT NULL,
	"commit_hash" text,
	"commit_seq" bigint,
	"vote" text,
	"confidence" double precision,
	"reasons_json" jsonb,
	"flags" jsonb,
	"reveal_seq" bigint,
	"sign_tx_id" text,
	"timed_out" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "executions" ADD CONSTRAINT "executions_proposal_id_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."proposals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "juror_stats" ADD CONSTRAINT "juror_stats_juror_id_jurors_id_fk" FOREIGN KEY ("juror_id") REFERENCES "public"."jurors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outcomes" ADD CONSTRAINT "outcomes_proposal_id_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."proposals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_vault_id_vaults_id_fk" FOREIGN KEY ("vault_id") REFERENCES "public"."vaults"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes_view" ADD CONSTRAINT "votes_view_proposal_id_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."proposals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes_view" ADD CONSTRAINT "votes_view_juror_id_jurors_id_fk" FOREIGN KEY ("juror_id") REFERENCES "public"."jurors"("id") ON DELETE no action ON UPDATE no action;