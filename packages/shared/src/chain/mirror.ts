// Hedera mirror node reads. Hedera is the source of truth; everything here is a read.
const BASE: Record<string, string> = {
  testnet: "https://testnet.mirrornode.hedera.com/api/v1",
  mainnet: "https://mainnet-public.mirrornode.hedera.com/api/v1",
};

export function mirrorBase(network = process.env.HEDERA_NETWORK ?? "testnet"): string {
  return BASE[network] ?? BASE.testnet!;
}

async function get<T>(path: string, network?: string): Promise<T> {
  const res = await fetch(`${mirrorBase(network)}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`mirror ${path} -> ${res.status}`);
  return (await res.json()) as T;
}

export interface MirrorKey {
  _type: string;
  key: string;
}

export interface MirrorAccount {
  account: string;
  key: MirrorKey | null;
  balance: { balance: number; tokens: { token_id: string; balance: number }[] };
}

export interface MirrorToken {
  token_id: string;
  symbol: string;
  name: string;
  decimals: string;
  total_supply: string;
  created_timestamp: string;
  admin_key: MirrorKey | null;
  freeze_key: MirrorKey | null;
  wipe_key: MirrorKey | null;
  supply_key: MirrorKey | null;
  pause_key: MirrorKey | null;
}

export interface MirrorSchedule {
  schedule_id: string;
  memo: string;
  payer_account_id: string;
  creator_account_id: string;
  executed_timestamp: string | null;
  deleted: boolean;
  expiration_time: string | null;
  signatures: { public_key_prefix: string; type: string }[];
  transaction_body: string;
}

export interface TopicMessage {
  sequence_number: number;
  consensus_timestamp: string;
  message: string; // base64
  payer_account_id: string;
  running_hash: string;
}

export interface MirrorTransaction {
  transaction_id: string;
  consensus_timestamp: string;
  name: string;
  result: string;
  scheduled: boolean;
}

/** The transaction that reached consensus at exactly this timestamp. For an executed schedule this is the scheduled transaction itself. */
export async function getTransactionAt(consensusTimestamp: string): Promise<MirrorTransaction | null> {
  const out = await get<{ transactions: MirrorTransaction[] }>(`/transactions?timestamp=${consensusTimestamp}`);
  return out.transactions.find((t) => t.scheduled) ?? out.transactions[0] ?? null;
}

export const getAccount = (id: string) => get<MirrorAccount>(`/accounts/${id}`);
export const getToken = (id: string) => get<MirrorToken>(`/tokens/${id}`);
export const getSchedule = (id: string) => get<MirrorSchedule>(`/schedules/${id}`);
export const getTokenBalances = (id: string, limit = 25) =>
  get<{ balances: { account: string; balance: number }[] }>(`/tokens/${id}/balances?order=desc&limit=${limit}`);

export async function getTopicMessages(topicId: string, fromSeq = 1, limit = 100): Promise<TopicMessage[]> {
  const out: TopicMessage[] = [];
  let path: string | null = `/topics/${topicId}/messages?sequencenumber=gte:${fromSeq}&limit=${limit}&order=asc`;
  while (path && out.length < 1000) {
    const page: { messages: TopicMessage[]; links?: { next?: string | null } } = await get(path);
    out.push(...page.messages);
    path = page.links?.next ? page.links.next.replace(/^\/api\/v1/, "") : null;
  }
  return out;
}

export function decodeMessage<T = unknown>(m: TopicMessage): T | null {
  try {
    return JSON.parse(Buffer.from(m.message, "base64").toString("utf8")) as T;
  } catch {
    return null;
  }
}

/** True when the token carries a key the issuer could use to rug holders. */
export function hasRugKeys(t: MirrorToken): { wipe: boolean; freeze: boolean } {
  return { wipe: t.wipe_key !== null, freeze: t.freeze_key !== null };
}

/** Flattens a decoded key tree into its leaf public keys. */
export function leafKeys(k: KeyNode | null | undefined): string[] {
  if (!k) return [];
  if (k.key) return [k.key.toLowerCase()];
  return (k.keys ?? []).flatMap(leafKeys);
}

export interface KeyNode {
  /** Present on a leaf (hex public key). */
  key?: string;
  /** Present on a key list or threshold list. */
  keys?: KeyNode[];
  /** Present on a threshold list. A plain key list needs every key. */
  threshold?: number;
}

function readVarint(b: Uint8Array, at: number): [number, number] {
  let v = 0;
  let shift = 0;
  let i = at;
  for (;;) {
    const byte = b[i++]!;
    v += (byte & 0x7f) * 2 ** shift;
    if (!(byte & 0x80)) return [v, i];
    shift += 7;
  }
}

/** Walks protobuf fields of one message, yielding [fieldNumber, wireType, payload]. */
function* fields(b: Uint8Array): Generator<[number, number, Uint8Array | number]> {
  let i = 0;
  while (i < b.length) {
    const [tag, n] = readVarint(b, i);
    i = n;
    const field = tag >>> 3;
    const wire = tag & 7;
    if (wire === 0) {
      const [v, n2] = readVarint(b, i);
      i = n2;
      yield [field, wire, v];
    } else if (wire === 2) {
      const [len, n2] = readVarint(b, i);
      yield [field, wire, b.slice(n2, n2 + len)];
      i = n2 + len;
    } else {
      throw new Error(`unsupported wire type ${wire}`);
    }
  }
}

const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");

/**
 * Decodes a Hedera protobuf Key. The mirror node returns nested key lists as base16 protobuf, so
 * checking who can sign for an account means reading this tree. Fields: 2 ed25519, 5 thresholdKey,
 * 6 keyList, 7 ECDSA secp256k1.
 */
export function decodeKey(bytes: Uint8Array): KeyNode {
  for (const [field, , payload] of fields(bytes)) {
    if (field === 2 || field === 7) return { key: hex(payload as Uint8Array) };
    if (field === 6) return { keys: decodeKeyList(payload as Uint8Array) };
    if (field === 5) {
      let threshold = 0;
      let keys: KeyNode[] = [];
      for (const [f, , p] of fields(payload as Uint8Array)) {
        if (f === 1) threshold = p as number;
        if (f === 2) keys = decodeKeyList(p as Uint8Array);
      }
      return { threshold, keys };
    }
  }
  return {};
}

function decodeKeyList(bytes: Uint8Array): KeyNode[] {
  const out: KeyNode[] = [];
  for (const [f, , p] of fields(bytes)) if (f === 1) out.push(decodeKey(p as Uint8Array));
  return out;
}

/** Turns whatever the mirror node returned for an account key into a KeyNode tree. */
export function parseMirrorKey(k: MirrorKey | null): KeyNode | null {
  if (!k) return null;
  if (k._type === "ProtobufEncoded") return decodeKey(Buffer.from(k.key, "hex"));
  return { key: k.key.toLowerCase() };
}

/**
 * How many of the given public keys have signed a schedule. The mirror node lists signatures by key
 * prefix (base64), and the operator's own creation signature is in that list, so a raw count would
 * overstate the jury. Only keys we name are counted.
 */
export function countSignatures(sched: Pick<MirrorSchedule, "signatures">, pubkeysHex: string[]): number {
  const prefixes = sched.signatures.map((s) => Buffer.from(s.public_key_prefix, "base64").toString("hex").toLowerCase());
  const keys = pubkeysHex.map((k) => k.toLowerCase().replace(/^0x/, ""));
  return keys.filter((k) => prefixes.some((p) => p.length > 0 && k.startsWith(p))).length;
}
