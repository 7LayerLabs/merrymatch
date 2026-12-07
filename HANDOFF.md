# Agent Handoff — Sealed Santa (`https://sealedsanta.com`)

Everything live at **https://sealedsanta.com** (and **https://sealedsanta.com/demo**) is synced to `main` in this repository (`https://github.com/7LayerLabs/merrymatch`).

## Live Infrastructure
- **Production URL:** **https://sealedsanta.com** (and `https://www.sealedsanta.com`; legacy `https://dbtech45.com/merrymatch` permanently redirects to `https://sealedsanta.com`).
- **Framework:** Next.js 16.4.6 (App Router + Turbopack, served from root `/`) + React 19 + Tailwind CSS v4 + `motion/react` v14.
- **Database & Auth:** InstantDB app **`santa`** (`NEXT_PUBLIC_INSTANT_APP_ID=d9cb0c2b-d29b-4828-9dd3-f7698413da9f`)
  - Schema (`instant.schema.ts`) & permissions (`instant.perms.ts`) are pushed to InstantDB.
  - Google OAuth client `google-web` is active (currently using InstantDB's managed dev credentials; swap in a dedicated Google Cloud Web OAuth Client ID + Secret anytime via `npx instant-cli auth client update --name google-web --client-id <ID> --client-secret <SECRET>` with Authorized Redirect URI `https://api.instantdb.com/runtime/oauth/callback`).
  - Authorized Redirect Origins registered: `sealedsanta.com`, `www.sealedsanta.com`, `dbtech45.com`, `www.dbtech45.com`, `merrymatch-one.vercel.app`, `localhost:3000`.
- **AI & Live Deal Finder:** Gemini (`gemini-3.8-flash` via Interactions API in `src/server/ai.ts`) powered by `GEMINI_API_KEY` (already configured on Vercel `production` and `preview` — never commit `.env.local`).
- **Hosting:** Vercel project `thetradingdads-projects/merrymatch` with `PUBLIC_SITE_URL=https://sealedsanta.com` and `NEXT_PUBLIC_SITE_URL=https://sealedsanta.com`.
- **Active Live Swap in InstantDB:** **Family Swap Christmas 2026** (`exchangeId: aa79369e-b5f1-4156-ac97-76cd6ced1039`, 12 people, $50 limit, status `open`). **Do not wipe or overwrite live user data in InstantDB.**

## Verification & Deployment
```bash
npx tsc --noEmit && npm run lint && node --experimental-strip-types --test tests/draw.test.ts
vercel deploy --prod --yes
```

## Optional Future Polish (Wave 2 Ideas)
- Swap `google-web` in InstantDB from Instant managed dev credentials to a dedicated Google Cloud OAuth Client ID + Secret so Google's sign-in prompt shows **"Sealed Santa"**.
- Tactile "Hold to Crack the Wax Seal" envelope reveal + anonymous "Drop a Clue" in North Pole Postbox + Christmas Morning "Guess Your Secret Santa" finale.
