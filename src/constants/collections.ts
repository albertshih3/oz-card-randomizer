export const COLLECTION_IDS = {
  TROPICAL_RAINFOREST: "tropicalrainforest",
  CHILDRENS_ZOO: "childrenszoo",
  CALIFORNIA_TRAIL: "californiatrail",
  AFRICAN_SAVANNA: "africansavanna",
  SPECIAL_EDITION: "specialedition",
  BOO_AT_THE_ZOO: "booatthezoo",
  ARCAS: "arcas",
  NEW_NATURE_FOUNDATION: "newnaturefoundation",
  DISNEY: "disney",
  SPOONBILL: "spoonbill",
} as const;

/** Order matters -- controls pack slot assignment AND export column order. Do NOT reorder. */
export const BASE_COLLECTION_IDS = [
  COLLECTION_IDS.TROPICAL_RAINFOREST,
  COLLECTION_IDS.CHILDRENS_ZOO,
  COLLECTION_IDS.CALIFORNIA_TRAIL,
  COLLECTION_IDS.AFRICAN_SAVANNA,
] as const satisfies readonly string[];

/** Pack generation depends on these, so they can never be deleted. */
export const REQUIRED_COLLECTION_IDS: readonly string[] = [
  ...BASE_COLLECTION_IDS,
  COLLECTION_IDS.SPOONBILL,
];

/** IDs that are not card collections, or are held back for internal use. */
export const RESERVED_COLLECTION_IDS: readonly string[] = [
  "categories",
  "admin",
  "approvals",
  "users",
  "settings",
  "ratelimits",
];

export const COLLECTION_DISPLAY_NAMES: Record<string, string> = {
  [COLLECTION_IDS.TROPICAL_RAINFOREST]: "Tropical Rainforest",
  [COLLECTION_IDS.CHILDRENS_ZOO]: "Children's Zoo",
  [COLLECTION_IDS.CALIFORNIA_TRAIL]: "California Trail",
  [COLLECTION_IDS.AFRICAN_SAVANNA]: "African Savanna",
  [COLLECTION_IDS.SPECIAL_EDITION]: "Special Edition",
  [COLLECTION_IDS.BOO_AT_THE_ZOO]: "Boo at the Zoo",
  [COLLECTION_IDS.ARCAS]: "ARCAS",
  [COLLECTION_IDS.NEW_NATURE_FOUNDATION]: "New Nature Foundation",
  [COLLECTION_IDS.DISNEY]: "Disney",
  [COLLECTION_IDS.SPOONBILL]: "Spoonbill",
};

export interface CollectionColorPair {
  light: { background: string; foreground: string };
  dark: { background: string; foreground: string };
}

// Actual Tailwind CSS 4 palette values (node_modules/tailwindcss/theme.css).
export const TAILWIND_COLOR_VALUES: Record<string, string> = {
  "teal-700": "oklch(51.1% 0.096 186.391)",
  "orange-700": "oklch(55.3% 0.195 38.402)",
  "orange-800": "oklch(47% 0.157 37.304)",
  "purple-300": "oklch(82.7% 0.119 306.383)",
  "purple-900": "oklch(38.1% 0.176 304.987)",
  "lime-400": "oklch(84.1% 0.238 128.85)",
  "yellow-500": "oklch(79.5% 0.184 86.047)",
  white: "#ffffff",
  black: "#000000",
};

// Literal class names so Tailwind's scanner generates every token used below.
const BG_CLASSES: Record<string, string> = {
  "teal-700": "bg-teal-700",
  "orange-700": "bg-orange-700",
  "orange-800": "bg-orange-800",
  "purple-300": "bg-purple-300",
  "lime-400": "bg-lime-400",
  "yellow-500": "bg-yellow-500",
};
const DARK_BG_CLASSES: Record<string, string> = {
  "teal-700": "dark:bg-teal-700",
  "orange-700": "dark:bg-orange-700",
  "orange-800": "dark:bg-orange-800",
  "purple-300": "dark:bg-purple-300",
  "lime-400": "dark:bg-lime-400",
  "yellow-500": "dark:bg-yellow-500",
};
const FG_CLASSES: Record<string, string> = {
  white: "text-white",
  black: "text-black",
  "purple-900": "text-purple-900",
};
const DARK_FG_CLASSES: Record<string, string> = {
  white: "dark:text-white",
  black: "dark:text-black",
  "purple-900": "dark:text-purple-900",
};

interface ColorTokenPair {
  light: { background: string; foreground: string };
  dark: { background: string; foreground: string };
}

// Single source for badge colours: Tailwind classes and contrast values are
// both derived from these token pairs. arcas, newnaturefoundation, disney, and
// spoonbill intentionally use the fallback color ("bg-primary/10 text-primary")
// defined in collection-badge.tsx. Every pair meets WCAG AA (>= 4.5:1); see
// src/test/constants/collections.test.tsx before changing a value.
const COLLECTION_COLOR_TOKENS: Record<string, ColorTokenPair> = {
  [COLLECTION_IDS.CHILDRENS_ZOO]: {
    light: { background: "teal-700", foreground: "white" },
    dark: { background: "teal-700", foreground: "white" },
  },
  [COLLECTION_IDS.TROPICAL_RAINFOREST]: {
    light: { background: "purple-300", foreground: "purple-900" },
    dark: { background: "purple-300", foreground: "purple-900" },
  },
  [COLLECTION_IDS.BOO_AT_THE_ZOO]: {
    light: { background: "orange-700", foreground: "white" },
    dark: { background: "orange-700", foreground: "white" },
  },
  [COLLECTION_IDS.CALIFORNIA_TRAIL]: {
    light: { background: "orange-800", foreground: "white" },
    dark: { background: "orange-700", foreground: "white" },
  },
  [COLLECTION_IDS.AFRICAN_SAVANNA]: {
    light: { background: "lime-400", foreground: "black" },
    dark: { background: "lime-400", foreground: "black" },
  },
  [COLLECTION_IDS.SPECIAL_EDITION]: {
    light: { background: "yellow-500", foreground: "black" },
    dark: { background: "yellow-500", foreground: "black" },
  },
};

const colorValue = (token: string): string => {
  const value = TAILWIND_COLOR_VALUES[token];
  if (!value) throw new Error(`Unknown Tailwind colour token "${token}"`);
  return value;
};

export const COLLECTION_COLOR_PAIRS: Record<string, CollectionColorPair> =
  Object.fromEntries(
    Object.entries(COLLECTION_COLOR_TOKENS).map(([id, pair]) => [
      id,
      {
        light: {
          background: colorValue(pair.light.background),
          foreground: colorValue(pair.light.foreground),
        },
        dark: {
          background: colorValue(pair.dark.background),
          foreground: colorValue(pair.dark.foreground),
        },
      },
    ]),
  );

const classesFor = (pair: ColorTokenPair): string => {
  const base = `${BG_CLASSES[pair.light.background]} ${FG_CLASSES[pair.light.foreground]}`;
  if (
    pair.light.background === pair.dark.background &&
    pair.light.foreground === pair.dark.foreground
  ) {
    return base;
  }
  const parts = [base];
  if (pair.dark.background !== pair.light.background) {
    parts.push(DARK_BG_CLASSES[pair.dark.background]);
  }
  if (pair.dark.foreground !== pair.light.foreground) {
    parts.push(DARK_FG_CLASSES[pair.dark.foreground]);
  }
  return parts.join(" ");
};

export const COLLECTION_COLORS: Record<string, string> = Object.fromEntries(
  Object.entries(COLLECTION_COLOR_TOKENS).map(([id, pair]) => [
    id,
    classesFor(pair),
  ]),
);
