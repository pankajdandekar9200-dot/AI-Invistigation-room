# AI Mystery Room

A full-stack fictional investigation game. React and Tailwind provide the investigation workspace; Express keeps Gemini credentials and case solutions on the server; MongoDB stores cases and anonymous progress.

## Requirements

- Node.js 20+
- MongoDB (local or hosted)
- Google Gemini API key

## Setup

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` and `GEMINI_API_KEY`.
2. Install dependencies: `npm install`, `npm install --prefix server`, and `npm install --prefix client`.
3. Start MongoDB, then run `npm run dev` from the repository root.
4. Open `http://localhost:5173`.

The Gemini key is only read by the server. Mystery generation requires both MongoDB and Gemini; failures identify the responsible service and include a request ID for backend log correlation. The default model is `gemini-3.5-flash-lite`; set `GEMINI_MODEL` to another model enabled for your API key if needed. Cases (with embedded case-scoped suspects, evidence, and timeline), notes, links, assistant conversation, accusation, and result are stored in MongoDB. Case and investigation records are created together in a MongoDB transaction. Anonymous investigations use a browser-stored session ID; account authentication is outside the MVP. See `IMPLEMENTATION.md` for the feature checklist and operational follow-up.

## API

The Express server exposes `/api/health`, `/api/cases/generate`, `/api/cases/:caseId` and the case-scoped suspects, evidence and timeline endpoints. `/api/investigations/:caseId` reads progress, with `/notes`, `/links`, `/accuse`, `/result`, and `/reveal` actions. `/api/ai/:caseId/ask` and `/analyse` provide evidence-grounded assistance. See `spec.md` for request and product requirements.

## Vercel deployment

Deploy the existing client and Express server as two Vercel projects from this repository. This keeps the frontend build and API function settings independent.

### API project

1. Import the repository into Vercel and set the project root directory to `server`.
2. Use the detected Express setup (`src/server.js` exports the app). Set the project environment variables for each deployment environment:
   - `MONGODB_URI`: a private MongoDB Atlas connection string; allow Vercel egress as required by your Atlas network access settings.
   - `GEMINI_API_KEY`: the server-only Google AI key.
   - `GEMINI_MODEL`: optional; defaults to `gemini-3.5-flash-lite`.
   - `CLIENT_ORIGIN`: the exact production client origin, such as `https://your-client.vercel.app`. Add preview origins as comma-separated exact origins if previews need API access.
3. Deploy and check `https://your-api-domain/api/health`. It should return `ok: true` and `database: true` after the database has connected.

### Client project

1. Import the same repository as a second Vercel project and set its root directory to `client`.
2. Use the Vite defaults: build command `npm run build`, output directory `dist`.
3. Set `VITE_API_BASE_URL` to the API project origin, with no `/api` suffix (for example, `https://your-api-domain`). This variable is embedded at build time, so redeploy after changing it.
4. Deploy the client and verify case loading and creation.

For local development, copy `server/.env.example` to `server/.env`. `VITE_API_URL` remains supported for older client deployments; new deployments should use `VITE_API_BASE_URL`. Never put `GEMINI_API_KEY` or MongoDB credentials in a `VITE_` variable.
