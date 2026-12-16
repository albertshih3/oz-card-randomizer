# AGENT.md — Oakland Zoo Booster Pack Generator

Instruction manual for AI agents working in this repository. Read this file at the start of every session. Update it when new patterns or lessons are discovered.

---

## Current Context

**As of 2026-12-14**: The December 2026 maintenance pass refreshed dependencies, completed the M3 UI system (M3Button, named type utilities, tokens, dark mode), and hardened the app. The admin area has Cards, Categories, Users and Analytics routes behind Clerk approval (`publicMetadata.approved`), with Firebase custom-token sessions and Firestore rules. Sign-in uses `@clerk/react` 6 with `@clerk/react/legacy` for the custom flows. Shared error handling lives in `src/lib/errors.ts` (`extractClerkError` for user-facing Clerk messages and `reportError` for console + GA4 exception reporting). The test suite has 350+ unit tests across 40+ files, plus Playwright e2e tests against stubbed services and Firestore rules tests in the emulator.

**Active branch**: `development`

---

## Learned Lessons

### Always run a code review before committing

During the OAK-22/23/24 fix session (2026-02-28), a code review pass caught an additional bug — `setShowModal(false)` was placed after the `try/finally` block in `handleGenerateAndExport`, meaning the modal would stay open permanently if `exportToExcel` threw. The initial implementation looked correct at a glance. Code review before commit caught this. Make reviewing diffs a required step before committing any changes to generation or export logic.

### Pack generation lives in `src/utils/pack-generation.ts`

`drawPack` builds ten explicit slots, `src/hooks/use-booster-pack-generation.ts` owns state and analytics, and `src/hooks/use-excel-export.ts` writes the workbook. Never infer a slot from a card's collection: a wildcard can come from a base set or Spoonbill. `src/utils/categories.ts` only handles category metadata.

### Export failures keep the modal open

`handleGenerateAndExport` closes the modal only after a successful export. On failure it keeps the generated packs and offers a retry of that same set. `setIsExporting(false)` stays in `finally` so controls always unlock.

### Short-circuit `||` silently skips side-effectful function calls

`if (!fn() || !fn())` will never execute the second `fn()` call when the first returns `false`. When a function has side effects (like pushing to an array), always use two separate `if (!fn())` statements. This was the root cause of OAK-22: packs got 6 cards instead of 10.

### Do not use state + `useEffect` as a trigger for async sequences

Using a boolean state flag (`exportTrigger`) toggled to `true` and watched by a `useEffect` to trigger an async operation is unreliable. React batches state updates and there is no guaranteed timing relationship. Use direct function calls with `try/finally` instead. This was the root cause of OAK-23.

### Guard against random index access on empty arrays

`arr[Math.floor(Math.random() * arr.length)]` returns `undefined` when `arr.length === 0`. Always check `arr.length > 0` before accessing a random element. Passing `undefined` to a typed function is a silent type violation that produces unpredictable behavior. This was the root cause of OAK-24.

---

## Key Conventions

### File Naming

- Components: kebab-case (`card-edit-sheet.tsx`, `collection-badge.tsx`)
- Utilities and hooks: kebab-case (`use-admin-filters.ts`, `categories.ts`)
- Types: kebab-case (`changelog.ts`)
- Pages: kebab-case (`index.tsx`)

### TypeScript

- Strict mode enabled
- Explicit return types preferred on public functions
- `any` is allowed only where SDK limitations force it (e.g., `gtag.ts`); elsewhere use typed interfaces
- New types go in `src/types/`

### React

- Functional components only
- Props destructuring in component signatures
- Early returns for loading/error states
- No global state library (Redux/Zustand) — intentionally kept simple

### Styling

- Material Design 3 tokens (`--md-sys-color-*`, M3 type utilities and motion) with Tailwind CSS utility-first; do not write raw CSS
- HeroUI v2 only for complex primitives (modal, table, input, select, switch); `M3Button` for text and labelled action buttons
- Dark mode toggled through the `useTheme` context (`.dark`/`.light` class on the document root), with no flash on load
- No raw Tailwind type classes (`text-xs`, `text-sm`, `font-semibold`) in admin or sign-in UI; use named M3 type utilities

### Import Order

1. External dependencies (React, libraries)
2. Internal components
3. Hooks and utilities
4. Types
5. Styles

---

## Tool Preferences

- `npm run dev` — Vite-only dev server (no `/api/*` serverless functions)
- `npm run dev:full` — `vercel dev`; runs Vite + serverless functions together. **Requires `vercel env pull .env.local` first** (see CLAUDE.md "Local Full-Stack Development").
- `npm run build` — typecheck everything, then Vite build (also what Vercel runs)
- `npm run lint` — ESLint, no changes written; `npm run lint:fix` applies fixes
- `npm run typecheck` — app, API, test, and root config TypeScript projects
- `npm run verify` — lint, typecheck, unit tests, and production build
- `npm run test:e2e` — Playwright against real routing with stubbed services
- `npm run test:rules` — Firestore rules in the emulator (needs Java)
- `npm run test` — Vitest in watch mode (development)
- `npm run test:run` — Vitest single-pass (CI / pre-commit); runs automatically in `.husky/pre-commit`
- Vercel auto-deploys on push to `main`

---

## Architecture Snapshot

```
api/
  _auth.ts                      — Shared auth helper: requireAuth()/requireApproved() + clerkClient (Node-only; never import in src/)
  _firebase-admin.ts            — Firebase Admin app from base64 service-account env
  _http.ts                      — JSON body parsing, size guard, email validation
  _rate-limit.ts                — Firestore-backed rate limiter (fail closed/open per route)
  analytics/summary.ts          — GET /api/analytics/summary — GA4 Data API proxy
  auth/firebase-token.ts        — POST /api/auth/firebase-token — mints Firebase custom token with approval claims
  categories/delete.ts          — POST /api/categories/delete — server-only empty category deletion
  feedback.ts                   — POST /api/feedback — rate-limited Resend email
  users/list.ts                 — GET /api/users/list — sanitized Clerk user list
  users/invite.ts               — POST /api/users/invite — Clerk invitation creation

e2e/                            — Playwright specs with stubbed Clerk, Firebase and analytics
rules-tests/                    — Firestore rules emulator tests

src/
  App.tsx                       — Routes; heavy pages lazy-loaded
  pages/index.tsx               — Main page: UI orchestration; consumes useBoosterPackGeneration + useExcelExport
  pages/about.tsx               — Usage instructions
  pages/changelog.tsx           — Version history
  pages/sign-in.tsx             — Custom sign-in page with email-code and forgot-password flows (@clerk/react/legacy)
  pages/admin/index.tsx         — Admin cards page: renders <CardPanel />
  pages/admin/categories.tsx    — Admin category management
  pages/admin/users.tsx         — Admin users page: user list, invite modal, AccountPanel
  pages/admin/analytics.tsx     — Admin analytics dashboard (native SVG chart)
  layouts/admin.tsx             — AdminLayout: auth-gated shell for /admin/*; wraps AdminFiltersProvider
  layouts/default.tsx           — DefaultLayout: public page shell
  components/admin/             — NavDrawer, CardPanel, CardEditSheet, CategoryEditSheet, AccountPanel, tutorial/
  components/m3/                — M3Button, M3Spinner, LinearProgress, ModalSurface, BottomSheet, M3Snackbar
  components/navbar.tsx         — Public navbar with Clerk-gated Admin link
  components/feedback-dialog.tsx — Feedback form
  components/error-boundary.tsx — Catches render + lazy-load errors
  contexts/admin-filters-context.tsx — AdminFiltersProvider + useAdminFiltersContext()
  contexts/tutorial-context.tsx — First-run admin tour state
  hooks/use-booster-pack-generation.ts — All pack generation state logic
  hooks/use-excel-export.ts     — Excel export (dynamic xlsx import)
  hooks/use-admin-filters.ts    — localStorage-backed admin filter state
  hooks/use-media-query.ts      — SSR-safe media query hook (shared)
  hooks/use-theme.tsx           — Theme context provider
  utils/cards.ts                — Card catalog reads through parseCard
  utils/pack-generation.ts      — Pure pack drawing + slot helpers
  utils/categories.ts           — Category fetch/cache + CRUD mutations
  utils/admin-api.ts            — Browser fetch client for /api/users/* and /api/analytics/*
  utils/validation.ts           — Form validation and normalizeCategoryId
  constants/collections.ts      — Collection IDs, display names, badge colors, BASE_COLLECTION_IDS, REQUIRED_COLLECTION_IDS
  constants/generation.ts       — Pack generation tuning constants
  lib/errors.ts                 — extractClerkError + reportError (console + GA4 exception)
  lib/firebase.ts               — Firebase client init
  lib/firebase-auth.ts          — Firebase session sync helper
  lib/gtag.ts                   — Google Analytics helpers
  lib/safe-storage.ts           — Guarded localStorage/sessionStorage access
  lib/motion.ts                 — Framer Motion variants
  types/                        — Shared TypeScript interfaces
  data/changelog.json           — In-app version changelog
  styles/globals.css            — M3 CSS custom properties + keyframes
```

**Firebase collections** (one per card set): `africansavanna`, `californiatrail`, `childrenszoo`, `tropicalrainforest`, `specialedition`, `booatthezoo`, `arcas`, `newnaturefoundation`, `disney`, `spoonbill`

**Firestore `categories` collection**: Metadata about each collection — `displayName`, `isWildcardEligible`. Managed via admin UI (Clerk-protected).

---

## Known Warnings (Pre-existing, Non-blocking)

- ESLint reports 0 warnings.
- The main entry chunk is roughly 1.5 MB minified (about 430 kB gzip) because it carries the Firebase/Firestore client for the public catalog; `xlsx` is deferred via dynamic import and every admin/auxiliary route is lazy-loaded, so Vite still prints its >500 kB chunk advisory.
