// Generates the thin route files for the three juror apps. Every app has the same shape; the logic
// lives in @dissent/shared/juror, so there is nothing role-specific to maintain here.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../apps");
const roles = ["chain", "source", "skeptic"];

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

for (const r of roles) {
  const app = path.join(root, `juror-${r}`, "src");

  for (const s of ["evaluate", "reveal", "sign"]) {
    write(
      path.join(app, "app/api", s, "route.ts"),
      `import { stepRoute } from "@dissent/shared/juror";\n\nexport const maxDuration = 60;\nexport const dynamic = "force-dynamic";\nexport const POST = stepRoute("${r}", "${s}");\n`,
    );
  }
  write(path.join(app, "app/api/consent/route.ts"), `import { consentRoute } from "@dissent/shared/juror";\n\nexport const dynamic = "force-dynamic";\nexport const POST = consentRoute("${r}");\n`);
  write(path.join(app, "app/api/health/route.ts"), `import { healthRoute } from "@dissent/shared/juror";\n\nexport const dynamic = "force-dynamic";\nexport const GET = healthRoute("${r}");\n`);
  write(path.join(app, "app/api/mcp/route.ts"), `import { mcpRoute } from "@dissent/shared/juror";\n\nexport const maxDuration = 60;\nexport const dynamic = "force-dynamic";\nexport const POST = mcpRoute("${r}");\n`);

  write(
    path.join(app, "instrumentation.ts"),
    `// Loads the shared root .env.local inside the server process (route handlers do not inherit it).
// Node-only imports stay inside the runtime check so the edge bundle never sees them.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const path = await import("node:path");
  const { loadEnvConfig } = await import("@next/env");
  loadEnvConfig(path.resolve(process.cwd(), "../.."));
}
`,
  );
  write(
    path.join(app, "app/layout.tsx"),
    `export const metadata = { title: "Dissent ${r} juror" };\n\nexport default function RootLayout({ children }: { children: React.ReactNode }) {\n  return (\n    <html lang="en">\n      <body>{children}</body>\n    </html>\n  );\n}\n`,
  );
  write(
    path.join(app, "app/page.tsx"),
    `export default function Page() {\n  return <p style={{ fontFamily: "monospace", padding: 24 }}>dissent ${r} juror · POST /api/evaluate, /api/reveal, /api/sign · GET /api/health</p>;\n}\n`,
  );
}
console.log("generated");
