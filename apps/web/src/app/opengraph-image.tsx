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
          background: "#070709",
          color: "#ededf0",
          padding: 76,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, fontWeight: 600, letterSpacing: -1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <div style={{ width: 8, height: 28, borderRadius: 4, background: "#ededf0" }} />
            <div style={{ width: 8, height: 28, borderRadius: 4, background: "#ededf0" }} />
            <div style={{ width: 8, height: 14, borderRadius: 4, background: "#ededf0", opacity: 0.35 }} />
          </div>
          Dissent
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 92, lineHeight: 0.98, letterSpacing: -4, fontWeight: 500 }}>
          <span>No AI moves your</span>
          <span>
            money <span style={{ color: "#6e8cff", marginLeft: 18 }}>alone.</span>
          </span>
        </div>
        <div style={{ display: "flex", gap: 44, fontSize: 18, color: "#55555f", letterSpacing: 2, textTransform: "uppercase", fontFamily: "monospace" }}>
          <span>2 of 3 jurors sign</span>
          <span>sealed on hedera</span>
          <span>rules in ens</span>
        </div>
      </div>
    ),
    size,
  );
}
