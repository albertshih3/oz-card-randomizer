# Oakland Zoo Booster Pack Generator

A web application for generating randomized trading card booster packs for the Oakland Zoo Learning & Engagement trading card program. This tool helps staff create balanced booster packs from various animal collections.

🌐 **Live Application**: [ozboosterpacks.albertshih.org](https://ozboosterpacks.albertshih.org)

## Features

- **Random Booster Pack Generation**: Creates balanced packs with cards from multiple zoo collections
- **Bulk Generation**: Generate up to 1,000 booster packs at once
- **Excel Export**: Export bulk pack contents to Excel spreadsheet for easier (and offline) use.
- **Card Management**: Admin interface for managing card database (add/edit/deactivate cards)
- **Live Catalog**: Cards are read from Firebase each time the generator loads
- **Incomplete Pack Warnings**: If a set runs short, the pack and the spreadsheet both say which slots are empty
- **Responsive Design**: Works on desktop, tablet, and mobile devices

## Card Collections

The generator pulls cards from these Oakland Zoo collections:

- African Savannah
- California Trail
- Children's Zoo
- Tropical Rainforest
- Special Edition (including Australia cards)
- Boo at the Zoo
- ARCAS
- New Nature Foundation
- Disney
- Spoonbill (special cards)
- More to come ;)

## Booster Pack Composition

Each booster pack contains:

- 2 cards from each of the first 4 collections (8 cards total)
- 1 random card from any collection (wildcard)
- 1 Spoonbill card
- **Total: 10 cards per pack**

## Technologies Used

- **Frontend**: React 19 + TypeScript + Vite 8
- **Design System**: Material Design 3 tokens, M3Button and named type utilities, with [HeroUI v2](https://heroui.com) for complex primitives (modals, tables, inputs)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com)
- **Backend/API**: Vercel Serverless Functions (`api/`) for Clerk, GA4 analytics, Firebase sessions and category deletion
- **Database**: Firebase Firestore
- **Authentication**: Clerk (`@clerk/react`)
- **Excel Export**: SheetJS (`xlsx`, dynamically imported)
- **Animations**: Framer Motion
- **Hosting**: Vercel

## Development Setup

### Prerequisites

- Node.js 26 (see `.nvmrc`)
- npm

### Installation

1. Clone the repository:

```bash
git clone https://github.com/albertshih3/oz-card-randomizer.git
cd oz-card-randomizer
```

2. Install dependencies:

```bash
npm install
```

3. Set up environment variables. Copy `.env.example` to `.env.local` and fill it in, or run `vercel env pull .env.local`.

4. Run the development server:

```bash
npm run dev
```

`npm run dev` serves the app without the `/api` functions. Use `npm run dev:full` when you need them.

### Checks

```bash
npm run verify       # lint, typecheck, unit tests, production build
npm run test:e2e     # Playwright, with stubbed auth and data
npm run test:rules   # Firestore rules in the emulator (needs Java)
npm run lint:fix     # apply lint fixes
```

### Build for Production

```bash
npm run build
```

### Admin access

Approval is Clerk `publicMetadata.approved`. Invitations grant it automatically. Use `scripts/set-user-approval.mjs` to list, approve, or revoke accounts. See `docs/maintenance-handoff.md` for deployment steps.

## Project Structure

```
api/                     # Vercel serverless functions
├── _auth.ts             # requireAuth / requireApproved helpers
├── _firebase-admin.ts   # Firebase Admin app (service-account env)
├── _http.ts             # JSON body parsing, size guard, email validation
├── _rate-limit.ts       # Firestore-backed rate limiter
├── analytics/summary.ts # GA4 analytics proxy
├── auth/firebase-token.ts # Firebase custom-token minting
├── categories/delete.ts # Server-only empty category deletion
├── feedback.ts          # Feedback email via Resend
└── users/               # Clerk user list and invitations

src/
├── components/          # Shared UI components
│   ├── admin/           # NavDrawer, CardPanel, edit sheets, AccountPanel, tutorial
│   ├── m3/              # M3Button, spinner, progress, modal/bottom-sheet, snackbar
│   ├── navbar.tsx       # Public navigation
│   ├── theme-switch.tsx # Dark/light mode toggle
│   └── ...              # Feedback dialog, error boundary, badges
├── pages/               # Route components
│   ├── index.tsx        # Main generator page
│   ├── sign-in.tsx      # Custom Clerk sign-in + password reset
│   ├── admin/           # Cards, Categories, Users and Analytics admin pages
│   ├── about.tsx        # Usage instructions
│   └── changelog.tsx    # Version history
├── layouts/             # Admin and default page shells
├── hooks/               # Custom React hooks
├── contexts/            # Admin filter and tutorial context
├── constants/           # Collection metadata and generation tuning
├── utils/               # Cards, categories, pack generation, validation, API client
├── lib/                 # Firebase, Clerk errors/reporting, analytics, storage, motion
├── config/              # Site configuration
├── types/               # TypeScript type definitions
├── data/                # In-app changelog
└── styles/              # Global M3 tokens and keyframes

e2e/                     # Playwright tests with stubbed Clerk/Firebase
rules-tests/             # Firestore rules emulator tests
```

## Firebase Database Structure

Collections in Firestore:

- `africansavanna` - African Savannah cards
- `californiatrail` - California Trail cards
- `childrenszoo` - Children's Zoo cards
- `tropicalrainforest` - Tropical Rainforest cards
- `specialedition` - Special Edition cards
- `booatthezoo` - Boo at the Zoo cards
- `arcas` - ARCAS cards
- `newnaturefoundation` - New Nature Foundation cards
- `disney` - Disney cards
- `spoonbill` - Special Spoonbill cards

Each card document contains:

```javascript
{
  name: "Card Name",
  number: "Card Number",
  active: true/false  // Whether card appears in generator
}
```

## Usage

### For Staff (Basic Use)

1. Visit [ozboosterpacks.albertshih.org](https://ozboosterpacks.albertshih.org)
2. Click "Generate Booster Pack" for a single pack
3. Use the table to track which cards to pull from inventory
4. For multiple packs, click "Create a Spreadsheet" and specify quantity

### For Admins

1. Open the Admin area from the navigation and sign in with an approved account
2. Use Cards to add, edit, move, or deactivate cards (and manage categories)
3. Use Categories to manage wildcard eligibility and delete empty optional sets
4. Use Team to invite or review approved accounts, and Analytics for usage summaries
5. Contact ashih@oaklandzoo.org for access

## Contact

- **App Support**: Albert Shih - [ashih@oaklandzoo.org](mailto:ashih@oaklandzoo.org)
- **Program Information**: Patrick Wolff - [pwolff@oaklandzoo.org](mailto:pwolff@oaklandzoo.org)

## License

This project is for internal use by Oakland Zoo Learning & Engagement staff only.
