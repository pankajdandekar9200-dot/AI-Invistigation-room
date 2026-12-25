# Vercel Deployment Guide — AI Mystery Room

This repository is configured as a **single Vercel project** using npm workspaces (`client` + `server`), Vite static hosting (`client/dist`), and one Node.js Serverless Function (`api/index.js`) wrapping the existing Express API.

## Why `vite: command not found` (`BUILD_UTILS_SPAWN_127`) Happened
1. The last pushed commit (`cc1d676`) did not have `"workspaces": ["client", "server"]` or a unified root `package-lock.json` / `vercel.json`.
2. When Vercel ran the build command from the repo root (or with a mismatched Root Directory), `vite` was not installed in the resolved `node_modules/.bin`.
3. This setup now hoists `vite` cleanly through the root npm workspace lockfile (`package-lock.json`), sets explicit `installCommand` / `buildCommand` / `outputDirectory` in `vercel.json`, and keeps `vite` inside `client/package.json`'s `dependencies` (not only `devDependencies`).

## Exact Vercel Project Settings

Import `https://github.com/pankajdandekar9200-dot/AI-Invistigation-room.git` into Vercel and configure:

| Setting | Value |
| --- | --- |
| **Framework Preset** | `Vite` |
| **Root Directory** | `.` *(leave blank / repository root — do NOT set to `client` or `server`)* |
| **Install Command** | `npm ci` *(also enforced by `vercel.json`)* |
| **Build Command** | `npm run build` *(runs `npm run build --workspace=ai-mystery-room-client`)* |
| **Output Directory** | `client/dist` *(also enforced by `vercel.json`)* |
| **Node.js Version** | `24.x` *(matches root `package.json` `engines.node`)* |

> **Note on `maxDuration`:** `vercel.json` sets `"maxDuration": 180` on `api/index.js` so Gemini case generation (65s timeout per attempt, up to 2 attempts) has headroom. With Vercel **Fluid Compute** enabled (default), both Hobby and Pro plans support up to 300s.

## Environment Variables

Configure these in **Vercel → Project Settings → Environment Variables** for **Production** (and **Preview** if testing branches):

| Variable | Required | Scope | Value / Notes |
| --- | --- | --- | --- |
| `MONGODB_URI` | **Yes** | Server only | MongoDB Atlas SRV URI (`mongodb+srv://...`). **Atlas replica set is required** because case generation uses a MongoDB transaction. |
| `GEMINI_API_KEY` | **Yes** | Server only | Your Google AI / Gemini API key. **Never** prefix with `VITE_`. |
| `GEMINI_MODEL` | Optional | Server only | Defaults to `gemini-3.5-flash-lite`. |
| `CLIENT_ORIGIN` | Optional (same-origin) | Server only | Exact allowed frontend origin(s), comma-separated (no trailing slash), e.g. `https://your-project.vercel.app`. Vercel's own `VERCEL_URL`, `VERCEL_BRANCH_URL`, and `VERCEL_PROJECT_PRODUCTION_URL` are automatically allowed by the server. |
| `VITE_API_BASE_URL` | Optional | Client build | **Leave empty** for single-project Vercel deployment (uses same-origin `/api`). Set only if hosting the backend on a separate origin (without trailing `/api`). Legacy `VITE_API_URL` is also supported. |

### Security Rules
- Never put `GEMINI_API_KEY` or `MONGODB_URI` in any `VITE_*` variable.
- Never commit `.env` or `.env.local` files.
- `secretSolution` stays server-only until a final accusation is submitted and explicitly revealed.

## MongoDB Atlas Checklist
1. Use an Atlas **replica set** cluster (M0+ supports multi-document transactions).
2. Under **Network Access**, allow Vercel egress (`0.0.0.0/0` or your configured Static IPs).
3. Ensure the database user has read/write permissions on the target database.

## Routing Architecture (`vercel.json`)
- Static assets built into `client/dist/` are served directly from Vercel's CDN.
- `/api/(.*)` rewrites to `/api/index.js` (Express app exported from `server/src/server.js`).
- `/((?!api/).*)` falls back to `/index.html` for SPA routes.
- MongoDB connections are cached across warm serverless invocations and automatically reconnect if dropped (`serverSelectionTimeoutMS: 10000`, `maxPoolSize: 5`).
- `app.set('trust proxy', 1)` is enabled so `express-rate-limit` handles Vercel's `X-Forwarded-For` header cleanly.

## Manual Deployment Steps
1. Review your local changes with `git status` and commit everything (including `package.json`, `package-lock.json`, `vercel.json`, `api/index.js`, `client/package.json`, `server/src/server.js`, and deleted old lockfiles `client/package-lock.json`, `server/package-lock.json`, `server/vercel.json`).
2. Push to GitHub:
   ```bash
   git add .
   git commit -m "Configure single-project Vercel deployment with workspaces"
   git push origin main
   ```
3. In Vercel Project Settings, confirm **Root Directory** is the repository root (`.`) and the environment variables above are set.
4. Trigger a fresh **Redeploy** (clear build cache if retrying after an earlier failed build).

## Post-Deploy Verification Checklist
1. Open `https://<your-domain>/api/health` → expect `{"ok":true,"database":true}`.
   - If `database` is `false`, verify `MONGODB_URI` and Atlas Network Access.
2. Open `https://<your-domain>/` → landing page loads with no console errors and no requests to `localhost:4000`.
3. Generate a mystery case → confirm HTTP `201`, no `secretSolution` in the Network response.
4. Open Case Room, Evidence Locker, Evidence Board (connect clues + edit + delete), Suspects, Timeline, and Detective Assistant.
5. Refresh the browser and confirm the case, notes, connections, and chat history reload from MongoDB.
6. Check Vercel Function Logs if any request returns a `requestId` error reference.
