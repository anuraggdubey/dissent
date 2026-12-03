import { ImageResponse } from "next/og";

export const alt = "Dissent: no AI moves your money alone";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#fcfcfb",
          color: "#111113",
          padding: 76,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, fontWeight: 600, letterSpacing: -1 }}>
          <div style={{ width: 48, height: 48, borderRadius: 13, background: "#111113", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
            <div style={{ width: 7, height: 24, borderRadius: 4, background: "#fcfcfb" }} />
            <div style={{ width: 7, height: 24, borderRadius: 4, background: "#fcfcfb" }} />
            <div style={{ width: 7, height: 13, borderRadius: 4, background: "#fcfcfb", opacity: 0.45 }} />
          </div>
          Dissent
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 94, lineHeight: 1.0, letterSpacing: -4, fontWeight: 500 }}>
          <span>No AI moves your</span>
          <span>
            money <span style={{ color: "#4f46e5", marginLeft: 20 }}>alone.</span>
          </span>
        </div>
        <div style={{ display: "flex", gap: 14, fontSize: 24, color: "#6b6b73" }}>
          {["2 of 3 jurors sign", "Sealed on Hedera", "Rules in ENS"].map((t) => (
            <span key={t} style={{ border: "1px solid #e8e8e5", borderRadius: 999, padding: "10px 22px" }}>
              {t}
            </span>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
