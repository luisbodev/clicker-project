import { ImageResponse } from "next/og";

export const alt = "Clicker. Tu ruta de siempre, mejor compartida.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 80px",
          background: "#f7f9f4",
          color: "#12263a",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 64,
              height: 64,
              borderRadius: 20,
              background: "#c6f36b",
              fontWeight: 800,
              fontSize: 48,
            }}
          >
            c
          </div>
          <span style={{ fontSize: 46, fontWeight: 700, letterSpacing: -2 }}>
            clicker
          </span>
          <span
            style={{
              marginLeft: "auto",
              border: "1px solid #d7dfcf",
              borderRadius: 32,
              padding: "12px 20px",
              fontSize: 22,
            }}
          >
            Hecho para compartir el camino
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 76, fontWeight: 700, letterSpacing: -4 }}>
            Tu ruta de siempre,
          </span>
          <span
            style={{
              fontSize: 76,
              fontWeight: 700,
              letterSpacing: -4,
              color: "#456b23",
            }}
          >
            mejor compartida.
          </span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 26,
          }}
        >
          <span>Lourdes → San Salvador</span>
          <span
            style={{
              borderRadius: 30,
              padding: "18px 28px",
              background: "#12263a",
              color: "#ffffff",
              fontSize: 22,
            }}
          >
            Explorá la demo
          </span>
        </div>
      </div>
    ),
    size,
  );
}
