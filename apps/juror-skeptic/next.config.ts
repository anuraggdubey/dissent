import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// One shared .env.local at the repo root for local dev. On Vercel, real env vars are used.
loadEnvConfig(path.resolve(process.cwd(), "../.."));

const config: NextConfig = {
  transpilePackages: ["@dissent/shared"],
};

export default config;
