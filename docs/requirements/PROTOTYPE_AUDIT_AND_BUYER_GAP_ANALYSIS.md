# Mtihani Platform — Prototype Audit & Enterprise Buyer Gap Analysis

> **Scope & Baseline:** Audit of the read-only working TypeScript prototype in `../mtihani` (`shared/types.ts`, `server/app.ts`, `server/db/schema.ts`, `server/domain/Examination.ts`, `server/domain/GradingEngine.ts`, `server/services/SessionService.ts`, `server/services/TeacherDashboardService.ts`, `server/services/ExaminationService.ts`, `server/security/SecurityMiddleware.ts`, `src/components/MathContent.tsx`, `product/PRODUCT_STRATEGY.md`, `product/ARCHITECTURE_ROADMAP.md`) evaluated against the diligence criteria of an acquiring Kenyan school network, national tuition chain, or EdTech buyer.

---

## 1. Executive Verdict

The `../mtihani` prototype proves the **core assessment interaction model** (1-question-per-screen archival UX, server-side option shuffling, deterministic + optional AI rubric marking, soft integrity telemetry, and 1080×1350 viral Result Slip sharing). However, as a commercial multi-tenant B2B2C EdTech asset, it currently operates as a **single-database, flat-catalog, open-registration prototype** with four critical buyer blockers:

1. **Zero Teacher–Student Isolation & Classroom Boundaries:** `ExamPaper` only tracks `teacherId`; there are no `classrooms`, `enrollments`, or student accounts. Public papers (`GET /api/papers`) and code-lookup (`GET /api/examinations/code/:examCode`) expose exams without enrollment or entitlement checks.
2. **Immediate Marking Scheme Leakage (Anti-Harvesting Gap):** `SessionService.submitSession()` unconditionally returns the full `ExamResult` containing `correctAnswerDisplay`, `explanation`, `wrongOptionRationale`, and `markingBreakdown`. In a collective 8:00 a.m. mock or paid revision book, the first student who submits at 08:02 can screenshot and leak the entire marking scheme to WhatsApp groups before peers finish.
3. **No Item-Level Misconception / Distractor Analytics ("Simama" Gap):** `TeacherDashboardService.getExaminationResults()` computes aggregate cohort metrics (`meanScore`, `passRate`, `cleanRunRate`) and exports a per-student CSV, but performs **zero item-level failure aggregation** and **zero canonical wrong-option clustering** across shuffled `optionOrder` permutations.
4. **Missing Commercial, Trust & Regulatory Foundations:** No Safaricom Daraja M-Pesa STK Push/B2C ledger, no lecturer credential verification (anyone can call `POST /api/auth/register` or even unauthenticated `POST /api/papers/import`), no multi-tenant institution hierarchy, and no Kenya Data Protection Act (DPA) 2019 minor/guardian consent workflows.

---

## 2. Keep / Refine / Cut / Add Audit Matrix

### 2.1 KEEP (Verified Production-Grade Core Assets)

| Prototype Artifact & Symbol | Verified Behavior Today | Why an Acquiring Buyer Values It |
| :--- | :--- | :--- |
| `server/domain/Examination.ts` (`Examination`, `ExamPaperSchema`, `generateShuffledOptionOrder`, `sanitizeQuestion`) | Zod-validated paper schema supporting `KCPE`, `KCSE`, `KPSEA`, `KJSEA` and `mcq` + `structured` items; strips `correctOptionId` and `markingPoints` before client delivery; cryptographically shuffles MCQ option order (`crypto.randomInt`) per session. | Eliminates answer-key inspection in browser DevTools and defeats neighbor-copying ("Question 4 is B") during live classroom sittings. |
| `server/domain/GradingEngine.ts` (`KnecGradeCalculator`, `McqGrader`, `RubricGrader`, `AiAssistedGrader`) | Official 12-point KNEC grade scale (`A` 80%+ down to `E`); deterministic structured grading via `extractNumericValues` (mixed numbers, fractions, decimals, `%` with tolerance) and stem-matched `keywordGroups`; optional `gemini-2.5-flash` 8s timeout AI examiner with automatic `RubricGrader` fallback. | Delivers KES 0 marginal cost for deterministic marking and graceful degradation under API outages—critical for gross-margin protection in Kenyan B2C pricing. |
| `server/domain/GradingEngine.ts` (`IntegrityEvaluator`) + `src/hooks/useExamIntegrity.ts` | Separates `PREVENTED` events (`copy_attempt`, `context_menu`, `paste_attempt`, `devtools_shortcut`, `print_attempt`, `exit_attempt`) from `BREACHED` events (`tab_switch`, `window_blur`, `fullscreen_exit`, `split_screen`), plus `overtimeSeconds` (>15s grace), stamping `CLEAN_RUN` vs. `FLAGGED`. | Preserves exam credibility without brittle webcam proctoring that fails on low-end Android devices or rural bandwidth. |
| `server/services/SessionService.ts` (`submitSession` early-submit guard & idempotency) | Returns cached `session.result` on repeat submit; rejects premature `<50%` submissions unless timed out (`expiresAt - 5000ms`), and requires `allowIncomplete` confirmation when unanswered questions remain. | Prevents accidental double-tap blank submissions on touchscreens while guaranteeing `00:00` auto-submit succeeds unconditionally. |
| `shared/types.ts` (`DiagramSpec`) + `src/components/MathDiagram.tsx` + `src/components/MathContent.tsx` | Structured geometric/kinematic diagram specs (`trapezium`, `cylinder`, `cone`, `semicircle`, `polygon`, `right_triangle`, `coordinate_lines`, `speed_journey`) and KaTeX math rendering. | Ensures crisp vector diagrams and math typography without blurry scanned-PDF images. |
| `src/lib/resultCardCanvas.ts` + `PublicChallengeView.tsx` | Client-side 1080×1350 archival PNG Result Slip generation and `/share/:shareId` public challenge flow (`getPublicShareCard` omits raw `integrity.events`). | Proven zero-CAC viral acquisition engine tailored for WhatsApp Status, X, and TikTok. |

---

### 2.2 REFINE (Existing Capabilities Requiring Hardening or Architectural Split)

| Prototype Artifact & Gap | Current Behavior in `../mtihani` | Required Refinement for Acquisition Readiness |
| :--- | :--- | :--- |
| **Unauthenticated Paper Import** (`ExaminationController.ts#L41-L52`, `ExaminationService.ts#L67-L74`) | `POST /api/papers/import` works without a bearer token and falls back to `ensureDefaultTeacher()`. | **Restrict to authenticated, verified lecturers** (`POST /api/teacher/examinations` only), removing anonymous public paper injection into the shared catalog. |
| **Monolithic SPA & Mixed Teacher/Student Routing** (`src/App.tsx`, `src/components/TeacherPortal.tsx`) | Teacher Portal and Student Exam Hall live inside one coupled SPA bundle without module isolation or role-scoped route guards. | **Strict Module Separation:** Isolate **Core Assessment Engine**, **Teacher Module** (`/teacher/*`), and **Student Module** (`/student/*`, `/hall/*`) behind explicit API boundaries, role-based JWT claims, and independent code-split chunks. |
| **Static SPA OG Tags on `/share/:shareId`** (`server/app.ts#L231-L238`) | Serves generic `dist/index.html` for `/share/:shareId`, so WhatsApp/X previews lack candidate score and `CLEAN_RUN` badge. | Intercept `/share/:shareId` server-side to inject dynamic OpenGraph tags + server-rendered `og:image` PNG (`1200×630`). |
| **Database Connection & Concurrency Configuration** (`DatabaseFactory.ts#L17-L30`, `server/db/schema.ts`) | Defaults to SQLite (`max: 8`) or Postgres (`max: 20`) with JSON blobs (`questions_json`, `answers_json`, `result_json`) and no read-replica/cache tier or connection pooler awareness. | Enforce PgBouncer / pooled Postgres (`max` tuned to PgBouncer), move active-session answers & telemetry to fast atomic writes, and separate read-heavy analytics queries from 8:00 a.m. exam-start bursts. |
| **KaTeX / Lazy Chunk Resilience** (`src/components/MathContent.tsx`, `server/app.ts#L214-L228`) | `MathContent.tsx` uses `throwOnError: false` without an ErrorBoundary or chunk-reload guard when a cached `index.html` references rotated hashed JS/CSS assets after deploy. | Pair `no-store` HTML headers with a **fail-closed KaTeX/Asset ErrorBoundary** that catches dynamic import or CSS/font failures and triggers a clean single-reload recovery with offline fallback rendering. |
| **Flat `teachers` Table Without Verification or Institution** (`server/db/schema.ts#L2-L9`) | `teachers` stores `id, name, email, institution, password_hash, created_at` with open `POST /api/auth/register`. | Evolve into `users`, `lecturer_profiles` (TSC/institution KYC status, verified badge, rev-share tier), `institutions` (tenants), and `institution_memberships`. |
| **Unprotected `GET /api/papers` & `startSession`** (`ExaminationController.ts`, `SessionService.ts`) | Any caller can list all papers and start a session for any `paperId` or `examCode` with only `studentName` string input. | Separate **Public Nostalgia Hall** (open guest Quick Sprints) from **Classroom / Commercial Papers** (enforcing classroom membership PIN/invite OR active M-Pesa subscription). |

---

### 2.3 CUT (Prototype Shortcuts to Deprecate Before Production)

| Prototype Behavior | Location | Reason to Cut |
| :--- | :--- | :--- |
| **Anonymous `POST /api/papers/import` Endpoint** | `server/app.ts#L164`, `ExaminationController.ts#L41-L52` | Severe spam, copyright infringement, and unvetted content risk; violates lecturer verification governance. |
| **Auto-Seeding Demo Teacher as Default Owner for Imports** | `ExaminationService.ts#L72-L73`, `server/app.ts#L269` | Pollutes the demo teacher account with arbitrary external uploads and blurs tenant ownership. |
| **Unconditional Immediate Answer-Key Return on Submit** | `SessionService.ts#L247-L262` | Enables instant marking-scheme harvesting during collective timed tests and paid revision drills. |
| **Name-Only Unverified Student Identity for Classroom Exams** | `SessionService.ts#L54-L58` (`studentName?: string`) | Allows impersonation ("ghost sittings"), prevents longitudinal topic mastery tracking, and fails school audit trails. |

---

### 2.4 ADD (Net-New Capabilities Expected by Acquiring Schools, Tuition Chains & EdTech Buyers)

| Gap Domain | Required Capabilities | Commercial / Buyer Impact |
| :--- | :--- | :--- |
| **1. Teacher-Initiated Classroom Membership & Bidirectional Isolation** | Bound single-use invite tokens + 6-digit classroom PINs; explicit student-to-classroom roster (`classroom_memberships`); **hard IDOR isolation** ensuring Teacher A can never view Teacher B's students, and Student X cannot access Teacher Y's private exams or classmates' scores; instant membership revocation. | Core B2B trust requirement: Kenyan tuition centers guard their student rosters fiercely against poaching by rival tutors. |
| **2. Lecturer Verification Onboarding & Institution Admin** | KYC onboarding (TSC number / school letter / National ID verification queue), `Platform Admin` approval workflow, `Institution Admin` multi-teacher branch management, and seat-block quotas. | Prevents credential spoofing ("fake Mwalimu" fraud) and unlocks multi-branch school/tuition-chain contracts. |
| **3. Anti-Harvesting Marking Scheme Embargo & Effort Gates** | Three distinct sitting modes: **(a) Collective Windowed Mode** (e.g., 8:00–9:00 a.m. lock; submit returns score/grade slip only while marking scheme stays `EMBARGOED` until teacher clicks Release or `scheme_release_at` passes), **(b) Self-Paced Normal Mode** (effort-gated: requires >=50% attempted + minimum dwell time before scheme unlock), **(c) Remedial Make-Up Mode** (targeted subset assigned by teacher). Watermarked scheme views + anti-scrape rate limits. | Protects teacher IP ("Digital Jesma" books) and prevents first-finisher leaks in national/branch Friday mocks. |
| **4. `"Kama umefail Number 2, simama!"` Misconception & Distractor Analytics** | Item-level fail-rate heatmap (`failRatePct`, `partialRatePct`, `omittedPct`), **canonical option-ID distractor clustering** (aggregating which exact wrong option ID was chosen regardless of per-student `optionOrder` shuffle, e.g., *"68% picked Option C — forgot to convert km/h to m/s"*), cross-exam topic mastery trends, and **1-Click Remedial Quiz Generator** pre-populated with top failed questions. | Turns raw marks into immediate classroom pedagogy—the #1 feature teachers cite when upgrading from paper mocks or basic LMS tools. |
| **5. M-Pesa STK Push, B2C Payouts & Book Marketplace** | Safaricom Daraja STK Push checkout, idempotent webhook ledger (`mpesa_transactions`), 75/25 & 80/20 teacher revenue split, automated weekly B2C payouts, term passes (`KES 150–499`), and B2B seat billing (`Starter 60`, `Academy 300`, `Enterprise`). | Unlocks immediate cash-flow monetization without card friction. |
| **6. Live Classroom "Phones Out" SSE Invigilation** | Synchronized lobby (`lobby -> running -> ended`), Server-Sent Events (`GET /api/classroom/:testId/stream`) pushing `<1s` breach alerts (`tab_switch`, `paste_attempt`) and question progress (`Q 7/10`), plus 1-click Parent WhatsApp summary cards. | Replaces paper Friday quizzes in tuition centers and computer-lab lessons. |
| **7. Kenya DPA 2019 Compliance & Minor Consent** | Age-gate at registration/invite claim; verifiable parent/guardian phone OTP consent for learners under 18; data minimization on public share cards; right-to-erasure & retention policies; audit logs. | Mandatory legal prerequisite for institutional procurement by Kenyan school networks and international EdTech acquirers. |

---

## 3. Acquisition Readiness Scorecard

| Diligence Dimension | Prototype (`../mtihani`) | Target v2 Platform (SRS Scope) |
| :--- | :---: | :---: |
| **Assessment Core & KNEC Marking** | 85% | 98% (adds item analytics & embargo gating) |
| **Multi-Tenancy & Role Isolation** | 15% | 95% (Institution → Classroom → Teacher → Student RBAC + RLS/IDOR guards) |
| **Anti-Harvesting & Exam Integrity** | 45% | 95% (Server embargo, effort gates, anti-bounce, canonical shuffle tracking) |
| **Teacher Pedagogy & Analytics** | 30% | 95% ("Simama" distractor clustering, topic trends, 1-click remedial) |
| **Monetization & M-Pesa Ledger** | 0% | 95% (Daraja STK + B2C + idempotent ledger + 75/80% splits) |
| **Kenya DPA 2019 & Regulatory Compliance** | 10% | 95% (Minor guardian consent, audit trail, encrypted PII) |
