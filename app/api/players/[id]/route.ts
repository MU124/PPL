import { NextRequest, NextResponse } from "next/server";
import { getPlayerById, updatePlayer } from "@/lib/db";
import type { PlayerRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isInteger(numId)) {
    return NextResponse.json({ error: "Invalid player ID" }, { status: 400 });
  }
  const player = await getPlayerById(numId);
  if (!player) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }
  return NextResponse.json({ player });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId)) {
      return NextResponse.json({ error: "Invalid player ID" }, { status: 400 });
    }

    const body = (await req.json()) as Partial<PlayerRecord>;
    const patch: Partial<PlayerRecord> = {};

    const stringFields = [
      "formNo",
      "fullName",
      "rawRole",
      "role",
      "battingStyle",
      "bowlingStyle",
      "photoUrl",
      "email",
      "notes",
      "backName",
      "backNo",
      "tshirtSize",
      "trackSize",
      "address",
      "confidenceNote",
    ] as const;

    for (const key of stringFields) {
      if (key in body && body[key] !== undefined) {
        (patch as Record<string, unknown>)[key] = String(body[key] ?? "").trim();
      }
    }

    if ("phoneNumber" in body && body.phoneNumber !== undefined) {
      patch.phoneNumber = String(body.phoneNumber ?? "").replace(/\D/g, "");
    }

    const numberFields = [
      "age",
      "basePrice",
      "matches",
      "runs",
      "wickets",
      "strikeRate",
      "economy",
      "average",
    ] as const;

    for (const key of numberFields) {
      if (key in body) {
        const val = body[key];
        (patch as Record<string, unknown>)[key] =
          val === null || val === undefined || String(val).trim() === ""
            ? null
            : Number(val);
      }
    }

    if ("hasPhoto" in body && typeof body.hasPhoto === "boolean") {
      patch.hasPhoto = body.hasPhoto;
    }
    if ("photoUrl" in patch && patch.photoUrl) {
      patch.hasPhoto = true;
    }
    if ("verified" in body && typeof body.verified === "boolean") {
      patch.verified = body.verified;
      if (body.verified) {
        patch.needsReview = false;
      }
    }
    if ("needsReview" in body && typeof body.needsReview === "boolean") {
      patch.needsReview = body.needsReview;
    }

    const updated = await updatePlayer(numId, patch);
    if (!updated) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }
    return NextResponse.json({ player: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update player";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
