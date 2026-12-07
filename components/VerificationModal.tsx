"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  X,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Crop,
  Upload,
  Loader2,
  Save,
  Camera,
} from "lucide-react";
import {
  ROLES,
  BATTING_STYLES,
  BOWLING_STYLES,
  type PlayerRecord,
  type PlayerRole,
  type BattingStyle,
  type BowlingStyle,
} from "@/lib/types";

interface VerificationModalProps {
  player: PlayerRecord;
  initialCropMode?: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSaved: (updated: PlayerRecord, moveNext?: boolean) => void;
  onPhotoUpdated?: (updated: PlayerRecord) => void;
}

export default function VerificationModal({
  player,
  initialCropMode = false,
  hasPrev,
  hasNext,
  onClose,
  onPrev,
  onNext,
  onSaved,
  onPhotoUpdated,
}: VerificationModalProps) {
  const [form, setForm] = useState<PlayerRecord>(player);
  const [zoomed, setZoomed] = useState(false);
  const [cropMode, setCropMode] = useState(initialCropMode);
  const [cropRect, setCropRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setForm(player);
    setCropMode(initialCropMode);
    setCropRect(null);
    setError("");
  }, [player, initialCropMode]);

  function setField<K extends keyof PlayerRecord>(
    key: K,
    value: PlayerRecord[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function saveRecord(markVerified: boolean, moveNext: boolean) {
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...form,
        verified: markVerified ? true : form.verified,
        needsReview: markVerified ? false : form.needsReview,
      };
      const res = await fetch(`/api/players/${player.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save changes");
      onSaved(data.player, moveNext);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function persistNewPhotoUrl(nextUrl: string) {
    const patchRes = await fetch(`/api/players/${player.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ photoUrl: nextUrl, hasPhoto: true }),
    });
    const patchData = await patchRes.json();
    if (!patchRes.ok) {
      throw new Error(patchData.error || "Failed to save new photo");
    }
    setForm((prev) => ({ ...prev, photoUrl: nextUrl, hasPhoto: true }));
    onPhotoUpdated?.(patchData.player);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("playerId", String(player.id));
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      await persistNewPhotoUrl(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function handleMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    if (!cropMode || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const y = Math.max(0, Math.min(e.clientY - rect.top, rect.height));
    setDragStart({ x, y });
    setCropRect({ x, y, w: 0, h: 0 });
  }

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!cropMode || !dragStart || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const cx = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const cy = Math.max(0, Math.min(e.clientY - rect.top, rect.height));
    setCropRect({
      x: Math.min(dragStart.x, cx),
      y: Math.min(dragStart.y, cy),
      w: Math.abs(cx - dragStart.x),
      h: Math.abs(cy - dragStart.y),
    });
  }

  function handleMouseUp() {
    setDragStart(null);
  }

  async function applyFormCrop() {
    if (!cropRect || !imgRef.current || cropRect.w < 12 || cropRect.h < 12) {
      setError("Drag a rectangle over the player's photo on the form first.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const img = imgRef.current;
      const scaleX = img.naturalWidth / img.clientWidth;
      const scaleY = img.naturalHeight / img.clientHeight;
      const sx = Math.round(cropRect.x * scaleX);
      const sy = Math.round(cropRect.y * scaleY);
      const sw = Math.round(cropRect.w * scaleX);
      const sh = Math.round(cropRect.h * scaleY);

      const canvas = document.createElement("canvas");
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unsupported");
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92)
      );
      if (!blob) throw new Error("Failed to render crop");

      const fd = new FormData();
      fd.append(
        "file",
        new File([blob], `recrop-${player.id}.jpg`, { type: "image/jpeg" })
      );
      fd.append("playerId", String(player.id));

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Crop upload failed");

      await persistNewPhotoUrl(data.url);
      setCropMode(false);
      setCropRect(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to apply crop");
    } finally {
      setUploading(false);
    }
  }

  const phoneValid = /^\d{10}$/.test(form.phoneNumber);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-2 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
              Page {player.page}
            </span>
            {form.formNo && (
              <span className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
                Form #{form.formNo}
              </span>
            )}
            <h2 className="text-base font-bold text-slate-900">
              {form.fullName || "Unnamed Player"}
            </h2>
            {form.verified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5" />
                Needs Verification
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onPrev}
              disabled={!hasPrev || saving}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            <button
              onClick={onNext}
              disabled={!hasNext || saving}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="ml-1 rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main Split Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
          {/* Left: Scanned Registration Form */}
          <div className="flex min-h-0 flex-col border-b border-slate-200 bg-slate-100 lg:col-span-6 lg:border-b-0 lg:border-r">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Original Handwritten Scan
              </span>
              <div className="flex items-center gap-2">
                {form.formImageUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setCropMode((v) => !v);
                        setCropRect(null);
                        setZoomed(false);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        cropMode
                          ? "bg-blue-700 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <Crop className="h-3.5 w-3.5" />
                      {cropMode ? "Cancel Crop" : "Re-crop Photo"}
                    </button>
                    {cropMode && cropRect && cropRect.w > 12 && (
                      <button
                        type="button"
                        onClick={applyFormCrop}
                        disabled={uploading}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        {uploading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        Save Crop
                      </button>
                    )}
                    {!cropMode && (
                      <button
                        type="button"
                        onClick={() => setZoomed((z) => !z)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {zoomed ? (
                          <>
                            <ZoomOut className="h-3.5 w-3.5" /> Fit
                          </>
                        ) : (
                          <>
                            <ZoomIn className="h-3.5 w-3.5" /> Zoom
                          </>
                        )}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {cropMode && (
              <div className="bg-blue-50 px-4 py-1.5 text-xs font-medium text-blue-800">
                Drag a rectangle over the player&apos;s photograph on the form below, then click &ldquo;Save Crop&rdquo;.
              </div>
            )}

            <div className="flex-1 overflow-auto p-3">
              {form.formImageUrl ? (
                <div
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  className={`relative mx-auto select-none ${
                    cropMode ? "cursor-crosshair" : ""
                  } ${zoomed ? "w-[155%]" : "w-full"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={imgRef}
                    src={form.formImageUrl}
                    alt={`Form page ${player.page}`}
                    draggable={false}
                    className="w-full rounded-lg border border-slate-300 bg-white shadow-xs"
                  />
                  {cropMode && cropRect && (
                    <div
                      style={{
                        left: cropRect.x,
                        top: cropRect.y,
                        width: cropRect.w,
                        height: cropRect.h,
                      }}
                      className="pointer-events-none absolute border-2 border-blue-500 bg-blue-500/20"
                    />
                  )}
                </div>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  No scanned form image attached (manually added player).
                </div>
              )}
            </div>
          </div>

          {/* Right: Photo Preview + Editable Data Fields */}
          <div className="flex min-h-0 flex-col overflow-y-auto bg-white p-5 lg:col-span-6">
            {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {form.confidenceNote && form.confidenceNote !== "Clear" && (
              <div
                className={`mb-4 rounded-xl border px-3.5 py-2.5 text-xs ${
                  form.verified
                    ? "border-slate-200 bg-slate-50 text-slate-600"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                <span className="font-semibold">Extraction Note: </span>
                {form.confidenceNote}
              </div>
            )}

            {/* Player Photo Card */}
            <div className="mb-5 flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
              <label className="group relative h-28 w-24 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-slate-300 bg-white shadow-xs">
                {form.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.photoUrl}
                    alt={form.fullName}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No Photo
                  </div>
                )}
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-slate-900/75 py-1 text-[10px] font-semibold text-white opacity-90 transition group-hover:bg-blue-700">
                  <Camera className="h-3 w-3" />
                  Change
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Player Photograph URL
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                      {uploading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      <span>Change Image</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                <input
                  type="text"
                  value={form.photoUrl}
                  onChange={(e) => setField("photoUrl", e.target.value)}
                  className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                />
                <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.hasPhoto}
                    onChange={(e) => setField("hasPhoto", e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Include photo URL in Excel export
                </label>
              </div>
            </div>

            {/* Core Extracted Fields */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Full Name (Excel: FullName)
                  </label>
                  <input
                    type="text"
                    value={form.fullName}
                    onChange={(e) => setField("fullName", e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>Role (Excel: Role)</span>
                    {form.rawRole && (
                      <span className="font-normal text-slate-400">
                        Raw: &ldquo;{form.rawRole}&rdquo;
                      </span>
                    )}
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) =>
                      setField("role", e.target.value as PlayerRole)
                    }
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none ${
                      !form.role
                        ? "border-amber-400 bg-amber-50/40"
                        : "border-slate-300"
                    }`}
                  >
                    <option value="">-- Select Role --</option>
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>Mobile Number (Excel: PhoneNumber)</span>
                    {!phoneValid && (
                      <span className="text-[11px] font-semibold text-red-600">
                        {form.phoneNumber.length} digits
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={form.phoneNumber}
                    onChange={(e) =>
                      setField("phoneNumber", e.target.value.replace(/\D/g, ""))
                    }
                    maxLength={14}
                    className={`font-mono-num w-full rounded-lg border px-3 py-2 text-sm focus:border-blue-500 focus:outline-none ${
                      !phoneValid
                        ? "border-red-400 bg-red-50/40"
                        : "border-slate-300"
                    }`}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Batting Style
                  </label>
                  <select
                    value={form.battingStyle}
                    onChange={(e) =>
                      setField("battingStyle", e.target.value as BattingStyle)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">Unspecified</option>
                    {BATTING_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Bowling Style
                  </label>
                  <select
                    value={form.bowlingStyle}
                    onChange={(e) =>
                      setField("bowlingStyle", e.target.value as BowlingStyle)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">Unspecified</option>
                    {BOWLING_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Notes (Excel: Notes)
                  </label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => setField("notes", e.target.value)}
                    placeholder="Leave empty to auto-fill Form # & Jersey info on export, or type custom notes"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Form Metadata */}
              <div className="border-t border-slate-100 pt-3">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Registration &amp; Kit Details
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Form #
                    </label>
                    <input
                      type="text"
                      value={form.formNo}
                      onChange={(e) => setField("formNo", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Back Name
                    </label>
                    <input
                      type="text"
                      value={form.backName}
                      onChange={(e) => setField("backName", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Back No
                    </label>
                    <input
                      type="text"
                      value={form.backNo}
                      onChange={(e) => setField("backNo", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      T-Shirt / Track
                    </label>
                    <input
                      type="text"
                      value={`${form.tshirtSize}${form.trackSize ? ` / ${form.trackSize}` : ""}`}
                      onChange={(e) => {
                        const [ts, tr = ""] = e.target.value.split("/").map((s) => s.trim());
                        setField("tshirtSize", ts);
                        setField("trackSize", tr);
                      }}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-4">
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Address
                    </label>
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => setField("address", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Optional PlayBid Stats */}
              <div className="border-t border-slate-100 pt-3">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Optional Auction &amp; Stats (Excel Export Columns)
                </p>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Age
                    </label>
                    <input
                      type="number"
                      value={form.age ?? ""}
                      onChange={(e) =>
                        setField(
                          "age",
                          e.target.value === "" ? null : Number(e.target.value)
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      BasePrice
                    </label>
                    <input
                      type="number"
                      value={form.basePrice ?? ""}
                      onChange={(e) =>
                        setField(
                          "basePrice",
                          e.target.value === "" ? null : Number(e.target.value)
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Email
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setField("email", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.verified}
              onChange={(e) => setField("verified", e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            Record Verified
          </label>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveRecord(false, false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveRecord(true, hasNext)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              {hasNext ? "Save & Verify → Next" : "Save & Verify"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
