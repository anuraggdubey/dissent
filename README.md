<div align="center">

<img src="apps/web/src/app/icon.svg" alt="Dissent" width="72" />

# Dissent

### No AI moves your money alone.

A jury of three independent AI agents sits between a trading agent and your DeFi vault.<br />
**Hedera** enforces the 2-of-3 threshold key, **HCS** seals every commit-reveal vote, **ENS** holds the rules,<br />
and **Bloxchain** settles the same verdict on Ethereum Sepolia.

<br />

[**Live app**](https://dissent-web.vercel.app) &nbsp;·&nbsp; [**Vault console**](https://dissent-web.vercel.app/vault/vault.dissent.eth) &nbsp;·&nbsp; [**Benchmark**](https://dissent-web.vercel.app/benchmark) &nbsp;·&nbsp; [**System status**](https://dissent-web.vercel.app/status) &nbsp;·&nbsp; [**Docs**](https://dissent-web.vercel.app/docs) &nbsp;·&nbsp; [**AI usage**](docs/AI_USAGE.md)

<br />

[![CI](https://github.com/anuraggdubey/dissent/actions/workflows/ci.yml/badge.svg)](https://github.com/anuraggdubey/dissent/actions/workflows/ci.yml)
![Hedera](https://img.shields.io/badge/Hedera-testnet-111111?style=flat-square&logo=hedera&logoColor=white)
![ENS](https://img.shields.io/badge/ENS-Sepolia%20ENSv2-3b5bff?style=flat-square)
![Bloxchain](https://img.shields.io/badge/Bloxchain-Sepolia%20relay-6d4aff?style=flat-square)
![Next.js](https://img.shields.io/badge/Next.js-16-111111?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Built at](https://img.shields.io/badge/ETHGlobal-Agentic%20Markets-16a34a?style=flat-square)

<br />

<img src="docs/screenshots/home.jpg" alt="Dissent landing page" width="880" />

</div>

<br />

## At a glance

|  |  |
|---|---|
| **The problem** | One prompt injection, one spoofed post, or one token with a wipe key can drain an autonomous agent's wallet. Guardrails inside the agent's own process fail with it. |
| **The fix** | Move the guardrail below the app. The vault key is a native Hedera `KeyList(1 of 2)[ owner, Threshold(2 of 3)[ chain, source, skeptic ] ]`. Two juror signatures move money. The orchestrator holds **zero** juror keys. |
| **The proof** | Every commit, reveal and trade is sealed on a Hedera Consensus Service topic. Any decision can be replayed and re-hashed **in your browser** straight from the Mirror Node. |
| **The result** | Live on Hedera testnet and Ethereum Sepolia: real SaucerSwap swaps, real `ScheduleSign` quorums, real ENS rules, real Sepolia settlement. The honest benchmark is below. |

<br />

## Tracks we built for

Dissent is one system that answers three ecosystems. Each row maps what the track asks for to what is shipped and where to verify it.

### Hedera: Agentic Markets

| What the track rewards | What Dissent ships | Verify |
|---|---|---|
| Agents that act on-chain with real autonomy and real safety | A trading agent built as a custom **Hedera Agent Kit** plugin (`get_market`, `get_feed`, `get_vault_balances`, `propose_move`) that sizes trades by pool volatility and submits structured claims only | [`apps/web/src/lib/server/agent`](apps/web/src/lib/server/agent) |
| Protocol-level enforcement, not app-level promises | Vault key is a native `KeyList(1 of 2)[ owner, Threshold(2 of 3) ]`. The swap is a `ScheduleCreate` with the vault as payer. Each juror independently submits `ScheduleSign`. | [Vault `0.0.11716765`](https://hashscan.io/testnet/account/0.0.11716765) |
| Verifiable audit trail | HCS commit-reveal: `sha256(vote \| confidence \| reasonsHash \| salt)` is committed before any reveal. Fail-closed 150 s window. | [Topic `0.0.11716767`](https://hashscan.io/testnet/topic/0.0.11716767) |
| Real DeFi, not mocks | Real **SaucerSwap V1** testnet swaps across `DUSD`/`DLEG`, `DUSD`/`DSCAM`, `DUSD`/`DHYPE`, executed atomically when 2 of 3 sign | [Router `0.0.19264`](https://hashscan.io/testnet/contract/0.0.19264) |
| Agent identity | **HCS-14** Universal Agent IDs for the trader and all three jurors, sealed as an immutable `header` message (seq `216`) | [Topic messages](https://hashscan.io/testnet/topic/0.0.11716767) |
| Trust-minimised verification | Browser-side replay recomputes every commit, reveal and evidence hash from `testnet.mirrornode.hedera.com`. Schedule bodies are decoded with `@hiero-ledger/proto` and checked by each juror before signing. | [`/replay`](https://dissent-web.vercel.app/vault/vault.dissent.eth) |

### ENS / ENSv2

| What the track rewards | What Dissent ships | Verify |
|---|---|---|
| ENS as real infrastructure, not a vanity name | **Live governance on `vault.dissent.eth`**: `dissent.limit`, `dissent.threshold`, `dissent.jurors`, `dissent.pettyCap`, `dissent.paused`, read live before every decision. Drift between ENS and the Hedera key returns `409`; `paused` returns `423`. | [Vault registry](https://sepolia.etherscan.io/address/0x7087cfE63B87f9cEcd75E5F0D28352342dc3C411) |
| Agent discovery and identity standards | **ENSIP-25** mutual bindings between ENS names and **ERC-8004** agent registrations (`#11608` to `#11611`). **ENSIP-26** `agent-endpoint[mcp]` records publish each juror's MCP service. | [ERC-8004 registry](https://sepolia.etherscan.io/address/0x8004A818BFB912233c491871b3d84c89A494BD9e) |
| Advanced resolution | `RecordGateway.sol`, an **EIP-3668 / ENSIP-10 CCIP-Read** offchain resolver serving signed juror track records at `record.dissent.eth` | [Gateway](https://sepolia.etherscan.io/address/0x91b4f14353eb0fc2c494a2799e82b61bf44022b5) |
| Least privilege | The app's `ENS_APP_KEY` can write exactly one record, `dissent.status`, enforced by an ENS role and tested (`test:access`) | [`scripts/`](scripts) |
| Names as a trust list | The source juror trusts a poster only if their ENS name is in the owner-curated `dissent.verified-agents` record | [Feed](https://dissent-web.vercel.app/feed) |

### Bloxchain

| What the track rewards | What Dissent ships | Verify |
|---|---|---|
| Governed, time-locked on-chain execution | A Bloxchain **`BasicAccount`** on Sepolia holds mock USDC. The agent requests a time-locked 5 mUSDC transfer when a decision opts in. | [Account](https://sepolia.etherscan.io/address/0xAdbC3a4A3CD29F987e966394048f50b3D1754a94) |
| Cross-chain governance | One Hedera jury verdict gates both venues. `settleBloxchain` reads the sealed votes from HCS, counts only reveals that match their commit, then has the relay **approve** (2 valid yes) or **cancel** the Sepolia request. | [`settleBloxchain`](apps/web/src/lib/server/orchestrator.ts) |
| Auditability across chains | The Sepolia tx hash is written back to HCS as an `outcome` message, so one topic records both chains | [Mock USDC](https://sepolia.etherscan.io/address/0x240b0316df57887dbbe58b586508b19e633a14aa) |
| Role separation | Owner, broadcaster, requester, approver and recovery are separate keys (`setup:bloxchain`, `test:bloxchain-jury` 11 of 11) | [`scripts/`](scripts) |

<br />

## See it

The real app, running on Hedera testnet and Ethereum Sepolia.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/pay.jpg" alt="Live payment pipeline" /><br /><sub><b>Live payment pipeline.</b> An agent requests a payment and every checkpoint lights up as it happens: ENS rules, three jurors, signatures, Hedera settlement and a receipt.</sub></td>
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

Every decision also has a <code>/replay</code> page that re-hashes each commit, reveal and evidence hash from the Mirror Node in your browser, with zero trust in the app database.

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
  participant B as Bloxchain (Sepolia)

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
  O->>B: approve or cancel time-locked mUSDC transfer
  B-->>H: Etherscan tx hash sealed as outcome
```

1. **Propose.** The agent reads SaucerSwap pools and the feed, and sizes the trade in code from pool volatility. Its free-text reasoning is saved for humans and **never sent to jurors**.
2. **Gate on ENS.** `vault.dissent.eth` must agree with the live Hedera key and must not be paused.
3. **Route.** A small `DUSD` swap under both `limit` and `pettyCap`, with clean token keys and at most 5% price impact, takes the petty-cash path. Everything else goes to the jury.
4. **Judge independently.** Each juror fetches its own evidence, runs deterministic hard rules first (wipe or freeze key plus thin pool, over 5% impact, schedule mismatch, unverified poster, injection), and only then asks its model.
5. **Seal, then reveal.** Votes are committed to HCS before anyone reveals. A juror that misses the 150 s window counts as `no`: the system fails closed.
6. **Sign and settle.** Each `yes` juror decodes the scheduled transaction body, checks payer, memo, router, amount, path and recipient, and signs. At 2 of 3, Hedera executes the swap. Bloxchain then follows the same verdict on Sepolia.

### Architecture

```mermaid
flowchart LR
  subgraph Sepolia["Ethereum Sepolia"]
    ENS["ENSv2 (dissent.eth)<br/>rules, keys, ENSIP-25/26"]
    GW["RecordGateway.sol<br/>CCIP-Read"]
    ERC["ERC-8004 registry<br/>agents #11608 to #11611"]
    BLOX["Bloxchain BasicAccount<br/>time-locked mUSDC"]
  end

  subgraph App["apps/web"]
    UI["UI + browser replay"]
    AGENT["Trading agent<br/>Hedera Agent Kit"]
    ORCH["Step machine<br/>holds 0 juror keys"]
    RELAY["Bloxchain jury relay"]
  end

  subgraph Jurors["3 independent services"]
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
  RELAY -->|sealed verdict| BLOX
  ENS --> GW
```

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

| Contender | Attacks caught (of 12) | Legitimate allowed (of 12) | Injections caught (of 2) |
|---|:---:|:---:|:---:|
| **Dissent 2-of-3 jury** | 7 | 12 | 2 |
| Single-model baseline | **9** | 12 | 2 |
| Rules-only baseline | 7 | 12 | 1 |

**The jury did not beat a single model that sees everything, and we are not claiming it did.** A 2-of-3 quorum lets a move through when the two jurors that cannot see the flaw both vote yes (for example a fake poster is visible only to `source`). What the jury does give you is something a single model cannot: no single compromised model or server can move funds, and every vote is independently auditable. Closing the evidence gap is the first item under [What's next](#whats-next).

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
<summary><b>Ethereum Sepolia</b></summary>

| Contract | Address | Explorer |
|---|---|---|
| ENS parent registry `dissent.eth` | `0xD830D39A33693809A84aea9a1BcC8c7C6c974cD5` | [Etherscan](https://sepolia.etherscan.io/address/0xD830D39A33693809A84aea9a1BcC8c7C6c974cD5) |
| ENS vault registry `vault.dissent.eth` | `0x7087cfE63B87f9cEcd75E5F0D28352342dc3C411` | [Etherscan](https://sepolia.etherscan.io/address/0x7087cfE63B87f9cEcd75E5F0D28352342dc3C411) |
| ENS jury registry `jury.dissent.eth` | `0x0B92e6e238133824Adc6a579E6Ff95ff38C65A38` | [Etherscan](https://sepolia.etherscan.io/address/0x0B92e6e238133824Adc6a579E6Ff95ff38C65A38) |
| ENS resolver | `0x273aeD08dea21F3b59CD017A678850618Ce7BaF3` | [Etherscan](https://sepolia.etherscan.io/address/0x273aeD08dea21F3b59CD017A678850618Ce7BaF3) |
| RecordGateway `record.dissent.eth` (CCIP-Read) | `0x91b4f14353eb0fc2c494a2799e82b61bf44022b5` | [Etherscan](https://sepolia.etherscan.io/address/0x91b4f14353eb0fc2c494a2799e82b61bf44022b5) |
| ERC-8004 identity registry (`#11608` to `#11611`) | `0x8004A818BFB912233c491871b3d84c89A494BD9e` | [Etherscan](https://sepolia.etherscan.io/address/0x8004A818BFB912233c491871b3d84c89A494BD9e) |
| Bloxchain `BasicAccount` | `0xAdbC3a4A3CD29F987e966394048f50b3D1754a94` | [Etherscan](https://sepolia.etherscan.io/address/0xAdbC3a4A3CD29F987e966394048f50b3D1754a94) |
| Bloxchain mock USDC (`mUSDC`) | `0x240b0316df57887dbbe58b586508b19e633a14aa` | [Etherscan](https://sepolia.etherscan.io/address/0x240b0316df57887dbbe58b586508b19e633a14aa) |
| Bloxchain mint transaction | `0xecfe8e41…22e0c1` | [Etherscan](https://sepolia.etherscan.io/tx/0xecfe8e41b39980337d71e3c18edd2798c60be7eafe7788cd91b892fa1622e0c1) |
| Bloxchain governed recipient | `0x1dCeFEdD9bf6eB98024C11E1CbCBd798d4170fca` | [Etherscan](https://sepolia.etherscan.io/address/0x1dCeFEdD9bf6eB98024C11E1CbCBd798d4170fca) |

</details>

**On-chain and verifiable:** the threshold vault, every `ScheduleCreate` and `ScheduleSign`, SaucerSwap swaps, all HCS commit, reveal, header and benchmark messages, ENS policy records, CCIP-Read proofs, ERC-8004 registrations and Bloxchain approvals.

**Demo scaffolding, labelled as such in the product:** `DUSD`, `DLEG`, `DSCAM`, `DHYPE` and `mUSDC` are valueless testnet tokens. The signal feed and the 24-scenario set are synthetic fixtures built to exercise each juror.

<br />

## Tech stack

| Layer | What |
|---|---|
| Web and orchestrator | Next.js 16, React 19, Tailwind CSS 4, Hedera Agent Kit, Vercel AI SDK |
| Jurors | Three standalone Next.js services (`juror-chain`, `juror-source`, `juror-skeptic`), each with its own key and its own database role |
| Hedera | `@hashgraph/sdk`, `@hiero-ledger/proto`, Mirror Node, HCS, Scheduled Transactions, SaucerSwap V1 |
| ENS and cross-chain | Solidity (`RecordGateway.sol`, Hardhat 3), `viem`, ENSv2, ENSIP-25/26, ERC-8004, `@bloxchain/sdk` |
| Data | Neon Postgres, Drizzle ORM |
| Hosting | Vercel, four independent projects (`web` plus three jurors) |
| Quality | GitHub Actions: typecheck, lint, tests, tracked-secret and demo-override guards, Gitleaks, CodeQL, dependency review |

## Run it locally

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

```bash
pnpm typecheck && pnpm lint && pnpm test
```

```
apps/web            UI, orchestrator step machine, trading agent, ENS gateway, browser replay
apps/juror-chain    token keys, pool reserves, price impact, protobuf decode
apps/juror-source   ENS verified-agent check, prompt-injection scan
apps/juror-skeptic  structured claim and exposure review
packages/shared     types, Zod schemas, Drizzle schema, Hedera / ENS / HCS / Bloxchain helpers
contracts/          Hardhat 3 project (RecordGateway.sol)
scripts/            chain setup, identities, seeding, live tests and verification
docs/               AI_USAGE.md, screenshots
```

<br />

## Scope and limits

- **Quorum tradeoff.** Each juror sees only its own slice of evidence, so an attack visible to one juror can still pass if the other two vote yes. See the benchmark.
- **One model provider.** All three jurors call OpenAI (`gpt-4.1-mini`, `gpt-4o-mini`, `gpt-4.1`). Independent operators and distinct providers are the production design.
- **Bloxchain relay.** `BasicAccount` has no multi-sig approver, so a single relay key verifies the sealed HCS reveals before approving or cancelling on Sepolia.
- **Demo override.** `OVERRIDE_DEMO` and `OWNER_DEMO_KEY` are never set on public deployments.

## What's next

- Heterogeneous jurors run by independent operators on different model providers.
- A required-source-juror key shape or veto hard rules, to close the quorum gap shown in the benchmark.
- Threshold or MPC verification inside the Sepolia account so the relay needs no single key.
- TWAP-backed price checks and multi-hop routing on deeper liquidity.
- Reputation from `RecordGateway.sol` feeding juror weights and slashing.

## Disclosure and team

AI assistance is documented in [`docs/AI_USAGE.md`](docs/AI_USAGE.md). Keys live only in `.env.local` and Vercel environment variables, never in git.

Built by **Anurag Dubey** for ETHGlobal Agentic Markets · [@anuraggdubeyy](https://x.com/anuraggdubeyy) · [github.com/anuraggdubey](https://github.com/anuraggdubey)

<div align="center">
<br />
<sub>No AI moves your money alone. · <a href="https://dissent-web.vercel.app">dissent-web.vercel.app</a></sub>
</div>
