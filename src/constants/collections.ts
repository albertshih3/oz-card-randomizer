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

// Colors are defined only for the six collections that appear in badge UI.
// arcas, newnaturefoundation, disney, and spoonbill intentionally use the
// fallback color ("bg-primary/10 text-primary") defined in collection-badge.tsx.
// Every pair meets WCAG AA (>= 4.5:1); see the contrast test in
// src/test/constants/collections.test.ts before changing a value.
export const COLLECTION_COLOR_PAIRS: Record<string, CollectionColorPair> = {
  [COLLECTION_IDS.CHILDRENS_ZOO]: {
    light: { background: "#0f766e", foreground: "#ffffff" }, // teal-700
    dark: { background: "#115e59", foreground: "#ffffff" }, // teal-800
  },
  [COLLECTION_IDS.TROPICAL_RAINFOREST]: {
    light: { background: "#d8b4fe", foreground: "#581c87" }, // purple-300 / purple-900
    dark: { background: "#e9d5ff", foreground: "#581c87" }, // purple-200 / purple-900
  },
  [COLLECTION_IDS.BOO_AT_THE_ZOO]: {
    light: { background: "#c2410c", foreground: "#ffffff" }, // orange-700
    dark: { background: "#9a3412", foreground: "#ffffff" }, // orange-800
  },
  [COLLECTION_IDS.CALIFORNIA_TRAIL]: {
    light: { background: "#9a3412", foreground: "#ffffff" }, // orange-800
    dark: { background: "#7c2d12", foreground: "#ffffff" }, // orange-900
  },
  [COLLECTION_IDS.AFRICAN_SAVANNA]: {
    light: { background: "#a3e635", foreground: "#000000" }, // lime-400
    dark: { background: "#bef264", foreground: "#000000" }, // lime-300
  },
  [COLLECTION_IDS.SPECIAL_EDITION]: {
    light: { background: "#eab308", foreground: "#000000" }, // yellow-500
    dark: { background: "#facc15", foreground: "#000000" }, // yellow-400
  },
};

export const COLLECTION_COLORS: Record<string, string> = {
  [COLLECTION_IDS.CHILDRENS_ZOO]:
    "bg-teal-700 text-white dark:bg-teal-800 dark:text-white",
  [COLLECTION_IDS.TROPICAL_RAINFOREST]:
    "bg-purple-300 text-purple-900 dark:bg-purple-200 dark:text-purple-900",
  [COLLECTION_IDS.BOO_AT_THE_ZOO]:
    "bg-orange-700 text-white dark:bg-orange-800 dark:text-white",
  [COLLECTION_IDS.CALIFORNIA_TRAIL]:
    "bg-orange-800 text-white dark:bg-orange-900 dark:text-white",
  [COLLECTION_IDS.AFRICAN_SAVANNA]:
    "bg-lime-400 text-black dark:bg-lime-300 dark:text-black",
  [COLLECTION_IDS.SPECIAL_EDITION]:
    "bg-yellow-500 text-black dark:bg-yellow-400 dark:text-black",
};
