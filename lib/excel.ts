import path from "path";
import ExcelJS from "exceljs";
import type { PlayerRecord } from "./types";

const TEMPLATE_PATH = path.join(
  process.cwd(),
  "data",
  "playbid_player_import_template.xlsx"
);

export function resolvePublicUrl(url: string, origin: string): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  const cleanOrigin = origin.replace(/\/+$/, "");
  const cleanPath = url.startsWith("/") ? url : `/${url}`;
  return `${cleanOrigin}${cleanPath}`;
}

export async function buildPlayersWorkbookBuffer(
  players: PlayerRecord[],
  origin: string
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(TEMPLATE_PATH);

  const sheet =
    workbook.getWorksheet("Players Import") || workbook.worksheets[0];
  if (!sheet) {
    throw new Error("Players Import worksheet not found in template.");
  }

  // Remove any placeholder rows below header row 1
  if (sheet.rowCount > 1) {
    sheet.spliceRows(2, sheet.rowCount - 1);
  }

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    const rowIdx = i + 2;
    const absolutePhotoUrl = p.hasPhoto
      ? resolvePublicUrl(p.photoUrl, origin)
      : "";

    const notesParts: string[] = [];
    if (p.notes) notesParts.push(p.notes);
    else {
      if (p.formNo) notesParts.push(`Form #${p.formNo}`);
      if (p.rawRole && p.rawRole.toLowerCase() !== p.role.toLowerCase()) {
        notesParts.push(`Raw Role: ${p.rawRole}`);
      }
      if (p.backName || p.backNo) {
        notesParts.push(
          `Jersey: ${p.backName || "-"} #${p.backNo || "-"}`
        );
      }
    }

    const row = sheet.getRow(rowIdx);
    row.values = [
      p.fullName || "",
      p.role || "",
      p.age ?? null,
      p.basePrice ?? null,
      p.battingStyle || "",
      p.bowlingStyle || "",
      absolutePhotoUrl,
      p.email || "",
      p.phoneNumber || "",
      p.matches ?? null,
      p.runs ?? null,
      p.wickets ?? null,
      p.strikeRate ?? null,
      p.economy ?? null,
      p.average ?? null,
      notesParts.join(" | "),
    ];
    row.commit();
  }

  // Apply dropdown validations on B, E, F for populated player rows (avoids trailing blank rows)
  for (let r = 2; r <= players.length + 1; r++) {
    sheet.getCell(`B${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      showInputMessage: true,
      showErrorMessage: true,
      formulae: ['"Batter,Bowler,AllRounder,WicketKeeper,WicketKeeperBatter"'],
    };
    sheet.getCell(`E${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      showInputMessage: true,
      showErrorMessage: true,
      formulae: ['"RightHanded,LeftHanded"'],
    };
    sheet.getCell(`F${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      showInputMessage: true,
      showErrorMessage: true,
      formulae: [
        '"RightArmFast,RightArmMedium,RightArmSpin,LeftArmFast,LeftArmMedium,LeftArmSpin,None"',
      ],
    };
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
