export const ROLES = [
  "Batter",
  "Bowler",
  "AllRounder",
  "WicketKeeper",
  "WicketKeeperBatter",
] as const;

export type PlayerRole = (typeof ROLES)[number] | "";

export const BATTING_STYLES = ["RightHanded", "LeftHanded"] as const;
export type BattingStyle = (typeof BATTING_STYLES)[number] | "";

export const BOWLING_STYLES = [
  "RightArmFast",
  "RightArmMedium",
  "RightArmSpin",
  "LeftArmFast",
  "LeftArmMedium",
  "LeftArmSpin",
  "None",
] as const;
export type BowlingStyle = (typeof BOWLING_STYLES)[number] | "";

export interface PlayerRecord {
  id: number;
  page: number;
  formNo: string;
  fullName: string;
  rawRole: string;
  role: PlayerRole;
  age: number | null;
  basePrice: number | null;
  battingStyle: BattingStyle;
  bowlingStyle: BowlingStyle;
  photoUrl: string;
  formImageUrl: string;
  email: string;
  phoneNumber: string;
  matches: number | null;
  runs: number | null;
  wickets: number | null;
  strikeRate: number | null;
  economy: number | null;
  average: number | null;
  notes: string;
  backName: string;
  backNo: string;
  tshirtSize: string;
  trackSize: string;
  address: string;
  hasPhoto: boolean;
  verified: boolean;
  needsReview: boolean;
  confidenceNote: string;
  updatedAt: string;
}
