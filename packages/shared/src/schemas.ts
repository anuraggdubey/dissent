import { z } from "zod";
import { FLAGS, JUROR_ROLES, MAX_REASON_LENGTH, VOTES } from "./constants";

// What a juror's model must return. Anything else counts as a "no".
export const jurorOutputSchema = z.object({
  vote: z.enum(VOTES),
  confidence: z.number().min(0).max(1),
  reasons: z.array(z.string().max(MAX_REASON_LENGTH)).max(3),
  flags: z.array(z.enum(FLAGS)),
});
export type JurorOutput = z.infer<typeof jurorOutputSchema>;

// The structured proposal. Free-text agent reasoning is stored for humans only, never sent to jurors.
export const proposalSchema = z.object({
  vault: z.string().min(1),
  action: z.enum(["swap", "transfer"]),
  tokenIn: z.string().min(1),
  tokenOut: z.string().min(1).optional(),
  amount: z.string().regex(/^\d+(\.\d+)?$/),
  recipient: z.string().min(1).optional(),
  minOut: z.string().regex(/^\d+(\.\d+)?$/).optional(),
  structuredClaim: z.record(z.string(), z.unknown()),
  triggerRef: z.string().min(1).optional(),
});
export type Proposal = z.infer<typeof proposalSchema>;

const base = z.object({ proposalId: z.string().min(1) });

export const hcsMessageSchema = z.discriminatedUnion("type", [
  base.extend({ type: z.literal("header"), uaids: z.record(z.string(), z.string()) }),
  base.extend({
    type: z.literal("proposal"),
    proposal: proposalSchema,
    scheduleId: z.string().min(1),
  }),
  base.extend({ type: z.literal("evidence_hash"), juror: z.enum(JUROR_ROLES), hash: z.string() }),
  base.extend({ type: z.literal("commit"), juror: z.enum(JUROR_ROLES), commit: z.string() }),
  base.extend({
    type: z.literal("reveal"),
    juror: z.enum(JUROR_ROLES),
    vote: z.enum(VOTES),
    confidence: z.number().min(0).max(1),
    reasons: z.array(z.string().max(MAX_REASON_LENGTH)),
    flags: z.array(z.enum(FLAGS)),
    salt: z.string(),
  }),
  base.extend({ type: z.literal("signature"), juror: z.enum(JUROR_ROLES), txId: z.string() }),
  base.extend({ type: z.literal("result"), status: z.enum(["allowed", "blocked"]), txId: z.string().optional() }),
  base.extend({ type: z.literal("trade"), txId: z.string() }),
  base.extend({ type: z.literal("outcome"), label: z.string() }),
  // A benchmark run stamped on the topic. proposalId carries the run ID.
  base.extend({
    type: z.literal("benchmark"),
    hash: z.string(),
    scenarios: z.number().int(),
    jury: z.number().int(),
    single: z.number().int(),
    rules: z.number().int(),
  }),
]);
export type HcsMessage = z.infer<typeof hcsMessageSchema>;
