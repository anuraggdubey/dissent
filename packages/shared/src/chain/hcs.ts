import { Client, PrivateKey, TopicId, TopicMessageSubmitTransaction } from "@hashgraph/sdk";
import { hcsMessageSchema, type HcsMessage } from "../schemas";
import { decodeMessage, getTopicMessages, type TopicMessage } from "./mirror";

export interface Posted {
  seq: number;
  txId: string;
}

/**
 * Posts one typed message to the vault topic. The submit key is a threshold-1 key list, so
 * each caller signs with its own key (operator for proposals, a juror for its own votes).
 */
export async function postMessage(client: Client, topicId: string, msg: HcsMessage, signWith?: PrivateKey): Promise<Posted> {
  const parsed = hcsMessageSchema.parse(msg);
  let tx = new TopicMessageSubmitTransaction().setTopicId(TopicId.fromString(topicId)).setMessage(JSON.stringify(parsed)).freezeWith(client);
  if (signWith) tx = await tx.sign(signWith);
  const res = await tx.execute(client);
  const receipt = await res.getReceipt(client);
  return { seq: receipt.topicSequenceNumber!.toNumber(), txId: res.transactionId.toString() };
}

export interface ReadMessage {
  seq: number;
  consensusAt: string;
  payer: string;
  msg: HcsMessage;
}

/** Reads and validates every topic message from `fromSeq`. Unparseable messages are dropped. */
export async function readTopic(topicId: string, fromSeq = 1): Promise<ReadMessage[]> {
  const raw = await getTopicMessages(topicId, fromSeq);
  return raw.flatMap((m: TopicMessage) => {
    const json = decodeMessage(m);
    const ok = hcsMessageSchema.safeParse(json);
    return ok.success ? [{ seq: m.sequence_number, consensusAt: m.consensus_timestamp, payer: m.payer_account_id, msg: ok.data }] : [];
  });
}

/** Messages that belong to one proposal, in consensus order. */
export const forProposal = (all: ReadMessage[], proposalId: string) => all.filter((m) => m.msg.proposalId === proposalId);

/**
 * Confirms a message really sits at `seq` on Hedera with the expected body. This is how an
 * app row is checked against the chain: the mirror node is trusted, the database is not.
 */
export async function verifyAt(topicId: string, seq: number, expected: HcsMessage): Promise<boolean> {
  const [m] = await getTopicMessages(topicId, seq, 1);
  if (!m || m.sequence_number !== seq) return false;
  const got = decodeMessage(m);
  return JSON.stringify(got) === JSON.stringify(expected);
}
