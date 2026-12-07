import fs from "fs";
import path from "path";
import { Pool } from "pg";
import type { PlayerRecord } from "./types";

const SEED_PATH = path.join(process.cwd(), "data", "players.seed.json");
const LOCAL_DB_PATH = path.join(process.cwd(), "data", "players.json");

function getPostgresUrl(): string | undefined {
  return (
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING
  );
}

let pool: Pool | null = null;
let schemaReady = false;

function getPool(): Pool | null {
  const url = getPostgresUrl();
  if (!url) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: url,
      ssl: url.includes("localhost") || url.includes("127.0.0.1")
        ? false
        : { rejectUnauthorized: false },
    });
  }
  return pool;
}

function loadSeedPlayers(): PlayerRecord[] {
  if (!fs.existsSync(SEED_PATH)) return [];
  const raw = fs.readFileSync(SEED_PATH, "utf-8");
  return JSON.parse(raw) as PlayerRecord[];
}

function rowToPlayer(row: Record<string, unknown>): PlayerRecord {
  return {
    id: Number(row.id),
    page: Number(row.page),
    formNo: String(row.form_no ?? ""),
    fullName: String(row.full_name ?? ""),
    rawRole: String(row.raw_role ?? ""),
    role: (row.role as PlayerRecord["role"]) ?? "",
    age: row.age !== null && row.age !== undefined ? Number(row.age) : null,
    basePrice:
      row.base_price !== null && row.base_price !== undefined
        ? Number(row.base_price)
        : null,
    battingStyle: (row.batting_style as PlayerRecord["battingStyle"]) ?? "",
    bowlingStyle: (row.bowling_style as PlayerRecord["bowlingStyle"]) ?? "",
    photoUrl: String(row.photo_url ?? ""),
    formImageUrl: String(row.form_image_url ?? ""),
    email: String(row.email ?? ""),
    phoneNumber: String(row.phone_number ?? ""),
    matches:
      row.matches !== null && row.matches !== undefined
        ? Number(row.matches)
        : null,
    runs:
      row.runs !== null && row.runs !== undefined ? Number(row.runs) : null,
    wickets:
      row.wickets !== null && row.wickets !== undefined
        ? Number(row.wickets)
        : null,
    strikeRate:
      row.strike_rate !== null && row.strike_rate !== undefined
        ? Number(row.strike_rate)
        : null,
    economy:
      row.economy !== null && row.economy !== undefined
        ? Number(row.economy)
        : null,
    average:
      row.average !== null && row.average !== undefined
        ? Number(row.average)
        : null,
    notes: String(row.notes ?? ""),
    backName: String(row.back_name ?? ""),
    backNo: String(row.back_no ?? ""),
    tshirtSize: String(row.tshirt_size ?? ""),
    trackSize: String(row.track_size ?? ""),
    address: String(row.address ?? ""),
    hasPhoto: Boolean(row.has_photo),
    verified: Boolean(row.verified),
    needsReview: Boolean(row.needs_review),
    confidenceNote: String(row.confidence_note ?? ""),
    updatedAt: row.updated_at
      ? new Date(String(row.updated_at)).toISOString()
      : new Date().toISOString(),
  };
}

async function ensurePostgresReady(db: Pool): Promise<void> {
  if (schemaReady) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY,
      page INTEGER NOT NULL,
      form_no TEXT NOT NULL DEFAULT '',
      full_name TEXT NOT NULL DEFAULT '',
      raw_role TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT '',
      age INTEGER,
      base_price INTEGER,
      batting_style TEXT NOT NULL DEFAULT '',
      bowling_style TEXT NOT NULL DEFAULT '',
      photo_url TEXT NOT NULL DEFAULT '',
      form_image_url TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone_number TEXT NOT NULL DEFAULT '',
      matches INTEGER,
      runs INTEGER,
      wickets INTEGER,
      strike_rate DOUBLE PRECISION,
      economy DOUBLE PRECISION,
      average DOUBLE PRECISION,
      notes TEXT NOT NULL DEFAULT '',
      back_name TEXT NOT NULL DEFAULT '',
      back_no TEXT NOT NULL DEFAULT '',
      tshirt_size TEXT NOT NULL DEFAULT '',
      track_size TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      has_photo BOOLEAN NOT NULL DEFAULT TRUE,
      verified BOOLEAN NOT NULL DEFAULT FALSE,
      needs_review BOOLEAN NOT NULL DEFAULT FALSE,
      confidence_note TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM players`
  );
  if (Number(countRes.rows[0]?.count ?? "0") === 0) {
    const seed = loadSeedPlayers();
    for (const p of seed) {
      await db.query(
        `INSERT INTO players (
          id, page, form_no, full_name, raw_role, role, age, base_price,
          batting_style, bowling_style, photo_url, form_image_url, email,
          phone_number, matches, runs, wickets, strike_rate, economy, average,
          notes, back_name, back_no, tshirt_size, track_size, address,
          has_photo, verified, needs_review, confidence_note, updated_at
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,
          $21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31
        ) ON CONFLICT (id) DO NOTHING`,
        [
          p.id,
          p.page,
          p.formNo,
          p.fullName,
          p.rawRole,
          p.role,
          p.age,
          p.basePrice,
          p.battingStyle,
          p.bowlingStyle,
          p.photoUrl,
          p.formImageUrl,
          p.email,
          p.phoneNumber,
          p.matches,
          p.runs,
          p.wickets,
          p.strikeRate,
          p.economy,
          p.average,
          p.notes,
          p.backName,
          p.backNo,
          p.tshirtSize,
          p.trackSize,
          p.address,
          p.hasPhoto,
          p.verified,
          p.needsReview,
          p.confidenceNote,
          p.updatedAt,
        ]
      );
    }
  }
  schemaReady = true;
}

function ensureLocalFile(): PlayerRecord[] {
  if (fs.existsSync(LOCAL_DB_PATH)) {
    return JSON.parse(fs.readFileSync(LOCAL_DB_PATH, "utf-8")) as PlayerRecord[];
  }
  const seed = loadSeedPlayers();
  try {
    fs.mkdirSync(path.dirname(LOCAL_DB_PATH), { recursive: true });
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(seed, null, 2));
  } catch {
    // Read-only filesystem (e.g. Vercel without DB configured)
  }
  return seed;
}

export function getPersistenceMode(): "postgres" | "local-json" | "ephemeral" {
  if (getPostgresUrl()) return "postgres";
  if (process.env.VERCEL) return "ephemeral";
  return "local-json";
}

export async function listPlayers(): Promise<PlayerRecord[]> {
  const db = getPool();
  if (db) {
    await ensurePostgresReady(db);
    const res = await db.query(`SELECT * FROM players ORDER BY page ASC, id ASC`);
    return res.rows.map(rowToPlayer);
  }
  return ensureLocalFile().sort((a, b) => a.page - b.page || a.id - b.id);
}

export async function getPlayerById(id: number): Promise<PlayerRecord | null> {
  const db = getPool();
  if (db) {
    await ensurePostgresReady(db);
    const res = await db.query(`SELECT * FROM players WHERE id = $1`, [id]);
    return res.rows[0] ? rowToPlayer(res.rows[0]) : null;
  }
  return ensureLocalFile().find((p) => p.id === id) ?? null;
}

export async function updatePlayer(
  id: number,
  patch: Partial<PlayerRecord>
): Promise<PlayerRecord | null> {
  const now = new Date().toISOString();
  const db = getPool();
  if (db) {
    await ensurePostgresReady(db);
    const existing = await getPlayerById(id);
    if (!existing) return null;
    const merged: PlayerRecord = { ...existing, ...patch, id, updatedAt: now };
    await db.query(
      `UPDATE players SET
        form_no=$2, full_name=$3, raw_role=$4, role=$5, age=$6, base_price=$7,
        batting_style=$8, bowling_style=$9, photo_url=$10, email=$11,
        phone_number=$12, matches=$13, runs=$14, wickets=$15, strike_rate=$16,
        economy=$17, average=$18, notes=$19, back_name=$20, back_no=$21,
        tshirt_size=$22, track_size=$23, address=$24, has_photo=$25,
        verified=$26, needs_review=$27, confidence_note=$28, updated_at=$29
      WHERE id=$1`,
      [
        id,
        merged.formNo,
        merged.fullName,
        merged.rawRole,
        merged.role,
        merged.age,
        merged.basePrice,
        merged.battingStyle,
        merged.bowlingStyle,
        merged.photoUrl,
        merged.email,
        merged.phoneNumber,
        merged.matches,
        merged.runs,
        merged.wickets,
        merged.strikeRate,
        merged.economy,
        merged.average,
        merged.notes,
        merged.backName,
        merged.backNo,
        merged.tshirtSize,
        merged.trackSize,
        merged.address,
        merged.hasPhoto,
        merged.verified,
        merged.needsReview,
        merged.confidenceNote,
        now,
      ]
    );
    return merged;
  }

  const players = ensureLocalFile();
  const idx = players.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const updated: PlayerRecord = { ...players[idx], ...patch, id, updatedAt: now };
  players[idx] = updated;

  if (process.env.VERCEL) {
    throw new Error(
      "Database not configured on Vercel. Connect Postgres (POSTGRES_URL) to persist edits."
    );
  }
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(players, null, 2));
  return updated;
}

export async function createPlayer(
  input: Omit<PlayerRecord, "id" | "updatedAt">
): Promise<PlayerRecord> {
  const now = new Date().toISOString();
  const db = getPool();
  if (db) {
    await ensurePostgresReady(db);
    const maxRes = await db.query<{ max_id: number | null }>(
      `SELECT MAX(id) AS max_id FROM players`
    );
    const nextId = (maxRes.rows[0]?.max_id ?? 0) + 1;
    const record: PlayerRecord = { ...input, id: nextId, updatedAt: now };
    await db.query(
      `INSERT INTO players (
        id, page, form_no, full_name, raw_role, role, age, base_price,
        batting_style, bowling_style, photo_url, form_image_url, email,
        phone_number, matches, runs, wickets, strike_rate, economy, average,
        notes, back_name, back_no, tshirt_size, track_size, address,
        has_photo, verified, needs_review, confidence_note, updated_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,
        $21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31
      )`,
      [
        record.id,
        record.page,
        record.formNo,
        record.fullName,
        record.rawRole,
        record.role,
        record.age,
        record.basePrice,
        record.battingStyle,
        record.bowlingStyle,
        record.photoUrl,
        record.formImageUrl,
        record.email,
        record.phoneNumber,
        record.matches,
        record.runs,
        record.wickets,
        record.strikeRate,
        record.economy,
        record.average,
        record.notes,
        record.backName,
        record.backNo,
        record.tshirtSize,
        record.trackSize,
        record.address,
        record.hasPhoto,
        record.verified,
        record.needsReview,
        record.confidenceNote,
        now,
      ]
    );
    return record;
  }

  if (process.env.VERCEL) {
    throw new Error(
      "Database not configured on Vercel. Connect Postgres (POSTGRES_URL) to add players."
    );
  }
  const players = ensureLocalFile();
  const nextId = players.reduce((m, p) => Math.max(m, p.id), 0) + 1;
  const record: PlayerRecord = { ...input, id: nextId, updatedAt: now };
  players.push(record);
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(players, null, 2));
  return record;
}
