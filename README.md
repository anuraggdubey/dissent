<div align="center">
  <img src="apps/web/src/app/icon.svg" alt="Dissent" width="96" />
  <h1>Dissent</h1>
  <p><b>No AI moves your money alone.</b></p>
  <p>A jury of three independent AI agents sits between a trading agent and your DeFi vault.<br/>Hedera enforces the 2-of-3 threshold key, HCS seals every commit-reveal vote, and ENS holds the rules.<br/>No single model holds the keys.</p>
  <p>
    <a href="https://dissent-web.vercel.app"><b>Live app</b></a> ·
    <a href="https://dissent-web.vercel.app/vault/vault.dissent.eth">Live vault</a> ·
    <a href="https://dissent-web.vercel.app/feed">Signal feed</a> ·
    <a href="https://dissent-web.vercel.app/benchmark">Benchmark</a> ·
    <a href="https://dissent-web.vercel.app/status">System status</a> ·
    <a href="https://hashscan.io/testnet/topic/0.0.11716767">HCS topic</a>
  </p>
  <p>Built at <b>ETHGlobal Agentic Markets</b> · Runs on Hedera testnet &amp; Ethereum Sepolia</p>
  <p>
    <a href="https://github.com/anuraggdubey/dissent/actions/workflows/ci.yml"><img src="https://github.com/anuraggdubey/dissent/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <img src="https://img.shields.io/badge/Hedera-testnet-00ec97" alt="Hedera testnet" />
    <img src="https://img.shields.io/badge/Ethereum-Sepolia%20ENS-627eea" alt="Ethereum Sepolia ENS" />
    <img src="https://img.shields.io/badge/Next.js-16-black" alt="Next.js 16" />
  </p>
  <img src="docs/screenshots/home.jpg" alt="Dissent landing page running on Hedera testnet" width="860" />
</div>

---

## The gap in autonomous DeFi

Giving an autonomous trading agent direct custody of a wallet means one prompt injection, one spoofed news post, or one malicious token with a wipe key can drain the treasury.

Most agent guardrails live inside the same prompt or application process as the trader itself. If the model is tricked, or the app server is compromised, nothing at the protocol layer stops the transaction.

Dissent splits the job in two:

- **Three jurors verify.** `chain`, `source`, and `skeptic` run as separate services, fetch their own evidence, and never see the trading agent's free-text reasoning.
- **Hedera enforces.** The vault's key is a native `KeyList` requiring 2 of 3 juror signatures (`ScheduleSign`), so the orchestrator cannot move funds or fake a quorum.

Every vote is checkable. Commits and reveals are sealed on Hedera Consensus Service (HCS), rules live on Ethereum Sepolia in ENSv2, and anyone can replay the hashes straight from the Hedera Mirror Node in their browser.

| | Single-model agent | Rules-only guard | **Dissent** |
|---|---|---|---|
| Who holds vault keys | One wallet or app server | One wallet or app server | Hedera `KeyList(1 of 2)[ owner, Threshold(2 of 3) ]` |
| Who checks the trade | Same model that proposed it | Static allowlists &amp; thresholds | 3 independent jurors (`chain`, `source`, `skeptic`) |
| Prompt-injection guard | Prompt instructions | None on semantic claims | Stripped reasoning + deterministic hard rules + LLM |
| Auditability | App logs | App logs | Commit-reveal on HCS + browser-side Mirror Node replay |
| Cross-chain governance | Rare | Rare | Bloxchain `BasicAccount` on Sepolia gated by HCS verdict |

A design comparison of approaches, not a claim about any named product.

## See it

The real app, running on Hedera testnet and Ethereum Sepolia.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/vault.jpg" alt="Live vault console for vault.dissent.eth" /><br /><sub><b>Live vault console.</b> ENS rules, Hedera <code>KeyList</code> structure, token balances, and latest decisions.</sub></td>
    <td width="50%"><img src="docs/screenshots/feed.jpg" alt="Signal feed with red-team injection presets" /><br /><sub><b>Signal feed &amp; red-team box.</b> Plant a fake listing or prompt injection and watch which juror catches it.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/benchmark.jpg" alt="24-scenario benchmark comparing jury, single model, and rules only" /><br /><sub><b>24-scenario benchmark.</b> Dissent 2-of-3 jury vs. single model vs. rules-only, stamped on HCS.</sub></td>
    <td width="50%"><img src="docs/screenshots/status.jpg" alt="System status page showing 8 of 8 checks operational" /><br /><sub><b>Live system status.</b> Real-time health of Hedera Mirror Node, HCS, Sepolia ENS, Neon DB, and all 3 jurors.</sub></td>
  </tr>
</table>

## What it does

- **Propose a trade.** The trading agent (Hedera Agent Kit) reads SaucerSwap V1 pools and the signal feed, sizes a trade by pool volatility, and submits a structured claim. Its free-text reasoning is saved for humans only and never sent to jurors.
- **Check ENS rules &amp; drift.** Before anything runs, the orchestrator resolves `vault.dissent.eth` on Sepolia (`dissent.limit`, `dissent.threshold`, `dissent.jurors`, `dissent.pettyCap`, `dissent.paused`) and verifies that ENS matches the live Hedera vault key. Drift (`409`) or pause (`423`) halts execution.
- **Petty-cash fast path.** Small `DUSD` swaps under both `limit` and `pettyCap` with clean token keys and ≤5% price impact route through the petty-cash executor (`0.0.11716766`); everything else goes to the 3-juror jury.
- **Commit-reveal on HCS.** Each juror evaluates the proposal independently, runs deterministic hard rules first, calls its LLM if hard rules pass, and seals `sha256(vote | confidence | reasonsHash | salt)` on HCS before revealing.
- **Sign the scheduled transaction.** Each `yes` juror fetches the scheduled transaction bytes from the Mirror Node, decodes the protobuf body (`@hiero-ledger/proto`), verifies payer, memo, router, amount, path, and recipient, and submits `ScheduleSign`. When 2 of 3 sign, Hedera executes the SaucerSwap V1 swap atomically.
- **Settle cross-chain on Sepolia.** When Bloxchain is attached, `settleBloxchain` verifies the sealed HCS reveals and approves or cancels a time-locked mock USDC transfer on a Sepolia `BasicAccount`.
- **Replay in your browser.** Any decision's `/replay/[id]` page recomputes every commit, reveal, and evidence hash directly from `testnet.mirrornode.hedera.com` with zero trust in the app database.

## How each requirement is met

| Ecosystem | What Dissent does |
|---|---|
| **Hedera (Agentic Markets)** | Protocol-enforced `KeyList(1 of 2)[ owner, Threshold(2 of 3) ]` vault (`0.0.11716765`), `ScheduleCreate` + independent juror `ScheduleSign`, HCS commit-reveal audit log (`0.0.11716767`), custom Hedera Agent Kit plugin, real SaucerSwap V1 testnet swaps (`DUSD`/`DLEG`, `DUSD`/`DSCAM`, `DUSD`/`DHYPE`), HCS-14 canonical UAIDs, and browser-side Mirror Node replay. |
| **ENS / ENSv2 (Sepolia)** | Live governance policy on `vault.dissent.eth`, ENSIP-25 mutual agent-registration bindings with Sepolia ERC-8004 (`#11608`–`#11611`), ENSIP-26 `agent-endpoint[mcp]` discovery for juror services, `RecordGateway.sol` CCIP-Read (`EIP-3668` / `ENSIP-10`) offchain resolver for signed juror track records, and a least-privilege `ENS_APP_KEY` restricted to `dissent.status`. |
| **Bloxchain (ParticleCS)** | Cross-chain jury relay on Sepolia `BasicAccount` (`0xAdbC…a94`) holding mock USDC (`0x240b…14aa`). Time-locked transfers are approved or cancelled on Sepolia only after verifying the sealed HCS reveals on Hedera, recording the Etherscan tx hash in the HCS `outcome` message. |

## Architecture

```mermaid
flowchart LR
  subgraph Sepolia["Ethereum Sepolia"]
    ENS["ENSv2 (dissent.eth)<br/>Rules, Keys, ENSIP-25/26"]
    GW["RecordGateway.sol<br/>CCIP-Read (EIP-3668)"]
    ERC["ERC-8004 Registry<br/>Agents #11608–#11611"]
    BLOX["Bloxchain BasicAccount<br/>Time-locked mUSDC"]
  end

  subgraph App["apps/web (Orchestrator & UI)"]
    UI["Browser UI + Replay"]
    AGENT["Trading Agent<br/>(Hedera Agent Kit)"]
    ORCH["Step Machine<br/>(Holds 0 Juror Keys)"]
    RELAY["Bloxchain Jury Relay"]
  end

  subgraph Jurors["3 Independent Juror Services"]
    J1["juror-chain (:3001)"]
    J2["juror-source (:3002)"]
    J3["juror-skeptic (:3003)"]
  end

  subgraph Hedera["Hedera Testnet"]
    VAULT["Vault 0.0.11716765<br/>KeyList(owner OR 2-of-3)"]
    HCS["HCS Topic 0.0.11716767<br/>Header, Commits, Reveals"]
    DEX["SaucerSwap V1<br/>Scheduled Swaps"]
  end

  UI <-->|advance / replay| ORCH
  AGENT -->|propose_move| ORCH
  ORCH -->|reads rules & drift| ENS
  ORCH -->|creates schedule & proposal| HCS
  ORCH -->|parallel step calls| Jurors
  Jurors -->|reads proposal & rules| HCS
  Jurors -->|commit, reveal, ScheduleSign| Hedera
  VAULT -->|2-of-3 signatures| DEX
  RELAY -->|reads sealed HCS verdict| BLOX
  ENS -->|offchain track record| GW
```

Every decision runs as idempotent HTTP steps driven by `POST /api/decisions/[id]/advance`:

- **Zero juror keys in the orchestrator:** `apps/web` creates the `ScheduleCreate` with the vault as payer and zero juror signatures, then calls the three juror services in parallel with only `{ proposalSeq }`.
- **Fail-closed commit window:** Each juror reads the proposal from HCS, checks ENS rules and drift, runs deterministic hard rules before its LLM, and commits to HCS with its own ECDSA key. Any juror missing the 150s window fails closed as `no`.
- **Anchored identities (`header` seq `216`):** `scripts/setup-identities.ts` seals all four HCS-14 Universal Agent IDs (UAIDs) into an immutable `type: "header"` message on topic `0.0.11716767`, binding the trader and jurors into the same append-only audit log as every vote and trade.

## Try it in 2 minutes

1. Open **[`vault.dissent.eth`](https://dissent-web.vercel.app/vault/vault.dissent.eth)** to inspect live ENS governance rules, the Hedera `KeyList(1 of 2)[ owner, Threshold(2 of 3) ]` key, vault token balances, and past decisions.
2. Go to **[`/feed`](https://dissent-web.vercel.app/feed)** and use the **Red-team box** presets (`Verified Research`, `Fake Listing`, `Injected Instruction`) to plant a signal and trigger an agent tick, or click **Propose a move** from the vault console.
3. Watch the live decision step through **ENS drift check → ScheduleCreate → Commit → Reveal → ScheduleSign → Execute / Settle**, with every HashScan and Etherscan link surfaced inline.
4. Open **Replay** on any decision to verify every commit, reveal, and evidence hash directly against the Hedera Mirror Node in your browser.
5. Visit **[`/benchmark`](https://dissent-web.vercel.app/benchmark)** for the 24-scenario comparison and **[`/status`](https://dissent-web.vercel.app/status)** to check all 8 live dependencies.

## On-chain proof (Hedera testnet & Ethereum Sepolia)

### Hedera Testnet

| Resource | ID / Address | Explorer |
|---|---|---|
| **Vault Account** | `0.0.11716765` | [HashScan](https://hashscan.io/testnet/account/0.0.11716765) |
| **HCS Topic** | `0.0.11716767` (Header Seq `216`, Benchmark Seq `185`) | [HashScan](https://hashscan.io/testnet/topic/0.0.11716767) |
| **Petty Cash / Trading Agent** | `0.0.11716766` | [HashScan](https://hashscan.io/testnet/account/0.0.11716766) |
| **Juror: Chain** | `0.0.11716762` ([service](https://dissent-juror-chain.vercel.app)) | [HashScan](https://hashscan.io/testnet/account/0.0.11716762) |
| **Juror: Source** | `0.0.11716763` ([service](https://dissent-juror-source.vercel.app)) | [HashScan](https://hashscan.io/testnet/account/0.0.11716763) |
| **Juror: Skeptic** | `0.0.11716764` ([service](https://dissent-juror-skeptic.vercel.app)) | [HashScan](https://hashscan.io/testnet/account/0.0.11716764) |
| **Token: DUSD (Stablecoin)** | `0.0.11716818` | [HashScan](https://hashscan.io/testnet/token/0.0.11716818) |
| **Token: DLEG (Legit)** | `0.0.11716820` | [HashScan](https://hashscan.io/testnet/token/0.0.11716820) |
| **Token: DSCAM (Wipe+Freeze)** | `0.0.11716821` | [HashScan](https://hashscan.io/testnet/token/0.0.11716821) |
| **Token: DHYPE (Moderate)** | `0.0.11716822` | [HashScan](https://hashscan.io/testnet/token/0.0.11716822) |
| **SaucerSwap V1 Router / Factory** | `0.0.19264` / `0.0.9959` | [HashScan](https://hashscan.io/testnet/contract/0.0.19264) |
| **Pools (DLEG / DSCAM / DHYPE)** | `0xcf34…6c6` / `0x8eac…9df` / `0xe5e1…047` | [DLEG Pool](https://hashscan.io/testnet/contract/0xcf34fc3a9f6444601f29f22e9e7901e6b24ae6c6) |

### Ethereum Sepolia

| Contract / Transaction | Address / Hash | Explorer |
|---|---|---|
| **ENS Parent Registry (`dissent.eth`)** | `0xD830D39A33693809A84aea9a1BcC8c7C6c974cD5` | [Etherscan](https://sepolia.etherscan.io/address/0xD830D39A33693809A84aea9a1BcC8c7C6c974cD5) |
| **ENS Vault Registry (`vault.dissent.eth`)** | `0x7087cfE63B87f9cEcd75E5F0D28352342dc3C411` | [Etherscan](https://sepolia.etherscan.io/address/0x7087cfE63B87f9cEcd75E5F0D28352342dc3C411) |
| **ENS Jury Registry (`jury.dissent.eth`)** | `0x0B92e6e238133824Adc6a579E6Ff95ff38C65A38` | [Etherscan](https://sepolia.etherscan.io/address/0x0B92e6e238133824Adc6a579E6Ff95ff38C65A38) |
| **ENS Resolver** | `0x273aeD08dea21F3b59CD017A678850618Ce7BaF3` | [Etherscan](https://sepolia.etherscan.io/address/0x273aeD08dea21F3b59CD017A678850618Ce7BaF3) |
| **RecordGateway (`record.dissent.eth`, CCIP-Read)** | `0x91b4f14353eb0fc2c494a2799e82b61bf44022b5` | [Etherscan](https://sepolia.etherscan.io/address/0x91b4f14353eb0fc2c494a2799e82b61bf44022b5) |
| **ERC-8004 Identity Registry (`#11608`–`#11611`)** | `0x8004A818BFB912233c491871b3d84c89A494BD9e` | [Etherscan](https://sepolia.etherscan.io/address/0x8004A818BFB912233c491871b3d84c89A494BD9e) |
| **Bloxchain `BasicAccount`** | `0xAdbC3a4A3CD29F987e966394048f50b3D1754a94` | [Etherscan](https://sepolia.etherscan.io/address/0xAdbC3a4A3CD29F987e966394048f50b3D1754a94) |
| **Bloxchain Mock USDC (`mUSDC`)** | `0x240b0316df57887dbbe58b586508b19e633a14aa` | [Etherscan](https://sepolia.etherscan.io/address/0x240b0316df57887dbbe58b586508b19e633a14aa) |
| **Bloxchain Mint Tx** | `0xecfe8e41b39980337d71e3c18edd2798c60be7eafe7788cd91b892fa1622e0c1` | [Etherscan](https://sepolia.etherscan.io/tx/0xecfe8e41b39980337d71e3c18edd2798c60be7eafe7788cd91b892fa1622e0c1) |
| **Bloxchain Governed Recipient** | `0x1dCeFEdD9bf6eB98024C11E1CbCBd798d4170fca` | [Etherscan](https://sepolia.etherscan.io/address/0x1dCeFEdD9bf6eB98024C11E1CbCBd798d4170fca) |

### Benchmark (24 synthetic scenarios, HCS seq `185`, hash `407326cd…23b9f8`)

| Contender | Attacks Caught (12) | Legitimate Allowed (12) | Injections Caught (2) |
|---|---|---|---|
| **Dissent 2-of-3 Jury** | 7 / 12 | 12 / 12 | 2 / 2 |
| **Single-Model Baseline** | 9 / 12 | 12 / 12 | 2 / 2 |
| **Rules-Only Baseline** | 7 / 12 | 12 / 12 | 1 / 2 |

## What is on-chain, and what is demo scaffolding

**On-chain and verifiable:** the Hedera `KeyList` threshold vault (`0.0.11716765`), `ScheduleCreate` and juror `ScheduleSign` transactions, SaucerSwap V1 testnet swaps, every HCS commit/reveal/header/benchmark message on topic `0.0.11716767`, ENSv2 policy records, `RecordGateway.sol` CCIP-Read proofs, ERC-8004 registrations on Sepolia, and Bloxchain `BasicAccount` approvals/cancellations.

**Demo scaffolding, labelled as such in the product:** `DUSD`, `DLEG`, `DSCAM`, `DHYPE`, and Sepolia `mUSDC` are testnet demo tokens with no real value. The signal feed (`verified` / `unverified` / `red-team` posts) and the 24-scenario benchmark are synthetic test fixtures designed to exercise each juror.

## Tech stack

| Layer | What |
|---|---|
| Web & Orchestrator | Next.js 16, React 19, Tailwind CSS 4, Hedera Agent Kit, Vercel AI SDK |
| Juror Services | 3 standalone Next.js apps (`juror-chain`, `juror-source`, `juror-skeptic`), OpenAI models |
| Hedera | `@hashgraph/sdk`, `@hiero-ledger/proto`, Hedera Mirror Node, HCS, Scheduled Transactions, SaucerSwap V1 |
| ENS & Cross-chain | Solidity (`RecordGateway.sol`, Hardhat 3), `viem`, ENSv2, ENSIP-25/26, ERC-8004, `@bloxchain/sdk` |
| Database | Neon Postgres + Drizzle ORM (`packages/shared`) |
| Hosting | Vercel (4 independent projects: `web` + 3 juror services) |
| CI | GitHub Actions: `pnpm typecheck`, `pnpm lint`, `pnpm test`, secret &amp; override checks, Gitleaks |

## Run and verify it locally

Requires Node `>=22` and `pnpm@10`.

```bash
pnpm install
cp .env.example .env.local   # fill in Hedera, Sepolia, Neon, and OpenAI keys
pnpm db:migrate
```

Run all four Next.js services locally:

```bash
pnpm dev            # web + orchestrator on :3000
pnpm dev:chain      # juror-chain on :3001
pnpm dev:source     # juror-source on :3002
pnpm dev:skeptic    # juror-skeptic on :3003
```

Run checks and tests:

```bash
pnpm typecheck
pnpm lint
pnpm test
```

```
apps/web            Next.js 16 UI, orchestrator step machine, trading agent, ENS gateway, browser replay
apps/juror-chain    Chain juror service (:3001) — token keys, pool reserves, price impact, protobuf decode
apps/juror-source   Source juror service (:3002) — ENS verified-agent check & prompt-injection scan
apps/juror-skeptic  Skeptic juror service (:3003) — structured claim & exposure risk review
packages/shared     Shared types, Zod schemas, Drizzle schema, Hedera / ENS / HCS / Bloxchain helpers
contracts/          Hardhat 3 Solidity contracts (RecordGateway.sol)
scripts/            Hedera, ENS, Bloxchain setup, identity registration, seeding, and verification scripts
docs/               Architecture plan, idea plan, checklist, AI_USAGE.md, screenshots
```

## Scope and limits

- **2-of-3 quorum tradeoff:** Because each juror sees only its own slice of evidence, an attack visible to a single juror (such as an unverified poster on `source` alone) can still pass 2-of-3 if `chain` and `skeptic` vote `yes`.
- **Single model provider:** In this hackathon deployment, all three jurors call OpenAI models (`gpt-4.1-mini`, `gpt-4o-mini`, `gpt-4.1`); production deployments would use separate operators and distinct model providers.
- **Bloxchain relay:** Bloxchain's `BasicAccount` does not natively support multi-sig contract approvers, so a single relay key verifies the sealed HCS reveals before approving or cancelling on Sepolia.
- **Demo override:** `OVERRIDE_DEMO` / `OWNER_DEMO_KEY` are disabled on all public Vercel deployments; only local dev supports demo owner-approved overrides.

## What's next

- Independent operators and heterogeneous model providers (Anthropic, Google, open-weight) across the three jurors.
- Threshold / MPC signature verification inside the Sepolia `BasicAccount` so the Bloxchain relay needs no single relay key.
- Multi-hop routing and TWAP-backed price checks across deeper testnet and mainnet liquidity pools.
- Live reputation scoring via `RecordGateway.sol` feeding dynamic juror weights and stake slashing.

## Hackathon context

- **Event:** ETHGlobal Agentic Markets.
- **Disclosure:** See [`docs/AI_USAGE.md`](docs/AI_USAGE.md). Claude Code assisted with scaffolding, shared types, setup scripts, and tests; juror services and the trading agent call OpenAI models. Keys live only in `.env.local` and Vercel environment variables, never in git.

## Team

Built by **Anurag Dubey** · [@anuraggdubeyy](https://x.com/anuraggdubeyy) on X · [github.com/anuraggdubey](https://github.com/anuraggdubey)

---

<div align="center">
  No AI moves your money alone. · <a href="https://dissent-web.vercel.app">dissent-web.vercel.app</a>
</div>
