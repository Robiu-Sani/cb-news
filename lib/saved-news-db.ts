"use client";

export interface SavedNewsRecord {
  slug: string;
  href: string;
  title: string;
  imageUrl: string;
  publishedAt: string;
  savedAt: string;
}

const databaseName = "cb-news-saved";
const storeName = "articles";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName, { keyPath: "slug" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Saved news storage could not be opened."));
  });
}

async function runRequest<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = operation(transaction.objectStore(storeName));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Saved news storage request failed."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Saved news storage transaction was aborted."));
    transaction.oncomplete = () => db.close();
  });
}

export function listSavedNews(): Promise<SavedNewsRecord[]> {
  return runRequest("readonly", (store) => store.getAll());
}

export async function getSavedNews(slug: string): Promise<SavedNewsRecord | undefined> {
  return runRequest("readonly", (store) => store.get(slug));
}

export async function saveNews(
  article: Omit<SavedNewsRecord, "savedAt">,
): Promise<void> {
  await runRequest("readwrite", (store) =>
    store.put({ ...article, savedAt: new Date().toISOString() }),
  );
}

export async function removeSavedNews(slug: string): Promise<void> {
  await runRequest("readwrite", (store) => store.delete(slug));
}
