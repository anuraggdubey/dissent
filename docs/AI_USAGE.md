# AI usage

Dissent was built for ETHGlobal Agentic Markets. This file says where AI helped.

## In the product

- Each juror service calls a small LLM through OpenRouter and must return strict JSON. Hard rules run in code before the model.
- The trading agent uses an OpenAI model through the Hedera Agent Kit to read signals and propose moves.

## In development

- Claude Code assisted with scaffolding, shared types, setup scripts and tests. All output was reviewed, run and committed by the author.
- Architecture, the threat model, the jury design and the demo plan are the author's own, written in `docs/`.

This file is updated as the build goes on.
