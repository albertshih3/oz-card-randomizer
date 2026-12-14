# Maintenance handoff

Record of the dependency, security, and maintenance pass: decisions, evidence,
exceptions, and the platform steps only the owner can do.

## Deployment runbook

**Order matters. Complete steps 1 to 3 before merging.** Without them, every admin
is locked out, because the API will require approval nobody has yet, and public
feedback returns 503, because its rate limiter needs the new credential. Generating
and exporting packs is unaffected throughout.

1. **Create the credential.** Make a Firebase service account, base64-encode its
   JSON, and set `FIREBASE_SERVICE_ACCOUNT_JSON` in Vercel (all environments).
2. **Approve existing admins in every Clerk instance your environments use.**
   Approval is per instance, and `.env.local` holds the _development_ instance, so
   pull production first:

   ```bash
   vercel env pull .env.production.local --environment=production
   node --env-file=.env.production.local scripts/set-user-approval.mjs --list
   node --env-file=.env.production.local scripts/set-user-approval.mjs \
     --approve you@example.org --apply --instance=live
   ```

   The script prints which instance it is using and refuses to write unless
   `--instance` matches. Repeat with `.env.local` and `--instance=test` for the
   instance previews use.

3. **Set `AUTHORIZED_PARTIES`** if any origin besides production and this project's
   preview URLs needs access.
4. **Deploy to preview and smoke test:** sign in, password reset, MFA, public
   generation and export, feedback, invitation, and card and category edits. If
   preview shares the production Firestore project, these writes are live: use a
   throwaway category and delete it afterward.
5. **Merge and confirm production.** The new app works with the old rules and with
   either category format, so this order leaves no gap. Deploying rules first would
   block admin edits, because the old app's Firebase session has no approval claim.
6. **Migrate categories, then deploy rules, in that order.** Run
   `scripts/migrate-categories.mjs` (preview) and review it, then `--apply`, then
   `npx firebase deploy --only firestore:rules --project <id>`. The preview counts
   every collection, and `--apply` stops if any has no category, because the rules
   would hide it. Rules before migration breaks the public catalog. The rules now
   also require the `env = "production"` claim, so the API that mints it must be
   live first (Batch K).
7. **Follow up:** add a TTL policy on `rateLimits.expiresAt`; check the browser
   console on preview for CSP report-only violations, correct the allowed origins,
   then enforce the CSP (no report endpoint is configured); turn
   off Clerk's Firebase integration; and mark the CI checks as required in branch
   protection.

**Rollback.** If approval misbehaves, fix provisioning or disable mutations. Do not
restore the old catch-all rules. Each dependency commit reverts on its own with its
lockfile. The migration writes a local backup of the original category documents.

## Batch A — validation baseline

- Runtime pinned to Node 26 (`.nvmrc`, `engines`, CI). Node 26 LTS is Vercel's default.
- Root cause of the 28 baseline failures: Node 25+ defines an experimental global
  `localStorage` accessor, so Vitest's jsdom environment did not install jsdom's
  storage. `src/test/setup.ts` restores it; no shell flag is required.
- `vercel.json` now builds through `npm run build`, which typechecks app, API, and tests.

## H0 — guided tour freeze and crash

Reproduced on the unmodified dependencies with `e2e/` (real router and animation,
stubbed Clerk/Firebase, no production access).

- **Freeze:** the only Suspense boundary sat above `AdminLayout`. On a cold route
  the shell suspended and React stopped committing updates to the tour, while its
  portaled, pointer-blocking overlay stayed on screen. Observed: URL already
  `/admin/categories`, popover still "Step 5", and Skip wrote `dismissed` to storage
  with no visible effect until the chunk arrived.
- **Crash:** a rejected route chunk reached the app-wide ErrorBoundary and replaced
  the entire admin UI, which is the expected result of a stale chunk after a deploy.
- **Also found:** the analytics toast sat over the mobile tour's Next button for 6s;
  Motion overwrote the popover's centering transform; `<rect>` attributes logged
  errors on first paint.
- **Fix:** route-local Suspense and error boundaries, one shared target resolver,
  a pending/ready/unavailable lifecycle, and step-follows-route handling.

## Batch B — approval and data boundaries

**Decision.** Clerk `publicMetadata.approved` is the single source of truth: only
the Backend API can write it, and Clerk copies invitation metadata to the user on
acceptance, so invited users need no extra step. `/api/auth/firebase-token` mints
the Firebase session with `approved` and `approvedUntil` claims. This also moves
off Clerk's Firebase integration, which Clerk has deprecated.

**Revocation.** Immediate on the API (approval is read on every request). Firestore
writes stop when the lease ends, at most 15 minutes later. The lease is a claim
rather than token lifetime because custom-token claims survive ID-token refresh.

**Production data does not match the original plan's assumptions** (read-only
inventory, 2026-11-05): 20 category documents for 8 categories, all with
auto-generated IDs, some with conflicting wildcard values; `spoonbill` has no
metadata and one card; 5 cards store `number` as an integer; many cards carry legacy
`category`/`collection` fields. `firestore.rules` therefore must not ship before
`scripts/migrate-categories.mjs`, or public catalog reads will fail.

## Batch C — feedback and abuse protection

- Feedback and invitations validate the request envelope before use, and feedback
  only reports success when Resend accepts the message.
- Limits run in Firestore (`rateLimits`, client access denied by rules) rather than a
  new service: 5/hour per client and 100/day overall for feedback (fails closed, so a
  limiter outage cannot run up Resend usage), 20/hour per user for invitations (fails
  open). Keys are hashed. Client IP comes from Vercel's `x-vercel-forwarded-for`.
- A honeypot and a minimum fill time drop obvious bots with a silent success.

## Batch E — generation and export

- Packs are ten explicit slots (`src/utils/pack-generation.ts`). The UI, history, and
  workbook read slot identity directly, so a third card from a base set no longer
  vanishes from the export and a Spoonbill wildcard is not mistaken for the fixed card.
- Category weighting is unchanged (uniform over eligible categories), but only
  categories with cards left are considered, replacing the retry loop.
- The workbook keeps its columns and filename and gains a final `Warnings` column.
- `download` means the browser download started; it cannot confirm a saved file.

## Batch F — category integrity and loading

- Reading categories never writes, and a failed read rejects instead of returning
  cached defaults. `createCategory` refuses to overwrite.
- Deleting a category runs on the server. It marks the category `deleting`, which
  rules treat as closed to card writes, then counts, then deletes. This closes the
  race a client-side count cannot.
- Cards are parsed in one place with identity taken from the snapshot, which also
  fixes editing the 5 cards whose `number` is stored as an integer.
- Stale card reads are discarded, and each card or category allows one write at a
  time. Failed loads show a persistent, retryable error.

## Batch G — analytics

- Users and sessions now cover all app usage. Period totals come from their own
  query, every day appears in the series, and dates use the GA property's timezone
  (America/Los_Angeles).
- `generate` counts actions, not packs, so the dashboard label is "Generation Runs".
- **GA streams.** There are two by design. `G-Q4K84LKR3M` is production, and the
  property behind `GA4_PROPERTY_ID` receives its traffic. `VITE_GA_ID`
  (`G-ZV5VFQ9H7P` in `.env.local`) is for local testing. `trackingIdFor` chooses by
  hostname: production site to production, localhost to `VITE_GA_ID`, previews to
  nothing. It refuses to use the production ID on localhost.
- `initGtag` had never run in production, and it pushed arrays, which gtag.js ignores.
  It now pushes Arguments objects, as the real snippet does.

## Batch D — dependencies

Every upgrade is its own commit where the lockfile allowed it. Current targets and
the exceptions that remain:

| Area                          | Now                         | Exception and revisit trigger                                                                                                                               |
| ----------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vite, Vitest, React plugin    | 8, 5, 6                     | None                                                                                                                                                        |
| Clerk                         | `@clerk/react` 6 (Core 3)   | Sign-in uses `@clerk/react/legacy`, the supported path for existing custom flows. Revisit if Clerk retires it.                                              |
| Firebase                      | 13                          | None                                                                                                                                                        |
| Router, React, Motion, Lucide | 7, 19.3, 14, 1              | None                                                                                                                                                        |
| ESLint                        | 9                           | Latest is 10, but eslint-plugin-react and jsx-a11y peer ranges stop at 9. Revisit when they add 10.                                                         |
| TypeScript                    | 6.0.3                       | Latest is 7, but typescript-eslint requires `<6.1.0`. Revisit when it widens.                                                                               |
| Tailwind                      | 4                           | None                                                                                                                                                        |
| HeroUI                        | v2 line, latest             | v3 (`@heroui/react`) is a component rewrite. v2 now works on Tailwind 4, so a rewrite is not justified for this pass. Revisit if v2 stops getting releases. |
| `tailwind.config.js`          | Kept via `@config`          | Needed for the HeroUI plugin.                                                                                                                               |
| SheetJS                       | 0.20.3 from cdn.sheetjs.com | Off npm by design: SheetJS no longer publishes there. Lockfile pins integrity. Check the CDN for new releases.                                              |

Tailwind 4 was checked with 32 before/after screenshots (8 pages, light and dark,
desktop and mobile). It raises the browser floor to Safari 16.4, Chrome 111, and
Firefox 128. Two intended visual changes remain: slightly different orange badges
(OKLCH palette), and the banner icon's translucent chip now renders, which Tailwind
3 dropped because it could not apply opacity to a CSS variable.

`legacy-peer-deps=true` stays: `npm ci` without it has not been proven clean.

## Batch H — UI maintenance

- Bottom sheets and the mobile drawer share `ModalSurface`: focus trap and return,
  Escape, scroll lock, and hidden background, built on React Aria. Sheets cannot be
  dismissed while saving.
- Switches, search, and view toggles have accessible names. Grid and list edit
  buttons have larger hit areas.
- `MotionConfig reducedMotion="user"` covers every Motion surface; the button morph
  and ripple respect it too.
- Preferences survive denied storage (`src/lib/safe-storage.ts`).
- About and Changelog are lazy-loaded. The entry chunk is 155 kB (47 kB gzip); the
  audit measured 1,178 kB in one chunk.

## Batch I — operations

- `vercel.json` sets `nosniff`, frame, referrer, and permissions headers, plus a
  **report-only** CSP. Its Clerk production domain (`clerk.albertshih.org`) is an
  assumption, since `.env.local` only has a development key. Confirm before enforcing.
- `/api/users/list` pages through all users up to 1,000 and returns primary emails.
- `firebase.json` no longer references the absent `dataconnect` directory. Its
  `hosting` block is unchanged; the site deploys through Vercel.
- History scan for Clerk, Resend, GitHub, and private-key patterns: no matches. The
  only hits were Firebase web API keys, which are public identifiers.

## Batch J — December 2026 dependency refresh

This pass supersedes the Batch D versions for Motion (15), Vercel CLI (69),
`@vercel/node` (40), Lucide (1.91) and the rest of the in-range refresh.

- Every range now points at the current latest, except the documented holds
  (`eslint` and `@eslint/js` 9.x, `typescript` 6.0.x, `@heroui/*` v2, and the
  `xlsx` tarball), then `@vercel/node` 30→40, `vercel` 65→69,
  `framer-motion` 14→15 and `@testing-library/jest-dom` 7→8 as majors.
- Motion 15 writes SVG geometry as CSS (`x`/`y` become a transform, `width`/`height`
  become style) and marks exiting `AnimatePresence` children `inert`. The tutorial
  spotlight still masks correctly: the hole tracks the target plus its 8px padding,
  and the dim outside it stays at 0.55 alpha. No code change was needed.
- `vercel` 69 ships its CLI as a native optional dependency
  (`@vercel/vc-native-darwin-arm64`); if npm skips it on a slow install,
  `npx vercel --version` reports a failed binary download until the next
  `npm install`.
- `overrides` keeps only `@grpc/grpc-js` on the patched 1.x line. Forcing `tar` to
  8.x was tried and reverted: tar 8 rewrites the stream API, so node-gyp's
  `pipeline(res.body, ShaSum, tar.extract({...}))` throws "The streams argument
  must be specified" and `@mapbox/node-pre-gyp`'s `readStream.pipe(tar.extract(...))`
  throws "dest.on is not a function". tar 7.5.24, which npm installs for each
  parent, passes those same create and extract patterns. The tar advisories
  (critical GHSA-23hp-3jrh-7fpw plus the 7.5.x follow-ups, union range <=8.0.1)
  are accepted as dev-only; see the table below.
- An `undici` override was **not** kept either: npm overrides can cross exact
  pins, but undici 5→6 is a major API change under `@vercel/node` (pinned 5.28.4)
  and `@vercel/cli-support` (pinned 5.29.0), the same risk class as tar 8.
  `@vercel/blob` (^6.23.0) and `firebase-tools` (^6.29.1) resolve 6.29.2 and
  6.29.1 on their own.
- Advisory counts: 59 total (3 critical) → 48 total (1 critical: `tar`, dev-only),
  and `npm audit --omit=dev` 2 (1 critical) → 0. Every remaining advisory is
  dev-only; none is reachable from the browser bundle or the deployed functions.
- Verification after the upgrades: `npm run verify` (lint, three typechecks, 346
  unit tests, build), `npm run test:e2e` (16) and `npm run test:rules` (29) pass.
  `npx vercel --version` (69.1.0), `npx vercel build --help` and
  `npx firebase --version` (15.39.0) only load each CLI and print a version or
  help text; they do not exercise archive extraction or any other dev-tooling
  code path.

### Remaining dev-only advisories

npm's suggested fixes here are all downgrades (`vercel` 65.2.0, `@vercel/node`
4.0.0, `firebase-tools` 14.23.0); they are not applied. "Pinned in range" means
the parent depends on a version range that contains no patched release.

| Package                                                                                                                                                                                                                                  | Severity        | Parent chain                                                                                                | Why unfixed                                                                                                                                          | Revisit trigger                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `tar`                                                                                                                                                                                                                                    | critical        | `@vercel/fun`, `@vercel/container` (exact 7.5.x); `firebase-tools`, `node-gyp`, `@mapbox/node-pre-gyp` (^7) | Every 7.x is inside the advisory range (<= 8.0.1); the fix needs tar 8, an API rewrite that breaks node-gyp and node-pre-gyp extraction (see above). | Parents move to tar 8                           |
| `firebase-tools`                                                                                                                                                                                                                         | moderate        | direct devDependency                                                                                        | The advisory affects every release ≥ 13.11.3; npm offers only 14.23.0.                                                                               | A release outside the advisory range            |
| `glob`                                                                                                                                                                                                                                   | moderate        | `archiver-utils`, `exegesis`, `rimraf ← google-gax` (firebase-tools)                                        | Parents require glob 10.x or 13.x, all inside the advisory range; the fix is a glob major.                                                           | Parents move to glob > 14.0.5                   |
| `archiver`, `zip-stream`, `archiver-utils`                                                                                                                                                                                               | moderate        | `firebase-tools`                                                                                            | Pinned to the affected 7.0.1 / 6.0.1 line.                                                                                                           | firebase-tools bumps archiver                   |
| `gaxios`, `uuid`                                                                                                                                                                                                                         | moderate        | `gaxios ← firebase-tools`                                                                                   | Pinned to gaxios 6.x and uuid < 11.1.1.                                                                                                              | firebase-tools bumps gaxios                     |
| `rimraf`, `google-gax`, `@google-cloud/pubsub`, `@opentelemetry/core`                                                                                                                                                                    | moderate        | `@google-cloud/pubsub ← firebase-tools`                                                                     | Pinned inside the affected ranges.                                                                                                                   | firebase-tools bumps pubsub                     |
| `exegesis`, `js-yaml`                                                                                                                                                                                                                    | moderate / high | `exegesis ← exegesis-express ← firebase-tools`; `js-yaml ← @apidevtools/json-schema-ref-parser ← exegesis`  | Pinned to exegesis 4.3.0 and the js-yaml 4.0–4.3.1 range.                                                                                            | firebase-tools bumps exegesis                   |
| `@vercel/cli-support`                                                                                                                                                                                                                    | high            | `vercel`                                                                                                    | Advisory range starts at 65.3.1, so every 69.x CLI is affected; only 65.2.0 is offered.                                                              | A vercel release outside the range              |
| `vercel`                                                                                                                                                                                                                                 | moderate        | direct devDependency                                                                                        | The advisory range starts at 65.3.1, so every 69.x CLI is affected; npm offers only the downgrade to 65.2.0.                                         | A release outside the advisory range            |
| `@vercel/node`                                                                                                                                                                                                                           | high            | `@vercel/cli-support ← vercel`; also a direct devDependency                                                 | Advisory range covers every version ≥ 2.1.1-canary.0.                                                                                                | Advisory range narrows or a fixed release ships |
| `@vercel/backends`, `@vercel/cervel`, `@vercel/elysia`, `@vercel/express`, `@vercel/fastify`, `@vercel/h3`, `@vercel/hono`, `@vercel/koa`, `@vercel/nestjs`, `@vercel/remix-builder`, `@vercel/python-analysis`, `@vercel/static-config` | high / moderate | `@vercel/cli-support ← vercel` (some via `@vercel/express`)                                                 | Advisories declare `*` or an open-ended range, so no published version is clean.                                                                     | Vercel corrects the advisory ranges             |
| `@vercel/blob`, `@vercel/oidc`, `@vercel/cli-config`, `zod`                                                                                                                                                                              | high            | `@vercel/blob ← @vercel/cli-support`; `@vercel/oidc ← @vercel/blob`; `zod ← @vercel/cli-config`             | Open-ended or exact pins (`zod < 4.6.6`, `@vercel/cli-config <= 0.3.5`).                                                                             | Vercel publishes clean transitive versions      |
| `@vercel/python`                                                                                                                                                                                                                         | high            | `@vercel/cli-support ← vercel`                                                                              | Advisory includes every 6.14.1+ release.                                                                                                             | A release outside the advisory range            |
| `@vercel/container`, `@vercel/hydrogen`, `@vercel/next`, `@vercel/redwood`, `@vercel/rust`, `@vercel/static-build`, `@vercel/fun`                                                                                                        | moderate / high | `@vercel/cli-support ← vercel`                                                                              | Open-ended ranges; the CLI pins these versions.                                                                                                      | Vercel publishes clean transitive versions      |
| `undici`                                                                                                                                                                                                                                 | high            | `@vercel/node` (5.28.4) and `@vercel/cli-support` (5.29.0)                                                  | Both parents pin 5.x exactly, and undici 6 is a major API change for them, the same risk class as tar 8.                                             | Either parent moves to undici 6                 |
| `@fastify/busboy`                                                                                                                                                                                                                        | high            | `undici ← @vercel/node / @vercel/cli-support`                                                               | Resolved by the same undici pin.                                                                                                                     | Same as undici                                  |
| `path-to-regexp`                                                                                                                                                                                                                         | high            | `@vercel/backends`, `@vercel/express`, `@vercel/hono`, `@vercel/node`                                       | Parents pin 6.x/8.x versions inside the advisory range.                                                                                              | Vercel bumps path-to-regexp                     |
| `minimatch`                                                                                                                                                                                                                              | high            | `@vercel/python-analysis`; `glob ← archiver-utils ← firebase-tools`                                         | Parents require minimatch 7–11 releases that are all affected.                                                                                       | Parents move to a patched minimatch             |
| `smol-toml`                                                                                                                                                                                                                              | high            | `@vercel/cli-support`, `@vercel/container`, `@vercel/python-analysis`, `@vercel/rust`                       | Pinned inside `<= 1.8.0`.                                                                                                                            | Vercel bumps smol-toml                          |
| `ajv`                                                                                                                                                                                                                                    | moderate        | `@vercel/static-config ← @vercel/backends ← @vercel/cervel ← @vercel/express ← @vercel/cli-support`         | Pinned to ajv 8.6.3.                                                                                                                                 | Vercel bumps ajv                                |
| `esbuild`                                                                                                                                                                                                                                | low             | `tsx ← @vercel/node`; `tsx ← vite`                                                                          | Pinned to the 0.27.x range; the advisory is a dev-server-only low.                                                                                   | tsx/vite bump esbuild above 0.28                |

`@vercel/express`, `@vercel/koa` and `@vercel/next` appear only because the CLI
ships every framework adapter; this project imports none of them.

## Batch K — security hardening (December 2026)

Supersedes the relevant parts of Batches B, C, and I; see each item below.

### Environment scoping of Firebase sessions

Preview and Development share the production Firebase project and the same
`FIREBASE_SERVICE_ACCOUNT_JSON` (verified in Vercel: the variable is present in
all three environments), and previews authenticate against the test Clerk
instance. A production-signed session minted by a preview was therefore able to
write production data.

`/api/auth/firebase-token` now puts `env` in the custom-token claims:
`"production"` only when `VERCEL_ENV === "production"`, otherwise the
`VERCEL_ENV` value (`"preview"`) or `"development"`. `firestore.rules` requires
`request.auth.token.env == "production"` on every write path; reads are
unchanged, so **previews are now read-only against production**. API writes that
go through the Firebase Admin SDK (which bypasses rules) are refused outside
production too: `/api/categories/delete` answers 403 before touching Firestore
when `VERCEL_ENV !== "production"`. Previews still write their own
environment-scoped `rateLimits` documents in the shared project (every limiter
bucket and key is prefixed with `deploymentEnvironment()`), so they cannot spend
production rate-limit allowances. Clerk-only routes act on the environment's own
Clerk instance and are unchanged.

**Deployment order:** deploy the API first, then `firestore.rules`. Rules that
require `env` before the API mints it deny every write, because existing tokens
have no `env` claim. Once the API is live, an admin's token picks up the claim on
its next fetch; the client re-fetches when its 15-minute `approvedUntil` lease is
within 60 seconds of expiry, so a write can fail for at most one lease after the
rules deploy. Reloading the page also re-fetches immediately.

### Feedback abuse protection

- Per-client feedback limits now key IPv6 addresses by their /64 prefix, so one
  client cannot rotate through its own /64 (or a handful of IPv4 proxies) to burn
  the 100/day global allowance. IPv4-mapped (`::ffff:a.b.c.d`) and NAT64
  (`64:ff9b::a.b.c.d`) addresses are unmapped to their IPv4 address first, so
  they share one key with that IPv4 client. IPv4 keys are unchanged.
- A missing, non-numeric, or non-finite `elapsedMs` counts as a bot. The form
  always sends it; a direct API caller that omits it now gets the same silent
  success as the honeypot path, with no email and no limiter spend.

### Invitations

`POST /api/users/invite` no longer returns Clerk's error text, which could
describe an existing account. Failures log the inviter's Clerk user id and the
invitee's address on the server and return a fixed message. Invitations expire
after 14 days instead of Clerk's 30-day default, so a stale link cannot grant
`approved: true` indefinitely.

### Per-user limit before the Clerk lookup

`requireApproved` now runs the Firestore limiter (60 requests/minute per Clerk
user id) after token verification and before `clerkClient.users.getUser`. An
unapproved signed-in user can no longer loop on a privileged route to exhaust the
Clerk Backend API quota, which would lock out real admins. The limiter fails open
so an outage cannot lock everyone out. This covers every route that calls
`requireApproved`: firebase-token, users/list, users/invite, categories/delete,
and analytics/summary.

### Request body size

`readJsonObject` now measures the parsed body as well as `Content-Length`, so a
chunked request that omits the header still gets a 413 above 16 KB.

### Response caching

Every API handler now sets `Cache-Control: private, no-store` as its first action,
so 405/401/403/429/5xx responses and the admin analytics summary are never stored
in a browser or shared cache. Analytics previously used `private, max-age=300`.

### Email validation

`isValidEmail` allows RFC 5322 atext in the local part (letters, digits,
`!#$%&'*+/=?^_\`{|}~-`, and apostrophes) with dots only between atoms, and
restricts the domain to `[A-Za-z0-9-]` labels separated by dots with an
alphabetic TLD. It still rejects quotes, angle brackets, commas, semicolons,
whitespace, empty labels, leading/trailing/consecutive dots, and domain
punctuation. It guards the feedback Reply-To and Clerk invitation addresses.

### CI supply chain

Every GitHub Action in `.github/workflows/build-and-test.yml` is pinned to a full
commit SHA with a trailing version comment, and the build job runs
`npm audit --omit=dev --audit-level=high` after `npm ci`.

### CSP and transport headers

`vercel.json` keeps `Content-Security-Policy-Report-Only` (still report-only, not
enforcing). `script-src` no longer allows `'unsafe-inline'`; `index.html` contains
no inline script (Vite emits an external module script). The report-only policy
adds `https://*.analytics.google.com` and `https://clerk-telemetry.com` to
`connect-src`, `https://*.analytics.google.com` to `img-src`, and
`worker-src 'self' blob:` for Clerk's timer worker. `Strict-Transport-Security`
(`max-age=63072000; includeSubDomains`) and
`Cross-Origin-Opener-Policy: same-origin-allow-popups` (for Clerk OAuth popups)
are now set explicitly.

Verification: built the app with the e2e stub configuration
(`e2e/vite.config.ts`), served the output with the `vercel.json` headers, and
loaded `/`, `/about`, and `/changelog` in headless Chromium (clicking "Generate
pack" on `/`). Zero `securitypolicyviolation` events and no console errors were
recorded; the response carried the report-only CSP, HSTS, and COOP headers. If
the dark-mode pre-paint inline theme script is merged into `index.html`, its
sha256 hash must be added to `script-src` at merge; this tree does not contain
it yet.

## Runtime note

Do not import `firebase-admin/auth` in `api/`. Its `jwks-rsa` dependency `require()`s
an ESM-only package, which crashes the Vercel function at load even though plain Node
allows it. `createCustomToken` in `api/_firebase-admin.ts` signs tokens directly.
`firebase-admin/firestore` loads fine.

## Not verified

- **Real Clerk flows:** sign-in, MFA, password reset, invitation acceptance, and token
  verification against a live instance. Browser tests stub Clerk.
- **Real Firebase session minting and rate limiter:** covered by unit tests with
  mocks; rules are tested in the emulator.
- **Deployed configuration:** Vercel firewall tier, production headers, current rules,
  branch protection, and Clerk registration settings.
- **Browser matrix:** 200% zoom, virtual keyboard, screen readers, and measured
  contrast were not tested. Safari and Firefox were not run.
