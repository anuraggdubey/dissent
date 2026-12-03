import { ImageResponse } from "next/og";

export const alt = "Dissent: no AI moves your money alone";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0a0c11", color: "#ece9e0", padding: 72, fontFamily: "serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 36, color: "#d4ab52" }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: "#d4ab52", display: "flex" }} />
          Dissent
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 92, lineHeight: 1.05, letterSpacing: -2 }}>
          <span>No AI moves your</span>
          <span>money <span style={{ color: "#d4ab52", marginLeft: 22 }}>alone.</span></span>
        </div>
        <div style={{ display: "flex", gap: 36, fontSize: 28, color: "#8d92a3" }}>
          <span>2 of 3 jurors sign</span>
          <span>Sealed on Hedera</span>
          <span>Rules in ENS</span>
        </div>
      </div>
    ),
    size,
  );
}
