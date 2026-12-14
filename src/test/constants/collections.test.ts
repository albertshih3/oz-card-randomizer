import {
  COLLECTION_IDS,
  COLLECTION_COLOR_PAIRS,
} from "@/constants/collections";
import { contrastRatio } from "@/utils/contrast";

describe("contrastRatio", () => {
  it("returns 21 for black on white", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });

  it("is symmetric and 1 for identical colours", () => {
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrastRatio("#0f766e", "#0f766e")).toBeCloseTo(1, 5);
  });
});

describe("collection badge contrast", () => {
  const collections = Object.values(COLLECTION_IDS).filter(
    (id) => id in COLLECTION_COLOR_PAIRS,
  );

  it("defines a pair for all six badge collections", () => {
    expect(collections).toHaveLength(6);
  });

  it.each(collections)("%s meets WCAG AA in light and dark mode", (id) => {
    const pair = COLLECTION_COLOR_PAIRS[id];
    expect(
      contrastRatio(pair.light.background, pair.light.foreground),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(pair.dark.background, pair.dark.foreground),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
