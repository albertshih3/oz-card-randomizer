export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

/**
 * Picks the initial theme: an explicit saved preference wins, otherwise the
 * operating system's prefers-color-scheme setting decides.
 */
export function resolveInitialTheme(
  stored: string | null,
  prefersDark: boolean,
): Theme {
  if (stored === "light" || stored === "dark") return stored;
  return prefersDark ? "dark" : "light";
}
