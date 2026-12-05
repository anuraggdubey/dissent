import { cn } from "@/lib/cn";

/**
 * The three jurors as small hard-hat characters. Flat shapes only, so they stay crisp at any size.
 * `mood` changes the face: idle, working (eyes down), yes (smile), no (flat mouth).
 */
const ROLE = {
  chain: { body: "#3b5bff", hat: "#ffc933", cheek: "#ff9f8a" },
  source: { body: "#7a5cff", hat: "#ffc933", cheek: "#ff9f8a" },
  skeptic: { body: "#f08a24", hat: "#ffc933", cheek: "#ff9f8a" },
} as const;

export type JurorRole = keyof typeof ROLE;
export type Mood = "idle" | "working" | "yes" | "no";

export function Juror({ role, mood = "idle", className }: { role: JurorRole; mood?: Mood; className?: string }) {
  const c = ROLE[role];
  return (
    <svg viewBox="0 0 80 96" className={cn("shrink-0", className)} role="img" aria-label={`${role} juror`}>
      {/* body */}
      <path d="M14 96c0-18 11-30 26-30s26 12 26 30z" fill={c.body} />
      <path d="M33 68l7 10 7-10" fill="#fff" opacity=".9" />
      {/* head */}
      <circle cx="40" cy="40" r="22" fill="#ffe0c2" />
      <circle cx="29" cy="46" r="3.4" fill={c.cheek} opacity=".55" />
      <circle cx="51" cy="46" r="3.4" fill={c.cheek} opacity=".55" />
      {/* hard hat */}
      <path d="M16 36c0-13 10-22 24-22s24 9 24 22z" fill={c.hat} />
      <rect x="12" y="34" width="56" height="6" rx="3" fill="#f2b11a" />
      <rect x="36" y="10" width="8" height="14" rx="3" fill="#f2b11a" />
      {/* face */}
      {mood === "working" ? (
        <>
          <path d="M31 43q3 2 6 0M43 43q3 2 6 0" stroke="#2a2a33" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <circle cx="40" cy="52" r="2" fill="#2a2a33" />
        </>
      ) : (
        <>
          <circle cx="33" cy="43" r="2.6" fill="#2a2a33" />
          <circle cx="47" cy="43" r="2.6" fill="#2a2a33" />
          {mood === "no" ? (
            <path d="M34 53h12" stroke="#2a2a33" strokeWidth="2.4" strokeLinecap="round" />
          ) : (
            <path d={mood === "yes" ? "M32 50q8 9 16 0" : "M35 51q5 4 10 0"} stroke="#2a2a33" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          )}
        </>
      )}
    </svg>
  );
}

/** The wide scene for the top of the status page: jurors on a pipeline that ends at the vault. */
export function StatusScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 260" className={cn("w-full", className)} role="img" aria-label="Three jurors keeping a payment pipeline running into the vault" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#eef1ff" />
          <stop offset="1" stopColor="#f7f7f5" />
        </linearGradient>
      </defs>
      <rect width="1200" height="260" fill="url(#sky)" />

      {/* pipes in the back */}
      <g fill="none" stroke="#dfe3f5" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-20 70h220q30 0 30 30v40" />
        <path d="M330 -10v60q0 30 30 30h210" />
        <path d="M700 30h160q30 0 30 30v60" />
        <path d="M920 -10v40" />
        <path d="M1000 90h220" />
      </g>
      <g fill="#cfd5ee">
        <circle cx="230" cy="140" r="9" />
        <circle cx="570" cy="80" r="9" />
        <circle cx="890" cy="120" r="9" />
      </g>

      {/* conveyor */}
      <rect x="0" y="206" width="1200" height="14" fill="#c9cfe8" />
      <rect x="0" y="220" width="1200" height="40" fill="#dfe3f5" />
      <g fill="#b6bde0">
        {Array.from({ length: 24 }).map((_, i) => (
          <circle key={i} cx={25 + i * 50} cy="240" r="6" />
        ))}
      </g>

      {/* coins on the belt */}
      <g>
        <circle cx="120" cy="190" r="14" fill="#ffc933" />
        <circle cx="120" cy="190" r="8" fill="none" stroke="#f2b11a" strokeWidth="3" />
        <circle cx="470" cy="190" r="14" fill="#ffc933" />
        <circle cx="470" cy="190" r="8" fill="none" stroke="#f2b11a" strokeWidth="3" />
        <circle cx="820" cy="190" r="14" fill="#ffc933" />
        <circle cx="820" cy="190" r="8" fill="none" stroke="#f2b11a" strokeWidth="3" />
      </g>

      {/* the three jurors */}
      <g transform="translate(250 112) scale(1.05)">
        <Juror2 role="chain" />
      </g>
      <g transform="translate(540 104) scale(1.1)">
        <Juror2 role="source" />
      </g>
      <g transform="translate(700 112) scale(1.05)">
        <Juror2 role="skeptic" />
      </g>

      {/* the vault */}
      <g transform="translate(980 66)">
        <rect width="150" height="150" rx="22" fill="#3b5bff" />
        <rect x="12" y="12" width="126" height="126" rx="14" fill="#5a76ff" />
        <circle cx="75" cy="75" r="40" fill="#3b5bff" />
        <circle cx="75" cy="75" r="30" fill="#fff" opacity=".18" />
        <g stroke="#fff" strokeWidth="5" strokeLinecap="round">
          <path d="M75 45v60M45 75h60M54 54l42 42M96 54l-42 42" opacity=".85" />
        </g>
        <circle cx="75" cy="75" r="9" fill="#ffc933" />
        <rect x="-6" y="40" width="10" height="26" rx="4" fill="#2a47e0" />
        <rect x="-6" y="92" width="10" height="26" rx="4" fill="#2a47e0" />
      </g>
    </svg>
  );
}

/** Same character, drawn inside another SVG (no wrapping <svg>), for the scene. */
function Juror2({ role }: { role: JurorRole }) {
  const c = ROLE[role];
  return (
    <g>
      <path d="M14 96c0-18 11-30 26-30s26 12 26 30z" fill={c.body} />
      <path d="M33 68l7 10 7-10" fill="#fff" opacity=".9" />
      <circle cx="40" cy="40" r="22" fill="#ffe0c2" />
      <circle cx="29" cy="46" r="3.4" fill={c.cheek} opacity=".55" />
      <circle cx="51" cy="46" r="3.4" fill={c.cheek} opacity=".55" />
      <path d="M16 36c0-13 10-22 24-22s24 9 24 22z" fill={c.hat} />
      <rect x="12" y="34" width="56" height="6" rx="3" fill="#f2b11a" />
      <rect x="36" y="10" width="8" height="14" rx="3" fill="#f2b11a" />
      <circle cx="33" cy="43" r="2.6" fill="#2a2a33" />
      <circle cx="47" cy="43" r="2.6" fill="#2a2a33" />
      <path d="M35 51q5 4 10 0" stroke="#2a2a33" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </g>
  );
}
