# PPL Season 7 — Player Data & Verification Manager

Web application for managing, verifying, and exporting the **180 Pathanwadi Premier League (Season 7)** player registrations extracted from handwritten scanned forms.

## Features
- **180 Extracted Player Profiles**: Name, role, mobile number, batting/bowling styles, jersey details, and cropped player portraits (`public/photos/`).
- **Side-by-Side Verification Studio**: Inspect the original handwritten form scan (`public/forms/`) alongside editable fields, flag/verify records, and re-crop player photos directly from the scan.
- **Direct Photo Replacement**: Upload a new photo, paste an image URL, or re-crop from the scanned form on any player card or table row.
- **PlayBid Excel Export (`/api/export`)**: Generates `.xlsx` matching `Players Import` with all 16 template columns, Excel dropdown validations, and full public `PhotoUrl` links.

## Persistent Storage & Vercel Deployment
1. Import this repository (`MU124/PPL`) into Vercel.
2. Connect a PostgreSQL database (Vercel Postgres / Neon) so `POSTGRES_URL` or `DATABASE_URL` is set — the app automatically creates the `players` table and seeds all 180 records on first request.
3. Connect **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`) so newly uploaded or re-cropped player photos receive persistent public URLs.
4. All 180 extracted portraits (`public/photos/player-001.jpg` … `player-180.jpg`) are served directly as permanent static URLs on your Vercel domain.
