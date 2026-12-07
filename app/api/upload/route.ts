import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const playerId = String(formData.get("playerId") || "player");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "No image file provided" },
        { status: 400 }
      );
    }

    const ext =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
        ? "webp"
        : "jpg";
    const filename = `player-${playerId}-${Date.now()}.${ext}`;

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await put(`ppl-photos/${filename}`, file, {
        access: "public",
        contentType: file.type || "image/jpeg",
      });
      return NextResponse.json({ url: blob.url, storage: "vercel-blob" });
    }

    if (process.env.VERCEL) {
      return NextResponse.json(
        {
          error:
            "Vercel Blob is not configured (missing BLOB_READ_WRITE_TOKEN). Paste an external image URL or connect Vercel Blob storage.",
        },
        { status: 400 }
      );
    }

    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    fs.mkdirSync(uploadsDir, { recursive: true });
    const bytes = await file.arrayBuffer();
    fs.writeFileSync(path.join(uploadsDir, filename), Buffer.from(bytes));
    return NextResponse.json({
      url: `/uploads/${filename}`,
      storage: "local",
    });
  } catch (err) {
    console.error("POST /api/upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload photo" },
      { status: 500 }
    );
  }
}
