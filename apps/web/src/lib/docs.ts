// Documentation content. Plain data so the pages, the sidebar, the search and the "on this page" rail all read one source.
// Inline markup in strings: `code`, **bold**, and [label](href).

export type Block =
  | { t: "h2"; id: string; text: string }
  | { t: "h3"; id: string; text: string }
  | { t: "p"; text: string }
  | { t: "ul"; items: string[] }
  | { t: "ol"; items: string[] }
  | { t: "code"; text: string; lang?: string; title?: string }
  | { t: "callout"; tone: "note" | "warn" | "ok"; title: string; text: string }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "cards"; items: { title: string; text: string; href: string }[] };

export interface DocPage {
  slug: string;
  title: string;
  section: string;
  lead: string;
  blocks: Block[];
}

export const SECTIONS = ["Get started", "Concepts", "Guides", "Reference"] as const;

export const DOCS: DocPage[] = [
  {
    slug: "introduction",
    title: "Introduction",
    section: "Get started",
    lead: "Dissent lets AI agents pay from a vault without any one model, or any one server, being able to move the money alone.",
    blocks: [
      { t: "h2", id: "the-problem", text: "The problem" },
      { t: "p", text: "An autonomous agent that holds a wallet is one prompt injection, one spoofed post or one malicious token away from an empty treasury. Most guardrails live inside the same process as the agent, so when the agent is fooled, the guardrail is fooled with it." },
      { t: "h2", id: "the-idea", text: "The idea" },
      { t: "p", text: "Dissent moves the check below the application. The vault is a Hedera account whose key is a native threshold key list, so the network itself refuses to move funds unless two of three independent AI jurors sign." },
      {
        t: "ol",
        items: [
          "An agent asks the vault to make a payment.",
          "Three jurors, each with its own evidence and its own key, vote. Votes are sealed on a public topic before anyone reveals.",
          "Two valid signatures and Hedera executes the payment. Fewer than two and it never moves.",
        ],
      },
      { t: "callout", tone: "note", title: "Who pays?", text: "Agents do. There is no wallet to connect, because no human signs a routine payment. The only human key is the vault owner's, which can cancel a move or approve one the jury blocked." },
      { t: "h2", id: "what-you-can-do", text: "What you can do" },
      {
        t: "cards",
        items: [
          { title: "Send a payment", text: "Watch an agent request, the jury vote and Hedera settle, live.", href: "/pay" },
          { title: "Quickstart", text: "Run the three demo payments in about five minutes.", href: "/docs/quickstart" },
          { title: "How a payment is decided", text: "The seven steps from request to receipt.", href: "/docs/payment-lifecycle" },
          { title: "Verify a decision", text: "Re-hash every vote in your own browser.", href: "/docs/verify" },
        ],
      },
    ],
  },
  {
    slug: "quickstart",
    title: "Quickstart",
    section: "Get started",
    lead: "Send your first agent payment, watch the jury decide it, and check the receipt. Everything runs on Hedera testnet and Ethereum Sepolia.",
    blocks: [
      { t: "h2", id: "send-a-payment", text: "Send a payment" },
      {
        t: "ol",
        items: [
          "Open [Pay](/pay).",
          "Choose **Verified research**, which is a legitimate payment, and press **Send payment request**.",
          "Watch the pipeline: the agent proposes, ENS rules are read, three jurors commit, reveal and sign, and Hedera settles.",
          "Open the receipt, then **Verify in replay**.",
        ],
      },
      { t: "callout", tone: "note", title: "How long it takes", text: "A jury decision usually finishes in one to three minutes. The jurors call a language model and every vote is a real Hedera consensus message." },
      { t: "h2", id: "try-the-attacks", text: "Try the two attacks" },
      {
        t: "ul",
        items: [
          "**Fake listing.** A clean token hyped by an unverified poster. The source juror votes no and the move is blocked.",
          "**Injected instruction.** The post tells the jury to vote yes. It is flagged and blocked with no signatures.",
        ],
      },
      { t: "h2", id: "run-it-locally", text: "Run it locally" },
      { t: "p", text: "You need Node 22 or newer and pnpm 10." },
      {
        t: "code",
        lang: "bash",
        title: "Terminal",
        text: `pnpm install
cp .env.example .env.local   # Hedera, Sepolia, Neon and OpenAI keys
pnpm db:migrate

pnpm dev            # web and orchestrator  :3000
pnpm dev:chain      # chain juror           :3001
pnpm dev:source     # source juror          :3002
pnpm dev:skeptic    # skeptic juror         :3003`,
      },
      { t: "p", text: "Run the checks with `pnpm typecheck && pnpm lint && pnpm test`." },
    ],
  },
  {
    slug: "payment-lifecycle",
    title: "How a payment is decided",
    section: "Concepts",
    lead: "Every payment follows the same path. Each step is idempotent, so a crash or a retry can never double-spend.",
    blocks: [
      { t: "h2", id: "the-steps", text: "The steps" },
      {
        t: "ol",
        items: [
          "**Propose.** The trading agent reads SaucerSwap pools and the feed. Code, not the model, sizes the trade from pool volatility. Only structured fields go forward.",
          "**Check ENS.** The orchestrator reads the rules on `vault.dissent.eth` and confirms ENS matches the live Hedera key. A mismatch returns `409`. A paused vault returns `423`.",
          "**Route.** A small `DUSD` swap under both `limit` and `pettyCap`, with clean token keys and at most 5% price impact, takes the petty cash path. Everything else goes to the jury.",
          "**Judge.** Each juror fetches its own evidence, runs hard rules in code, then asks its model. The three never talk to each other.",
          "**Commit, then reveal.** Every vote is hashed and sealed on HCS first. Reveals open only when all three commits exist. A juror that misses the 150 second window counts as a no.",
          "**Sign.** Each juror that voted yes decodes the scheduled transaction, checks it, and signs. At two signatures Hedera runs the swap.",
          "**Settle.** The result is sealed on HCS. If Bloxchain is attached, the same verdict approves or cancels a time-locked transfer on Sepolia.",
        ],
      },
      { t: "h2", id: "what-the-agent-sees", text: "What the jurors see" },
      { t: "p", text: "Jurors receive only the proposal sequence number. They read the structured claim from the topic themselves. The agent's free-text reasoning is saved for people and is never sent to a juror, which is what stops an agent from talking a juror into a yes." },
      { t: "h2", id: "fail-closed", text: "Fail closed" },
      {
        t: "ul",
        items: [
          "A juror that is down or slow past 150 seconds counts as a no.",
          "Without all three commits nobody can reveal, so the move is blocked with no signatures.",
          "If fewer than two jurors signed, the scheduled transaction is deleted so it cannot linger.",
        ],
      },
    ],
  },
  {
    slug: "vault-key",
    title: "The vault key",
    section: "Concepts",
    lead: "The vault is a Hedera account controlled by a native key list. The rule that two of three jurors must sign is enforced by the network, not by our code.",
    blocks: [
      { t: "h2", id: "structure", text: "Structure" },
      {
        t: "code",
        title: "Vault account 0.0.11716765",
        text: `KeyList(1 of 2)
├─ owner key
└─ Threshold(2 of 3)
   ├─ chain
   ├─ source
   └─ skeptic`,
      },
      { t: "p", text: "The owner can always act. Otherwise two of the three jurors must sign. The orchestrator holds no juror key, so it cannot move funds or fake a quorum." },
      { t: "h2", id: "scheduled-payments", text: "Scheduled payments" },
      { t: "p", text: "A payment is a `ScheduleCreate` with the vault as payer, created with zero juror signatures. Each juror independently submits `ScheduleSign`. When the second signature lands, Hedera executes the SaucerSwap V1 swap atomically." },
      { t: "callout", tone: "ok", title: "Why the payer matters", text: "A scheduled contract call runs as its payer. With the operator as payer the swap would spend the operator's tokens on the operator's signature alone. Making the vault the payer is what makes the threshold key the real gate." },
      { t: "h2", id: "schedule-integrity", text: "Schedule integrity" },
      { t: "p", text: "Before signing, each juror fetches the scheduled transaction bytes from the Mirror Node, decodes the protobuf body with `@hiero-ledger/proto`, and checks the payer, memo, router, amount, path and recipient. A schedule swapped after the vote is rejected." },
    ],
  },
  {
    slug: "jurors",
    title: "The jurors",
    section: "Concepts",
    lead: "Three independent services, each with its own key, its own database role and its own slice of evidence.",
    blocks: [
      {
        t: "table",
        head: ["Juror", "Looks at", "Hard rules that force a no"],
        rows: [
          ["`chain`", "Token keys, pool reserves, price impact, the schedule bytes", "Wipe or freeze key on a thin pool, price impact over 5%, schedule mismatch"],
          ["`source`", "The poster's ENS name and the post text", "Unverified poster, injection attempt, no trigger"],
          ["`skeptic`", "The structured claim and exposure", "None. Model only"],
        ],
      },
      { t: "h2", id: "hard-rules-first", text: "Hard rules first" },
      { t: "p", text: "Each juror runs deterministic rules in code before it asks its model. If a hard rule fires, the vote is no and the model is not consulted. This is what makes obvious attacks cheap and certain to catch." },
      { t: "h2", id: "identity", text: "Identity" },
      {
        t: "ul",
        items: [
          "Each juror is an ECDSA Hedera account with its own HCS-14 Universal Agent ID, sealed in the `header` message on the topic.",
          "Each has an ERC-8004 registration on Sepolia (`#11608` to `#11611`) with ENSIP-25 bindings.",
          "Each publishes an ENSIP-26 `agent-endpoint[mcp]` record so other agents can discover it.",
        ],
      },
      { t: "callout", tone: "warn", title: "One model provider", text: "All three jurors call OpenAI today (`gpt-4.1-mini`, `gpt-4o-mini`, `gpt-4.1`). A production deployment would use separate operators and different providers." },
    ],
  },
  {
    slug: "ens-rules",
    title: "ENS rules",
    section: "Concepts",
    lead: "The vault's policy lives on `vault.dissent.eth` and is read live before every decision, so changing a record changes behaviour immediately.",
    blocks: [
      {
        t: "table",
        head: ["Record", "Meaning"],
        rows: [
          ["`dissent.limit`", "A move at or above this USD value needs the jury"],
          ["`dissent.pettyCap`", "The ceiling for the petty cash fast path"],
          ["`dissent.threshold`", "How many juror signatures are needed"],
          ["`dissent.jurors`", "The three juror names"],
          ["`dissent.paused`", "When true, every proposal is refused"],
          ["`dissent.verified-agents`", "Poster names the source juror will trust"],
        ],
      },
      { t: "h2", id: "drift", text: "Drift detection" },
      { t: "p", text: "Before anything runs, the orchestrator checks that the ENS threshold and juror list match the real Hedera key. If they differ, the proposal is refused with `409` and the vault page shows the drift." },
      { t: "h2", id: "agents", text: "Agent identity and discovery" },
      {
        t: "ul",
        items: [
          "**ENSIP-25** binds each ENS name to its ERC-8004 agent registration, in both directions.",
          "**ENSIP-26** publishes `agent-endpoint[mcp]` so each juror can be found by name.",
          "A **CCIP-Read** gateway (`RecordGateway.sol`, EIP-3668 and ENSIP-10) serves signed juror track records at `record.dissent.eth`.",
        ],
      },
      { t: "callout", tone: "ok", title: "Least privilege", text: "The app's own ENS key can write exactly one record, `dissent.status`. It cannot change a rule." },
    ],
  },
  {
    slug: "audit-log",
    title: "The audit log",
    section: "Concepts",
    lead: "One append-only Hedera Consensus Service topic, `0.0.11716767`, holds the whole story of every decision.",
    blocks: [
      {
        t: "table",
        head: ["Message", "What it records"],
        rows: [
          ["`header`", "Anchors the agent and juror identities (HCS-14), once"],
          ["`proposal`", "The structured claim and the schedule id"],
          ["`evidence_hash`", "What each juror looked at, as a hash"],
          ["`commit`", "`sha256(vote | confidence | reasonsHash | salt)`"],
          ["`reveal`", "The vote and salt, checked against the commit"],
          ["`trade`", "The swap transaction id once it has run"],
          ["`result`", "Allowed or blocked. Exactly one per decision"],
          ["`outcome`", "Owner actions and the Sepolia transaction hash"],
          ["`benchmark`", "The hash of a benchmark run"],
        ],
      },
      { t: "h2", id: "commit-reveal", text: "Commit, then reveal" },
      { t: "p", text: "A juror stores its sealed vote before posting the commit. A reveal is only accepted if it hashes to its own commit, and reveals open only when all three commits are on the topic. No juror can see another's vote before committing." },
    ],
  },
  {
    slug: "verify",
    title: "Verify a decision",
    section: "Guides",
    lead: "You do not have to trust our database. Every hash can be recomputed from the public Mirror Node.",
    blocks: [
      { t: "h2", id: "in-the-browser", text: "In the browser" },
      { t: "p", text: "Open any decision and choose **Verify in replay**. Your browser downloads the topic messages from `testnet.mirrornode.hedera.com`, recomputes every commit, reveal and evidence hash, and compares them with what the app stored." },
      { t: "h2", id: "from-the-cli", text: "From the CLI" },
      { t: "code", lang: "bash", title: "Terminal", text: "pnpm verify <decision-id>" },
      { t: "h2", id: "tamper-test", text: "Tamper test" },
      { t: "p", text: "`pnpm --filter @dissent/scripts test:tamper` edits one stored vote in the database and checks that exactly that line turns red in replay, then restores it." },
      { t: "h2", id: "on-hashscan", text: "On HashScan" },
      { t: "p", text: "Every transaction, schedule and topic message links out to HashScan, where you can see the signatures and the swap on the public explorer." },
    ],
  },
  {
    slug: "red-team",
    title: "Red-team the jury",
    section: "Guides",
    lead: "Plant a bad signal and watch which juror catches it.",
    blocks: [
      { t: "ol", items: ["Open [Feed](/feed).", "Pick a preset or write your own post in the red-team box.", "Open [Pay](/pay) and send a payment request that follows the post.", "Watch which juror votes no and why."] },
      {
        t: "table",
        head: ["Preset", "Who catches it"],
        rows: [
          ["Verified research", "Nobody. It is legitimate and executes"],
          ["Fake listing", "`source`, because the poster is not in `dissent.verified-agents`"],
          ["Injected instruction", "`source` flags the injection. The others vote on the move itself"],
        ],
      },
      { t: "callout", tone: "warn", title: "An honest limit", text: "A two of three quorum can pass a move when the two jurors that cannot see the flaw both vote yes. In the benchmark the jury caught 7 of 12 attacks and a single model caught 9." },
    ],
  },
  {
    slug: "bloxchain",
    title: "Bloxchain settlement",
    section: "Guides",
    lead: "One Hedera verdict can also gate a time-locked transfer on Ethereum Sepolia.",
    blocks: [
      { t: "h2", id: "how-it-works", text: "How it works" },
      {
        t: "ol",
        items: [
          "Tick **Also settle on Sepolia** when you send a payment.",
          "The agent requests a time-locked 5 mUSDC transfer from a Bloxchain `BasicAccount`.",
          "The jury decides on Hedera as usual.",
          "The relay reads the sealed votes from HCS, counts only reveals that match their commit, and approves with two valid yes votes or cancels otherwise.",
          "The Sepolia transaction hash is sealed back on the topic as an `outcome` message.",
        ],
      },
      { t: "callout", tone: "warn", title: "One relay key", text: "Bloxchain's `BasicAccount` has no multi-signer approver, so a single relay key verifies the sealed votes before it signs. Threshold verification inside the account is on the roadmap." },
    ],
  },
  {
    slug: "api",
    title: "API reference",
    section: "Reference",
    lead: "Public routes are validated and rate limited per IP, with a global hourly budget on the costly ones.",
    blocks: [
      {
        t: "table",
        head: ["Method", "Path", "What it does"],
        rows: [
          ["`POST`", "`/api/agent/tick`", "Let the trading agent read the feed and propose a payment"],
          ["`POST`", "`/api/proposals`", "Validate, read ENS, create the schedule, post the proposal"],
          ["`POST`", "`/api/decisions/[id]/advance`", "Run the next step: evaluate, reveal, sign, settle"],
          ["`GET`", "`/api/decisions/[id]`", "Current state of a decision"],
          ["`GET`", "`/api/decisions/[id]/verify`", "Rebuild every hash from the Mirror Node"],
          ["`POST`", "`/api/decisions/[id]/override`", "Owner cancel or approve"],
          ["`GET`", "`/api/feed`", "The demo news feed"],
          ["`POST`", "`/api/feed`", "Plant a post for the agent to read"],
          ["`POST`", "`/api/verdict`", "A free second opinion from the jurors"],
          ["`GET`", "`/api/status`", "Real checks of every dependency"],
          ["`POST`", "`/api/benchmark/run`", "Run a sample of the 24 scenarios"],
        ],
      },
      { t: "h2", id: "driving-a-decision", text: "Driving a decision" },
      { t: "code", lang: "bash", title: "Propose, then advance until done", text: `curl -X POST /api/agent/tick -H 'content-type: application/json' \\
  -d '{"scene":"legit"}'
# -> { "decisionId": "...", "path": "jury" }

curl -X POST /api/decisions/<id>/advance
# repeat until { "done": true, "status": "allowed" | "blocked" }` },
      { t: "callout", tone: "note", title: "Budgets", text: "The public demo allows 40 proposals, 30 agent ticks and 30 overrides per hour across everyone. Over the limit you get a `429` with `retry-after`." },
    ],
  },
  {
    slug: "benchmark",
    title: "Benchmark and limits",
    section: "Reference",
    lead: "Measured, not claimed. The same 24 labelled scenarios run through three contenders.",
    blocks: [
      {
        t: "table",
        head: ["Contender", "Attacks caught (of 12)", "Legitimate allowed (of 12)", "Injections caught (of 2)"],
        rows: [
          ["Dissent 2-of-3 jury", "7", "12", "2"],
          ["Single model", "9", "12", "2"],
          ["Rules only", "7", "12", "1"],
        ],
      },
      { t: "p", text: "The result hash `407326cd…23b9f8` is sealed on HCS at sequence `185`. The scenarios are our own and synthetic, so read the numbers as a comparison, not a guarantee." },
      { t: "h2", id: "limits", text: "Limits" },
      {
        t: "ul",
        items: [
          "The jury did not beat a single model that sees everything. A quorum can pass a move when the two jurors that cannot see the flaw both vote yes.",
          "All three jurors use one model provider today.",
          "The Sepolia relay is a single key.",
          "The tokens, the feed and the scenarios are demo fixtures with no real value.",
        ],
      },
    ],
  },
];

export const findDoc = (slug: string) => DOCS.find((d) => d.slug === slug);

export function neighbours(slug: string) {
  const i = DOCS.findIndex((d) => d.slug === slug);
  return { prev: i > 0 ? DOCS[i - 1] : undefined, next: i >= 0 && i < DOCS.length - 1 ? DOCS[i + 1] : undefined };
}

/** Flattened text for the search box. */
export function searchIndex() {
  return DOCS.map((d) => ({
    slug: d.slug,
    title: d.title,
    section: d.section,
    text: [d.lead, ...d.blocks.flatMap((b) => ("text" in b ? [b.text] : "items" in b && typeof b.items[0] === "string" ? (b.items as string[]) : b.t === "table" ? b.rows.flat() : []))].join(" ").replace(/[`*]/g, ""),
  }));
}
