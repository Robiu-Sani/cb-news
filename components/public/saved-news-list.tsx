"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { listSavedNews, removeSavedNews, type SavedNewsRecord } from "@/lib/saved-news-db";

export function SavedNewsList() {
  const [items, setItems] = useState<SavedNewsRecord[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void listSavedNews()
      .then((records) => {
        if (active) setItems(records.sort((a, b) => b.savedAt.localeCompare(a.savedAt)));
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "সংরক্ষিত সংবাদ লোড করা যায়নি।");
      });
    return () => {
      active = false;
    };
  }, []);

  async function remove(slug: string) {
    try {
      await removeSavedNews(slug);
      setItems((current) => current.filter((item) => item.slug !== slug));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "সংবাদ সরানো যায়নি।");
    }
  }

  return (
    <div>
      {error ? <p className="mb-4 text-sm text-destructive" role="alert">{error}</p> : null}
      {items.length ? (
        <ul className="space-y-3">
          {items.map((item) => (
            <li className="flex items-start justify-between gap-4 rounded border p-4" key={item.slug}>
              <div>
                <Link className="font-bold hover:text-primary" href={item.href}>{item.title}</Link>
                {item.publishedAt ? <p className="mt-1 text-xs text-muted-foreground">{new Date(item.publishedAt).toLocaleDateString("bn-BD")}</p> : null}
              </div>
              <button className="shrink-0 text-sm text-destructive" onClick={() => void remove(item.slug)} type="button">সরান</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded border p-5 text-sm text-muted-foreground">এখনও কোনো সংবাদ সংরক্ষণ করেননি।</p>
      )}
      <p className="mt-4 text-xs text-muted-foreground">সংরক্ষিত সংবাদ শুধু এই ব্রাউজারের IndexedDB-তে থাকে; অন্য ডিভাইসে সিঙ্ক হয় না।</p>
    </div>
  );
}
