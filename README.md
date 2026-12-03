# Dissent

No AI moves your money alone.

Dissent puts a jury of three independent AI agents between a trading agent and the vault. The vault is a Hedera account whose key needs two of the three juror signatures. Every vote is sealed on Hedera, rules live in ENS, and anyone can re-verify a decision in the browser.

> Work in progress for the ETHGlobal Agentic Markets hackathon. Full README coming.

## Repository layout

| Folder | What it holds |
| --- | --- |
| `apps/` | Four Next.js projects: `web` (UI, orchestrator, ENS gateway) and three juror services |
| `packages/shared/` | Shared types, schemas, database schema and chain helpers |
| `contracts/` | Solidity contracts (Hardhat) |
| `scripts/` | One-time chain setup and verification scripts |
| `docs/` | Plans, architecture and AI usage notes |

## Getting started

```bash
pnpm install
cp .env.example .env.local   # then fill it in
pnpm dev                     # web on :3000
```
