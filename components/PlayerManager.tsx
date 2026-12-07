"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Download,
  CheckCircle2,
  AlertTriangle,
  LayoutGrid,
  Table as TableIcon,
  UserPlus,
  Phone,
  ShieldCheck,
  Database,
  FileSpreadsheet,
  SlidersHorizontal,
  Eye,
  Camera,
} from "lucide-react";
import { ROLES, type PlayerRecord, type PlayerRole } from "@/lib/types";
import VerificationModal from "./VerificationModal";
import AddPlayerModal from "./AddPlayerModal";
import ChangePhotoModal from "./ChangePhotoModal";

interface PlayerManagerProps {
  initialPlayers: PlayerRecord[];
  initialPersistenceMode: "postgres" | "local-json" | "ephemeral";
}

type StatusTab = "all" | "review" | "verified" | "issues";
type ViewMode = "grid" | "table";

const ROLE_BADGE_STYLES: Record<string, string> = {
  Batter: "bg-blue-50 text-blue-700 border-blue-200",
  Bowler: "bg-purple-50 text-purple-700 border-purple-200",
  AllRounder: "bg-emerald-50 text-emerald-700 border-emerald-200",
  WicketKeeper: "bg-amber-50 text-amber-800 border-amber-200",
  WicketKeeperBatter: "bg-orange-50 text-orange-800 border-orange-200",
};

export default function PlayerManager({
  initialPlayers,
  initialPersistenceMode,
}: PlayerManagerProps) {
  const [players, setPlayers] = useState<PlayerRecord[]>(initialPlayers);
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [roleFilter, setRoleFilter] = useState<PlayerRole | "ALL">("ALL");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [openInCropMode, setOpenInCropMode] = useState(false);
  const [photoEditPlayer, setPhotoEditPlayer] = useState<PlayerRecord | null>(
    null
  );
  const [showAddModal, setShowAddModal] = useState(false);
  const [toast, setToast] = useState<string>("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  const stats = useMemo(() => {
    const total = players.length;
    const verified = players.filter((p) => p.verified).length;
    const needsReview = players.filter((p) => !p.verified).length;
    const issues = players.filter(
      (p) => !p.role || !/^\d{10}$/.test(p.phoneNumber) || !p.hasPhoto
    ).length;
    return { total, verified, needsReview, issues };
  }, [players]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((p) => {
      if (statusTab === "review" && p.verified) return false;
      if (statusTab === "verified" && !p.verified) return false;
      if (
        statusTab === "issues" &&
        p.role &&
        /^\d{10}$/.test(p.phoneNumber) &&
        p.hasPhoto
      ) {
        return false;
      }
      if (roleFilter !== "ALL" && p.role !== roleFilter) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.phoneNumber.includes(q) ||
        p.formNo.toLowerCase().includes(q) ||
        p.backName.toLowerCase().includes(q) ||
        p.rawRole.toLowerCase().includes(q) ||
        String(p.page) === q
      );
    });
  }, [players, search, statusTab, roleFilter]);

  const selectedIndex = useMemo(
    () => filtered.findIndex((p) => p.id === selectedId),
    [filtered, selectedId]
  );
  const selectedPlayer =
    selectedIndex >= 0
      ? filtered[selectedIndex]
      : players.find((p) => p.id === selectedId) ?? null;

  async function quickVerify(player: PlayerRecord, e: React.MouseEvent) {
    e.stopPropagation();
    const nextVal = !player.verified;
    try {
      const res = await fetch(`/api/players/${player.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verified: nextVal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update");
      setPlayers((prev) =>
        prev.map((item) => (item.id === player.id ? data.player : item))
      );
      showToast(
        nextVal
          ? `Verified ${data.player.fullName}`
          : `Marked ${data.player.fullName} for review`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed");
    }
  }

  function handleSaved(updated: PlayerRecord, moveNext?: boolean) {
    const nextIdx = selectedIndex + 1;
    const nextCandidate =
      moveNext && nextIdx < filtered.length ? filtered[nextIdx] : null;
    setPlayers((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    showToast(`Saved ${updated.fullName}`);
    if (nextCandidate) {
      setSelectedId(nextCandidate.id);
    } else if (moveNext) {
      setSelectedId(null);
    }
  }

  const verifiedPct =
    stats.total > 0 ? Math.round((stats.verified / stats.total) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#f6f8fb] text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-800 to-indigo-900 text-lg font-extrabold text-amber-400 shadow-sm">
              7
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  Pathanwadi Premier League — Season 7
                </h1>
                <span
                  className={`hidden items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline-flex ${
                    initialPersistenceMode === "postgres"
                      ? "bg-emerald-50 text-emerald-700"
                      : initialPersistenceMode === "local-json"
                      ? "bg-blue-50 text-blue-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  <Database className="h-3 w-3" />
                  {initialPersistenceMode === "postgres"
                    ? "Postgres Persistent"
                    : initialPersistenceMode === "local-json"
                    ? "Local JSON Store"
                    : "Preview Mode (Connect Postgres)"}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {stats.total} handwritten registration forms extracted &bull;{" "}
                <span className="font-semibold text-emerald-700">
                  {stats.verified} verified ({verifiedPct}%)
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <UserPlus className="h-4 w-4" />
              Add Player
            </button>
            <a
              href="/api/export?scope=verified"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Verified ({stats.verified})
            </a>
            <a
              href="/api/export?scope=all"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-800"
            >
              <Download className="h-4 w-4" />
              Download Excel ({stats.total})
            </a>
          </div>
        </div>

        {/* Verification Progress Strip */}
        <div className="h-1 w-full bg-slate-100">
          <div
            className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-300"
            style={{ width: `${verifiedPct}%` }}
          />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {initialPersistenceMode === "ephemeral" && (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <strong>Vercel Persistence Note:</strong> No PostgreSQL database
            environment variable (<code>POSTGRES_URL</code> /{" "}
            <code>DATABASE_URL</code>) was detected. All 180 extracted players
            and photos load and export cleanly, and connecting Vercel Postgres or
            Neon enables persistent edits in production.
          </div>
        )}

        {/* KPI Cards */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            onClick={() => setStatusTab("all")}
            className={`rounded-2xl border p-4 text-left transition ${
              statusTab === "all"
                ? "border-blue-600 bg-white ring-2 ring-blue-600/15"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <div className="text-xs font-medium text-slate-500">
              Total Players
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {stats.total}
            </div>
          </button>

          <button
            onClick={() => setStatusTab("verified")}
            className={`rounded-2xl border p-4 text-left transition ${
              statusTab === "verified"
                ? "border-emerald-600 bg-white ring-2 ring-emerald-600/15"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between text-xs font-medium text-emerald-700">
              <span>Verified Records</span>
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">
              {stats.verified}
            </div>
          </button>

          <button
            onClick={() => setStatusTab("review")}
            className={`rounded-2xl border p-4 text-left transition ${
              statusTab === "review"
                ? "border-amber-500 bg-white ring-2 ring-amber-500/15"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between text-xs font-medium text-amber-700">
              <span>Needs Review</span>
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="mt-1 text-2xl font-bold text-amber-700">
              {stats.needsReview}
            </div>
          </button>

          <button
            onClick={() => setStatusTab("issues")}
            className={`rounded-2xl border p-4 text-left transition ${
              statusTab === "issues"
                ? "border-red-500 bg-white ring-2 ring-red-500/15"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <div className="text-xs font-medium text-red-700">
              Missing Role / Invalid Phone
            </div>
            <div className="mt-1 text-2xl font-bold text-red-700">
              {stats.issues}
            </div>
          </button>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by player name, phone number, form #, page #, or jersey back name..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
              <select
                value={roleFilter}
                onChange={(e) =>
                  setRoleFilter(e.target.value as PlayerRole | "ALL")
                }
                className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none"
              >
                <option value="ALL">All Roles</option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
                <option value="">Missing Role</option>
              </select>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === "grid"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards
              </button>
              <button
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === "table"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <TableIcon className="h-3.5 w-3.5" />
                Table
              </button>
            </div>

            <span className="text-xs font-medium text-slate-500">
              Showing {filtered.length} of {players.length}
            </span>
          </div>
        </div>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <p className="text-sm font-semibold text-slate-700">
              No players match your current filters.
            </p>
            <button
              onClick={() => {
                setSearch("");
                setStatusTab("all");
                setRoleFilter("ALL");
              }}
              className="mt-3 text-xs font-semibold text-blue-700 hover:underline"
            >
              Reset Filters
            </button>
          </div>
        ) : viewMode === "grid" ? (
          /* Grid Cards */
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((p) => {
              const phoneOk = /^\d{10}$/.test(p.phoneNumber);
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedId(p.id)}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                >
                  <div className="flex gap-3.5 p-4">
                    <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                      {p.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.photoUrl}
                          alt={p.fullName}
                          loading="lazy"
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[11px] text-slate-400">
                          No Photo
                        </div>
                      )}
                      <span className="absolute bottom-1 left-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        P{p.page}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPhotoEditPlayer(p);
                        }}
                        title="Change player photo"
                        className="absolute right-1 top-1 rounded-md bg-slate-900/70 p-1 text-white opacity-0 transition group-hover:opacity-100 hover:bg-blue-700"
                      >
                        <Camera className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-slate-900 group-hover:text-blue-700">
                          {p.fullName}
                        </h3>
                        <button
                          type="button"
                          onClick={(e) => quickVerify(p, e)}
                          title={
                            p.verified
                              ? "Verified (click to unverify)"
                              : "Click to mark verified"
                          }
                          className={`shrink-0 rounded-full p-1 transition ${
                            p.verified
                              ? "text-emerald-600 hover:bg-emerald-50"
                              : "text-amber-500 hover:bg-amber-50"
                          }`}
                        >
                          {p.verified ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <AlertTriangle className="h-4 w-4" />
                          )}
                        </button>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {p.role ? (
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              ROLE_BADGE_STYLES[p.role] ||
                              "border-slate-200 bg-slate-50 text-slate-700"
                            }`}
                          >
                            {p.role}
                          </span>
                        ) : (
                          <span className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                            Missing Role
                          </span>
                        )}
                        {p.formNo && (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                            #{p.formNo}
                          </span>
                        )}
                      </div>

                      <div
                        className={`font-mono-num mt-2 flex items-center gap-1.5 text-xs ${
                          phoneOk
                            ? "text-slate-600"
                            : "font-semibold text-red-600"
                        }`}
                      >
                        <Phone className="h-3.5 w-3.5 shrink-0" />
                        <span>{p.phoneNumber || "Missing Phone"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-500">
                    <span className="truncate">
                      {!p.verified && p.confidenceNote !== "Clear"
                        ? p.confidenceNote
                        : p.backName
                        ? `Jersey: ${p.backName} ${p.backNo ? `#${p.backNo}` : ""}`
                        : "Click to inspect form"}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPhotoEditPlayer(p);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700"
                      >
                        <Camera className="h-3 w-3" />
                        Photo
                      </button>
                      <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                        <Eye className="h-3 w-3" />
                        Verify
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Table View */
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Page / Form</th>
                    <th className="px-4 py-3">Photo</th>
                    <th className="px-4 py-3">Full Name</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Mobile Number</th>
                    <th className="px-4 py-3">Styles</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((p) => {
                    const phoneOk = /^\d{10}$/.test(p.phoneNumber);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedId(p.id)}
                        className="cursor-pointer transition hover:bg-blue-50/40"
                      >
                        <td className="px-4 py-2.5 font-medium text-slate-600">
                          <div>P{p.page}</div>
                          {p.formNo && (
                            <div className="text-[11px] text-slate-400">
                              #{p.formNo}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="h-11 w-9 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                            {p.photoUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={p.photoUrl}
                                alt={p.fullName}
                                loading="lazy"
                                className="h-full w-full object-cover object-top"
                              />
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">
                            {p.fullName}
                          </div>
                          {p.backName && (
                            <div className="text-[11px] text-slate-400">
                              Jersey: {p.backName} {p.backNo ? `#${p.backNo}` : ""}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          {p.role ? (
                            <span
                              className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                ROLE_BADGE_STYLES[p.role] ||
                                "border-slate-200 bg-slate-50"
                              }`}
                            >
                              {p.role}
                            </span>
                          ) : (
                            <span className="font-semibold text-red-600">
                              Missing
                            </span>
                          )}
                        </td>
                        <td
                          className={`font-mono-num px-4 py-2.5 ${
                            phoneOk
                              ? "text-slate-700"
                              : "font-semibold text-red-600"
                          }`}
                        >
                          {p.phoneNumber || "Missing"}
                        </td>
                        <td className="px-4 py-2.5 text-slate-500">
                          {[p.battingStyle, p.bowlingStyle]
                            .filter(Boolean)
                            .join(" / ") || "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            type="button"
                            onClick={(e) => quickVerify(p, e)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              p.verified
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {p.verified ? (
                              <>
                                <CheckCircle2 className="h-3 w-3" /> Verified
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="h-3 w-3" /> Review
                              </>
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPhotoEditPlayer(p);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700"
                            >
                              <Camera className="h-3.5 w-3.5" />
                              Photo
                            </button>
                            <button className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50">
                              Inspect
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {selectedPlayer && (
        <VerificationModal
          player={selectedPlayer}
          initialCropMode={openInCropMode}
          hasPrev={selectedIndex > 0}
          hasNext={selectedIndex >= 0 && selectedIndex < filtered.length - 1}
          onClose={() => {
            setSelectedId(null);
            setOpenInCropMode(false);
          }}
          onPrev={() => {
            setOpenInCropMode(false);
            if (selectedIndex > 0) setSelectedId(filtered[selectedIndex - 1].id);
          }}
          onNext={() => {
            setOpenInCropMode(false);
            if (selectedIndex < filtered.length - 1)
              setSelectedId(filtered[selectedIndex + 1].id);
          }}
          onSaved={handleSaved}
          onPhotoUpdated={(updated) => {
            setPlayers((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
            showToast(`Updated photo for ${updated.fullName}`);
          }}
        />
      )}

      {photoEditPlayer && (
        <ChangePhotoModal
          player={photoEditPlayer}
          onClose={() => setPhotoEditPlayer(null)}
          onUpdated={(updated) => {
            setPlayers((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
            showToast(`Updated photo for ${updated.fullName}`);
          }}
          onOpenCropFromForm={() => {
            const targetId = photoEditPlayer.id;
            setPhotoEditPlayer(null);
            setOpenInCropMode(true);
            setSelectedId(targetId);
          }}
        />
      )}

      {showAddModal && (
        <AddPlayerModal
          onClose={() => setShowAddModal(false)}
          onCreated={(created) => {
            setPlayers((prev) => [...prev, created]);
            showToast(`Added ${created.fullName}`);
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
