import { createHash, randomBytes } from "node:crypto";
import type { Vote } from "./constants";

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function newSalt(): string {
  return randomBytes(16).toString("hex");
}

export function hashReasons(reasons: string[]): string {
  return sha256Hex(JSON.stringify(reasons));
}

export interface CommitInput {
  vote: Vote;
  confidence: number;
  reasonsHash: string;
  salt: string;
}

// commit = sha256(vote | confidence | reasons_hash | salt)
export function makeCommit({ vote, confidence, reasonsHash, salt }: CommitInput): string {
  return sha256Hex([vote, confidence.toString(), reasonsHash, salt].join("|"));
}

export function verifyReveal(commit: string, input: CommitInput): boolean {
  return makeCommit(input) === commit;
}
