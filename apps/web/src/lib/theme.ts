/** Tema: Sistema (padrão) / Claro / Escuro. Persistido no aparelho; aplicado antes da primeira pintura. */
export type ThemePreference = "system" | "light" | "dark";
export const THEME_KEY = "achados-theme";
export const THEME_COLORS = { light: "#F4F7F4", dark: "#101A15" } as const;

/**
 * Script inline (no <head>) que define data-theme antes da pintura, sem "piscar".
 * Mantido como string pura: roda antes do React.
 */
export const themeInitScript = `(function(){try{var p=localStorage.getItem('${THEME_KEY}')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);var t=d?'dark':'light';document.documentElement.dataset.theme=t;document.documentElement.dataset.themePreference=p;var m=document.querySelector('meta[name="theme-color"]:not([media])');if(m)m.setAttribute('content',d?'${THEME_COLORS.dark}':'${THEME_COLORS.light}');}catch(e){}})();`;

export function resolveTheme(pref: ThemePreference, systemDark: boolean): "light" | "dark" {
  return pref === "dark" || (pref === "system" && systemDark) ? "dark" : "light";
}
