"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ThemePreference = "light" | "dark" | "system";

interface ThemeContextValue {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const storageKey = "code-biruni-theme";

export function ThemeProvider({
  children,
  defaultTheme,
}: {
  children: ReactNode;
  defaultTheme: ThemePreference;
}) {
  const [theme, setThemeState] = useState<ThemePreference>(defaultTheme);

  useEffect(() => {
    let preference = defaultTheme;
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === "light" || saved === "dark" || saved === "system") {
        preference = saved;
      }
    } catch (error) {
      console.warn("[theme] Unable to read the saved theme preference", error);
    }
    queueMicrotask(() => setThemeState(preference));
    applyTheme(preference);
  }, [defaultTheme]);

  useEffect(() => {
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => applyTheme("system");
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [theme]);

  function setTheme(next: ThemePreference) {
    setThemeState(next);
    applyTheme(next);
    try {
      window.localStorage.setItem(storageKey, next);
    } catch (error) {
      console.warn("[theme] Unable to persist the theme preference", error);
    }
  }

  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemePreference() {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error("useThemePreference must be used inside ThemeProvider.");
  }
  return value;
}

function applyTheme(theme: ThemePreference) {
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.classList.toggle("light", !isDark);
  document.documentElement.style.colorScheme = isDark ? "dark" : "light";
}
