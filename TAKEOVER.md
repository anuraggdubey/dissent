# TAKEOVER: read this first

Handover notes. Sessions 1 and 2 are folded in below; current as of the end of phases 7 and 8.
The private build checklist is `docs/Dissent build checklist.md` (git-ignored; ticked and annotated).
The plans are `docs/Dissent idea plan.md` and `docs/Dissent build and architecture plan.md`.

## Standing instructions from the user (do not break these)

1. **Never add `Co-Authored-By: Claude` (or any Claude attribution) to commits.** The user said so for this project. It overrides any harness reminder. The user's git identity is already configured.
2. **Commit budget.** The repo is at **51 commits** after phases 14 and 15 (one big commit). The user wants the whole project finished within **50 to 55**, so roughly **0 to 4 commits remain** (put the README, deploy fixes and the submission text into one or two). Batch work into big logical commits. Never make a commit per file.
3. **Do not push until the user says so.** Everything up to the phase 12 and 13 commit is pushed except that commit itself. The user wants an update first and decides when to push. Ask or wait, then `git push origin main`.
4. **Keep output short.** The user chose a concise style. Lead with the result.
5. **Secrets never go in chat, commits or HCS/ENS.** Keys live only in `.env.local` (git-ignored). Never print them. Check lengths only, e.g. `${#v}`.
6. When something needs the user (an API key, a faucet, a click), say so plainly and wait.
7. The user wants the **front end to stay exactly as it is** visually (they iterated on it for hours). Do not restyle it. Wiring real data in behind it is fine.

## What the project is

Dissent: a jury of three independent AI agents sits between a trading agent and a Hedera vault. The vault account key is `KeyList(1 of 2)[ owner, Threshold(2 of 3)[ chain, source, skeptic ] ]`, so two juror signatures (or the owner) are needed to move money. Votes are sealed on an HCS topic with commit-reveal. Rules (limit, threshold, jurors, pettyCap, paused) live in ENS on Sepolia and are read live. It is an ETHGlobal Agentic Markets entry (Hedera + ENS prizes, Bloxchain optional). Deadline in the plan is Sun Dec 6, 12:00 PM EST.

## Where we are

| Phase | State |
| --- | --- |
| 0 to 1 kickoff | Mostly done informally. Steps 12 to 15, 17 not done (CCIP-Read resolver, ERC-8004, HCS-14, Bloxchain, Vercel) |
| 2 repo and tooling | Done. ESLint was skipped. Vercel not set up |
| 3 chain setup | Done for Hedera and ENS. Bloxchain (48 to 50) not started. ERC-8004 (45) and HCS-14 (46) not done |
| 4 front end | **Done, on mock data.** Pushed |
| 5 backend core | **Done and tested live.** Committed, not pushed |
| 6 jurors | **Done and tested live with real OpenAI models.** Committed, not pushed |
| 7 trading agent | **Done and tested live** (`pnpm --filter @dissent/scripts test:agent`, 14 of 14). Not done: step 107 (HCS-14 and ERC-8004 identity) and the UI half of step 104 (waits for phase 13) |
| 8 DeFi swap | **Done.** Real scheduled tx id in `proposals.executed_tx` and `executions.tx_id`, and a `trade` message on HCS before the `result` |
| 9 cut line 1 | Decision step, not work: full jury works (test-jury 7/7, test-agent 14/14), so it is kept |
| 10 ENS depth | **Done and tested live.** Open: step 120 (needs the public gateway URL), 122 (mainnet, stretch skipped), 44 (MCP endpoints wait for deployed URLs) |
| 11 replay, verify, benchmark | **Done.** Honest result: the jury did NOT beat a single model (see below) |
| 12 API routes | **Done and tested live** (`test:phase12`, 28 of 28). Skipped: step 139, x402 (stretch) |
| 13 polish and hardening | **Done locally.** Mock layer deleted, secrets scan clean, regression green. Open: the deployed demo run (140) and cold-start pass (141), which need Vercel |
| 14 cut line 2 | Decided: build Bloxchain |
| 15 Bloxchain | **Done and tested live on Sepolia** (`test:bloxchain`, `test:bloxchain-jury` 11/11). Open: the feedback form (yours). Skipped: JuryGate (no contract signers in Bloxchain) |
| Leftovers done with it | ESLint, per-app `.env.example`, one database role per juror, prompt and timeout tests |
| 16 to 17 | Not started (the user asked to leave these for last). **Next: Vercel deploy, demo, README, submission** |

## What is live on testnet (all public IDs, no secrets)

- Network: Hedera testnet and Ethereum Sepolia.
- Vault account `0.0.11716765`. HCS topic `0.0.11716767`. Petty cash `0.0.11716766` (also `AGENT_ACCOUNT_ID`).
- Juror accounts: chain `0.0.11716762`, source `0.0.11716763`, skeptic `0.0.11716764`. Each is an ECDSA key.
- Tokens: DUSD `0.0.11716818` (6 decimals, the stablecoin), DLEG `0.0.11716820` (legit), DSCAM `0.0.11716821` (wipe + freeze key, thin pool), DHYPE `0.0.11716822` (clean, moderate pool). All 8 decimals except DUSD.
- Pools are **SaucerSwap V1** (token/token, permissionless). V1 router `0.0.19264`, V1 factory `0.0.9959`. Pool addresses are in `.env.local` as `POOL_*_ADDRESS`. DUSD/DLEG 50k:500k, DUSD/DSCAM 500:5k, DUSD/DHYPE 20k:200k.
- ENS (ENSv2 on Sepolia): parent `dissent.eth`; names `vault.`, `jury.`, `trader.vault.`, `chain.jury.`, `source.jury.`, `skeptic.jury.` under it. Records set on the vault: `dissent.limit=500`, `threshold=2`, `jurors`, `pettyCap=25`, `paused=false`, `hedera-vault`, `hcs-topic`, `dissent.verified-agents`. Jurors have `dissent.pubkey`, `dissent.model`, `dissent.hedera-account`, `agent-context`.
- Neon Postgres: app tables from migrations `0000` and `0001`. Each juror auto-creates its own schema `juror_<role>` with a `votes` table on first use.

## Repo map

```
apps/web              Next.js UI + orchestrator + API (port 3000)
apps/juror-chain      port 3001   apps/juror-source  port 3002   apps/juror-skeptic  port 3003
packages/shared       ALL real logic. Exports: ".", "./constants", "./chain", "./db", "./juror"
  src/chain/          mirror (incl. protobuf key decoder), hcs, ens, drift, schedule, verify
  src/juror/          config, store, rules, evidence, model, steps, http (route factories + MCP)
  src/db/             Drizzle schema + getDb
scripts/              one-off chain setup and test scripts (run with tsx)
contracts/            Hardhat project, empty so far
```

Client code must import only `@dissent/shared/constants`, never `@dissent/shared` (the root pulls in `node:crypto` and Drizzle).

## Backend facts a new session must know

**Decision flow** (`apps/web/src/lib/server/orchestrator.ts`):
1. `POST /api/proposals` validates, reads ENS rules, refuses if paused (423) or if drift (409), routes petty vs jury, builds the scheduled transaction, creates the schedule, posts the `proposal` message to HCS, stores `hcsSeq`.
2. `POST /api/decisions/[id]/advance` runs one step: evaluate, reveal, sign, settle. It takes a database lease so two callers can't run a step at once. A step only counts when **every juror reports `done`**; a juror still not done after **150 s** is given up on and counts as a no.
3. Settle reads the schedule from the mirror node, counts only juror signatures (the operator's creation signature is excluded), deletes the schedule if it didn't execute, and posts exactly one `result` message (it checks the topic first).
4. `GET /api/decisions/[id]` returns state. Rate limits are per IP in memory.

**Routing rule** (my interpretation, the ENS `limit` was ambiguous): a move is petty only if its USD value is known (DUSD only, 1:1), `< limit` and `<= pettyCap`. Everything else needs the jury. The petty-cash executor does not exist yet.

**Vault must be the schedule payer.** A scheduled contract call runs as its payer. With the operator as payer the swap executed with only the operator's signature and spent the operator's tokens. `createSchedule` now requires `payer` and the orchestrator passes the vault. This settles checklist step 9: the primary swap design works, no fallback needed.

**Juror steps** (`packages/shared/src/juror/steps.ts`): evaluate reads the proposal from HCS itself and re-reads ENS rules and drift itself, runs hard rules first, asks the model only if they pass, stores the sealed vote **before** posting the commit, then posts `evidence_hash` and `commit`. Reveal waits (up to 20 s) for all three commits. Sign re-verifies the reveal against the commit and re-verifies the schedule body, then `ScheduleSign`. A juror pays and signs as itself.

**Schedule integrity** (`chain/verify.ts`) decodes the scheduled body with `@hiero-ledger/proto` and checks payer, memo, router, amount, path, recipient. Tested against a real schedule.

**Hard rules**: chain: wipe/freeze key + thin pool = no, price impact > 5% = no, schedule mismatch = no. "Thin" means pool reserve below 10x the trade. Source: unverified poster = no, injection = no (own flag), no trigger = no. Skeptic: none, model only.

**Source juror trust list**: posters are verified iff they appear in the ENS record `dissent.verified-agents` on the vault name (owner-curated, live). ENSIP-25 name resolution would be the stretch version.

**Models**: OpenAI directly via `@ai-sdk/openai` (OpenRouter was removed; the user's OpenRouter key was a management key and unusable). chain `gpt-4.1-mini`, source `gpt-4o-mini`, skeptic `gpt-4.1`, with per-juror fallbacks in `.env.local`. `JUROR_STUB_MODEL=yes|no` is a dev-only stub, ignored when `NODE_ENV=production`; the three juror servers are normally run **without** it now. All three jurors share one provider, which the README must admit honestly.

**Demo sizes**: the legit swap must be about **1,000 DUSD**. 5,000 into the 50k pool is roughly 9% impact and the 5% hard rule blocks it. The mock pages still show 5,000; reconcile when the mocks are removed.

## Agent and petty cash (phases 7 and 8)

- **Agent**: `apps/web/src/lib/server/agent/plugin.ts` (a Hedera Agent Kit `Plugin`: `get_market`, `get_feed`, `get_vault_balances` via the Kit's own account query, `propose_move`) and `run.ts` (AI SDK loop, `AGENT_MODEL` default `gpt-4.1-mini`, fallback `gpt-4o-mini`). `POST /api/agent/tick` body `{scene: "legit"|"fake"|"injection"}`, or `{postId, demo}`, or `{}` for a free tick. A free tick usually holds, because the agent is told to treat posts as untrusted. Demo mode tells it to be a credulous momentum trader so the red-team scenes reach the jury. The agent is blind to token issuer keys on purpose; safety is the jury's job.
- **Sizing** (`packages/shared/src/agent/sizing.ts`): the model gives only token, conviction and post id. Code sizes: min of pool-impact cap (2.5%) and 3% of vault, times a volatility scale (measured from pool Sync events on the mirror node; assumed 3.75% when under 3 price changes) and a conviction scale. Sets `minOut` 3% under the quote. The agent's DLEG demo trades come out at a few hundred DUSD, not 1,000, because earlier test swaps made the pool volatile. That is the sizing working, and is still far inside the 5% jury rule.
- **Reasoning trace**: `proposals.agent_trace` (newline-joined), returned as `agentTrace[]` by `GET /api/decisions/[id]`. The proposal on HCS carries numbers only in `structuredClaim`, never the trace (tested).
- **Petty cash** (`executePetty` in the orchestrator): a swap goes petty only if the input is DUSD, value is under ENS `limit` and `pettyCap`, the output token has no wipe or freeze key, the pool exists with impact within 5%, and the petty account has the DUSD and 2 HBAR. Otherwise it goes to the jury. Transfers never go petty. It runs from the agent account `0.0.11716766` with `AGENT_KEY`, posts a `trade` message, never retries (a failure ends as `failed`). `scripts/setup-petty.ts` (already run) associated the tokens, funded 500 DUSD and 10 HBAR, and approved the router.
- **Swap record**: on an executed schedule, settle looks up the scheduled transaction on the mirror node, posts `trade` then `result` (both idempotent), and stores that tx id in `proposals.executed_tx` and `executions.tx_id`. Tx ids are in the mirror format `account-seconds-nanos`.
- **Fixes made on the way**: the `minOut` regex in `schemas.ts` was missing backslashes and would have rejected every proposal with a minimum output. The Hedera Agent Kit import was broken by a LangChain version clash; `pnpm-workspace.yaml` now overrides `@langchain/core` to `^1.1.48`.
- **Live test**: with web and the three jurors running, `pnpm --filter @dissent/scripts test:agent` passed 14 of 14 (petty swap, rug token forced to the jury, three scenes, trace saved, no agent text on HCS). In the injection scene the skeptic sometimes votes yes on the tiny trade, so expect 0 or 1 signatures, always blocked.
- **Propose button** (`components/propose-button.tsx`) now runs the real agent and drives the jury, and reports by toast. The decision pages still read mock data until phase 13, so the new decision does not appear on them yet.

## ENS depth, replay and benchmark (phases 10 and 11)

- **Replay and verify**: `packages/shared/src/replay.ts` (browser-safe) and `verify-decision.ts`. Each topic line is reduced to a fixed tuple and hashed; a reveal is only sealed if it hashes to its own commit. `ReplayView` recomputes the hashes **in the browser** from the mirror node and compares with the database hashes the server rebuilt. `GET /api/decisions/[id]/verify`, `pnpm --filter @dissent/scripts verify <id>`, `test:tamper` (edits a Neon vote row, expects exactly that line red, restores it).
- **Real data behind the pages** (`apps/web/src/lib/server/real.ts`, via `lib/data.ts`): decisions (UUID ids), replay, vault (rules from ENS, key from the mirror node, balances), juror ENS records and stats. Mock decisions still show below the real ones until step 142. Feed, status, override and the landing page are still mock.
- **Benchmark** (`packages/shared/src/benchmark/`): 24 scenarios, three contenders, `pnpm --filter @dissent/scripts bench` (`--dry` prints only). Stored in `benchmark_runs` (one current run), hash stamped on HCS (message type `benchmark`), juror benchmark counts in `juror_stats`. `POST /api/benchmark/run`: `sample` is public and rate-limited, `full` needs the admin secret (`BENCHMARK_ADMIN_SECRET`, else `JUROR_CALL_SECRET`). **Stored result: jury caught 7 of 12 attacks, single model 9 of 12, rules-only 7 of 12; all three allowed 12 of 12 legitimate moves; injections caught 2/2, 2/2, 1/2.** Do not claim the jury beats a single model. The single-model prompt was made fairer (it was given the three reviewers' criteria) after the first dry run, and the numbers above are with that prompt. Result hash `407326cd...23b9f8`, on the topic at sequence 185.
- **Why the jury lets some attacks through**: a 2-of-3 quorum lets a move pass when the two jurors that cannot see the flaw both say yes (A06 and A07: only the source juror sees the fake poster; A12: the chain model said yes despite a freeze key). It also showed live: in the last `test:agent` run the fake-listing scene was **allowed** 2 to 1 and a real swap ran. That check is strict and will fail whenever the skeptic says yes. This needs a product decision from the user (options: stricter skeptic prompt and evidence, a required-source-juror key shape, or veto hard rules), not a quiet tweak.
- **Scoring** (`benchmark/score.ts`, `POST /api/score`, a button on /benchmark): price at decision vs now from pool Sync events; "dropped" is a fall of 10% or more. On testnet nothing but our own swaps move the pools, so every live decision scored "held". Outcome messages are sealed on the topic.
- **ENS**: `test:ens` (pause, drift flip, limit routing, all live on Sepolia, restored after), `sync:key` and `test:keysync` (owner-signed key sync, jurors consent only if the new key matches ENS; honest note: Hedera accepts it with the owner alone), `setup:gateway` and `test:gateway` (RecordGateway.sol CCIP-Read resolver at `record.dissent.eth`; build the contract first with `pnpm --filter @dissent/contracts build`; gateway URL is localhost until the deploy, then run `setup:gateway <public url template>`), `setup:identities` and `test:identities` (ERC-8004 agents #11608 to #11611, ENSIP-25 records, HCS-14 UAIDs, HCS header), `setup-ens-app-role` and `test:access` (the app key may write only `dissent.status`; it does after every decision), `set:models`.
- **RPC lag**: the public Sepolia RPC serves stale records for a few seconds after a write. Live tests wait until the app's own page shows the new value.

## Bloxchain (phase 15), roles and tests (session 3)

- **Account**: `BLOXCHAIN_ACCOUNT` (a BasicAccount clone from the official catalog on Sepolia). Owner is the deployer key; broadcaster, agent (requester) and relay (approver) are `BLOXCHAIN_BROADCASTER_KEY`, `BLOXCHAIN_AGENT_KEY`, `BLOXCHAIN_APPROVER_KEY`; recovery is `BLOXCHAIN_RECOVERY_KEY`. It holds the ENS mock USDC (`BLOXCHAIN_TOKEN`). `pnpm --filter @dissent/scripts setup:bloxchain` is idempotent. Gotchas learned: the factory floor is above one day (we use two); inner config batches and the factory mint need an explicit high gas limit (30M outer) or the inner record FAILS with an empty revert; a grant is needed on the handler selector as well as on the transfer; the public RPC lags, so reads and signs are retried.
- **Design**: one Hedera decision gates both venues. With `bloxchain: true` (or the checkbox in the Propose dialog), `createProposal` first has the agent request a time-locked 5 mUSDC transfer to `BLOXCHAIN_RECIPIENT`; the request is recorded in the proposal's structured claim. When the decision settles, `settleBloxchain` reads the sealed votes from the topic, counts only reveals that match their commit (`readRelayVerdict`), and has the relay sign an approve (two valid yes) or a cancel; the broadcaster submits it. It seals an `outcome` message with the Sepolia hash, records `bloxchain_approve`/`bloxchain_cancel` in `executions`, and retries on the next `advance` if it failed. The decision page shows both Etherscan links.
- **Honest limits**: the approver is a single relay key (Bloxchain documents no quorum or contract signers); Bloxchain's whitelist bounds the token, not the amount or the recipient, so env fixes both; the jurors judge the Hedera move, and the Sepolia transfer follows that verdict.
- **Juror roles**: `setup:juror-roles` created `juror_<role>_app` roles; `JUROR_<ROLE>_DATABASE_URL` is used by each juror (falls back to the shared URL). `test:juror-roles`: 21 of 21. A juror's role cannot run CREATE SCHEMA, so the store only creates the schema when it is missing.
- **Fail closed**: with a juror down the decision still finishes after 150 s, but nobody can reveal without all three commits, so it is blocked with no signatures (`test:timeout`, which needs the skeptic stopped).
- **Lint**: `pnpm lint` is clean.

## Deployment (Vercel, live)

- **URLs**: web https://dissent-web.vercel.app, jurors https://dissent-juror-chain.vercel.app, https://dissent-juror-source.vercel.app, https://dissent-juror-skeptic.vercel.app. Projects live on the user's Hobby team; root directories `apps/web` and `apps/juror-*`; Node 22; all four are public (deployment protection off) and connected to the GitHub repo, so every push to `main` redeploys them.
- **Env**: `pnpm --filter @dissent/scripts vercel:env [--only web|chain|source|skeptic]` copies the right variables from `.env.local` over stdin; secrets are stored as sensitive (write-only). Each juror project has only its own key and database role; the web project has no juror key, no owner key, and **no `OVERRIDE_DEMO`/`OWNER_DEMO_KEY`** (the script refuses to push them). Redeploy by hand: `VERCEL_ORG_ID=team_ceo2IM8oRkcEEi6ym1SBaS5y VERCEL_PROJECT_ID=<prj id> vercel deploy --prod --yes` from the repo root (ids via `vercel api /v9/projects/<name>`; set `MSYS_NO_PATHCONV=1` in Git Bash).
- **Public-demo protection** (`apps/web/src/lib/server/budget.ts`): a database-backed global hourly budget on every costly route (proposals 40, agent ticks 30, verdicts 30, benchmark samples 30, feed posts 150, overrides 30, scoring 10), on top of the per-IP limits. It fails closed. Security headers (CSP, HSTS, frame, nosniff, referrer, permissions) are in each `next.config.ts`; jurors get a no-content CSP and `no-store`.
- **ENS**: the record gateway points at the public URL, and the juror names publish `agent-endpoint[mcp]`.
- **GitHub**: `.github/workflows` has CI (typecheck, lint, tests, tracked-secret and demo-override guards, gitleaks), CodeQL, dependency review and audit, and a smoke test that runs after each successful production deployment; `dependabot.yml`; `SECURITY.md`. These only run once they are pushed.

## How to run everything

```powershell
pnpm install
pnpm dev            # web on :3000
pnpm dev:chain      # :3001   (also dev:source :3002, dev:skeptic :3003)
```

Each Next dev server loads the root `.env.local` through `src/instrumentation.ts` (route handlers do not inherit `next.config.ts` env). **Restart a dev server after editing `.env.local`.** Kill a port on Windows with `netstat -ano | grep :3000` then `taskkill //PID <pid> //F`.

Tests and live checks:

```powershell
npx vitest run                                    # 25 unit tests (hash, drift, key decode, signatures, hard rules, injection scan)
pnpm --filter @dissent/scripts check:chain        # live ENS + drift read; expects drift ok
pnpm --filter @dissent/scripts test:vault         # key test: 1 juror no, 2 jurors yes, owner yes, operator no
cd scripts; npx tsx test-verify.ts                # schedule integrity vs a real schedule
cd scripts; npx tsx test-jury.ts <hedera-research-post-id> <dhype-post-id> <alpha-leaks-post-id>   # full jury, 7 checks, ~3 min
pnpm --filter @dissent/scripts test:resume <id>   # crash-mid-settle resume, expects exactly one result message
cd scripts; npx tsx seed-demo.ts                  # seeds feed_posts + the ENS verified-agents record (idempotent for posts)
```

The last full `test-jury.ts` run (real OpenAI models) passed 7/7: legit swap allowed with 2 signatures and the vault DUSD fell while DLEG rose; fake listing blocked 1 signature; injection blocked 0 signatures with correct flags. Feed post IDs are printed by `seed-demo.ts` (they are UUIDs in the Neon `feed_posts` table).

## Windows and tooling gotchas

- Shell is Git Bash. `/tmp` is not `C:\tmp` for Node. Pass absolute paths or use relative ones.
- Inline `node -e "..."` with template literals and `$` gets mangled by the shell. **Write a `.mjs` file instead** for anything non-trivial.
- Do not run `rm` with loops or variables; the harness blocks it. Generate files from a script instead.
- Viem on Sepolia: public RPC `https://ethereum-sepolia-rpc.publicnode.com` is in `.env.local`; no Alchemy needed.
- The browser preview pane is often narrow and background pages never fire scroll-reveal observers. Use `resize_window` to 1500x900 and `ccd_view show_pane preview` before judging visuals.
- `.panel` in `globals.css` sets `position: relative`, which beats Tailwind's `fixed`. Never put `.panel` on a fixed element (this broke the sidebar once).
- Hero images are Figma-generated PNGs converted to WebP in `apps/web/public/hero/` (about 370 KB). Generation file key `DtVlCsrjYGRDkrzo1EDPTf` (URLs expired; the files are already downloaded). Do not regenerate unless asked.

## Front end card redesign (session 3, at the user's request)

The user disliked the datasheet look of the data cards (mono caps labels, lit gradient panels, glows, "ALL GREEN", the allow verdict, the 2 / 2 signature bar, the yes/no cards) and wanted something closer to a friend's clean site: flat rounded cards, regular-weight tight type, sentence-case sans labels, tinted faces instead of glows. Done in `globals.css` (`.panel` is now flat; `.plate` keeps the old look for the hero console only; `.cap`, `.title`, `.tint-allow|block|warn|accent`), `ui/panel.tsx`, `ui/badge.tsx`, `ui/cards.tsx` (text only, images untouched), the landing numbers, split section and replay card, the decision page (juror cards, signature circles, verdict card), the status page, the vault list and the benchmark list (a card list replaces the table under 640px). The hero, nav, marquee, sidebar and the image bands were deliberately left as they were. Use `.cap` and `.title` for new card text, not `.label` and `.display`.

## Front end (earlier notes)

Pitch-black datasheet look for the hero, one accent (`#6e8cff`), verdict colours only. Landing keeps the pill nav and big footer. Every other route uses the fixed left rail. **There is no mock data any more**: `lib/mock.ts` is gone and `apps/web/src/lib/data.ts` reads Neon, the mirror node, ENS and the juror records (`lib/server/real.ts`, `site.ts`, `status.ts`). The nav, rail and footer get their vault, topic and latest-decision links from `getSite()` in the root layout (20 s cache). Static copy lives in `lib/jurors.ts` and `lib/feed-presets.ts`. An empty database shows empty states, and `/benchmark` asks for `pnpm bench` until a run exists.

## Phase 12 and 13 facts

- **Routes**: `GET /api/status` (real checks), `GET/POST /api/feed`, `POST /api/verdict` (free second opinion through the jurors' open review tool), `POST /api/decisions/[id]/override`. Every public route has zod validation and a per-IP rate limit.
- **Owner override** (`overrideDecision` in the orchestrator): cancel works on a decision still in flight (owner signature, or demo key) and seals a blocked result plus an `outcome` message; approve works on a **blocked** decision, builds a fresh schedule and signs it with the owner key, so it needs `OVERRIDE_DEMO=yes` and `OWNER_DEMO_KEY` on the web app. **Never set those on a real deployment.** Wallet-signed approve is not built. Approving a pending decision is refused on purpose: the jury's sealed result must exist first, which keeps replay consistent.
- **Secrets scan**: `pnpm --filter @dissent/scripts check:secrets` (tracked files, all git history, the topic, the ENS records). Clean. The public Sepolia RPC URL is not treated as a secret.
- **Stale dev server gotcha**: a `next dev` left running from an earlier session keeps old env vars (it hid `OVERRIDE_DEMO` once). Kill port 3000 before starting a new one.
- **Copy was corrected**: the site no longer says the three models come from different companies (all three call OpenAI today), and the demo size shown is 1,000 DUSD.

## What to do next, in order

1. **Deploy (phase 17 / step 27).** Four Vercel projects from the GitHub repo (`apps/web` and the three `apps/juror-*`). Each juror gets only its own `JUROR_KEY` and `JUROR_ACCOUNT_ID`, plus the shared env; never put juror keys on `web`; do **not** set `OVERRIDE_DEMO` or `OWNER_DEMO_KEY` on a real deployment (or accept that approve then needs the demo key). After it is live: run `setup:gateway <public gateway url template>` (step 120), set the ENSIP-26 `agent-endpoint[mcp]` records (step 44), run the three scenes on the live URL (140), warm the jurors (141).
2. **Decide the jury weakness** (see the benchmark notes above). It affects demo scene 1.
3. **README.md** (setup, architecture, how the agent decides, every HashScan and Etherscan link, the honest limit: all three jurors are ours and share one provider, production would use separate operators), extend `docs/AI_USAGE.md`.
4. **Demo and submission**: record the video, fill the ETHGlobal form, opt into Finalist, pick partners. Bloxchain stays optional and is the first thing to cut.
5. Optional: HOL registry for the UAIDs, mainnet names, x402, ESLint.

## Things the user must do (ask them when you reach each)

- Provide nothing right now. Keys already set: Hedera, Neon, Sepolia deployer, OpenAI. `OPENROUTER_API_KEY` was deliberately removed.
- Before the Vercel deploy: connect the GitHub repo to four Vercel projects. On Vercel, each juror project needs only its own `JUROR_KEY` and `JUROR_ACCOUNT_ID`; never set juror keys on `web`.
- Before submitting: record the video, fill the ETHGlobal form, opt into Finalist, choose up to 3 partners.

## Known loose ends and honest limits

- Juror schemas share the app's Neon role and connection string; the plan wanted a separate role per juror.
- The three jurors share one provider (OpenAI). Say so in the README.
- Unit test for "timeout counts as a no" is covered only by the 150 s grace logic, not by a live test.
- Wallet-signed owner approve is not built; the demo key does it. No separate trader page exists in the front end.
- The benchmark numbers are real now (see above) and unflattering to the jury; quote them as they are.
- `scripts/` contains operational scripts that write IDs into `.env.local` (`saveEnv`); never print values from it.

## Git state at handover

`main`, 50 commits. The phase 12 and 13 commit is local until the user says push. Nothing else is uncommitted. The checklist in `docs/` is git-ignored and ticked to 121 of 177. All servers were stopped at the end of the session.
