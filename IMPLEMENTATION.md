# Implementation checklist

Built from `spec.md` for the AI Mystery Room MVP.

## Foundation

- [x] React and Tailwind frontend scaffold, responsive styling, and page routing/state.
- [x] Express API scaffold, MongoDB connection, request validation, rate limiting, and error responses.
- [x] Environment based Gemini key and model configuration.
- [x] Landing page and mystery setup form.

## Mystery generation and case storage

- [x] Server side Gemini generation of a complete case, public suspect profiles, evidence, timeline, and hidden solution.
- [x] Structured JSON schema parsing and validation for suspect count, unique IDs, culprit match, and cross references.
- [x] Cases and anonymous investigation progress stored in MongoDB.
- [x] Public endpoints scoped to the browser's session; secret solution excluded from normal case responses.
- [x] Fictional labels on the product and evidence views; image and CCTV evidence use labelled illustrative/simulated treatments.

## Investigation room

- [x] Case overview, suspect profiles, searchable evidence locker, evidence detail viewer, and chronological timeline.
- [x] Evidence links to suspects, important markers, working theory notes, and autosaved notebook.
- [x] Evidence grounded Gemini assistant with cited public evidence and spoiler restriction.
- [x] Final accusation, server side score, incomplete accusation feedback, and explicit full solution reveal.

## Operational setup

- [x] README with setup, environment variables, API overview, and deployment notes.
- [x] Install dependencies, configure MongoDB and Gemini credentials, and run live case generation against Gemini and MongoDB Atlas.
- [ ] Add user accounts if investigations need to sync across devices or support multiple investigators per case.

## Verification performed

- [x] `node --check server/src/gemini.js` and `node --check server/src/server.js`.
- [x] `npm run build --prefix client` completed successfully.
- [x] Live `POST /api/cases/generate` returned HTTP 201 with four suspects, ten evidence items, and a chronological timeline.
- [x] Confirmed the case and its investigation record both persisted in Atlas; evidence and timeline references resolve to the generated suspect/evidence IDs.
- [x] Confirmed the generated response omits the hidden culprit fields and the persisted solution remains in the case document.
- [x] Confirmed a request using the unavailable `gemini-2.5-flash` model returns an actionable HTTP 503 message and a structured backend log entry.

The remaining checklist item is optional account authentication for cross-device investigation sync.
