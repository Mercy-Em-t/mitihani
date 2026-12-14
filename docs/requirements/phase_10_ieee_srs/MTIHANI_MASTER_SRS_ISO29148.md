# Mtihani Platform — Master Software Requirements Specification (SRS)

> **Standard Conformance:** ISO/IEC/IEEE 29148:2018 (Systems and software engineering — Life cycle processes — Requirements engineering)  
> **Document ID:** `MTI-SRS-2026-v2.0`  
> **Baseline Reference:** Prototype v1 (`../mtihani` — verified TypeScript/Express/React/SQLite-Postgres core)  
> **Target Audience:** Acquiring School Networks, National Tuition Chains, EdTech Buyers, Engineering Leads, and Regulatory Auditors (Kenya DPA 2019).

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the complete functional, behavioral, quality, security, formal-verification, and commercial requirements for the **Mtihani v2+ Platform**. It bridges the proven assessment engine in `../mtihani` with enterprise multi-tenancy, separated Teacher and Student modules, anti-harvesting marking-scheme embargoes, `"Kama umefail Number 2, simama!"` distractor analytics, Safaricom Daraja M-Pesa commerce, and Kenya Data Protection Act (DPA) 2019 compliance.

### 1.2 Scope & Two-Stage Product Thesis
Mtihani replaces cramped newsprint revision pamphlets (*Jesma*, *KCSE Made Familiar*, *Golden Tips*) and manual Friday-mock photocopying with:
1. **Stage 1 — Viral Adult Nostalgia Wedge (Zero-CAC):** Unauthenticated 5–12 minute Quick Sprints (*"Could you still pass KCPE/KCSE today?"*) producing 1080×1350 `VERIFIED CLEAN RUN` Result Slips and dynamic `/share/:shareId` challenge cards for WhatsApp Status, X, and TikTok.
2. **Stage 2 — B2B2C Core Business:** Verified teachers and tuition centers running isolated classrooms, 8:00 a.m. collective mocks, live `"Phones Out"` SSE quizzes, `"Simama"` misconception debriefs, M-Pesa Digital Revision Books (75–80% author rev-share), and B2B term seat licenses across **KCPE**, **KCSE**, **KPSEA** (Grade 6), and **KJSEA** (Grade 9).

### 1.3 Definitions, Acronyms & Abbreviations
| Term | Definition |
| :--- | :--- |
| **KNEC** | Kenya National Examinations Council (12-point `A` through `E` scale for KCPE/KCSE). |
| **CBC / KPSEA / KJSEA** | Competency-Based Curriculum; Kenya Primary School Education Assessment (Grade 6) and Kenya Junior School Education Assessment (Grade 9). |
| **Embargo (`EMBARGOED`)** | Post-submission state returning score/grade only while withholding `correctAnswerDisplay`, `explanation`, and `markingBreakdown` until manual or scheduled release. |
| **Simama Analytics** | *"Kama umefail Number 2, simama!"* — Question failure heatmap + canonical wrong-option distractor clustering across shuffled `optionOrder` permutations. |
| **IDOR** | Insecure Direct Object Reference; mitigated via strict teacher/classroom ownership predicates and PostgreSQL Row-Level Security (RLS). |
| **Kenya DPA 2019** | Kenya Data Protection Act, 2019 — requiring verifiable guardian consent for learners under 18 and statutory erasure/export rights. |

### 1.4 References & Companion Phase Artifacts
- [Prototype Audit & Buyer Gap Analysis](../PROTOTYPE_AUDIT_AND_BUYER_GAP_ANALYSIS.md)
- [Phase 1: Feature Harvesting Catalog (110 Ideas)](../phase_1_harvesting/01_feature_harvesting.md)
- [Phase 2: UML Use Case Model (`UC-01` – `UC-24`)](../phase_2_modeling/02_uml_use_cases.md)
- [Phase 3: User Story Decomposition (`US-01` – `US-52`)](../phase_3_user_stories/03_user_stories.md)
- [Phase 4: Behavioral Workflow & DFD Suite](../phase_4_workflows/04_workflow_models.md)
- [Phase 5: ISO/IEC 25010 Quality Attributes (`NFR-01` – `NFR-18`)](../phase_5_quality/05_iso25010_quality_attributes.md)
- [Phase 6: Kano Prioritization Plane](../phase_6_kano/06_kano_prioritization.md) & [`kano_data.json`](../phase_6_kano/kano_data.json)
- [Phase 7: Quantitative Risk Register (`RSK-01` – `RSK-32`)](../phase_7_risks/07_risk_analysis.md) & [`risk_register.json`](../phase_7_risks/risk_register.json)
- [Phase 8: Jackson-Zave Formal Specs](../phase_8_jackson_zave/08_jackson_zave_specs.md) & [`jackson_zave.json`](../phase_8_jackson_zave/jackson_zave.json)
- [Phase 9: UI State Machines & Crazy-8 Contracts](../phase_9_ui_navigation/09_ui_state_machines.md)

---

## 2. Overall Description & Module Architecture

### 2.1 Strict Three-Module Boundary Separation
To eliminate coupling observed in the v1 monolithic SPA and enforce zero cross-role surface exposure (`NFR-13`, `NFR-14`):
1. **Core Assessment & Ledger Engine (`core/*`):** Owns `Examination`, `GradingEngine` (`KnecGradeCalculator`, `McqGrader`, `RubricGrader`, `AiAssistedGrader`, `IntegrityEvaluator`), `SessionService`, `EmbargoPolicyEngine`, `MpesaLedgerService`, and `AuditLogService`.
2. **Separated Teacher Module (`/teacher/*`):** Authenticated, KYC-verified workspace containing Classroom Roster & Bound Invite Manager, Paper Studio & Dry-Run Sandbox, Live `"Phones Out"` SSE Grid, `"Simama"` Misconception Heatmap, 1-Click Remedial Generator, Merit/WhatsApp Exporters, and M-Pesa B2C Payout Ledger.
3. **Separated Student & Public Module (`/`, `/hall/*`, `/student/*`):** Public Viral Exam Hall (`/`, `/share/:shareId`), Bound Invite + DPA Minor Consent Gate (`/invite/:token`), Student Dashboard (`My Classrooms`, `Remedial Queue`), 1-Question-Per-Screen `ExamRoom`, Embargoed/Unlocked `ResultView`, and In-App `StudyTopic` Revision Library.

### 2.2 User Classes & Roles
1. **`Guest Candidate`** (`ACT-01`): Unauthenticated public Quick Sprints, `/share/:shareId` duels, public library previews.
2. **`Enrolled Student`** (`ACT-02`): Authenticated learner with teacher-initiated classroom memberships (and guardian OTP consent if `<18`) and/or M-Pesa book passes.
3. **`Verified Lecturer/Teacher`** (`ACT-03`): KYC-approved educator owning isolated classrooms, papers, embargo controls, and Simama analytics.
4. **`Institution Admin`** (`ACT-04`): School/tuition-chain director managing seat blocks, branch teachers, bulk CSV onboarding, and cross-branch rollups.
5. **`Platform Admin`** (`ACT-05`): Mtihani operator managing lecturer KYC approvals, copyright takedowns, B2C payouts, and DPA 2019 erasure.
6. **`M-Pesa Gateway`** (`ACT-06`) & **`AI Rubric Engine`** (`ACT-07`): External system actors.

### 2.3 Operating Environment & Constraints
- **Client:** Budget Kenyan Android smartphones (`360×800`, Chrome Android `>=110`, 3G networks requiring `<=250 KB` critical payload) and classroom teacher tablets/laptops.
- **Backend:** Node.js + TypeScript + Express 5 behind PgBouncer connection pooling + PostgreSQL (with SQLite adapter retained for fast local/CI test parity) + Redis cache/rate-limiter/SSE pub-sub.

---

## 3. Specific System Requirements

### 3.1 Functional Requirements (Normative "Shall" Statements)

#### A. Viral Nostalgia & Public Hall (`UC-01` – `UC-04`)
- **REQ-F01:** The system **shall** expose a public, login-free catalog (`GET /api/papers?public=true`) filtered by `level` (`KCPE | KCSE | KPSEA | KJSEA`) and `subject`, returning `SanitizedPaperSummary` DTOs with zero answer-key fields.
- **REQ-F02:** The system **shall** permit unauthenticated `Guest Candidate` Quick Sprints (`mode = 'quick'`), issuing a 192-bit `ownerToken` and per-session `crypto.randomInt` shuffled `optionOrder`.
- **REQ-F03:** Upon opt-in sharing (`POST /api/sessions/:id/share`), the system **shall** render a 1080×1350 client PNG Slip (with QR code) and intercept `GET /share/:shareId` server-side to inject dynamic OpenGraph tags + 1200×630 `og:image` while projecting `PublicShareCard` without raw `integrity.events[]` or PII.

#### B. Lecturer KYC & Teacher-Initiated Classrooms (`UC-05` – `UC-09`)
- **REQ-F04:** The system **shall** deprecate and remove anonymous `POST /api/papers/import`. All paper creation and classroom management **shall** require an authenticated teacher whose `verification_status === 'VERIFIED'` (approved by `Platform Admin` or `Institution Admin` via KYC dossier).
- **REQ-F05:** The system **shall** enforce **teacher-initiated classroom membership**: students cannot self-enroll into private classrooms. Teachers **shall** issue single-use invite tokens (`max_uses = 1`, 72h TTL) cryptographically bound to target student phone/admission number and paired with a rotating 6-digit Classroom PIN.
- **REQ-F06:** The system **shall** enforce **strict bidirectional isolation** (`NFR-01`): Teacher A **shall** receive HTTP `403` when querying Teacher B's classrooms, rosters, scripts, or analytics; Student X **shall** receive HTTP `403` when accessing unjoined classrooms or peer scripts.
- **REQ-F07:** On invite claim (`UC-08`), if `student_dob` indicates age `< 18 years`, the system **shall** hold membership in `AWAITING_GUARDIAN_CONSENT` until a verifiable parent/guardian phone OTP is confirmed and logged per Kenya DPA 2019.
- **REQ-F08:** Teachers and Institution Admins **shall** be able to revoke a student's classroom membership instantaneously (`UC-09`), terminating active classroom exam tokens and blocking subsequent access while logging an immutable audit record.

#### C. Exam Sitting Modes, Integrity & Anti-Bounce (`UC-10` – `UC-14`)
- **REQ-F09:** The system **shall** support three distinct classroom/practice sitting modes:
  1. **Collective Windowed Mode:** Entry strictly gated to `[opens_at, closes_at]` (e.g., 08:00–09:00 EAT), single-active-device lock, and default `EMBARGOED` post-submit scheme.
  2. **Self-Paced Normal Mode:** Flexible entry gated by book subscription or free preview, enforcing effort threshold (`>= 50%` answered AND `>= min_dwell_seconds`) prior to scheme unlock.
  3. **Remedial Make-Up Mode:** Targeted teacher-assigned question subsets segregated (`attempt_kind = 'remedial'`) from primary cohort merit ranks and Simama averages.
- **REQ-F10:** `SessionService.submitSession()` **shall** enforce anti-bounce idempotency (returning cached `ExamResult` on repeat/double-tap requests), reject manual early submissions `< 50%` answered, require `allowIncomplete = true` confirmation for partial manual submits, and **unconditionally bypass** incomplete guards when `now >= expiresAt - 5000ms` (`00:00` auto-submit).
- **REQ-F11:** `MathContent` and SPA route loaders **shall** operate fail-closed behind an ErrorBoundary + `localStorage` draft recovery buffer (`NFR-10`), ensuring stale cached bundles or malformed LaTeX never cause blank crashes or lost student answers.

#### D. Marking Scheme Embargo & Anti-Harvesting (`UC-15` – `UC-17`)
- **REQ-F12:** When a session belongs to a collective exam with `scheme_released = false` and `now < scheme_release_at`, `submit` and `GET /api/sessions/:id` **shall** return score, percentage, KNEC/CBC grade, integrity summary, and `schemeStatus = 'EMBARGOED'` while stripping `correctAnswerDisplay`, `explanation`, `wrongOptionRationale`, and `markingBreakdown`.
- **REQ-F13:** Verified classroom owners **shall** release embargoed schemes manually via one-click `"Release Marking Scheme Now"` or automatically at `scheme_release_at` (`UC-16`), writing an append-only audit entry.
- **REQ-F14:** Unlocked marking schemes **shall** display step-by-step `MarkingPoint` breakdowns, canonical MCQ distractor rationales (`wrongOptionRationale`), and subtle per-student watermark metadata under `<= 30 req/min` anti-scrape rate limiting.

#### E. Separated Teacher Module & `"Kama umefail Number 2, simama!"` Analytics (`UC-18` – `UC-22`)
- **REQ-F15:** The Teacher Paper Studio (`/teacher/studio`) **shall** provide visual MCQ/structured authoring, KaTeX + `DiagramSpec` live preview, a `"Test My Marking Scheme"` dry-run sandbox executing `GradingEngine`, and immutable `paper_version_id` snapshotting on active sessions.
- **REQ-F16:** Live Classroom `"Phones Out"` mode (`/teacher/live/:testId`) **shall** synchronize lobby → start → end transitions and stream `< 1s` SSE updates (`CLEAN_RUN` Green, `FLAGGED` Amber, `DONE` Blue) per student tile.
- **REQ-F17:** The `"Simama"` Misconception Analytics engine (`/teacher/analytics/:examId`) **shall**:
  1. Rank all questions descending by `failRatePct` (excluding `remedial` sittings from primary cohort calculations).
  2. Aggregate MCQ wrong answers by **canonical `McqOption.id`** across all per-student `optionOrder` shuffles (`RSK-09`), highlighting the dominant wrong distractor and its misconception rationale.
  3. Provide a **"Simama List" drawer** of students who failed a selected question and **cross-exam topic mastery trendlines**.
  4. Provide a **1-Click Remedial Micro-Quiz Generator** (`UC-21`) pre-populating questions with `failRatePct >= threshold` and pre-targeting the union of failed students.
- **REQ-F18:** Teachers **shall** export formula-injection-safe Merit List CSVs/PDFs and 1-click Parent WhatsApp summary cards (`UC-22`).

#### F. Commercialization, M-Pesa & Institutional Governance (`UC-23` – `UC-24`)
- **REQ-F19:** The system **shall** integrate Safaricom Daraja STK Push (`POST /api/payments/mpesa/stk-push`) and idempotent callback processing (`checkout_request_id` uniqueness + STK Query fallback), unlocking books/passes and crediting `authors` at `8000 bps` (author referral) or `7500 bps` (marketplace discovery).
- **REQ-F20:** The system **shall** execute weekly batched Daraja B2C teacher payouts (`>= KES 500`) under `SELECT ... FOR UPDATE` pessimistic row locking (`RSK-11`).
- **REQ-F21:** Institution Admins **shall** manage term seat blocks (`Starter 60`, `Academy 300`, `Enterprise`), bulk CSV student onboarding, branch-level rollups, and statutory Kenya DPA 2019 Art. 40 export/erasure workflows (`Platform Admin`).

---

### 3.2 External Interface Requirements

| Interface | Protocol / Contract | Key Invariants |
| :--- | :--- | :--- |
| **Student & Public REST API** | HTTPS JSON (`Express 5`, Zod-validated) | `x-owner-token` constant-time validation (`TokenService`), `Authorization: Bearer` student JWT, `Cache-Control: no-store` on HTML & sensitive endpoints. |
| **Teacher Module REST + SSE API** | HTTPS JSON + `text/event-stream` | `VERIFIED` teacher JWT + classroom ownership RLS guard; SSE heartbeats every 15s with reconnect snapshot hydration. |
| **Safaricom Daraja M-Pesa API** | HTTPS REST (`STK Push`, `STK Query`, `B2C`) | IP allowlist + payload verification, idempotent `checkout_request_id` + `mpesa_receipt_no` unique indexes. |
| **Gemini AI Examiner API** | HTTPS REST (`gemini-2.5-flash`, `application/json`) | `8,000ms` `AbortController` timeout, daily cost-cap circuit breaker, deterministic `RubricGrader` fallback. |
| **OTP Messaging Gateway** | WhatsApp Cloud API + Africa's Talking SMS | Automatic failover for Kenyan `+254` student login & guardian minor-consent OTPs. |

---

### 3.3 Non-Functional Requirements Summary (ISO/IEC 25010)
Full specifications in [Phase 5](../phase_5_quality/05_iso25010_quality_attributes.md):
- **Security:** `NFR-01` (0% IDOR leakage, `<=50ms` 403), `NFR-02` (0 pre-release answer-key bytes), `NFR-03` (`<=30 req/min` anti-scrape + watermarks), `NFR-04` (`>=192-bit` tokens).
- **Performance:** `NFR-05` (5,000 concurrent 8:00 a.m. starts at `p95 <= 500ms`), `NFR-06` (`<=1s` SSE), `NFR-07` (`<=800ms` Simama aggregation for 500×40), `NFR-08` (`<=250 KB` gzipped 3G budget).
- **Reliability:** `NFR-09` (99.99% `00:00` auto-submit + anti-bounce), `NFR-10` (Fail-closed KaTeX/chunk recovery), `NFR-11` (8s AI circuit breaker), `NFR-12` (0 double M-Pesa credits).
- **Maintainability & Compliance:** `NFR-13`/`NFR-14` (Zero cross-module coupling/bundle leakage), `NFR-15`/`NFR-16` (Kenya DPA 2019 minor guardian OTP + `<=72h` erasure SLA), `NFR-17`/`NFR-18` (44×44px touch, WCAG AA, Android Chrome/iOS Safari parity).

---

### 3.4 Verification Summary Across Analytical Engines
1. **Kano Prioritization (`kano_evaluator.py`):** Exit `0` — 24 Use Cases classified into **9 Must-Be ($M$)**, **7 One-Dimensional ($O$)**, **7 Attractive ($A$)**, **1 Indifferent ($I$)**.
2. **Quantitative Risk Analysis (`risk_matrix_calc.py`):** Exit `0` — 32 domain risks scored (`RC = P × I`, `LOO = RC × W`): **1 Critical** (`RSK-01`, $RC=3.5$), **8 High**, **21 Moderate**, **2 Low**.
3. **Jackson-Zave Formal Verification (`jackson_zave_analyzer.py`):** Exit `0` — `"status": "PASS"`, **8/8** core specifications `VALID`, `total_errors: 0`, `total_warnings: 0`.

---

## 4. Master Requirements Traceability Matrix (RTM)

| Use Case | Kano | User Stories | Feature IDs | Quality NFRs | Mitigated Risks | Jackson-Zave | Verification Method |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| **UC-01** Browse Public Hall | `M` | `US-01` | `FH-001, FH-007, FH-013, FH-094` | `NFR-02, NFR-08, NFR-18` | `RSK-25, RSK-31` | — | API schema test + Lighthouse 3G |
| **UC-02** Quick Sprint | `A` | `US-02` | `FH-001, FH-019, FH-044` | `NFR-02, NFR-04, NFR-08` | `RSK-25` | — | Supertest session + shuffle test |
| **UC-03** Clean-Run Slip & OG | `A` | `US-03, US-04` | `FH-002..FH-004, FH-014, FH-015` | `NFR-18` | `RSK-21, RSK-24, RSK-30` | — | Canvas + `/share/:id` OG HTML test |
| **UC-04** Public Challenge Duel | `A` | `US-05` | `FH-005, FH-006, FH-008, FH-011` | `NFR-08, NFR-18` | `RSK-21, RSK-24, RSK-25` | — | Playwright E2E share duel |
| **UC-05** Lecturer KYC | `M` | `US-06, US-07` | `FH-061, FH-078` | `NFR-01, NFR-16` | `RSK-03` | — | Negative RBAC + audit log test |
| **UC-06** Isolated Classrooms | `M` | `US-08, US-09` | `FH-021, FH-039, FH-065` | `NFR-01, NFR-13, NFR-14` | `RSK-02, RSK-17` | `UC-06` (`PASS`) | Cross-teacher IDOR + ESLint guard |
| **UC-07** Bound Invite + PIN | `O` | `US-10` | `FH-062..FH-064` | `NFR-01, NFR-04` | `RSK-12, RSK-23` | — | Single-use token + seat cap test |
| **UC-08** Claim Invite + DPA | `M` | `US-11, US-12, US-52` | `FH-020, FH-062, FH-077, FH-109` | `NFR-15, NFR-16` | `RSK-07, RSK-12, RSK-29` | `UC-08` (`PASS`) | Minor `<18` OTP gate E2E test |
| **UC-09** Revoke Membership | `M` | `US-13` | `FH-066, FH-078` | `NFR-01, NFR-04, NFR-16` | `RSK-02, RSK-26` | — | Instant `403` post-revoke test |
| **UC-10** Collective 8AM Exam | `O` | `US-14, US-15, US-47..US-49` | `FH-044, FH-045, FH-067, FH-079` | `NFR-05, NFR-09..NFR-11` | `RSK-01, RSK-04, RSK-06, RSK-08, RSK-15, RSK-18, RSK-32` | `UC-10` (`PASS`) | k6 5,000-VU burst + window lock test |
| **UC-11** Normal Effort-Gated | `O` | `US-16, US-17, US-47, US-49` | `FH-043, FH-049, FH-070` | `NFR-10, NFR-11, NFR-17` | `RSK-06, RSK-10, RSK-13, RSK-27` | `UC-11` (`PASS`) | Effort threshold + local draft test |
| **UC-12** Remedial Make-Up | `A` | `US-18` | `FH-054, FH-071` | `NFR-01, NFR-13` | `RSK-20` | — | Cohort rank isolation test |
| **UC-13** Integrity & 00:00 Submit | `M` | `US-19..US-21, US-47` | `FH-049, FH-072, FH-073, FH-082` | `NFR-09, NFR-10` | `RSK-04, RSK-08, RSK-14, RSK-15, RSK-32` | `UC-13` (`PASS`) | 5× concurrent submit + timeout test |
| **UC-14** Revision Library | `I` | `US-22` | `FH-051..FH-053` | `NFR-08, NFR-17` | `RSK-25` | — | Topic lookup + fallback render test |
| **UC-15** Scheme Embargo | `M` | `US-23, US-24, US-26` | `FH-068, FH-075, FH-076, FH-081` | `NFR-02, NFR-03` | `RSK-01, RSK-10` | `UC-15` (`PASS`) | Embargo DTO redaction + 429 test |
| **UC-16** Release Scheme | `O` | `US-25` | `FH-069, FH-078` | `NFR-02, NFR-16` | `RSK-01, RSK-28` | — | Manual + timed unlock + audit test |
| **UC-17** Inspect Breakdown | `O` | `US-27` | `FH-050, FH-074, FH-080` | `NFR-03, NFR-17` | `RSK-10` | — | MarkingPoint + distractor rationale test |
| **UC-18** Paper Studio & Dry-Run | `O` | `US-28..US-30, US-49, US-50` | `FH-031..FH-034, FH-038` | `NFR-11, NFR-13, NFR-14` | `RSK-03, RSK-13, RSK-16, RSK-18, RSK-27, RSK-31` | — | Dry-run grader + version snapshot test |
| **UC-19** Live Phones-Out SSE | `A` | `US-31, US-32` | `FH-029, FH-030` | `NFR-06` | `RSK-04, RSK-19` | — | `<1s` SSE latency + reconnect test |
| **UC-20** Simama Analytics | `A` | `US-33..US-35, US-51` | `FH-022..FH-025, FH-027, FH-028` | `NFR-01, NFR-07` | `RSK-02, RSK-09, RSK-20` | `UC-20` (`PASS`) | Shuffled option canonical cluster test |
| **UC-21** 1-Click Remedial | `A` | `US-36` | `FH-026, FH-040, FH-071` | `NFR-01, NFR-07` | `RSK-09, RSK-20` | — | Heatmap-to-remedial assignment E2E |
| **UC-22** Merit & WhatsApp Export | `O` | `US-37, US-38, US-50, US-51` | `FH-035, FH-036, FH-042, FH-098` | `NFR-01, NFR-16` | `RSK-02, RSK-20, RSK-22, RSK-28, RSK-31` | — | CSV formula-escape + audit log test |
| **UC-23** M-Pesa STK Checkout | `M` | `US-39..US-42` | `FH-083, FH-084, FH-088..FH-090, FH-101` | `NFR-12` | `RSK-03, RSK-05, RSK-10` | `UC-23` (`PASS`) | Duplicate webhook + STK Query test |
| **UC-24** Institutional Scale & B2C | `M` | `US-43..US-46, US-52` | `FH-086, FH-087, FH-091..FH-093, FH-105` | `NFR-01, NFR-12, NFR-15, NFR-16` | `RSK-05, RSK-07, RSK-11, RSK-16, RSK-23` | — | B2C lock + seat cap + DPA erasure test |
