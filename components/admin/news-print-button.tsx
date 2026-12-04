"use client";

import { Printer } from "lucide-react";
import { useEffect } from "react";

export function NewsPrintButton({ autoPrint = false }: { autoPrint?: boolean }) {
  useEffect(() => {
    if (autoPrint) {
      const timeout = window.setTimeout(() => window.print(), 300);
      return () => window.clearTimeout(timeout);
    }
  }, [autoPrint]);
  return <button className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-bold hover:bg-secondary" onClick={() => window.print()} type="button"><Printer size={16} /> Print full story</button>;
}
