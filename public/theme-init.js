/* global window, document */
// Must stay in sync with resolveInitialTheme in src/lib/theme.ts
// (guarded by src/test/lib/theme-init.test.ts).
(function () {
  try {
    var stored = null;
    try {
      stored = window.localStorage.getItem("theme");
    } catch {
      stored = null;
    }
    var theme;
    if (stored === "light" || stored === "dark") {
      theme = stored;
    } else {
      theme =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    }
    var root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    root.style.colorScheme = theme;
  } catch {
    // Never block first paint if storage or matchMedia is unavailable.
  }
})();
