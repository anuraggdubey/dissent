import { Client, PrivateKey, TopicId, TopicMessageSubmitTransaction, TransactionId, TransactionReceiptQuery } from "@hashgraph/sdk";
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
  const txId = TransactionId.generate(client.operatorAccountId!);
  let tx = new TopicMessageSubmitTransaction().setTopicId(TopicId.fromString(topicId)).setMessage(JSON.stringify(parsed)).setTransactionId(txId).freezeWith(client);
  if (signWith) tx = await tx.sign(signWith);
  try {
    const res = await tx.execute(client);
    const receipt = await res.getReceipt(client);
    return { seq: receipt.topicSequenceNumber!.toNumber(), txId: txId.toString() };
  } catch (e) {
    // The SDK retries a slow node with the same transaction ID. A DUPLICATE_TRANSACTION then means
    // the first attempt was accepted, so read its receipt instead of failing or posting twice.
    if (!String(e).includes("DUPLICATE_TRANSACTION")) throw e;
    const receipt = await new TransactionReceiptQuery().setTransactionId(txId).execute(client);
    return { seq: receipt.topicSequenceNumber!.toNumber(), txId: txId.toString() };
  }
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
