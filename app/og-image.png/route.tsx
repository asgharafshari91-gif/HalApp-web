import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const dynamic = "force-static";

export async function GET() {
  const logo = await readFile(
    join(process.cwd(), "public/android-chrome-512x512.png"),
  );
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: "56px 68px",
        color: "#fff",
        backgroundImage: "linear-gradient(115deg, #052c27, #0d6049)",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        {/* The existing brand asset is embedded so generation needs no external request. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`data:image/png;base64,${logo.toString("base64")}`}
          width={88}
          height={88}
          alt="HalApp"
          style={{ borderRadius: 22 }}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 38, fontWeight: 700 }}>HalApp</div>
          <div style={{ fontSize: 16, letterSpacing: 3, color: "#e7d3a0" }}>
            LİSTER
          </div>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 76,
          letterSpacing: -3,
          lineHeight: 1.08,
          fontWeight: 700,
        }}
      >
        <div>Türkiye’nin Dijital</div>
        <div>Toptancı Hali</div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: "1px solid #ffffff35",
          paddingTop: 24,
          fontSize: 23,
        }}
      >
        <div style={{ color: "#d1e8dc" }}>Meyve · Sebze · Tarım ürünleri</div>
        <div style={{ color: "#f4dfac", fontWeight: 700 }}>halapp.app</div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" },
    },
  );
}
