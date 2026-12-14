import { resolveInitialTheme } from "@/lib/theme";

describe("resolveInitialTheme", () => {
  it("honors a saved preference over the OS setting", () => {
    expect(resolveInitialTheme("light", true)).toBe("light");
    expect(resolveInitialTheme("dark", false)).toBe("dark");
  });

  it("follows prefers-color-scheme when nothing usable is saved", () => {
    expect(resolveInitialTheme(null, true)).toBe("dark");
    expect(resolveInitialTheme(null, false)).toBe("light");
    expect(resolveInitialTheme("bogus", true)).toBe("dark");
    expect(resolveInitialTheme("bogus", false)).toBe("light");
  });
});
