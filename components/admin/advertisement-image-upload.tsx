"use client";

import Image from "next/image";
import { useState } from "react";

export function AdvertisementImageUpload({
  initialUrl = "",
  fieldName = "imageUrl",
  imageLabel = "Choose an advertisement image",
}: {
  initialUrl?: string;
  fieldName?: string;
  imageLabel?: string;
}) {
  const [imageUrl, setImageUrl] = useState(initialUrl);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/admin/media", { method: "POST", body: form });
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) {
        throw new Error(result.error || "Image upload failed. Try again.");
      }
      setImageUrl(result.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Image upload failed. Try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <input name={fieldName} type="hidden" value={imageUrl} />
      {imageUrl ? (
        <div className="relative aspect-[11.8/1] overflow-hidden rounded-lg border bg-muted">
          <Image alt="Advertisement preview" className="object-cover" fill sizes="(max-width: 768px) 100vw, 800px" src={imageUrl} unoptimized />
          <button className="absolute right-2 top-2 rounded bg-black/75 px-3 py-1.5 text-xs font-bold text-white" onClick={() => setImageUrl("")} type="button">Remove image</button>
        </div>
      ) : (
        <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-background px-4 text-center transition hover:border-primary">
          <span className="text-sm font-bold">{uploading ? "Uploading image…" : imageLabel}</span>
          <span className="mt-1 text-xs text-muted-foreground">JPEG, PNG, WebP, or GIF · up to 10 MB</span>
          <input accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" disabled={uploading} onChange={(event) => void upload(event.currentTarget.files?.[0])} type="file" />
        </label>
      )}
      {error ? <p className="text-xs text-destructive" role="alert">{error}</p> : null}
      {imageUrl ? <label className="inline-flex cursor-pointer items-center rounded border px-3 py-2 text-xs font-semibold hover:bg-secondary">Replace image<input accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" disabled={uploading} onChange={(event) => void upload(event.currentTarget.files?.[0])} type="file" /></label> : null}
    </div>
  );
}
