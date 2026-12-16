import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { resolveInitialTheme, THEME_STORAGE_KEY } from "@/lib/theme";

const script = readFileSync(
  resolve(process.cwd(), "public/theme-init.js"),
  "utf8",
);

function runThemeInit(stored: string | null, prefersDark: boolean) {
  const root = document.documentElement;
  root.className = "";
  root.style.colorScheme = "";
  localStorage.clear();
  if (stored !== null) localStorage.setItem(THEME_STORAGE_KEY, stored);
  const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
  const originalMatchMedia = window.matchMedia;
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query === "(prefers-color-scheme: dark)" ? prefersDark : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  try {
    new Function(script)();
    return {
      theme: root.classList.contains("dark") ? "dark" : "light",
      hasLight: root.classList.contains("light"),
      hasDark: root.classList.contains("dark"),
      colorScheme: root.style.colorScheme,
      wroteStorage: setItemSpy.mock.calls.length > 0,
    };
  } finally {
    window.matchMedia = originalMatchMedia;
    setItemSpy.mockRestore();
  }
}

describe("public/theme-init.js", () => {
  it.each([
    ["dark", true],
    ["dark", false],
    ["light", true],
    ["light", false],
    [null, true],
    [null, false],
    ["bogus", true],
    ["bogus", false],
  ])(
    "agrees with resolveInitialTheme for stored=%j prefersDark=%s",
    (stored, prefersDark) => {
      const expected = resolveInitialTheme(stored, prefersDark);
      const result = runThemeInit(stored, prefersDark);
      expect(result.theme).toBe(expected);
      expect(result.hasLight).toBe(expected === "light");
      expect(result.hasDark).toBe(expected === "dark");
      expect(result.colorScheme).toBe(expected);
      expect(result.wroteStorage).toBe(false);
    },
  );

  it("falls back to the OS preference when storage access throws", () => {
    const root = document.documentElement;
    root.className = "";
    root.style.colorScheme = "";
    const originalGetItem = Storage.prototype.getItem;
    const originalMatchMedia = window.matchMedia;
    Storage.prototype.getItem = () => {
      throw new Error("denied");
    };
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-color-scheme: dark)",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      new Function(script)();
      expect(root.classList.contains("dark")).toBe(true);
    } finally {
      Storage.prototype.getItem = originalGetItem;
      window.matchMedia = originalMatchMedia;
    }
  });
});
