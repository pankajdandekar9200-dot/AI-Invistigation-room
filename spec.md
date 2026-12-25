# AI MYSTERY ROOM

## Product Requirements & Technical Specification

**Version:** 1.0
**Document Type:** Single Source of Truth (SSOT)
**Development Approach:** Spec-Driven Development (SDD)
**Target Coding Agent:** OpenAI Codex
**Project Type:** Full-Stack AI-Powered Mystery Investigation Platform

---

# 1. PROJECT OVERVIEW

## 1.1 Product Vision

AI Mystery Room is an interactive, AI-powered mystery investigation platform where users become detectives and solve fictional criminal mysteries generated dynamically using Google's Gemini AI.

The user starts by submitting a short scenario, story, or mystery idea. Based on this input, the AI generates a complete fictional investigation containing:

- A mystery case and its background.
- Multiple suspects with individual profiles.
- One predetermined culprit.
- A detailed sequence of events.
- AI-generated evidence and clues.
- Fictional WhatsApp-style conversations.
- Images and visual evidence.
- CCTV-style recordings or simulated camera footage.
- Witness statements.
- Contradictions and hidden connections.

The user investigates the available evidence, connects clues, analyses suspect statements, and finally identifies the culprit.

The experience should feel like entering a professional detective investigation room.

## 1.2 Core Concept

**User provides a story → Gemini creates a mystery → User investigates evidence → User identifies the culprit → System evaluates the answer.**

The platform should not reveal the culprit until the user submits their final accusation or explicitly chooses to reveal the solution.

## 1.3 Main Objective

Build an engaging, visually immersive, AI-powered mystery-solving experience that combines:

- Artificial Intelligence
- Logical Reasoning
- Critical Thinking
- Evidence Analysis
- Interactive Storytelling
- Full-Stack Web Development

---

# 2. TARGET USERS

Primary audience:

- Students and young developers.
- Mystery and detective-story enthusiasts.
- Puzzle and reasoning lovers.
- Users interested in AI-powered interactive experiences.

The application should be easy to understand for beginners while offering sufficiently challenging investigations for advanced users.

---

# 3. TECHNOLOGY STACK

Use the MERN stack with Gemini AI.

| Layer          | Technology                           | Responsibility                  |
| -------------- | ------------------------------------ | ------------------------------- |
| Frontend       | React.js                             | Interactive UI                  |
| Styling        | Tailwind CSS                         | Responsive design               |
| Backend        | Node.js                              | Server-side logic               |
| API Framework  | Express.js                           | REST APIs                       |
| Database       | MongoDB                              | Cases, users, evidence          |
| AI Engine      | Google Gemini API                    | Mystery and evidence generation |
| AI SDK         | Official Google Gen AI SDK           | Gemini integration              |
| Authentication | JWT (optional for MVP)               | User authentication             |
| Icons          | Lucide React                         | Interface icons                 |
| Notifications  | React Hot Toast or Sonner            | Feedback                        |
| Deployment     | Vercel + Render / compatible hosting | Production deployment           |

### Important Technical Rules

1. Never expose the Gemini API key in frontend code.
2. All Gemini requests must go through the backend.
3. Use environment variables for secrets and configuration.
4. Validate all API inputs.
5. Use structured JSON responses from Gemini.
6. Validate AI-generated content before saving it.
7. Keep the application modular and maintainable.
8. Use a supported Gemini model configured through an environment variable instead of hardcoding model assumptions throughout the application.

---

# 4. APPLICATION MODULES

The application consists of seven primary modules.

1. Landing Page
2. Mystery Creation
3. AI Mystery Generation
4. Investigation Dashboard
5. Evidence Room
6. Suspect Analysis
7. Final Accusation & Investigation Report

---

# 5. USER JOURNEY

## Step 1: Landing Page

Create a premium landing page introducing AI Mystery Room.

Main headline:

"Every Mystery Has a Truth. Can You Find It?"

Supporting text:

"Enter the investigation room, uncover hidden clues, analyse evidence, and discover the truth behind AI-generated mysteries."

Primary CTA:
"Start Investigation"

Secondary CTA:
"How It Works"

Show:

- Brief platform introduction.
- Featured mystery cards.
- How investigation works.
- Key features.
- Footer.

## Step 2: Create Your Mystery

The user clicks Start Investigation and enters the mystery creation interface.

Input fields:

**A. Mystery Scenario**

- Large text area.
- User can describe any fictional situation.
- Example: "A valuable diamond disappeared from a luxury hotel during a private event."

**B. Mystery Category**

- Murder Mystery (fictional, non-graphic)
- Theft
- Disappearance
- Corporate Espionage
- Cyber Mystery
- General Mystery

**C. Difficulty Level**

- Easy
- Medium
- Hard
- Expert

**D. Number of Suspects**

- Minimum: 3
- Maximum: 6
- Default: 4

**E. Investigation Complexity**

- Basic
- Moderate
- Complex

CTA: "Generate Mystery"

Validation:

- Scenario cannot be empty.
- Set a reasonable scenario length limit.
- Validate all selections.
- Display a loading screen during generation.

## Step 3: AI Mystery Generation

Gemini generates the complete fictional investigation.

The AI must create the entire case before the user starts investigating.

### Mandatory AI-generated components

**A. Case Information**

- Case ID
- Case title
- Case description
- Incident location
- Incident date and time
- Investigation background
- Mystery category
- Difficulty level

**B. Suspects**

Generate 3–6 suspects.

Each suspect must contain:

- Unique suspect ID
- Full name
- Age (fictional)
- Occupation
- Profile description
- Relationship with the victim or incident
- Possible motive
- Claimed alibi
- Personality
- Suspicion level

**C. Actual Truth (Hidden)**

Gemini must establish:

- Actual culprit.
- Motive.
- Actual sequence of events.
- Method of committing the fictional crime.
- Why the other suspects are innocent.
- Which evidence proves the culprit's involvement.

This information must remain server-side and must never be returned in normal investigation API responses.

**D. Timeline**

Generate an ordered timeline containing:

- Events before the incident.
- Events during the incident.
- Events after the incident.

Each event should have:

- Timestamp
- Description
- Related suspect
- Supporting evidence IDs

**E. Evidence**

Generate at least 8–12 evidence items for a standard case.

Evidence types:

1. Chat Messages
2. Images
3. CCTV Recordings / Simulated CCTV Clips
4. Witness Statements
5. Documents
6. Call Logs
7. Location Records
8. Physical Evidence
9. Timeline Records

Each evidence item must have:

- Unique evidence ID
- Evidence title
- Evidence type
- Description
- Content or media reference
- Timestamp
- Related suspects
- Investigation relevance
- Reliability classification

**F. Hidden Clues**

Include:

- Direct clues.
- Indirect clues.
- Misleading but logically explainable clues.
- Contradictory statements.
- Connections between different pieces of evidence.

All clues must be consistent with the predetermined truth.

---

# 6. EVIDENCE GENERATION SYSTEM

Evidence is the most important part of AI Mystery Room.

Every mystery should feel like a real investigation file.

## 6.1 WhatsApp-Style Chat Evidence

Generate fictional conversations between suspects or other relevant characters.

Example:

Contact: Rahul
Date: 12 December
Time: 08:45 PM

Rahul: Are you still at the office?
Amit: Yes, I have some work left.
Rahul: Don't forget what we discussed.
Amit: We will talk tomorrow.

Requirements:

- Realistic chat interface.
- Sender names.
- Message timestamps.
- Conversation grouping.
- Relevant suspicious conversations.
- Ability to inspect complete conversations.

Important: This must be clearly presented as fictional, AI-generated chat evidence. Do not connect to or access actual WhatsApp accounts.

## 6.2 Image Evidence

Generate or create fictional visual evidence.

Examples:

- Suspicious objects.
- Room photographs.
- Broken locks.
- Footprints.
- Security photographs.
- Objects found at the crime scene.

Requirements:

- Image preview.
- Image zoom.
- Evidence description.
- Associated timestamp.
- Related suspect or location.

For MVP, use Gemini-supported image generation if available through the selected service, or a separately configurable image-generation provider. If image generation is unavailable, create a clearly labelled illustrative visual or use a designed evidence placeholder.

Never present a placeholder as authentic generated photographic evidence.

## 6.3 CCTV Evidence

For MVP, CCTV evidence can be represented through simulated camera footage.

Requirements:

- CCTV-style visual player or evidence viewer.
- Camera ID.
- Recording date and time.
- Location.
- Short event description.
- Relevant timestamps.
- Observed individuals or objects.

Actual video generation is not a mandatory MVP dependency. Use a simulated CCTV interface with generated still frames, sequential scenes, and timestamp overlays if real video generation is unavailable.

## 6.4 Document Evidence

Examples:

- Emails.
- Receipts.
- Office records.
- Transaction summaries.
- Reports.
- Personal notes.

Display documents in a readable document viewer.

## 6.5 Witness Statements

Generate statements from fictional witnesses.

Each statement should contain:

- Witness name.
- Statement date.
- Incident-related information.
- Observation details.
- Reliability notes.

---

# 7. INVESTIGATION DASHBOARD

After the mystery is generated, the user enters the main investigation room.

This is the primary workspace.

## Dashboard Layout

**Left Sidebar:**

- Case Overview
- Suspects
- Evidence Room
- Timeline
- Clue Connections
- AI Detective Assistant
- Final Accusation

**Main Workspace:**

- Selected investigation module.
- Evidence viewer.
- Investigation details.
- Interactive analysis tools.

**Right Panel:**

- Case status.
- Evidence collected.
- Investigation progress.
- Quick notes.
- Important discoveries.

### Dashboard Header

Display:

- Case title.
- Case ID.
- Difficulty.
- Investigation status.
- Time spent.

The user should be able to switch between sections without losing investigation progress.

---

# 8. SUSPECT MANAGEMENT

Display each suspect as an interactive profile card.

Information visible:

- Name.
- Profile image or avatar.
- Occupation.
- Relationship to the incident.
- Claimed alibi.
- Motive.
- Suspicion indicator.

When the user clicks a suspect, open a detailed profile.

The suspect's profile should show only information the detective is allowed to know.

Do not reveal:

- Actual guilt.
- Hidden motives not yet discovered.
- Secret AI-generated truth.
- Private investigation conclusions.

Allow the user to:

- Review suspect information.
- Compare alibis.
- Link evidence to suspects.
- Add personal notes.

---

# 9. CLUE CONNECTION SYSTEM

Users must be able to connect pieces of evidence.

Example:

Evidence A:
A suspect claims they were at home.

Evidence B:
CCTV-style recording shows a similar person near the incident location.

Evidence C:
A fictional chat suggests the suspect planned to visit that location.

The user should be able to connect these clues and identify possible contradictions.

MVP functionality:

- Select evidence.
- Link evidence to suspects.
- Create investigation notes.
- Mark evidence as important.
- View related evidence.

Advanced functionality:

- Visual investigation board.
- Drag-and-drop evidence cards.
- Relationship lines.
- Interactive clue graph.

The system must distinguish between user-created theories and verified case facts.

---

# 10. AI DETECTIVE ASSISTANT

Integrate Gemini as an investigation assistant.

The assistant should help users think critically without directly revealing the culprit.

Example user questions:

- "Which suspect has the weakest alibi?"
- "Are there contradictions between these two statements?"
- "What should I investigate next?"
- "How are these two pieces of evidence connected?"
- "Does this evidence support my theory?"

### AI Assistant Rules

1. Use only the current case's accessible evidence as the basis for investigation answers.
2. Never reveal the actual culprit before the final accusation.
3. Do not invent evidence that does not exist in the case.
4. Clearly distinguish confirmed facts from hypotheses.
5. Explain reasoning with evidence references.
6. If information is insufficient, explicitly say so.
7. Avoid giving away the complete solution through indirect hints.
8. Maintain conversation context for the current case.

Every response should ideally reference evidence IDs.

Example:

"Evidence E04 contradicts the timeline described by Suspect S02. However, this alone does not establish guilt."

---

# 11. FINAL ACCUSATION SYSTEM

When the user feels ready, they can click:

"Submit Final Accusation"

Display all suspects and ask:

"Who do you believe is responsible?"

User selects one suspect.

Optional:
Ask the user to explain their reasoning and select supporting evidence.

Before submission, show a confirmation screen.

After submission, compare the selected suspect with the server-side actual culprit.

### Result Screen

If the answer is correct:

Display:
"CASE SOLVED"

Show:

- Correct culprit.
- Actual motive.
- Explanation of the crime.
- Evidence that established guilt.
- Correct timeline.
- Important contradictions.
- Investigation performance.

If the answer is incorrect:

Display:
"INVESTIGATION INCOMPLETE"

Show:

- Selected suspect.
- Why the accusation is not supported.
- Evidence the user may have overlooked.

The user can then choose to:

- Review evidence.
- Continue investigating (if retries are enabled).
- Reveal the full solution.

### Scoring System

Suggested scoring:

- Correct accusation: 50 points.
- Correct supporting evidence: 30 points.
- Correct reasoning: 10 points.
- Investigation efficiency: 10 points.

Total: 100 points.

Scoring rules must be deterministic and calculated on the backend.

---

# 12. GEMINI AI INTEGRATION

Gemini is responsible for generating and analysing fictional mystery content.

## AI Service Architecture

Create a dedicated backend service:

`services/geminiService.js`

Recommended functions:

- generateMysteryCase()
- generateSuspects()
- generateEvidence()
- generateTimeline()
- analyseEvidence()
- answerInvestigationQuestion()
- evaluateInvestigation()

The mystery generation process must be controlled by the backend.

## Critical AI Generation Rule

Do not generate random evidence independently without considering the case's established truth.

Use a structured generation pipeline:

**Phase 1:** Generate the complete mystery blueprint.

**Phase 2:** Establish the culprit, motive, and actual timeline.

**Phase 3:** Generate suspects and their public profiles.

**Phase 4:** Generate evidence that supports or challenges the underlying truth.

**Phase 5:** Validate all evidence against the original mystery blueprint.

**Phase 6:** Save the validated case to MongoDB.

**Phase 7:** Return only the public investigation data to the frontend.

If validation fails, regenerate or repair the inconsistent evidence before making the case available.

## Structured Output

Gemini must return schema-compliant JSON.

Do not rely on free-form AI responses for database creation.

Use:

- JSON response mode or supported structured output.
- Backend schema validation.
- Retry handling.
- Error logging.
- Timeout handling.

If AI generation fails, show a useful error and allow the user to retry without creating a partially initialized case.

---

# 13. DATABASE DESIGN

Use MongoDB with a modular schema structure.

## Collection 1: Cases

Fields:

- \_id
- caseTitle
- caseDescription
- originalScenario
- category
- difficulty
- status
- location
- incidentDate
- publicCaseData
- secretSolution
- createdAt
- updatedAt

`secretSolution` must never be exposed through public case endpoints.

## Collection 2: Suspects

Fields:

- \_id
- caseId
- name
- age
- occupation
- profile
- motive
- alibi
- avatar
- suspicionLevel

## Collection 3: Evidence

Fields:

- \_id
- caseId
- evidenceCode
- title
- type
- description
- content
- mediaUrl
- timestamp
- relatedSuspects
- reliability
- importance

## Collection 4: Timeline

Fields:

- \_id
- caseId
- timestamp
- eventDescription
- relatedSuspects
- relatedEvidence

## Collection 5: Investigations

Fields:

- \_id
- caseId
- userId (optional for anonymous MVP)
- notes
- linkedEvidence
- suspectAnalysis
- assistantConversation
- accusation
- score
- status
- createdAt
- updatedAt

Use proper MongoDB references and indexes where appropriate.

Prefer a case-centric architecture where all case-related content is scoped to the correct case.

---

# 14. BACKEND API SPECIFICATION

Use REST APIs.

Base path: `/api`

### Case APIs

POST `/api/cases/generate`

- Accept scenario and generation preferences.
- Generate a complete mystery.
- Validate AI output.
- Save case and related data.
- Return public case details.

GET `/api/cases/:caseId`

- Return public case information.
- Never return secretSolution.

GET `/api/cases/:caseId/suspects`

- Return public suspect profiles.

GET `/api/cases/:caseId/evidence`

- Return available evidence.

GET `/api/cases/:caseId/timeline`

- Return public investigation timeline.

### Investigation APIs

POST `/api/investigations/:caseId/notes`

- Save investigation notes.

POST `/api/investigations/:caseId/links`

- Save connections between clues.

GET `/api/investigations/:caseId`

- Retrieve investigation progress.

### AI APIs

POST `/api/ai/:caseId/ask`

- Submit a question to the AI Detective Assistant.
- Return evidence-backed analysis.

POST `/api/ai/:caseId/analyse`

- Analyse selected evidence and suspects.
- Return structured insights without revealing the solution.

### Accusation APIs

POST `/api/investigations/:caseId/accuse`

- Accept selected suspect and optional reasoning.
- Validate against the secret solution.
- Calculate score.
- Reveal appropriate result.

GET `/api/investigations/:caseId/result`

- Return the result only after the accusation or authorized reveal action.

All endpoints must have proper validation, error handling, and response formats.

---

# 15. UI/UX DESIGN SYSTEM

## Design Direction

The application must look like a premium digital detective investigation platform.

Visual inspiration:

- Modern forensic investigation interfaces.
- Cybersecurity dashboards.
- Detective case management systems.
- Cinematic mystery environments.

Avoid:

- Generic admin dashboard appearance.
- Cartoon-style graphics.
- Excessive gradients.
- Overloaded screens.
- Unnecessary animations.
- Cheap-looking UI components.

## Colour Palette

Primary background: #0B0F14

Secondary background: #121922

Card background: #18222D

Primary accent: #C69B55

Secondary accent: #7D91A8

Primary text: #F3F4F6

Secondary text: #9CA3AF

Danger: #D65A5A

Success: #4CAF84

## Typography

Use:

- Inter for primary UI.
- A suitable display font for major headings.
- Clear hierarchy and readable spacing.

## Visual Elements

Use:

- Evidence cards.
- Case file folders.
- Subtle borders.
- Investigation status indicators.
- Timeline markers.
- Professional icons.
- Dark forensic-style workspace.
- Smooth transitions.

## Responsive Design

Must support:

- Desktop.
- Laptop.
- Tablet.
- Mobile.

Desktop should be the primary optimized experience because investigation requires multiple panels and evidence viewing.

---

# 16. PROJECT FOLDER STRUCTURE

Recommended structure:

```text
ai-mystery-room/
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── features/
│   │   │   ├── cases/
│   │   │   ├── suspects/
│   │   │   ├── evidence/
│   │   │   ├── investigation/
│   │   │   └── ai-assistant/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── context/
│   │   ├── utils/
│   │   └── App.jsx
│   │
│   └── package.json
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── routes/
│   ├── models/
│   ├── middleware/
│   ├── services/
│   │   ├── geminiService.js
│   │   ├── mysteryGenerator.js
│   │   ├── evidenceValidator.js
│   │   └── scoringService.js
│   ├── prompts/
│   │   ├── mysteryPrompt.js
│   │   ├── evidencePrompt.js
│   │   └── detectivePrompt.js
│   ├── utils/
│   ├── app.js
│   └── server.js
│
├── specs/
│   ├── PROJECT_SPEC.md
│   ├── AI_GENERATION_SPEC.md
│   ├── DATABASE_SPEC.md
│   ├── API_SPEC.md
│   └── UI_UX_SPEC.md
│
├── .env.example
├── .gitignore
└── README.md
```

The complete requirements in this document take precedence over assumptions made during implementation. Keep any additional specification files consistent with this master document.

---

# 17. SECURITY AND DATA INTEGRITY

Mandatory requirements:

1. Gemini API key must remain on the backend.
2. Secret solutions must never be sent in public API responses.
3. Validate all generated JSON before database insertion.
4. Prevent users from accessing other users' private investigations when authentication is implemented.
5. Sanitize user-provided scenario text.
6. Apply request size limits and API rate limiting.
7. Validate all case IDs and suspect IDs.
8. Never trust client-side accusation results or scoring.
9. Store media using controlled storage references.
10. Clearly identify all cases, chats, images, and recordings as fictional AI-generated content.

The application must not imply that fictional evidence is authentic evidence from a real investigation.

---

# 18. ERROR HANDLING

Handle these scenarios:

- Gemini API unavailable.
- Invalid AI-generated JSON.
- Inconsistent evidence.
- Database connection failure.
- Evidence media unavailable.
- Invalid case ID.
- Missing suspect.
- Duplicate accusation.
- API timeout.
- Empty user scenario.

Display understandable error messages rather than exposing server stack traces.

Preserve existing investigation progress whenever possible.

---

# 19. MVP PRIORITIES

Build the project in the following order.

### Phase 1 — Foundation

- Initialize MERN project.
- Configure MongoDB.
- Set up React and Tailwind.
- Create routing and layout.
- Build landing page.

### Phase 2 — Mystery Generation

- Create mystery form.
- Integrate Gemini.
- Generate case blueprint.
- Generate suspects.
- Generate evidence.
- Validate and save cases.

### Phase 3 — Investigation Room

- Build dashboard.
- Implement suspect profiles.
- Implement evidence viewer.
- Implement timeline.
- Implement notes and clue connections.

### Phase 4 — AI Features

- Build AI Detective Assistant.
- Integrate evidence-based reasoning.
- Implement contradiction analysis.
- Prevent premature culprit disclosure.

### Phase 5 — Final Investigation

- Implement accusation system.
- Implement scoring.
- Generate investigation report.
- Implement solution reveal.

### Phase 6 — Quality and Deployment

- Test APIs.
- Test AI generation.
- Test data security.
- Test responsive design.
- Configure deployment.
- Document setup instructions.

---

# 20. ACCEPTANCE CRITERIA

The project will be considered MVP-complete only when all of the following work:

| ID   | Requirement          | Expected Result                           |
| ---- | -------------------- | ----------------------------------------- |
| AC01 | Create Mystery       | User can submit a scenario                |
| AC02 | AI Generation        | Gemini generates a complete mystery       |
| AC03 | Culprit              | Exactly one predetermined culprit         |
| AC04 | Suspects             | 3–6 unique suspects                       |
| AC05 | Evidence             | At least 8–12 evidence items              |
| AC06 | Evidence Consistency | Evidence matches the actual case truth    |
| AC07 | Evidence Viewer      | User can inspect all evidence             |
| AC08 | Timeline             | Events are displayed chronologically      |
| AC09 | AI Assistant         | Answers using case evidence               |
| AC10 | Clue Connections     | User can connect clues                    |
| AC11 | Final Accusation     | User can select a suspect                 |
| AC12 | Result               | Correctness is evaluated server-side      |
| AC13 | Report               | Evidence-backed solution is generated     |
| AC14 | Security             | Secret solution is never publicly exposed |
| AC15 | Responsive UI        | Interface works on desktop and mobile     |

---

# 21. IMPORTANT DEVELOPMENT RULES FOR CODEX

Codex must follow these instructions throughout development.

1. Treat this document as the Single Source of Truth.
2. Do not start by generating the entire application in one massive code operation.
3. First inspect the existing repository and understand its structure.
4. If the repository is empty, initialize the project using the specified stack.
5. Create an implementation plan before coding.
6. Follow the phases in Section 19.
7. Implement one logical module at a time.
8. Maintain a consistent design system.
9. Use reusable components.
10. Maintain clear frontend/backend separation.
11. Do not hardcode mystery data as the main generation mechanism.
12. Use Gemini for dynamic mystery generation.
13. Do not expose hidden culprit information.
14. Test each module before moving to the next phase.
15. Do not use fake success responses or non-functional buttons.
16. Do not silently skip features.
17. If a feature is technically unavailable, implement the specified fallback and document the limitation.
18. Update README.md with setup, environment variables, API information, and deployment instructions.
19. Maintain an implementation checklist.
20. Do not change core product requirements without explicitly documenting the reason.

---

# 22. DEFINITION OF DONE

The final product should allow a user to:

1. Open AI Mystery Room.
2. Enter their own mystery scenario.
3. Select difficulty and other preferences.
4. Generate a unique fictional investigation using Gemini.
5. Explore suspects and their profiles.
6. Inspect AI-generated evidence.
7. Examine fictional chats, images, documents, and simulated CCTV footage.
8. Build connections between clues.
9. Ask the AI Detective Assistant questions.
10. Identify the culprit.
11. Submit a final accusation.
12. Receive a score and evidence-backed investigation report.
13. Reveal the complete solution.

The entire workflow must function end-to-end, with real backend APIs, persistent database records, and actual Gemini integration.

---

# FINAL PRODUCT PRINCIPLE

**AI Mystery Room is not just an AI chatbot that tells detective stories. It is an interactive investigation platform where AI creates the mystery, the backend protects the truth, evidence provides the clues, and the user becomes the detective.**

Every generated case must have one consistent underlying truth. Every important conclusion must be supported by evidence. The user must have a genuine opportunity to solve the mystery independently.

**Build for reasoning, immersion, consistency, and trust.**
