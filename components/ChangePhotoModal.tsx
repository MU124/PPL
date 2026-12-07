"use client";

import React, { useState } from "react";
import {
  X,
  Upload,
  Link2,
  Crop,
  Loader2,
  CheckCircle2,
  Image as ImageIcon,
} from "lucide-react";
import type { PlayerRecord } from "@/lib/types";

interface ChangePhotoModalProps {
  player: PlayerRecord;
  onClose: () => void;
  onUpdated: (updated: PlayerRecord) => void;
  onOpenCropFromForm: () => void;
}

export default function ChangePhotoModal({
  player,
  onClose,
  onUpdated,
  onOpenCropFromForm,
}: ChangePhotoModalProps) {
  const [previewUrl, setPreviewUrl] = useState(player.photoUrl);
  const [urlInput, setUrlInput] = useState(player.photoUrl);
  const [dragActive, setDragActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function savePhotoUrl(nextUrl: string) {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/players/${player.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          photoUrl: nextUrl.trim(),
          hasPhoto: Boolean(nextUrl.trim()),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update photo");
      onUpdated(data.player);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save photo");
    } finally {
      setSaving(false);
    }
  }

  async function uploadFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file (JPG, PNG, or WebP).");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("playerId", String(player.id));
      const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadData.error || "Upload failed");
      }
      setPreviewUrl(uploadData.url);
      setUrlInput(uploadData.url);
      await savePhotoUrl(uploadData.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setSaving(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
  }

  function handleDrop(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <ImageIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Change Player Photo
              </h2>
              <p className="text-xs text-slate-500">
                Page {player.page} &bull; {player.fullName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {/* Current / Live Preview + Upload Dropzone */}
          <div className="flex items-center gap-4">
            <div className="h-28 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-2xs">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt={player.fullName}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No Photo
                </div>
              )}
            </div>

            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`flex flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
                dragActive
                  ? "border-blue-600 bg-blue-50"
                  : "border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/40"
              }`}
            >
              {saving ? (
                <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
              ) : (
                <Upload className="h-6 w-6 text-blue-700" />
              )}
              <span className="mt-2 text-xs font-semibold text-slate-800">
                {saving ? "Uploading & Saving..." : "Click or Drop New Image"}
              </span>
              <span className="mt-0.5 text-[11px] text-slate-500">
                JPG, PNG, or WebP
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={saving}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {/* Re-crop from Original Form */}
          {player.formImageUrl && (
            <button
              type="button"
              disabled={saving}
              onClick={onOpenCropFromForm}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Crop className="h-4 w-4 text-blue-700" />
              Re-crop Directly from Scanned Form
            </button>
          )}

          {/* Or Paste Image URL */}
          <div className="border-t border-slate-100 pt-3">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Link2 className="h-3.5 w-3.5 text-slate-400" />
              Or Set Image URL
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  setPreviewUrl(e.target.value);
                }}
                placeholder="https://... or /photos/..."
                className="font-mono-num min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={saving || !urlInput.trim()}
                onClick={() => savePhotoUrl(urlInput)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Save URL
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
