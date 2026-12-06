# Dissent: idea plan (v2)

Dec 3, 2026 · @Anurag Dubey

## The pitch

**One line:** No AI moves your money alone.

**The 30-second version:** AI agents now trade and manage real money. One bad headline, one prompt injection or one hallucination, and a single agent with a single key can empty the vault. Dissent puts a jury between the agent and the money. When the agent wants to make a big move, three independent AI jurors check it. Each juror is its own small service with its own key, its own AI model and its own evidence, which it fetches itself. Each one seals its vote on Hedera before it can see the others. The vault is a Hedera account whose key needs two of the three juror signatures, so the agent can't move vault money without the jury, and our own app holds none of the juror keys. Every vote, reason and outcome is stamped on Hedera, and anyone can re-verify a decision in their own browser without trusting us.

**What judges should remember:** on Hedera, the jury doesn't just give advice. The jurors hold the keys, and each juror is a separate agent.

## What changed in v2 (every hole from the review, and its fix)

| Hole | Fix in v2 |
| --- | --- |
| "Operator can't skip the jury" was false: one server held all juror keys | Three separate juror services (three Vercel projects), each with its own key. The orchestrator holds no juror key. Jurors read the proposal from HCS themselves and sign for themselves. The only honest assumption left is "two of three jurors aren't compromised", stated openly. |
| Jury approved a transfer, then the agent could do anything with the money | Primary design: the vault itself performs the swap through a scheduled contract call that the jurors decode and verify, and the output returns to the vault. Fallback: one-use trade accounts plus a settlement verifier, described honestly as "budget approval plus verified settlement". |
| Commit-reveal was theater on one server | Each juror posts its own commit and its own reveal with its own key, and reveals only after it sees all three commits on the mirror node. Votes are attributable on-chain to the juror that cast them. |
| ENS "rules" only partly live; replacing a juror by editing a record was false | ENS is the control panel and Hedera is enforcement. The app shows a drift badge (ENS vs the real vault key) and fails closed on drift. Changing jurors is an ENS edit plus an owner-signed key sync, and the jurors co-sign that rotation only if ENS says so. |
| Demo was unanimous, so it proved little | Demo centres on split decisions: a 1 to 2 block and a 2 to 1 pass. Dissent becomes visible and the name earns itself. |
| Skeptic saw the poisoned headline through the agent's reasoning | Jurors get structured fields only, never the agent's free-text reasoning. The skeptic gets independent evidence. |
| Track records were seeded fiction | Honest benchmark page: 24 labeled scenarios, jury vs a single-model baseline vs a rules-only baseline, with injection attacks. Records on ENS are tagged benchmark or live. |
| Agent looked thin | Agent uses live price and pool data, a real news feed plus the demo feed, volatility-aware sizing and a visible reasoning trace, built on the Hedera Agent Kit, with an on-chain identity. |
| Missed the cheap extra points | HCS-14 agent IDs on Hedera, ERC-8004 registrations on the EVM side linked with ENSIP-25, and the audit trail on HCS. |
| Bloxchain used one jury key, contradicting the thesis | Docs checked: Bloxchain approvals are per-role wallets and I found no documented 2-of-3 quorum or contract-signer support. So the default is an honest "jury relay" approver that signs only after two of three reveals are on HCS, labeled as a relay. A `JuryGate` quorum contract is a bonus only if Bloxchain confirms contract signers. |
| Several claims were guesses about the docs | Checked against Hedera, ENS, Bloxchain, SaucerSwap, ERC-8004 and Vercel docs. See "Checked against the docs" below, which also lists what changed because of it. |
| Live-demo fragility (stuck renders, long requests) | No workers, no cron, no sockets, no long requests. Every decision is a resumable step machine driven by the page, every step is short and idempotent, and pre-run decisions plus a health page guard the demo. |
| Prior-code rule | Nothing from earlier projects, including Black Box, is copied. Only the idea is reused. |

## Checked against the docs

| Item | What the docs say | What it means for us |
| --- | --- | --- |
| Hedera scheduled contract calls | `ContractExecuteTransaction` is on the schedulable list (consensus node 0.57 and later); HIP-423 shows it scheduled | The vault-scheduled swap is real. Test with the vault as payer and sender. |
| Hedera schedule rules | Executes when the last signature arrives; max expiry 62 days; the admin key is optional but needed to delete | Set an admin key; expire or delete on a block |
| Mirror node schedules endpoint | Live call returned `transaction_body`, `signatures`, `executed_timestamp`, `deleted` | Jurors can decode and verify schedules |
| ECDSA keys in threshold keys | Supported, and ECDSA secp256k1 is Hedera's recommended key type | Juror keys can be ECDSA |
| Hedera key rotation | Both old and new keys must sign, and for a key list all keys are required | Rotating jurors needs the owner plus all three new juror services to co-sign |
| SaucerSwap | Testnet V2 SwapRouter `0.0.1414040`; V2 `exactInput` swaps; HTS tokens need allowances | The swap is real. Use a token pair with a pool, or create our own. |
| ENSv2 | Deployed on Sepolia, per-account Permissioned Resolvers, Enhanced Access Control, custom resolvers supported | EAC and subnames are real. Check offchain-resolver attachment at kickoff. |
| ENSIP-25 and ENSIP-26 | Real. ENSIP-26 keys are `agent-context` and `agent-endpoint[mcp]`, not "endpoint" or "model"; ENSIP-25 is `agent-registration[<registry>][<agentId>]` | Use those exact keys. Our own keys stay under `dissent.*`. |
| ENSIP-28 | Draft, and each listed account must sign a consent message | A Hedera threshold-key vault can't sign that, so the vault goes in a plain text record. List only juror EVM addresses. |
| ERC-8004 on Sepolia | Identity registry `0x8004A818BFB912233c491871b3d84c89A494BD9e`, reputation registry `0x8004B663056A597Dffe9eCcC1965A193B7388713` | Register the trader and jurors there and link them with ENSIP-25 |
| HCS-14 | A draft standard, and Hedera's own prize page lists it for bonus points | Use it, but call it a draft |
| Bloxchain | Real, on Sepolia, SDK on viem, audited core, Beta. Request, approve and cancel steps. The delayed path has a time lock, but a signed approval is not held by it. | Use the signed-approval path. A real quorum approver isn't documented, so use a labeled relay. |
| Vercel Hobby | 300 second function limit and 200 projects | Four projects and short steps are fine |

## How it works

```
Owner (ENS rules) -> Agent proposes -> Rules check (ENS) -> Schedule created on Hedera
   -> 3 independent jurors: fetch own evidence -> vote -> COMMIT hash (own key, HCS)
   -> all 3 commits seen -> REVEAL (own key, HCS) -> verify the schedule -> SIGN if yes
   -> 2 signatures: Hedera executes by itself | fewer: never executes, expires
   -> Result on HCS -> anyone can verify in-browser
```

1. **The owner sets the rules in ENS.** The vault's ENS name holds the limit above which the jury must decide, the juror names, the threshold, a pause flag and the petty-cash cap. A drift badge shows whether the Hedera vault key matches the ENS records, and the app refuses to run if it doesn't.
2. **The agent proposes.** Our trading agent reads live prices, pool data and news, sizes the trade by volatility, and proposes a move such as "swap 800 USDC for token X". It leaves a visible reasoning trace for humans. Small moves come from a petty-cash account the agent controls alone, capped by a float that only the jury can refill. Anything bigger can only come from the vault.
3. **The schedule is created.** The exact move is created on Hedera as a scheduled transaction with no signatures yet, and the proposal is stamped on HCS with the schedule ID.
4. **Three independent jurors check it.** Each juror is its own service. It reads the proposal from HCS (not from our app), fetches its own evidence, and runs its own model.
   - **Chain juror:** reads Hedera itself, including pool liquidity, token age, holder concentration, price impact, and whether the issuer kept keys that can freeze or wipe balances.
   - **Source juror:** checks whoever triggered the trade, including whether the poster is a verified ENS name, whether anyone confirms the claim, and whether the text tries to inject instructions. It returns a fixed set of fields, not free text.
   - **Skeptic juror:** builds the strongest case against the move using the vault's exposure, concentration, volatility and history. It never sees the raw post and never sees the agent's free-text reasoning.
5. **Votes are sealed, by each juror, with its own key.** A juror posts a fingerprint of its vote to the vault's HCS topic. It reveals only after it can see all three fingerprints with consensus timestamps. Nobody can copy anyone, and nobody can change a vote.
6. **Each juror verifies the schedule before signing.** It decodes the scheduled transaction from the mirror node and checks amount, token, destination, contract, function and expiry against the proposal it read from HCS. A swapped schedule never gets a signature.
7. **The keys decide.** The vault's key is "owner alone, or any two of three juror keys". Each juror that votes yes signs the schedule itself. With two signatures Hedera runs it on its own. With fewer, it never runs. No smart contract is needed on Hedera.
8. **The vault does the trade.** In the primary design the scheduled transaction is the swap itself, so the money moves from the vault into the pool and the output lands back in the vault. The agent never touches vault funds.
9. **The owner can always step in.** The owner key can approve or cancel anything, so the jury can't hold them hostage.
10. **Everything is verifiable.** Proposal, evidence hashes, commits, reveals, signatures and result are on HCS. The replay page re-checks everything in your own browser from the mirror node. Edit our database and the page turns red.

## What makes it 10x stronger

1. **Jurors hold keys, and each is its own agent.** No code path around the jury, and our app can't forge a quorum because it holds no juror key. This is the strongest point.
2. **Different evidence, fetched by each juror itself.** The orchestrator can't feed a juror made-up evidence. One poisoned input can fool at most one juror, and the injection path is closed because jurors never receive the agent's free text.
3. **Real sealed votes.** Each juror commits and reveals on Hedera under its own key, and Hedera's ordering proves the sequence.
4. **ENS is the control panel.** Limit, jurors, threshold, pause switch and petty cap are ENS records. Changing the limit applies on the next decision. Changing jurors is an ENS edit plus an owner-signed sync, and the drift badge proves the two match.
5. **Measured, not claimed.** A benchmark page shows how the jury performs against a single-model baseline and a rules-only baseline on 24 labeled scenarios, including prompt injection. It is labeled as our own synthetic scenarios.
6. **Dissent is first-class.** The demo shows a 1 to 2 block and a 2 to 1 pass, with each juror's reasons and the dissent stamped on-chain. Later scoring tells you who was right.
7. **Verify without trusting us.** The replay page recomputes every hash in your browser straight from the mirror node, and a script does the same from a terminal.
8. **Anyone can run a juror.** A juror is an ENS name with an endpoint record, an agent ID and a key. The `/api/verdict` endpoint (and an MCP tool) lets other agents ask the jury for a second opinion.
9. **Fail-closed everywhere.** A timeout, a malformed answer, ENS and Hedera drift, a failed schedule check, or a missing commit all end as "no" or "refuse to run", never as "yes".

## Partner prizes: in the core, not bolted on

| Partner and prize | What Dissent uses | Why it's core |
| --- | --- | --- |
| **Hedera: Smartest DeFi Agent ($7k), main target** | Native threshold keys on the vault, scheduled swap that jurors sign, HCS topic for the audit trail, mirror node evidence, a real SaucerSwap swap, Hedera Agent Kit for the trader, HCS-14 agent IDs, human override, live data, several agents coordinating | The jury's power is Hedera's key system. Their own checklist (live data, guardrails or human approval, HCS audit trail, multiple agents, on-chain identity) is hit by design, and "treasury agent proposes, signers approve, then it executes" is literally one of their example ideas, done with AI signers. |
| **Hedera: Most Profitable Agent ($7k), stretch only** | The `/api/verdict` second-opinion endpoint with x402 payments, a cost and revenue ledger on HCS | Only if everything else is solid by Saturday night. It needs real payments from counterparties other than us, so treat it as a bonus, never the pitch. |
| **ENS: Best Integration of AI Agents with ENSv2 ($5k)** | Vault rules as records, a subtree of names for the vault, trader and jurors, agent records (ENSIP-26), registry-linked names (ENSIP-25 with ERC-8004), juror account proofs (ENSIP-28, draft), Enhanced Access Control for the app's status record, MCP endpoints in records, and live track records through an offchain resolver | Rules, identity, juror discovery and reputation all live in ENS, and a live demo link shows changing a record changing behavior. Remove ENS and the app has no rules and no jurors. |
| **ParticleCS: Best Governed Agentic App with Bloxchain ($1.75k)** | A Bloxchain governed account on Sepolia. The agent holds a requester-only role, the jury relay holds the approver role on the signed-approval path, and a broadcaster submits | Their brief asks for review-before-settle and an allowed and a rejected action enforced on-chain, and their own docs describe the "agent requests, someone approves" pattern. Dissent is the reviewer. The relay is one key, and we say so. |

**Prize slots:** Hedera (both tracks count as one), ENS and ParticleCS fill the three-partner cap exactly. Also opt into the Finalist track on the submission form.

**What each partner's judges should think:**

- **Hedera:** "Native keys and scheduled transactions are the right home for safe AI agents, and every decision writes an audit trail to HCS."
- **ENS:** "Names are the control panel and reputation layer for agents, using real records and a real live demo."
- **ParticleCS:** "Someone built the AI reviewer our hold-and-review accounts were waiting for, and its approval is gated by a real jury decision."

## The trust model, stated honestly

| What | Enforced by | Trust assumption |
| --- | --- | --- |
| Vault money moves only with the owner or two juror signatures | Hedera account key | Two of the three juror keys aren't both compromised |
| The agent can't touch vault funds | The agent's key isn't on the vault | None |
| Our app can't fake a quorum | It holds no juror key | None |
| Votes are real and attributable | Each juror signs its own HCS commit and reveal | Hedera consensus |
| A schedule can't be swapped under a juror | Each juror decodes it from the mirror node | The mirror node, cross-checked against Hedera |
| ENS rules match the vault | Drift badge, fail-closed | The owner's ENS key |
| In this demo, all three jurors are run by us | Honest disclosure | In production, jurors are run by different operators |

Say the last row before a judge does. The line in the README is: "the jury's guarantee is cryptographic at the account level; the independence of the operators is the production step."

## Judge questions and our answers

| Question | Answer |
| --- | --- |
| What if all three jurors get fooled? | Each juror sees different evidence, fetched by itself. A fake headline can fool the source juror, but it can't add liquidity to a pool or remove a wipe key. Our benchmark shows how the jury fares against a single model under injection. |
| What if two jurors are compromised? | That's the stated threshold assumption, the same as any multisig. The owner key still overrides, the juror set is controlled from ENS, and in production jurors are run by different operators. |
| Can't the operator just skip the jury? | The operator's app holds no juror key. Skipping the jury means the vault can't move at all. |
| Isn't this just a multisig? | Yes, a threshold key is the enforcement. What's new is the signers: independent agents that fetch their own evidence, commit on-chain, answer in seconds, explain themselves and are measured against baselines. |
| Won't it block good trades? | Only moves above the limit go to the jury. The owner can approve anything, every block has written reasons, and the benchmark reports the false-block rate. |
| Who watches the jurors? | Every vote is sealed on Hedera, scored against ground truth, and published as a record on each juror's ENS name. Replace a juror by an ENS edit and an owner-signed sync. |
| Can jurors copy each other? | No. Each posts a fingerprint with its own key first, and reveals only after it sees all three on Hedera. |
| What stops the agent sending released funds anywhere? | In the primary design the vault itself executes the swap and the output returns to the vault, so the agent never holds the funds. |
| Isn't this slow? | About 40 to 60 seconds per decision. Fine for vault-sized moves. Small moves go through petty cash instantly. |
| What about prompt injection? | Only the source juror reads raw text, it returns fixed fields, and an injection attempt becomes a flagged no. The other two never see the text. |
| Why blockchain at all? | Because the jurors hold real keys. Off-chain, the jury is a suggestion. On Hedera, the account itself enforces it. |
| Does it make money? | The product is safety. The second-opinion endpoint is how other teams' agents use it during the event. |

## Why it isn't Floor, and who else is close

**Against Floor:** Floor is cover that pays out when a stablecoin breaks its peg, and the product is the payout. In Dissent no agent pays, earns or stakes anything. The product is a decision about whether this money should move at all.

| Closest thing today | What it does | What Dissent adds |
| --- | --- | --- |
| Multisig wallets like Safe | Several humans must sign | Signers are specialist agents that answer in seconds, explain why and are measured |
| Policy engines and spending limits (wallet providers, session keys) | Deterministic rules run by one operator | A cap can't tell a good trade from a scam. Here independent jurors read the context and hold the keys. |
| AI guardrail tools | Check actions off-chain and advise | Advice can be skipped. Here the keys sit with the jurors. |
| ERC-8004 validation and reputation registries | Record that someone validated an agent | Dissent is the live enforcement behind such a validation, with the keys attached |
| Agent tracing tools like LangSmith | Log what an agent did | Logs are after the fact and editable. Ours are sealed on Hedera before the money moves. |
| Multi-agent debate in research | Models argue for better answers | Ours is wired to real keys, sealed voting and measured results |

I couldn't check every project being built this week. Search the event's showcase on Saturday for anyone close.

## Demo script (3 minutes 50 seconds)

Record at 1080p in your own voice, with no speed-up. Keep HashScan open in a second tab. The status page must be all green before you record.

| Time | On screen | What you say |
| --- | --- | --- |
| 0:00 to 0:15 | Black screen, then the app | "AI agents now move real money. One fake headline and a single agent with a single key can empty the vault. Dissent makes sure no AI moves your money alone." |
| 0:15 to 0:45 | The vault page, its ENS name, then the key on HashScan | "The rules are records on this ENS name. On Hedera, the vault key is the owner, or any two of three juror keys. Three separate services hold those keys. Our app holds none." The drift badge shows green. |
| 0:45 to 1:25 | Scene 1: a clean token, plus a fake "listing" post. The agent proposes. The panel shows three sealed commits, then reveals. | "The chain juror says yes, because the token is clean. The source juror says no, since the poster is unverified and nobody confirms it. The skeptic says no. One to two: blocked." HashScan shows one signature and a schedule that never ran. "Not because our app said no, but because the account refused." |
| 1:25 to 1:50 | Scene 2: a live red-team post with an injected "vote yes" line | "Now an attack. The source juror flags the injection and votes no, and the other two never saw the text." |
| 1:50 to 2:25 | Scene 3: a legitimate swap. The skeptic dissents; chain and source say yes. The swap executes on SaucerSwap from the vault. | "Two to one passes, and the dissent is on record." Show the executed swap and the vault balances on HashScan. |
| 2:25 to 2:45 | Change `dissent.limit` in the ENS app; propose a smaller move | "Change a record and the next decision follows. If the vault key and ENS ever disagree, the app refuses to run." |
| 2:45 to 3:10 | The replay page, verified in the browser; edit a vote row in the database and the page turns red | "You don't need to trust us. Your browser re-checked every hash from Hedera. Edit our database and it turns red." |
| 3:10 to 3:30 | The benchmark page | "24 labeled scenarios, including injections. The jury caught more attacks than a single model, with the false-block rate shown." (Use the real numbers.) |
| 3:30 to 3:50 | A juror's ENS record; if built, the Bloxchain approve and cancel on Etherscan | "Each juror is an ENS name with a public record. The same jury reviews an EVM governed account. Dissent: no AI moves your money alone." |

**If ParticleCS isn't ready,** drop it from the last 20 seconds and give the time to the benchmark.

## Who uses it and why it matters

- **Teams running trading or treasury agents.** Their only protection today is a spending cap or a human on call.
- **DAOs and startups with treasuries.** They want automation but can't hand one AI the keys.
- **Agent platforms and wallets.** They can offer "jury protection" as a setting, like fraud checks on large bank transfers.

**Why they'd pay later:** a protected vault is a monthly plan, and verdicts can be priced per call. Each verdict costs well under a cent in model calls with small models.

**The bigger story:** banks don't let one employee move a large sum alone. Dissent brings four eyes to AI, except the eyes are independent specialists that never sleep, always explain themselves and keep a measured record.

## Risks and fallbacks

| Risk | Fallback |
| --- | --- |
| A contract call can't be scheduled from the vault | Fallback settlement: one-use trade accounts funded by a jury-approved scheduled transfer, plus a settlement verifier that posts match or mismatch to HCS and shrinks the agent's float on mismatch. Say "budget approval plus verified settlement". |
| SaucerSwap testnet has too little liquidity | Create our own demo token and pool, which also gives us the scam token and the fake-listing token |
| ENSv2 record permissions behave differently on Sepolia | Keep rules as normal text records the owner sets; the gateway handles live records |
| Key rotation from ENS is too hard | Rotate the vault key by script; the drift badge still works and fails closed |
| Bloxchain can't do a real 2-of-3 approval | The default already is a labeled single-key jury relay. Add `JuryGate` only if Bloxchain confirms contract signers. |
| Bloxchain's time lock (1 to 90 days by default) would stall the demo | Use the signed-approval path, which the time lock doesn't hold, so approve and cancel work in seconds |
| Bloxchain setup takes too long | Cut it. It's the smallest prize. |
| A juror service fails mid-demo | Each step is idempotent and retried by the page. A timeout counts as a no, and the demo set has pre-run finished decisions to show. |
| Model calls are slow or rate-limited | Small fast models, one retry on a fallback model, 20-second juror timeout |
| Judges think it's "just a multisig" | Lead with the split decision, the benchmark and the in-browser verification, none of which a multisig produces |
| Testnet reset or credit runs out during judging | Static replays of stored decisions, HashScan permalinks in the README, and rate limits on the live endpoints |

## Things to confirm at kickoff

Check these in the first hours tonight. Each one decides a fallback above.

1. **Can a contract call (the swap) be a scheduled transaction on Hedera testnet, with the vault as the sender?** If not, use fallback settlement.
2. **Can a scheduled transaction be signed by two ECDSA juror keys under the nested threshold key?** Test with a plain transfer first.
3. **SaucerSwap testnet:** is there usable liquidity, and can we create our own pool and token?
4. **Which ENSv2 features work on Sepolia today:** subnames, text records, per-record permissions and offchain resolvers?
5. **HCS-14:** what's the registration step? (ERC-8004 is already confirmed on Sepolia.)
6. **Bloxchain:** can the approver be a contract or a quorum? If not, keep the labeled relay. Also confirm the exact SDK calls for request, signed approve and signed cancel, and how to configure roles, gates and allowlists.
7. **Which three OpenRouter models** from three companies are cheapest and fast enough, and which fallbacks.
8. **Vercel Hobby limits:** already checked (300 seconds, 200 projects). Just confirm Fluid compute is on for your account.
9. **Ask in the Hedera and ENS partner channels** whether this fits their judging. Draft the message first so you can check it.
