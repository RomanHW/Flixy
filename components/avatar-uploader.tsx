"use client";

import { useRef, useState } from "react";
import { ImagePlus, LoaderCircle } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

async function squareAvatar(file: File): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const left = Math.floor((image.naturalWidth - side) / 2);
    const top = Math.floor((image.naturalHeight - side) / 2);
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not process the image.");
    context.drawImage(image, left, top, side, side, 0, 0, 256, 256);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.88));
    if (!blob) throw new Error("Could not resize this image.");
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AvatarUploader({ profileId, user, onUploaded }: {
  profileId: string;
  user: User | null;
  onUploaded: (url: string) => void | Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    setError("");
    setMessage("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("The original image must be 2 MB or smaller.");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!user || !supabase) {
      setError("Sign in to upload a profile picture.");
      return;
    }

    setBusy(true);
    try {
      const image = await squareAvatar(file);
      const path = `${user.id}/${profileId}.webp`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, image, {
        contentType: "image/webp",
        upsert: true,
        cacheControl: "3600",
      });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const url = `${data.publicUrl}?v=${Date.now()}`;
      await onUploaded(url);
      setMessage("Profile picture updated.");
    } catch (cause) {
      console.error("Could not upload the profile picture.", cause);
      setError(cause instanceof Error ? cause.message : "Could not upload this image.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
        onChange={(event) => void upload(event.currentTarget.files?.[0])} />
      <button type="button" disabled={!user || busy} onClick={() => inputRef.current?.click()}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 text-xs font-medium text-zinc-200 transition hover:bg-white/[.08] disabled:cursor-not-allowed disabled:opacity-45">
        {busy ? <LoaderCircle size={15} className="animate-spin" /> : <ImagePlus size={15} />}
        {busy ? "Uploading…" : "Upload picture"}
      </button>
      <p className="mt-2 text-[11px] leading-5 text-zinc-500">JPG, PNG, or WebP · up to 2 MB · centered square crop at 256 × 256</p>
      {message && <p role="status" className="mt-2 text-xs text-emerald-300">{message}</p>}
      {error && <p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
    </div>
  );
}
