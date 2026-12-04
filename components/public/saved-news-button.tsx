"use client";

import { useEffect, useState } from "react";

import { getSavedNews, removeSavedNews, saveNews } from "@/lib/saved-news-db";

export function SavedNewsButton({
  article,
}: {
  article: { slug: string; href?: string; title: string; imageUrl?: string; publishedAt?: string };
}) {
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getSavedNews(article.slug)
      .then((record) => {
        if (active) setSaved(Boolean(record));
      })
      .catch(() => {
        if (active) setError("সংরক্ষিত সংবাদ পড়া যায়নি।");
      });
    return () => {
      active = false;
    };
  }, [article.slug]);

  async function toggle() {
    setError("");
    try {
      if (saved) await removeSavedNews(article.slug);
      else {
        await saveNews({
          slug: article.slug,
          href: article.href ?? `/news/${article.slug}`,
          title: article.title,
          imageUrl: article.imageUrl ?? "",
          publishedAt: article.publishedAt ?? "",
        });
      }
      setSaved(!saved);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "সংবাদ সংরক্ষণ করা যায়নি।");
    }
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        className="h-10 rounded border px-4 text-sm font-bold hover:bg-secondary"
        onClick={() => void toggle()}
        type="button"
      >
        {saved ? "সংরক্ষণ থেকে সরান" : "সংবাদ সংরক্ষণ"}
      </button>
      {error ? <span className="text-xs text-destructive" role="alert">{error}</span> : null}
    </span>
  );
}
