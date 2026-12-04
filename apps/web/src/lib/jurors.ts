import type { JurorRole } from "@dissent/shared/constants";

// What each juror is for and what it can see. Static by design: this is the description, not the data.
export const JUROR_META: Record<JurorRole, { tagline: string; sees: string[] }> = {
  chain: {
    tagline: "Reads facts a post can't change.",
    sees: ["Token keys and age", "Holder spread", "Pool reserves and price impact", "The vault's real key"],
  },
  source: {
    tagline: "Doubts who said it.",
    sees: ["The trigger post", "Who posted it, and whether the name is verified", "Cross-feed confirmation", "An injection scan"],
  },
  skeptic: {
    tagline: "Votes yes only if it can't find a concrete risk.",
    sees: ["Structured proposal fields only", "Vault exposure and concentration", "Recent decisions"],
  },
};

export const companyOf = (model: string) => (/^(gpt|o\d|chatgpt)/i.test(model) ? "OpenAI" : /claude/i.test(model) ? "Anthropic" : /gemini/i.test(model) ? "Google" : /llama/i.test(model) ? "Meta" : "Unknown");
