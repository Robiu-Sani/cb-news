"use client";

import { useState } from "react";

export function SubmissionImageUploader({
  name,
  label,
  maximumFiles,
}: {
  name: string;
  label: string;
  maximumFiles: number;
}) {
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function uploadFiles(files: FileList | null) {
    if (!files?.length) return;
    if (images.length + files.length > maximumFiles) {
      setError(`You can upload up to ${maximumFiles} image(s).`);
      return;
    }

    setBusy(true);
    setError(undefined);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.set("file", file);
        const response = await fetch("/api/public/submission-image", {
          method: "POST",
          body: formData,
        });
        const result: unknown = await response.json();
        if (
          !response.ok ||
          typeof result !== "object" ||
          result === null ||
          !("url" in result) ||
          typeof result.url !== "string"
        ) {
          const message =
            typeof result === "object" &&
            result !== null &&
            "error" in result &&
            typeof result.error === "string"
              ? result.error
              : "Image upload failed.";
          throw new Error(message);
        }
        uploaded.push(result.url);
      }
      setImages((current) => [...current, ...uploaded]);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "Image upload failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-2 text-sm">
      <label className="font-bold">
        {label}
        <input
          className="mt-2 block w-full rounded-lg border bg-card px-3 py-2"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple={maximumFiles > 1}
          disabled={busy || images.length >= maximumFiles}
          onChange={(event) => {
            void uploadFiles(event.currentTarget.files);
            event.currentTarget.value = "";
          }}
        />
      </label>
      {busy ? <p className="text-xs text-muted-foreground">Uploading…</p> : null}
      {error ? <p role="alert" className="text-xs text-red-700">{error}</p> : null}
      {images.map((url) => (
        <div className="flex items-center justify-between gap-2 text-xs" key={url}>
          <span className="truncate">{url}</span>
          <input type="hidden" name={name} value={url} />
          <button
            type="button"
            className="rounded border px-2 py-1"
            onClick={() => setImages((current) => current.filter((item) => item !== url))}
          >
            Remove
          </button>
        </div>
      ))}
    </div>
  );
}
