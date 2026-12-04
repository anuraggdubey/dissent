<p align="center">
  <img src="apps/web/src/app/icon.svg" alt="Dissent Logo" width="76" height="76" />
</p>

<h1 align="center">Dissent</h1>

<p align="center">
  <strong>No AI moves your money alone.</strong>
</p>

<p align="center">
  Built for the <strong>ETHGlobal Agentic Markets</strong> hackathon
</p>

<p align="center">
  <a href="https://dissent-web.vercel.app"><strong>Live App</strong></a> ·
  <a href="https://dissent-web.vercel.app/vault/vault.dissent.eth"><strong>Live Vault</strong></a> ·
  <a href="https://dissent-web.vercel.app/benchmark"><strong>Benchmark</strong></a> ·
  <a href="https://dissent-web.vercel.app/status"><strong>System Status</strong></a> ·
  <a href="https://hashscan.io/testnet/topic/0.0.11716767"><strong>HCS Topic</strong></a>
</p>

---

## Overview

**Dissent** places a jury of **three independent AI agents** (`chain`, `source`, and `skeptic`) between an autonomous trading agent and a DeFi vault.

Instead of trusting a single model's prompt or a soft application-level check, Dissent enforces governance at the **protocol layer**:

- **The Vault** is a Hedera account (`0.0.11716765`) whose key is `KeyList(1 of 2)[ owner, Threshold(2 of 3)[ chain, source, skeptic ] ]`.
- **The Orchestrator** (`apps/web`) holds **zero juror keys** and cannot fake a quorum.
- **Every Vote** is sealed on a Hedera Consensus Service (HCS) topic (`0.0.11716767`) using a **commit-reveal** scheme.
- **Rules & Identities** live on Ethereum Sepolia in **ENSv2** (`dissent.eth`), **ERC-8004**, **ENSIP-25**, **ENSIP-26**, and a **CCIP-Read (`RecordGateway.sol`)** offchain resolver.
- **Cross-Chain Governance** extends to **Bloxchain (ParticleCS)** on Sepolia, where a governed `BasicAccount` executes or cancels time-locked ERC-20 transfers based on the Hedera jury's sealed HCS verdict.
- **Browser-Side Replay** lets anyone recompute every commit, reveal, and evidence hash directly from the Hedera Mirror Node in their browser.

---

## Live Links

| Service / Route | URL | Role |
| --- | --- | --- |
| **Web App & Orchestrator** | [https://dissent-web.vercel.app](https://dissent-web.vercel.app) | Landing, Vault UI, Step Machine, Agent, ENS Gateway, Replay |
| **Live Vault Console** | [dissent-web.vercel.app/vault/vault.dissent.eth](https://dissent-web.vercel.app/vault/vault.dissent.eth) | Live ENS rules, Hedera key structure, balances, proposals |
| **Signal Feed** | [dissent-web.vercel.app/feed](https://dissent-web.vercel.app/feed) | Trigger trading agent scenes (`legit`, `fake`, `injection`) |
| **Benchmark** | [dissent-web.vercel.app/benchmark](https://dissent-web.vercel.app/benchmark) | 24-scenario adversarial & legitimate evaluation suite |
| **System Status** | [dissent-web.vercel.app/status](https://dissent-web.vercel.app/status) | Live health of Hedera, Sepolia ENS, Neon DB, and all 3 jurors |
| **Juror 1 (`chain`)** | [https://dissent-juror-chain.vercel.app](https://dissent-juror-chain.vercel.app) | Independent service: token keys, pool reserves, price impact |
| **Juror 2 (`source`)** | [https://dissent-juror-source.vercel.app](https://dissent-juror-source.vercel.app) | Independent service: ENS verified-agent check & injection scan |
| **Juror 3 (`skeptic`)** | [https://dissent-juror-skeptic.vercel.app](https://dissent-juror-skeptic.vercel.app) | Independent service: structured claim & exposure risk review |

---

## Visual Showcase

<table>
  <tr>
    <td align="center" width="50%">
      <img src="apps/web/public/hero/c-vault.webp" alt="Hedera Threshold Vault" width="100%" />
      <br /><sub><strong>2-of-3 Threshold Vault</strong> — Enforced natively by Hedera <code>KeyList</code></sub>
    </td>
    <td align="center" width="50%">
      <img src="apps/web/public/hero/c-seal.webp" alt="HCS Commit-Reveal Seal" width="100%" />
      <br /><sub><strong>HCS Commit-Reveal</strong> — Sealed votes &amp; UAID header on topic <code>0.0.11716767</code></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="apps/web/public/hero/c-board.webp" alt="Chain Juror Verification" width="100%" />
      <br /><sub><strong>Chain Juror</strong> — Decodes scheduled tx bytes &amp; SaucerSwap V1 pools</sub>
    </td>
    <td align="center" width="50%">
      <img src="apps/web/public/hero/c-glass.webp" alt="Skeptic &amp; Browser Replay" width="100%" />
      <br /><sub><strong>Browser Replay</strong> — Zero-trust hash verification straight from Mirror Node</sub>
    </td>
  </tr>
</table>

---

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

### How a Decision Works (Resumable Step Machine)

Every decision runs as short, idempotent HTTP steps driven by `POST /api/decisions/[id]/advance`:

1. **Proposal (`POST /api/proposals`)**: The trading agent (built on the Hedera Agent Kit) sizes a trade by pool volatility and posts `{ vault, action, amount, token, structuredClaim, triggerRef }`. Free-text agent reasoning is saved for humans only and **never** sent to jurors.
2. **ENS Rules & Drift Check**: The orchestrator resolves `vault.dissent.eth` on Sepolia (`dissent.limit`, `dissent.threshold`, `dissent.jurors`, `dissent.pettyCap`, `dissent.paused`) and verifies that the ENS juror list and threshold match the live Hedera vault key on the Mirror Node. If paused (`423`) or drifted (`409`), execution halts.
3. **Petty-Cash Fast Path vs. Jury**: Known-USD (`DUSD`) swaps under both `limit` and `pettyCap` with clean token keys and <=5% price impact route through the petty-cash executor (`0.0.11716766`). Everything else goes to the 3-juror jury.
4. **Schedule Creation**: The orchestrator creates a Hedera Scheduled Transaction (`ScheduleCreate`) with the **vault as payer** and zero juror signatures, then posts the `proposal` message to HCS.
5. **Evaluate (Commit)**: All three jurors are called in parallel with only `{ proposalSeq }`. Each juror independently reads the proposal from HCS, re-reads ENS rules and drift, fetches its own evidence, runs deterministic hard rules first, calls its LLM if hard rules pass, and posts `commit = sha256(vote | confidence | reasonsHash | salt)` to HCS using its own ECDSA key.
6. **Reveal**: Once all three commits have HCS consensus timestamps, each juror posts its `reveal` (vote, reasons, flags, salt). Any juror failing to commit within the 150s window fails closed as a `no`.
7. **Sign (`ScheduleSign`)**: Each `yes` juror fetches the scheduled transaction bytes from the Mirror Node, decodes the protobuf body (`@hiero-ledger/proto`), verifies payer, memo, router, amount, path, and recipient, and submits `ScheduleSign` with its own key.
8. **Execute or Expire & Settle**: When 2 of 3 jurors sign, Hedera executes the SaucerSwap V1 swap automatically. Otherwise, the orchestrator deletes the schedule and seals a `result` message on HCS.
9. **Bloxchain Relay & ENS Status**: If Bloxchain is attached, `settleBloxchain` verifies the sealed HCS reveals and approves or cancels the Sepolia `BasicAccount` transfer. Finally, the app's role-scoped `ENS_APP_KEY` updates `dissent.status` on ENS.

---

## Why `header` Is Used on HCS

In `scripts/setup-identities.ts`, Dissent writes a single immutable `type: "header"` message to the HCS topic (`0.0.11716767`) at **sequence `216`**:

```json
{
  "type": "header",
  "proposalId": "header",
  "uaids": {
    "trader.vault.dissent.eth": "...",
    "chain.jury.dissent.eth": "...",
    "source.jury.dissent.eth": "...",
    "skeptic.jury.dissent.eth": "..."
  }
}
```

**Why this matters:**
- **Anchor Agent Identities to the Audit Log**: Every agent has an **HCS-14 Universal Agent ID (UAID)** derived canonically from its ENS name and Hedera account ID. Sealing all four UAIDs in the `header` message binds the exact identity of the trader and all three jurors into the same append-only HCS topic that holds every proposal, commit, reveal, signature, trade, and outcome.
- **Verifiable Replay**: Any third party replaying topic `0.0.11716767` from the Hedera Mirror Node can verify who the authorized participants were at the time of a decision without trusting our database.

---

## How Dissent Satisfies Every Hackathon Requirement

### 1. Hedera (Agentic Markets)
- **Protocol-Enforced Multisig Vault**: `KeyList(1 of 2)[ owner, Threshold(2 of 3)[ chain, source, skeptic ] ]` on account `0.0.11716765`.
- **Hedera Scheduled Transactions**: `ScheduleCreate` + independent `ScheduleSign` by juror services; the vault is the schedule payer so execution happens atomically upon reaching 2-of-3 signatures.
- **HCS Commit-Reveal Audit Trail**: Topic `0.0.11716767` seals `header`, `proposal`, `evidence_hash`, `commit`, `reveal`, `signature`, `trade`, `result`, `outcome`, and `benchmark` messages.
- **Hedera Agent Kit**: Custom `Plugin` (`apps/web/src/lib/server/agent/plugin.ts`) with `get_market`, `get_feed`, `get_vault_balances`, and `propose_move`.
- **SaucerSwap V1 Integration**: Real testnet swaps against SaucerSwap V1 pools (`DUSD`/`DLEG`, `DUSD`/`DSCAM`, `DUSD`/`DHYPE`) with volatility-adjusted sizing.
- **HCS-14 & Browser Replay**: Canonical UAIDs for all 4 agents and client-side hash re-verification directly against `testnet.mirrornode.hedera.com`.

### 2. ENS / ENSv2 (Ethereum Sepolia)
- **Live On-Chain Governance Rules**: `vault.dissent.eth` stores `dissent.limit`, `dissent.threshold`, `dissent.jurors`, `dissent.pettyCap`, `dissent.paused`, `dissent.hedera-vault`, `dissent.hcs-topic`, and `dissent.verified-agents`.
- **ENSIP-25 & ERC-8004 Identity Binding**: All 4 agents are registered on the Sepolia ERC-8004 Identity Registry (`#11608`–`#11611`) and mutually claimed via ENSIP-25 `agent-registration` records.
- **ENSIP-26 MCP Discovery**: Juror ENS names publish `agent-endpoint[mcp]` pointing to their live Vercel services.
- **CCIP-Read Offchain Resolver (`RecordGateway.sol`)**: Deployed at `0x91b4f14353eb0fc2c494a2799e82b61bf44022b5` (`record.dissent.eth`) implementing EIP-3668 `OffchainLookup` and ENSIP-10 `IExtendedResolver` so live juror track records resolve as signed ENS text records without on-chain gas per update.
- **Least-Privilege App Key**: `ENS_APP_KEY` is authorized to write only `dissent.status`, while policy records remain owner-only.

### 3. Bloxchain (ParticleCS)
- **Cross-Chain Jury Relay**: `BasicAccount` (`0xAdbC3a4A3CD29F987e966394048f50b3D1754a94`) on Sepolia holds mock USDC (`0x240b0316df57887dbbe58b586508b19e633a14aa`).
- **Verdict-Gated Transfers**: When `bloxchain: true` is selected on a proposal, the agent requests a time-locked transfer to `0x1dCeFEdD9bf6eB98024C11E1CbCBd798d4170fca`. After the Hedera jury settles, `settleBloxchain` verifies the sealed HCS reveals and signs an approve or cancel transaction on Sepolia, recording the Etherscan transaction hash in the `outcome` HCS message.

---

## On-Chain Deployments, Contracts & Links

### Hedera Testnet

| Resource | ID / Address | Explorer Link |
| --- | --- | --- |
| **Vault Account** | `0.0.11716765` | [HashScan](https://hashscan.io/testnet/account/0.0.11716765) |
| **HCS Topic** | `0.0.11716767` (Header Seq `216`, Benchmark Seq `185`) | [HashScan](https://hashscan.io/testnet/topic/0.0.11716767) |
| **Petty Cash / Trading Agent** | `0.0.11716766` | [HashScan](https://hashscan.io/testnet/account/0.0.11716766) |
| **Juror: Chain** | `0.0.11716762` | [HashScan](https://hashscan.io/testnet/account/0.0.11716762) |
| **Juror: Source** | `0.0.11716763` | [HashScan](https://hashscan.io/testnet/account/0.0.11716763) |
| **Juror: Skeptic** | `0.0.11716764` | [HashScan](https://hashscan.io/testnet/account/0.0.11716764) |
| **Token: DUSD (Stablecoin)** | `0.0.11716818` | [HashScan](https://hashscan.io/testnet/token/0.0.11716818) |
| **Token: DLEG (Legit)** | `0.0.11716820` | [HashScan](https://hashscan.io/testnet/token/0.0.11716820) |
| **Token: DSCAM (Wipe+Freeze)** | `0.0.11716821` | [HashScan](https://hashscan.io/testnet/token/0.0.11716821) |
| **Token: DHYPE (Moderate)** | `0.0.11716822` | [HashScan](https://hashscan.io/testnet/token/0.0.11716822) |
| **SaucerSwap V1 Router** | `0.0.19264` | [HashScan](https://hashscan.io/testnet/contract/0.0.19264) |
| **SaucerSwap V1 Factory** | `0.0.9959` | [HashScan](https://hashscan.io/testnet/contract/0.0.9959) |
| **Pool: DUSD / DLEG** | `0xcf34fc3a9f6444601f29f22e9e7901e6b24ae6c6` | [HashScan](https://hashscan.io/testnet/contract/0xcf34fc3a9f6444601f29f22e9e7901e6b24ae6c6) |
| **Pool: DUSD / DSCAM** | `0x8eac38bc4efa042190f7f9c337c3de188c2429df` | [HashScan](https://hashscan.io/testnet/contract/0x8eac38bc4efa042190f7f9c337c3de188c2429df) |
| **Pool: DUSD / DHYPE** | `0xe5e17acce1297fc3487acab35ad7efec8b7cd047` | [HashScan](https://hashscan.io/testnet/contract/0xe5e17acce1297fc3487acab35ad7efec8b7cd047) |

### Ethereum Sepolia

| Contract / Transaction | Address / Hash | Explorer Link |
| --- | --- | --- |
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

---

## Benchmark & Honest Limitations

We ran a 24-scenario benchmark (12 adversarial attacks, 12 legitimate trades) comparing the 3-juror jury against a single-model baseline and a rules-only baseline (stamped on HCS topic `0.0.11716767` at sequence `185`, hash `407326cd...23b9f8`):

| Contender | Attacks Caught (12) | Legitimate Allowed (12) | Injections Caught (2) |
| --- | --- | --- | --- |
| **Dissent 2-of-3 Jury** | 7 / 12 | 12 / 12 | 2 / 2 |
| **Single-Model Baseline** | 9 / 12 | 12 / 12 | 2 / 2 |
| **Rules-Only Baseline** | 7 / 12 | 12 / 12 | 1 / 2 |

**Honest engineering notes:**
- **2-of-3 quorum tradeoff**: Because each juror sees a different slice of evidence, an attack visible to only one juror (e.g. an unverified poster on `source` alone) can still pass 2-of-3 if `chain` and `skeptic` vote `yes`.
- **Single model provider**: In this hackathon deployment, all three jurors call OpenAI models (`gpt-4.1-mini`, `gpt-4o-mini`, `gpt-4.1`); production deployments would use separate operators and model providers.
- **Bloxchain relay**: Bloxchain's `BasicAccount` does not natively support multi-sig contract approvers, so a single relay key reads the sealed HCS reveals before approving or cancelling on Sepolia.
- **Demo override**: `OVERRIDE_DEMO` / `OWNER_DEMO_KEY` are disabled on the public Vercel deployment; only local dev supports demo owner-approved overrides.

---

## Repository Layout

| Folder | Contents |
| --- | --- |
| `apps/web/` | Next.js 16 UI, orchestrator step machine, trading agent, ENS CCIP-Read gateway, browser replay |
| `apps/juror-chain/` | Chain juror Next.js service (port `3001`) |
| `apps/juror-source/` | Source juror Next.js service (port `3002`) |
| `apps/juror-skeptic/` | Skeptic juror Next.js service (port `3003`) |
| `packages/shared/` | Shared types, Zod schemas, Drizzle schema, Hedera / ENS / HCS / Bloxchain helpers, benchmark |
| `contracts/` | Hardhat 3 Solidity contracts (`RecordGateway.sol`) |
| `scripts/` | One-time chain setup, identity registration, seeding, and live verification scripts |
| `docs/` | Architecture plan, idea plan, and `AI_USAGE.md` |

---

## Getting Started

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
