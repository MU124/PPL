import { NextRequest, NextResponse } from "next/server";
import { listPlayers } from "@/lib/db";
import { buildPlayersWorkbookBuffer } from "@/lib/excel";

export const dynamic = "force-dynamic";

function resolveOrigin(req: NextRequest): string {
  const proto =
    req.headers.get("x-forwarded-proto") ||
    req.nextUrl.protocol.replace(":", "") ||
    "https";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (host) return `${proto}://${host}`;
  return req.nextUrl.origin;
}

export async function GET(req: NextRequest) {
  try {
    const scope = req.nextUrl.searchParams.get("scope") || "all";
    const allPlayers = await listPlayers();
    const filtered =
      scope === "verified" ? allPlayers.filter((p) => p.verified) : allPlayers;

    const origin = resolveOrigin(req);
    const buffer = await buildPlayersWorkbookBuffer(filtered, origin);

    const filename =
      scope === "verified"
        ? "ppl_season7_verified_players.xlsx"
        : "ppl_season7_all_players.xlsx";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/export error:", err);
    return NextResponse.json(
      { error: "Failed to generate Excel export" },
      { status: 500 }
    );
  }
}
