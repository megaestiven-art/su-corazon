import { ImageResponse } from "next/og";

export const alt = "Su Corazón · Las mejores historias comienzan con una conexión";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const HEART = "M50 88C24 69 7 53 7 33 7 19 18 9 31 9c8.6 0 15.2 4.4 19 11.2C53.8 13.4 60.4 9 69 9c13 0 24 10 24 24 0 20-17 36-43 55Z";

export default function OG() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#fff7f2,#ffd6e0)", gap: 60 }}>
      <svg width="300" height="300" viewBox="0 0 100 100"><path d={HEART} fill="#e8335c" /><g transform="translate(50 48.5) scale(.36) translate(-50 -48.5)"><path d={HEART} fill="#fff7f2" /></g></svg>
      <div style={{ display: "flex", flexDirection: "column", maxWidth: 640 }}>
        <div style={{ fontSize: 84, fontWeight: 700, color: "#1c1418" }}>Su Corazón</div>
        <div style={{ fontSize: 40, color: "#b3123f", marginTop: 16 }}>Las mejores historias comienzan con una conexión.</div>
      </div>
    </div>,
    size,
  );
}
