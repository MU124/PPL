import { NextRequest, NextResponse } from "next/server";
import { createPlayer, getPersistenceMode, listPlayers } from "@/lib/db";
import type { PlayerRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const players = await listPlayers();
    const persistenceMode = getPersistenceMode();
    const stats = {
      total: players.length,
      verified: players.filter((p) => p.verified).length,
      needsReview: players.filter((p) => p.needsReview && !p.verified).length,
      missingRole: players.filter((p) => !p.role).length,
      invalidPhone: players.filter((p) => !/^\d{10}$/.test(p.phoneNumber)).length,
      missingPhoto: players.filter((p) => !p.hasPhoto || !p.photoUrl).length,
    };
    return NextResponse.json({ players, persistenceMode, stats });
  } catch (err) {
    console.error("GET /api/players error:", err);
    return NextResponse.json(
      { error: "Failed to load players" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<PlayerRecord>;
    const fullName = String(body.fullName ?? "").trim();
    if (!fullName) {
      return NextResponse.json(
        { error: "FullName is required" },
        { status: 400 }
      );
    }

    const existing = await listPlayers();
    const nextPage =
      existing.reduce((max, p) => Math.max(max, p.page), 0) + 1;

    const created = await createPlayer({
      page: body.page ?? nextPage,
      formNo: String(body.formNo ?? "").trim(),
      fullName,
      rawRole: String(body.rawRole ?? body.role ?? "").trim(),
      role: (body.role as PlayerRecord["role"]) ?? "",
      age: body.age ?? null,
      basePrice: body.basePrice ?? null,
      battingStyle: (body.battingStyle as PlayerRecord["battingStyle"]) ?? "",
      bowlingStyle: (body.bowlingStyle as PlayerRecord["bowlingStyle"]) ?? "",
      photoUrl: String(body.photoUrl ?? "").trim(),
      formImageUrl: String(body.formImageUrl ?? "").trim(),
      email: String(body.email ?? "").trim(),
      phoneNumber: String(body.phoneNumber ?? "").replace(/\D/g, ""),
      matches: body.matches ?? null,
      runs: body.runs ?? null,
      wickets: body.wickets ?? null,
      strikeRate: body.strikeRate ?? null,
      economy: body.economy ?? null,
      average: body.average ?? null,
      notes: String(body.notes ?? "").trim(),
      backName: String(body.backName ?? "").trim(),
      backNo: String(body.backNo ?? "").trim(),
      tshirtSize: String(body.tshirtSize ?? "").trim(),
      trackSize: String(body.trackSize ?? "").trim(),
      address: String(body.address ?? "").trim(),
      hasPhoto: Boolean(body.photoUrl),
      verified: Boolean(body.verified),
      needsReview: Boolean(body.needsReview),
      confidenceNote: String(body.confidenceNote ?? "Added manually").trim(),
    });

    return NextResponse.json({ player: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create player";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
