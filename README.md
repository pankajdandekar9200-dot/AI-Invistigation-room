# AI Mystery Room

A full-stack fictional investigation game. React and Tailwind provide the investigation workspace; Express keeps Gemini credentials and case solutions on the server; MongoDB stores cases and anonymous progress.

## Requirements

- Node.js 24+
- MongoDB (local or hosted)
- Google Gemini API key

## Setup

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` and `GEMINI_API_KEY`.
2. Install all workspace dependencies from the repository root with `npm install`.
3. Start MongoDB, then run `npm run dev` from the repository root.
4. Open `http://localhost:5173`.

The Gemini key is only read by the server. Mystery generation requires both MongoDB and Gemini; failures identify the responsible service and include a request ID for backend log correlation. The default model is `gemini-3.5-flash-lite`; set `GEMINI_MODEL` to another model enabled for your API key if needed. Cases (with embedded case-scoped suspects, evidence, and timeline), notes, links, assistant conversation, accusation, and result are stored in MongoDB. Case and investigation records are created together in a MongoDB transaction. Anonymous investigations use a browser-stored session ID; account authentication is outside the MVP. See `IMPLEMENTATION.md` for the feature checklist and operational follow-up.

## API

The Express server exposes `/api/health`, `/api/cases/generate`, `/api/cases/:caseId` and the case-scoped suspects, evidence and timeline endpoints. `/api/investigations/:caseId` reads progress, with `/notes`, `/links`, `/accuse`, `/result`, and `/reveal` actions. `/api/ai/:caseId/ask` and `/analyse` provide evidence-grounded assistance. See `spec.md` for request and product requirements.

## Vercel deployment

The repository is configured as one Vercel project. Vercel installs the npm workspaces from the root lockfile, builds the Vite client into `client/dist`, and routes `/api/*` to the existing Express app through one Node function.

1. Import the GitHub repository into Vercel and keep the project root directory set to the repository root.
2. Keep the Vite framework preset and the configured build/output settings: `npm run build` and `client/dist`.
3. Add these environment variables to Vercel for Production and Preview as needed:
   - `MONGODB_URI`: a private MongoDB Atlas connection string. Configure Atlas network access for Vercel.
   - `GEMINI_API_KEY`: the server-only Google AI key.
   - `GEMINI_MODEL`: optional; defaults to `gemini-3.5-flash-lite`.
   - `CLIENT_ORIGIN`: the exact deployed site origin, such as `https://your-project.vercel.app`. For previews, include the preview origin or origins as comma-separated exact values.
4. Deploy and check `https://your-project.vercel.app/api/health`. It should return `ok: true`; `database` becomes `true` after MongoDB connects.

`VITE_API_BASE_URL` is optional for the one-project setup because the frontend calls the same-origin `/api`. Set it only when intentionally using a separate API origin. `VITE_API_URL` remains supported for older deployments. Never put `GEMINI_API_KEY` or MongoDB credentials in a `VITE_` variable.
