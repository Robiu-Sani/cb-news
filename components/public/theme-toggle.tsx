"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

import { useThemePreference } from "@/providers/theme-provider";

export function ThemeToggle() {
  const { theme, setTheme } = useThemePreference();
  const [systemIsDark, setSystemIsDark] = useState(false);
  const isDark = theme === "dark" || (theme === "system" && systemIsDark);
  const nextTheme = isDark ? "light" : "dark";

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemIsDark(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return (
    <button
      type="button"
      aria-label={`Switch to ${nextTheme} mode`}
      aria-pressed={isDark}
      title={`Switch to ${nextTheme} mode`}
      className="grid size-10 place-items-center rounded hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={() => setTheme(nextTheme)}
    >
      {isDark ? <Moon aria-hidden="true" size={18} /> : <Sun aria-hidden="true" size={18} />}
    </button>
  );
}
