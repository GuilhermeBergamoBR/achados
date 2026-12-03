"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { resolveTheme, THEME_COLORS, THEME_KEY, type ThemePreference } from "@/lib/theme";

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: "light" | "dark";
  setPreference: (p: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function apply(pref: ThemePreference): "light" | "dark" {
  const resolved = resolveTheme(pref, window.matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.themePreference = pref;
  document.querySelector('meta[name="theme-color"]:not([media])')?.setAttribute("content", THEME_COLORS[resolved]);
  return resolved;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPref] = useState<ThemePreference>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  useEffect(() => {
    let stored: ThemePreference = "system";
    try {
      stored = (localStorage.getItem(THEME_KEY) as ThemePreference | null) ?? "system";
    } catch {
      /* armazenamento bloqueado: segue o sistema */
    }
    setPref(stored);
    setResolved(apply(stored));
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setResolved(apply((document.documentElement.dataset.themePreference as ThemePreference) ?? "system"));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    try {
      localStorage.setItem(THEME_KEY, p);
    } catch {
      /* ignora: vale só nesta sessão */
    }
    setPref(p);
    setResolved(apply(p));
  }, []);

  return <ThemeContext.Provider value={{ preference, resolved, setPreference }}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme fora do ThemeProvider");
  return ctx;
}
