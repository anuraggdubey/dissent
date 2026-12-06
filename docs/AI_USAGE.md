# AI usage

Dissent was built for ETHGlobal Agentic Markets. This file says where AI helped.

## In the product

- Each juror service calls a small OpenAI model directly (through the Vercel AI SDK) and must return strict JSON. Hard rules run in code before the model. Models: `gpt-4.1-mini` (chain), `gpt-4o-mini` (source), `gpt-4.1` (skeptic).
- The trading agent uses an OpenAI model (`gpt-4.1-mini`, fallback `gpt-4o-mini`) through the Hedera Agent Kit to read signals and propose moves. Code, not the model, sizes every trade.
- The benchmark's single-model baseline is also an OpenAI model.

## In development

- Claude Code assisted with scaffolding, shared types, setup scripts and tests. All output was reviewed, run and committed by the author.
- The architecture, the threat model, the jury design and the demo plan are the author's own, written before the build started. The planning notes are private and are not in this repository.
