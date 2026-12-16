export const LOGO_ALT = "Booster Pack Generator home";

/** Picks the contrast-appropriate Oakland Zoo logo for the active theme. */
export function logoSrcForTheme(isDark: boolean): string {
  return isDark ? "/csclogo-light.svg" : "/csclogo.svg";
}
