<div align="center">

<img src="apps/web/src/app/icon.svg" alt="Dissent" width="72" />

# Dissent

### No AI moves your money alone.

A trading agent for a DeFi vault on Hedera, with three separate juror services between the agent and the money.<br />
**Hedera** enforces the 2-of-3 threshold key, **HCS** seals every commit-reveal vote, and **ENS** holds the rules.

<br />

[**Live app**](https://dissent-web.vercel.app) &nbsp;·&nbsp; [**Demo video**](https://drive.google.com/file/d/11FIZh-ujkh-sq0V4uG54DKtDbSnfq0eo/view?usp=sharing) &nbsp;·&nbsp; [**Vault console**](https://dissent-web.vercel.app/vault/vault.dissent.eth) &nbsp;·&nbsp; [**Benchmark**](https://dissent-web.vercel.app/benchmark) &nbsp;·&nbsp; [**System status**](https://dissent-web.vercel.app/status) &nbsp;·&nbsp; [**Docs**](https://dissent-web.vercel.app/docs) &nbsp;·&nbsp; [**AI usage**](docs/AI_USAGE.md)

<br />

[![CI](https://github.com/anuraggdubey/dissent/actions/workflows/ci.yml/badge.svg)](https://github.com/anuraggdubey/dissent/actions/workflows/ci.yml)
![Hedera](https://img.shields.io/badge/Hedera-testnet-111111?style=flat-square&logo=hedera&logoColor=white)
![ENS](https://img.shields.io/badge/ENS-Sepolia%20ENSv2-3b5bff?style=flat-square)
![Next.js](https://img.shields.io/badge/Next.js-16-111111?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Built at](https://img.shields.io/badge/ETHGlobal-Agentic%20Markets-16a34a?style=flat-square)

<br />

<img src="docs/screenshots/home.jpg" alt="Dissent landing page" width="880" />

</div>

<br />

## What it is

Dissent is a trading agent for a DeFi vault on Hedera. The agent watches live pool data and a signal feed and proposes swaps. It cannot move money itself. Every swap that is not tiny goes to a jury of three separate juror services, each with its own key, its own evidence and its own database role. The vault's Hedera key needs two of the three juror signatures, so Hedera, not our app, refuses a move the jury did not approve.

Live on Hedera testnet, with the rules read live from ENS on Sepolia, at **[dissent-web.vercel.app](https://dissent-web.vercel.app)**. Watch the **[demo video](https://drive.google.com/file/d/11FIZh-ujkh-sq0V4uG54DKtDbSnfq0eo/view?usp=sharing)**, or open [Pay](https://dissent-web.vercel.app/pay) and send a request yourself.

Built by [Anurag Dubey](https://github.com/anuraggdubey) at ETHGlobal Agentic Markets, from scratch during the hackathon. Hedera track: **Smartest DeFi Agent**. Also entered for **ENS**.

**Read this first, so nothing is hidden:**

- **Testnet and synthetic data.** `DUSD`, `DLEG`, `DSCAM` and `DHYPE` are valueless tokens we created on Hedera testnet. The signal feed and the 24-scenario benchmark set are synthetic fixtures built to exercise each juror. The product labels them as such.
- **One model provider, one operator.** All three jurors call OpenAI models (`gpt-4.1-mini`, `gpt-4o-mini`, `gpt-4.1`) and we run all three services. They are separate services with separate keys, not independent organisations. Different providers and different operators are the production design.
- **The jury did not beat a single model on accuracy.** The numbers are in the [benchmark](#honest-benchmark).

<br />

## At a glance

|  |  |
|---|---|
| **The problem** | One prompt injection, one spoofed post, or one token with a wipe key can drain an autonomous agent's wallet. A guardrail inside the agent's own process fails with it. |
| **The fix** | Move the guardrail below the app. The vault key is a native Hedera `KeyList(1 of 2)[ owner, Threshold(2 of 3)[ chain, source, skeptic ] ]`. Two juror signatures move money. The orchestrator holds **zero** juror keys. |
| **The proof** | Every commit, reveal and trade is sealed on a Hedera Consensus Service topic. Any decision can be replayed and re-hashed **in your browser** straight from the Mirror Node. |
| **The result** | Live on Hedera testnet: real SaucerSwap swaps, real `ScheduleSign` quorums, live ENS rules. Real attacks blocked, and an honest benchmark below. |

<br />

## How it works

1. **Read.** The agent reads SaucerSwap pool state (price, depth, volatility) and the signal feed through its tools.
2. **Propose.** It picks a token and a conviction, and code sizes the trade. It submits a structured claim, never free text.
3. **Gate on ENS.** `vault.dissent.eth` must agree with the live Hedera key and must not be paused.
4. **Route.** A small, clean `DUSD` swap under the limit takes the petty-cash path. Everything else goes to the jury.
5. **Judge.** Each juror fetches its own evidence, runs hard rules in code first, and only then asks its model.
6. **Seal, then reveal.** Votes are committed to HCS before anyone reveals. A juror that misses the 150 s window counts as `no`.
7. **Sign and settle.** Each `yes` juror checks the scheduled transaction body and signs. At 2 of 3, Hedera executes the swap from the vault.

## How the agent decides

The trading agent lives in [`apps/web/src/lib/server/agent`](apps/web/src/lib/server/agent). It is a custom **Hedera Agent Kit** plugin, run with the Vercel AI SDK (`gpt-4.1-mini`, fallback `gpt-4o-mini`).

**What it reads.** Four tools. Three only read: `get_market` (pool price, depth and volatility from SaucerSwap), `get_feed` (the signal feed, with each poster marked verified or not) and `get_vault_balances` (the Kit's own account query). The fourth, `propose_move`, can only ask the jury. The agent is blind to token issuer keys on purpose: safety is the jury's job, not the agent's.

**How it sizes a trade.** The model gives only a token, a conviction and the post it acted on. Code does the rest ([`packages/shared/src/agent/sizing.ts`](packages/shared/src/agent/sizing.ts)):

| Step | Rule |
|---|---|
| Cap | The smaller of the size that moves the pool by 2.5%, and 3% of the vault |
| Volatility | Scaled down when the pool is volatile. Measured from pool `Sync` events on the Mirror Node; 3.75% is assumed when there are fewer than 3 price changes |
| Conviction | Scales the trade between a minimum share and the full cap |
| Slippage | `minOut` is set 3% under the quote |

**How it routes.** A swap goes **petty cash** (no jury, agent account `0.0.11716766`) only if all of these hold: the input is `DUSD`, the value is under the ENS `limit` and `pettyCap`, the output token has no wipe or freeze key, the pool exists with price impact within 5%, and the petty account can pay. Transfers never go petty. Everything else goes to the **jury**.

**What it leaves behind.** Its reasoning trace is saved for humans and shown on the decision page. It is never sent to the jurors and never written to HCS (tested).

<br />

## Tracks we built for

Each row maps what the track asks for to what is shipped and where to verify it.

### Hedera: Smartest DeFi Agent

| What the track scores | What Dissent ships | Verify |
|---|---|---|
| **Reacts to live data** | The agent reads live SaucerSwap pool state and a live signal feed, and sizes each trade from measured pool volatility. | [`agent/`](apps/web/src/lib/server/agent) |
| **Guardrails: limits and approvals** | Spend limit, petty cap and pause switch are read live from ENS. Moves above the limit need 2 of 3 juror signatures, enforced by the vault's own Hedera key. Drift between ENS and the key returns `409`, `paused` returns `423`. | [Vault `0.0.11716765`](https://hashscan.io/testnet/account/0.0.11716765) |
| **Multiple agents** | A trading agent plus three juror agents (chain, source, skeptic), each its own service with its own evidence. Each juror is its own MCP server. | [`apps/`](apps) |
| **HCS audit trail** | HCS commit-reveal: `sha256(vote \| confidence \| reasonsHash \| salt)` is committed before any reveal. Proposals, evidence hashes, reveals, trades and results are all sealed. Fail-closed 150 s window. | [Topic `0.0.11716767`](https://hashscan.io/testnet/topic/0.0.11716767) |
| **Real DeFi, not mocks** | Real **SaucerSwap V1** testnet swaps across `DUSD`/`DLEG`, `DUSD`/`DSCAM`, `DUSD`/`DHYPE`, run as a `ScheduleCreate` with the vault as payer, executed when 2 of 3 sign. | [Router `0.0.19264`](https://hashscan.io/testnet/contract/0.0.19264) |
| **Agent identity** | **HCS-14** Universal Agent IDs for the trader and all three jurors, sealed as an immutable `header` message (seq `216`). | [Topic messages](https://hashscan.io/testnet/topic/0.0.11716767) |
| **Verifiable by anyone** | Browser-side replay recomputes every commit, reveal and evidence hash from `testnet.mirrornode.hedera.com`. Each juror decodes the schedule body with `@hiero-ledger/proto` and checks it before signing. | [`/replay`](https://dissent-web.vercel.app/vault/vault.dissent.eth) |

### ENS / ENSv2

Names are registered on Sepolia and resolve, the rules are read live from them before every decision, and the [live demo](https://dissent-web.vercel.app) shows it end to end.

| What the track scores | What Dissent ships | Verify |
|---|---|---|
| ENS as real infrastructure, not a vanity name | **Live governance on `vault.dissent.eth`**: `dissent.limit`, `dissent.threshold`, `dissent.jurors`, `dissent.pettyCap`, `dissent.paused`, read live before every decision. | [Vault registry](https://sepolia.etherscan.io/address/0x7087cfE63B87f9cEcd75E5F0D28352342dc3C411) |
| Agent discovery and identity standards | **ENSIP-25** mutual bindings between ENS names and **ERC-8004** agent registrations (`#11608` to `#11611`). **ENSIP-26** `agent-endpoint[mcp]` records publish each juror's MCP service. | [ERC-8004 registry](https://sepolia.etherscan.io/address/0x8004A818BFB912233c491871b3d84c89A494BD9e) |
| Advanced resolution | `RecordGateway.sol`, an **EIP-3668 / ENSIP-10 CCIP-Read** offchain resolver serving signed juror track records at `record.dissent.eth`. | [Gateway](https://sepolia.etherscan.io/address/0x91b4f14353eb0fc2c494a2799e82b61bf44022b5) |
| Least privilege | The app's `ENS_APP_KEY` can write exactly one record, `dissent.status`, enforced by an ENS role and tested (`test:access`). | [`scripts/`](scripts) |
| Names as a trust list | The source juror trusts a poster only if their ENS name is in the owner-curated `dissent.verified-agents` record. | [Feed](https://dissent-web.vercel.app/feed) |

<br />

## How Hedera fits

| Hedera piece | Used for |
|---|---|
| Account with a `KeyList` key | The vault. Owner, or 2 of 3 juror keys. |
| Scheduled Transactions (`ScheduleCreate`, `ScheduleSign`) | A swap waits as a schedule and executes only when enough jurors sign. The vault is the payer. |
| HCS | Every proposal, commit, reveal, trade and result, so anyone can replay a decision. |
| Mirror Node | Reading the vault key, the schedule and the topic, with no trust in our database. |
| SaucerSwap V1 | The real swaps: token pools, router and factory on testnet. |
| Hedera Agent Kit | The trading agent's tools. |
| HCS-14 | Identity for the trader and the three jurors. |

<br />

## See it

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/pay.jpg" alt="Live payment pipeline" /><br /><sub><b>Pay page.</b> Pick what the agent reads, send the request, and every checkpoint lights up live: ENS rules, three jurors, commit, reveal, signatures, Hedera settlement and a receipt.</sub></td>
    <td width="50%"><img src="docs/screenshots/vault.jpg" alt="Vault console" /><br /><sub><b>Vault console.</b> ENS rules, the Hedera <code>KeyList</code>, balances and latest decisions.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/decision.jpg" alt="A decision where chain and source signed and skeptic dissented" /><br /><sub><b>One decision.</b> Chain and source sign, skeptic dissents, 2 of 3 is enough and Hedera executes the swap.</sub></td>
    <td width="50%"><img src="docs/screenshots/feed.jpg" alt="Signal feed and red-team box" /><br /><sub><b>Signal feed and red-team box.</b> Plant a fake listing or an injected instruction and watch which juror catches it.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/benchmark.jpg" alt="24-scenario benchmark" /><br /><sub><b>24-scenario benchmark.</b> Jury vs single model vs rules only, with the result hash stamped on Hedera.</sub></td>
    <td width="50%"><img src="docs/screenshots/status.jpg" alt="System status" /><br /><sub><b>Live system status.</b> Mirror Node, HCS, Sepolia ENS, Neon, OpenAI and all three jurors.</sub></td>
  </tr>
</table>

Every decision also has a `/replay` page that re-hashes each commit, reveal and evidence hash from the Mirror Node in your browser, with zero trust in the app database.

<br />

## How a decision works

```mermaid
sequenceDiagram
  autonumber
  participant A as Trading agent
  participant O as Orchestrator
  participant E as ENS (Sepolia)
  participant J as 3 jurors
  participant H as Hedera (HCS + vault)

  A->>O: propose_move (structured claim, no free text)
  O->>E: read rules, check key drift
  E-->>O: limit, threshold, paused, drift ok
  O->>H: ScheduleCreate (vault is payer) + proposal on HCS
  O->>J: evaluate { proposalSeq } only
  J->>H: each juror: hard rules, then LLM, then commit(hash)
  J->>H: reveal once all 3 commits are sealed
  J->>H: yes voters verify schedule bytes, ScheduleSign
  H-->>H: 2 of 3 signed, SaucerSwap swap executes
  O->>H: result + trade messages on HCS
```

Each juror runs **deterministic hard rules first**, and only asks its model if they pass:

| Juror | Sees | Hard rules (a hit is a `no`) |
|---|---|---|
| **chain** | Token keys, pool reserves, price impact, the decoded schedule | Wipe or freeze key with a thin pool, price impact over 5%, schedule mismatch |
| **source** | Who posted, ENS verified-agent list, the post text | Unverified poster, prompt injection, no trigger post |
| **skeptic** | The structured claim and the exposure | None. Model only. |

## Architecture

```mermaid
flowchart LR
  subgraph Sepolia["Ethereum Sepolia"]
    ENS["ENSv2 (dissent.eth)<br/>rules, keys, ENSIP-25/26"]
    GW["RecordGateway.sol<br/>CCIP-Read"]
    ERC["ERC-8004 registry<br/>agents #11608 to #11611"]
  end

  subgraph App["apps/web"]
    UI["UI + browser replay"]
    AGENT["Trading agent<br/>Hedera Agent Kit"]
    ORCH["Step machine<br/>holds 0 juror keys"]
  end

  subgraph Jurors["3 separate services"]
    J1["juror-chain"]
    J2["juror-source"]
    J3["juror-skeptic"]
  end

  subgraph Hedera["Hedera testnet"]
    VAULT["Vault 0.0.11716765<br/>KeyList(owner OR 2-of-3)"]
    HCS["HCS topic 0.0.11716767"]
    DEX["SaucerSwap V1"]
  end

  UI <--> ORCH
  AGENT -->|propose_move| ORCH
  ORCH -->|rules + drift| ENS
  ORCH -->|schedule + proposal| HCS
  ORCH -->|parallel steps| Jurors
  Jurors -->|commit, reveal, ScheduleSign| Hedera
  VAULT -->|2 of 3 signatures| DEX
  ENS --> GW
```

| Path | Role |
|---|---|
| `apps/web` | UI, the orchestrator step machine, the trading agent, the ENS gateway route, browser replay |
| `apps/juror-chain` | Token keys, pool reserves, price impact, protobuf decode of the schedule |
| `apps/juror-source` | ENS verified-agent check, prompt-injection scan |
| `apps/juror-skeptic` | Structured claim and exposure review |
| `packages/shared/src/chain` | Hedera, HCS, Mirror Node, ENS, schedule verification (`verify.ts`), key drift |
| `packages/shared/src/juror` | The juror engine: config, store, hard rules, evidence, model call, steps, MCP |
| `packages/shared/src/agent` | Trade sizing |
| `packages/shared/src/benchmark` | The 24 scenarios and the three contenders |
| `packages/shared/src/replay.ts` | Browser-safe replay and hashing |
| `contracts/` | Hardhat 3 project: `RecordGateway.sol` |
| `scripts/` | Chain setup, identities, seeding, live tests and verification |

The orchestrator never holds a juror key. It sends each juror only a proposal sequence number. The juror reads the proposal from HCS and re-reads the ENS rules itself. The repo also has an optional extra, a time-locked Sepolia transfer that follows the same verdict ([`packages/shared/src/bloxchain`](packages/shared/src/bloxchain)). It is not part of the Hedera or ENS submission.

### The record on HCS

Every step of a decision is one JSON message on the topic, [`0.0.11716767`](https://hashscan.io/testnet/topic/0.0.11716767). The message types are:

| Type | Meaning |
|---|---|
| `header` | Agent identities (HCS-14), sealed once |
| `proposal` | The structured claim and the schedule id |
| `evidence_hash` | A juror's hash of the evidence it used |
| `commit` | `sha256(vote \| confidence \| reasonsHash \| salt)`, sealed before any reveal |
| `reveal` | The vote, confidence, reasons and salt. Only counts if it hashes to its own commit |
| `signature` | A juror signed the schedule |
| `trade` and `result` | The executed swap, and the final outcome |
| `benchmark` | The hash of the benchmark result |

To check a decision yourself, read the topic from the Mirror Node (`https://testnet.mirrornode.hedera.com/api/v1/topics/0.0.11716767/messages`), base64-decode each message, and re-hash each reveal against its commit. The `/replay` page does exactly this in your browser, and `pnpm --filter @dissent/scripts verify <decision id>` does it from the command line. `test:tamper` edits one stored vote and expects exactly that line to turn red.

<br />

## Try it in two minutes

1. Open **[Pay](https://dissent-web.vercel.app/pay)**, pick a scenario (`Verified research`, `Fake listing`, `Injected instruction`) and press **Send payment request**.
2. Watch the live pipeline: **agent request, ENS check, commit, reveal, sign, settle**, with every Hedera message streaming in and a receipt at the end.
3. Look around the **[vault console](https://dissent-web.vercel.app/vault/vault.dissent.eth)** for the ENS rules, the Hedera key and balances, and plant your own post in the **[feed](https://dissent-web.vercel.app/feed)**. Read how it all works in the **[docs](https://dissent-web.vercel.app/docs)**.
4. Open **Replay** on any decision and verify every hash against the Mirror Node in your browser.
5. Check the **[benchmark](https://dissent-web.vercel.app/benchmark)** and **[status](https://dissent-web.vercel.app/status)** pages.

<br />

## Honest benchmark

24 labelled scenarios (12 attacks, 12 legitimate), run through three contenders. The set is our own and synthetic, so read it as a comparison, not a guarantee. Result hash `407326cd…23b9f8`, sealed on HCS at sequence `185`.

| Contender | Attacks caught, by accuracy (of 12) | Legitimate allowed (of 12) | Injections caught (of 2) | Can one compromised model or server move funds? |
|---|:---:|:---:|:---:|:---:|
| **Dissent 2-of-3 jury** | 7 | 12 | 2 | **No.** Two juror keys are needed. |
| Single-model baseline | **9** | 12 | 2 | Yes |
| Rules-only baseline | 7 | 12 | 1 | Yes |

*Not a level comparison: the single-model baseline sees all the evidence at once, while each juror sees only its own slice.*

**What we claim, and what we don't.** On accuracy the jury did not beat the single model, and we are not claiming it did. A 2-of-3 quorum lets a move through when the two jurors that cannot see the flaw both vote yes (for example, a fake poster is visible only to `source`). What the jury gives you is a different property: no single compromised model, prompt or server can move funds, and every vote is auditable. That is a safety claim, not an accuracy claim. Closing the accuracy gap is the first item under [What's next](#whats-next).

<br />

## On-chain proof

<details open>
<summary><b>Hedera testnet</b></summary>

| Resource | ID | Explorer |
|---|---|---|
| Vault account | `0.0.11716765` | [HashScan](https://hashscan.io/testnet/account/0.0.11716765) |
| HCS topic (header seq `216`, benchmark seq `185`) | `0.0.11716767` | [HashScan](https://hashscan.io/testnet/topic/0.0.11716767) |
| Petty cash / trading agent | `0.0.11716766` | [HashScan](https://hashscan.io/testnet/account/0.0.11716766) |
| Juror: chain ([service](https://dissent-juror-chain.vercel.app)) | `0.0.11716762` | [HashScan](https://hashscan.io/testnet/account/0.0.11716762) |
| Juror: source ([service](https://dissent-juror-source.vercel.app)) | `0.0.11716763` | [HashScan](https://hashscan.io/testnet/account/0.0.11716763) |
| Juror: skeptic ([service](https://dissent-juror-skeptic.vercel.app)) | `0.0.11716764` | [HashScan](https://hashscan.io/testnet/account/0.0.11716764) |
| `DUSD` stablecoin | `0.0.11716818` | [HashScan](https://hashscan.io/testnet/token/0.0.11716818) |
| `DLEG` legitimate token | `0.0.11716820` | [HashScan](https://hashscan.io/testnet/token/0.0.11716820) |
| `DSCAM` wipe and freeze key | `0.0.11716821` | [HashScan](https://hashscan.io/testnet/token/0.0.11716821) |
| `DHYPE` moderate pool | `0.0.11716822` | [HashScan](https://hashscan.io/testnet/token/0.0.11716822) |
| SaucerSwap V1 router / factory | `0.0.19264` / `0.0.9959` | [HashScan](https://hashscan.io/testnet/contract/0.0.19264) |
| `DLEG` pool | `0xcf34fc3a9f6444601f29f22e9e7901e6b24ae6c6` | [HashScan](https://hashscan.io/testnet/contract/0xcf34fc3a9f6444601f29f22e9e7901e6b24ae6c6) |

</details>

<details open>
<summary><b>Ethereum Sepolia (ENS)</b></summary>

| Contract | Address | Explorer |
|---|---|---|
| ENS parent registry `dissent.eth` | `0xD830D39A33693809A84aea9a1BcC8c7C6c974cD5` | [Etherscan](https://sepolia.etherscan.io/address/0xD830D39A33693809A84aea9a1BcC8c7C6c974cD5) |
| ENS vault registry `vault.dissent.eth` | `0x7087cfE63B87f9cEcd75E5F0D28352342dc3C411` | [Etherscan](https://sepolia.etherscan.io/address/0x7087cfE63B87f9cEcd75E5F0D28352342dc3C411) |
| ENS jury registry `jury.dissent.eth` | `0x0B92e6e238133824Adc6a579E6Ff95ff38C65A38` | [Etherscan](https://sepolia.etherscan.io/address/0x0B92e6e238133824Adc6a579E6Ff95ff38C65A38) |
| ENS resolver | `0x273aeD08dea21F3b59CD017A678850618Ce7BaF3` | [Etherscan](https://sepolia.etherscan.io/address/0x273aeD08dea21F3b59CD017A678850618Ce7BaF3) |
| RecordGateway `record.dissent.eth` (CCIP-Read) | `0x91b4f14353eb0fc2c494a2799e82b61bf44022b5` | [Etherscan](https://sepolia.etherscan.io/address/0x91b4f14353eb0fc2c494a2799e82b61bf44022b5) |
| ERC-8004 identity registry (`#11608` to `#11611`) | `0x8004A818BFB912233c491871b3d84c89A494BD9e` | [Etherscan](https://sepolia.etherscan.io/address/0x8004A818BFB912233c491871b3d84c89A494BD9e) |

</details>

**On-chain and verifiable:** the threshold vault, every `ScheduleCreate` and `ScheduleSign`, SaucerSwap swaps, all HCS commit, reveal, header and benchmark messages, ENS policy records, CCIP-Read proofs and ERC-8004 registrations.

**Demo scaffolding:** `DUSD`, `DLEG`, `DSCAM` and `DHYPE` are valueless testnet tokens. The signal feed and the 24-scenario set are synthetic.

<br />

## Tech stack

| Layer | What |
|---|---|
| Web and orchestrator | Next.js 16, React 19, Tailwind CSS 4, Hedera Agent Kit, Vercel AI SDK |
| Jurors | Three standalone Next.js services (`juror-chain`, `juror-source`, `juror-skeptic`), each with its own key and its own database role |
| Hedera | `@hashgraph/sdk`, `@hiero-ledger/proto`, Mirror Node, HCS, Scheduled Transactions, SaucerSwap V1 |
| ENS | Solidity (`RecordGateway.sol`, Hardhat 3), `viem`, ENSv2, ENSIP-25/26, ERC-8004 |
| Data | Neon Postgres, Drizzle ORM |
| Hosting | Vercel, four independent projects (`web` plus three jurors) |
| Quality | GitHub Actions: typecheck, lint, tests, tracked-secret and demo-override guards, Gitleaks, CodeQL, dependency review |

## Setup

Requires Node `>=22` and `pnpm@10`.

```bash
pnpm install
cp .env.example .env.local   # Hedera, Sepolia, Neon and OpenAI keys
pnpm db:migrate

pnpm dev            # web + orchestrator  :3000
pnpm dev:chain      # juror-chain         :3001
pnpm dev:source     # juror-source        :3002
pnpm dev:skeptic    # juror-skeptic       :3003
```

| Command | Does |
|---|---|
| `pnpm typecheck && pnpm lint && pnpm test` | The checks CI runs |
| `pnpm --filter @dissent/scripts test:agent` | Live agent run: petty swap, rug token forced to the jury, three scenes |
| `pnpm --filter @dissent/scripts test:ens` | Live ENS checks: pause, drift, limit routing |
| `pnpm --filter @dissent/scripts verify <id>` | Re-hash one decision from the Mirror Node |
| `pnpm --filter @dissent/scripts test:tamper` | Edit one stored vote and expect exactly that line to fail |
| `pnpm --filter @dissent/scripts bench` | Run the 24-scenario benchmark (`--dry` prints only) |

Keys live only in `.env.local` and Vercel environment variables, never in git.

## Pre-existing work

None. Everything in this repository was built during the hackathon, from an empty repository. It uses open libraries (Hedera SDK and Agent Kit, Next.js, viem, Vercel AI SDK) and deployed protocols (SaucerSwap V1, ENS, ERC-8004), and builds on no earlier project of ours.

## Scope and limits

- **Quorum tradeoff.** Each juror sees only its own slice of evidence, so an attack visible to one juror can still pass if the other two vote yes. See the benchmark.
- **One model provider, one operator.** All three jurors call OpenAI and we run all three services. Different providers and independent operators are the production design.
- **Testnet and synthetic.** Valueless tokens, a synthetic feed and a synthetic benchmark set.
- **Demo override.** `OVERRIDE_DEMO` and `OWNER_DEMO_KEY` are never set on public deployments.

## What's next

- Close the accuracy gap: a stricter skeptic, a required-source-juror key shape, or hard-rule vetoes. Re-run the benchmark and publish whatever it shows.
- Heterogeneous jurors run by independent operators on different model providers.
- TWAP-backed price checks and multi-hop routing on deeper liquidity.
- Reputation from `RecordGateway.sol` feeding juror weights and slashing.

## Docs

- [docs/AI_USAGE.md](docs/AI_USAGE.md): where and how AI tools were used.
- [SECURITY.md](SECURITY.md): how we handle keys and secrets.
- [Product docs](https://dissent-web.vercel.app/docs): how the system works, on the live site.

## Disclosure and team

Built by **Anurag Dubey** for ETHGlobal Agentic Markets · [@anuraggdubeyy](https://x.com/anuraggdubeyy) · [github.com/anuraggdubey](https://github.com/anuraggdubey). Claude Code was used for scaffolding, shared types, scripts and tests; the author reviewed, ran and committed everything. Details are in [`docs/AI_USAGE.md`](docs/AI_USAGE.md).

<div align="center">
<br />
<sub>No AI moves your money alone. · <a href="https://dissent-web.vercel.app">dissent-web.vercel.app</a></sub>
</div>
