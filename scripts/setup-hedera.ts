import "./env";
import {
  AccountCreateTransaction,
  Hbar,
  Key,
  KeyList,
  PrivateKey,
  TopicCreateTransaction,
} from "@hashgraph/sdk";
import { ecdsaKey, hashscan, operatorClient, saveEnv } from "./lib/hedera";

const client = operatorClient();
const operatorKey = ecdsaKey("HEDERA_OPERATOR_KEY");

async function createAccount(key: Key, hbar: number, memo: string) {
  const tx = await new AccountCreateTransaction()
    .setKeyWithoutAlias(key)
    .setInitialBalance(new Hbar(hbar))
    .setAccountMemo(memo)
    .execute(client);
  const id = (await tx.getReceipt(client)).accountId;
  if (!id) throw new Error(`Account creation failed: ${memo}`);
  return id;
}

async function main() {
  // Step 30: three juror accounts, each with its own ECDSA key.
  const jurors = [
    { role: "chain", keyVar: "JUROR_CHAIN_KEY", accVar: "JUROR_CHAIN_ACCOUNT_ID" },
    { role: "source", keyVar: "JUROR_SOURCE_KEY", accVar: "JUROR_SOURCE_ACCOUNT_ID" },
    { role: "skeptic", keyVar: "JUROR_SKEPTIC_KEY", accVar: "JUROR_SKEPTIC_ACCOUNT_ID" },
  ] as const;
  const jurorKeys: PrivateKey[] = [];
  for (const j of jurors) {
    const key = ecdsaKey(j.keyVar);
    jurorKeys.push(key);
    const id = await createAccount(key.publicKey, 20, `dissent juror ${j.role}`);
    saveEnv(j.accVar, id.toString());
    console.log(`juror ${j.role}: ${hashscan("account", id.toString())}`);
  }

  // Step 32: vault key = owner OR 2-of-3 jurors.
  const ownerKey = ecdsaKey("OWNER_DEMO_KEY");
  const jurorThreshold = new KeyList(
    jurorKeys.map((k) => k.publicKey),
    2,
  );
  const vaultKey = new KeyList([ownerKey.publicKey, jurorThreshold], 1);
  const vault = await createAccount(vaultKey, 100, "dissent vault");
  saveEnv("VAULT_ACCOUNT_ID", vault.toString());
  console.log(`vault: ${hashscan("account", vault.toString())}`);

  // Step 33: petty-cash account, controlled by the agent key.
  const agentKey = ecdsaKey("AGENT_KEY");
  const petty = await createAccount(agentKey.publicKey, 10, "dissent petty cash");
  saveEnv("PETTY_ACCOUNT_ID", petty.toString());
  console.log(`petty cash: ${hashscan("account", petty.toString())}`);

  // Step 34: HCS topic. Submit key = any one of operator + three jurors. Admin = owner.
  const submitKey = new KeyList([operatorKey.publicKey, ...jurorKeys.map((k) => k.publicKey)], 1);
  const topicTx = await (
    await new TopicCreateTransaction()
      .setTopicMemo("dissent vault record")
      .setAdminKey(ownerKey.publicKey)
      .setSubmitKey(submitKey)
      .freezeWith(client)
      .sign(ownerKey)
  ).execute(client);
  const topic = (await topicTx.getReceipt(client)).topicId;
  if (!topic) throw new Error("Topic creation failed");
  saveEnv("HCS_TOPIC_ID", topic.toString());
  console.log(`topic: ${hashscan("topic", topic.toString())}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.close());
