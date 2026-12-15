import { render, screen } from "@testing-library/react";
import { CollectionBadge } from "@/components/collection-badge";
import { COLLECTION_IDS, TAILWIND_COLOR_VALUES } from "@/constants/collections";
import { contrastRatio } from "@/utils/contrast";

describe("contrastRatio", () => {
  it("returns 21 for black on white", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });

  it("is symmetric and 1 for identical colours", () => {
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrastRatio("#0f766e", "#0f766e")).toBeCloseTo(1, 5);
  });

  it("converts Tailwind 4 oklch colours to sRGB luminance", () => {
    expect(contrastRatio("oklch(100% 0 0)", "oklch(0% 0 0)")).toBeCloseTo(
      21,
      2,
    );
  });
});

const EXPECTED_BADGE_COLORS: Record<
  string,
  { lightBg: string; darkBg: string; fg: string }
> = {
  childrenszoo: { lightBg: "teal-700", darkBg: "teal-700", fg: "white" },
  tropicalrainforest: {
    lightBg: "purple-300",
    darkBg: "purple-300",
    fg: "purple-900",
  },
  booatthezoo: { lightBg: "orange-700", darkBg: "orange-700", fg: "white" },
  californiatrail: {
    lightBg: "orange-800",
    darkBg: "orange-700",
    fg: "white",
  },
  africansavanna: { lightBg: "lime-400", darkBg: "lime-400", fg: "black" },
  specialedition: { lightBg: "yellow-500", darkBg: "yellow-500", fg: "black" },
};

describe("collection badge contrast", () => {
  it("defines expected colour tokens for all six badge collections", () => {
    expect(Object.keys(EXPECTED_BADGE_COLORS).sort()).toEqual(
      [
        COLLECTION_IDS.CHILDRENS_ZOO,
        COLLECTION_IDS.TROPICAL_RAINFOREST,
        COLLECTION_IDS.BOO_AT_THE_ZOO,
        COLLECTION_IDS.CALIFORNIA_TRAIL,
        COLLECTION_IDS.AFRICAN_SAVANNA,
        COLLECTION_IDS.SPECIAL_EDITION,
      ].sort(),
    );
  });

  it.each(Object.entries(EXPECTED_BADGE_COLORS))(
    "%s renders the expected Tailwind tokens with AA contrast in light and dark",
    (id, expected) => {
      render(<CollectionBadge collection={id} name={id} />);
      const badge = screen.getByText(id);
      const classes = badge.className.split(/\s+/);

      const lightBgClass = `bg-${expected.lightBg}`;
      const darkBgClass = `dark:bg-${expected.darkBg}`;
      const fgClass = `text-${expected.fg}`;

      expect(classes).toContain(lightBgClass);
      expect(classes).toContain(fgClass);
      if (expected.darkBg === expected.lightBg) {
        expect(classes.some((c) => c.startsWith("dark:bg-"))).toBe(false);
      } else {
        expect(classes).toContain(darkBgClass);
      }
      expect(classes.some((c) => c.startsWith("dark:text-"))).toBe(false);

      const lightBg = TAILWIND_COLOR_VALUES[expected.lightBg];
      const darkBg = TAILWIND_COLOR_VALUES[expected.darkBg];
      const fg = TAILWIND_COLOR_VALUES[expected.fg];
      expect(
        contrastRatio(lightBg, fg),
        `${id} light contrast`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(darkBg, fg),
        `${id} dark contrast`,
      ).toBeGreaterThanOrEqual(4.5);
    },
  );
});
