# As-Is Systems Analysis Report (`00_as_is_system_analysis.md`)

> **Methodology:** Dennis, Wixom, & Roth — *Systems Analysis and Design (5th Edition)*, Chapters 3 (Requirements Determination & Analysis Strategies), 5 (Process Modeling), 6 (Data Modeling & Normalization), and 10 (Program Design — Cohesion & Coupling)  
> **Document ID:** `MTI-SAD-P2-ASIS-000`  
> **Evaluated Baseline:** `mtihani-platform` commit `1494e67` (`main`, port `4100`) & `mtihani` v1 prototype (port `4000`)  
> **Machine-Validated Artifacts:** [`as_is_dfd_model.json`](./as_is_dfd_model.json) (PASS: `0` errors, `0` warnings) & [`as_is_exam_sessions_audit.json`](./as_is_exam_sessions_audit.json) (`2NF` — 4 transitive dependencies detected)

---

## 1. Executive Summary & Dual-System As-Is Inventory

Mtihani currently operates in a **dual-codebase ("split-brain") As-Is state**:

1. **System A — `mtihani` (v1 Prototype, port `4000`)**: Holds rich candidate revision, exam authoring, and viral sharing UX across 11 React components (`6,040` lines total) backed by a compact `286`-line Express server (`mtihani/server/app.ts`) with `23` routes.
2. **System B — `mtihani-platform` (v2 Production Baseline, port `4100`, commit `1494e67`)**: Implements the enterprise multi-view architecture, pooled SQLite/PostgreSQL persistence (`19` tables, `4` indexes), HMAC role tokens, bound student invites, collective 8:00 a.m. marking-scheme embargo, live SQL Simama distractor aggregation, Teacher Script Inspector (`By Student` / `By Question Across Students`), and zero-PII interaction telemetry—verified by **19/19 passing tests** and a clean `tsc --noEmit && vite build` (`608.37 kB` JS bundle / `174.04 kB` gzip).

Because v2 focused on security, multi-tenancy, embargo, and analytics infrastructure, **five high-value v1 user features were left behind in System A**, while **four planned To-Be platform integrations** (`study_topics` delivery, `subscriptions` billing, live M-Pesa Daraja STK/B2C, Guardian OTP, and Gemini AI grading) exist only as dormant schema tables or static seed stubs.

### 1.1 Codebase & Artifact Inventory (As-Is)

| Subsystem / Layer | Key Source Files | Measured Size (Lines / Count) | As-Is Runtime Role |
|---|---|---|---|
| **Backend API Monolith (V2)** | `server/app.ts`, `server/seed.ts`, `server/index.ts` | `2,457` + `529` + `17` lines (`30` API routes + `1` SPA fallback) | Express 5 REST API, Helmet CSP, Zod validation, Rate Limiter, Seeder |
| **Core Engine & DB (V2)** | `modules/core-engine/db/pool.ts`, `schema.ts`, `domain/grading.ts`, `security/auth.ts`, `rbac.ts`, `contracts.ts`, `seedData.ts`, `ui/MathContent.tsx`, `index.ts` | `2,135` lines (`19` tables, `4` indexes) | Connection pooling (`SqliteConnectionPool` max `8`, `PostgresConnectionPool` max `20`), KNEC grading, IntegrityEvaluator, ResultSanitizer, Simama engine, KaTeX renderer |
| **Frontend Portals (V2)** | `StudentView.tsx` (`1,080`), `ScriptInspector.tsx` (`723`), `TeacherView.tsx` (`609`), `PlatformAdminView.tsx` (`343`), `InstitutionAdminView.tsx` (`314`), `AnalyticsView.tsx` (`288`), `MarketingPages.tsx` (`274`), `App.tsx` (`190`), `src/lib/api.ts` (`501`) | `4,322` lines | Role-separated SPAs (`/student`, `/teacher`, `/institution`, `/admin`, `/analytics`, `/solutions/*`); auto-demo login switcher in `App.tsx` |
| **Automated QA Suite (V2)** | `tests/integration/security-and-workflows.test.ts` (`348`), `tests/unit/rbac-and-analytics.test.ts` (`290`) | `638` lines (`19` tests: `11` integration, `8` unit) | Verifies DB health, KYC gating, tenant/teacher IDOR, bound invites, embargo release, script inspector, effort gate, zero-PII analytics |
| **Legacy Prototype (V1)** | `mtihani/server/app.ts` (`286`) + 11 UI components (`TeacherPortal.tsx` `1,394`, `ResultView.tsx` `914`, `ExamRoom.tsx` `808`, `MathDiagram.tsx` `606`, `CreateExamModal.tsx` `552`, `ExamHall.tsx` `445`, `ImportPaperModal.tsx` `424`, `TopicReaderView.tsx` `379`, `ExamBriefingModal.tsx` `238`, `PublicChallengeView.tsx` `193`, `MathContent.tsx` `87`) | `6,355` lines (`23` backend routes) | Houses **missing V2 features**: manual exam creation, paper import parser, SVG math diagrams, study topic backlinks, PNG/WhatsApp/X score sharing |

---

## 2. As-Is Process Modeling (DFD & To-Be Delta)

To capture actual system behavior without wishful thinking, the As-Is Data Flow Diagram ([`as_is_dfd_model.json`](./as_is_dfd_model.json)) was modeled from the `30` live Express routes in `server/app.ts` and machine-validated with `dfd_validator.py`.

```
dfd_validator.py --file as_is_dfd_model.json
-> { "status": "PASS", "error_count": 0, "warning_count": 0, "summary": "PASS: 0 error(s), 0 warning(s)." }
```

### 2.1 As-Is Level 0 Data Flow Diagram

```mermaid
flowchart TB
    E1["E1: Lecturer / Teacher"]
    E2["E2: Student / Guest Candidate"]
    E3["E3: Institution & Platform Admin"]
    E4["E4: Analytics Reporter"]

    P1(("1.0 Authenticate Users & Govern Roles"))
    P2(("2.0 Manage Classrooms, Invites & Windows"))
    P3(("3.0 Deliver Exams, Enforce Embargo & Grade"))
    P4(("4.0 Inspect Scripts & Compute Simama Analytics"))
    P5(("5.0 Collect Zero-PII Telemetry & Moderate Ledger"))

    D1[("D1: Identity, Institutions & Audit Store")]
    D2[("D2: Classrooms & Enrollments Store")]
    D3[("D3: Examinations & Windows Store")]
    D4[("D4: Sessions & Integrity Store")]
    D5[("D5: Books, Payouts & Telemetry Store")]

    E1 -->|"Demo Role Login & Lecturer Registration Credentials"| P1
    P1 -->|"Signed HMAC Role Token & KYC Status"| E1
    E2 -->|"Demo Student Login & Profile Session"| P1
    P1 -->|"Signed Student Role Token"| E2
    E3 -->|"KYC Approval, Suspension, Consent Override & Staff Code Rotation"| P1
    P1 -->|"Institution Tenant Roster, Pending KYC Queue & Audit Log Feed"| E3
    P1 <-->|"Identity, KYC Updates & Audit Records"| D1

    E1 -->|"Classroom Create, PIN Rotate, Bound Invite Issue & Roster Revoke"| P2
    P2 -->|"Classroom Roster, Bound Invite Code & Window Status"| E1
    E2 -->|"Single-Use Bound Invite Claim Request"| P2
    P2 -->|"Active Enrollment Confirmation & Eligible Hall Catalog"| E2
    P2 <-->|"Classrooms, Bound Invites & Enrollments"| D2
    D3 -->|"Classroom Papers & Exam Window Definitions"| P2
    P2 -->|"Blocked 403 Identity-Mismatch Audit Records"| D1

    E2 -->|"Session Start, Split-Screen / Focus Telemetry & Submission"| P3
    P3 -->|"Shuffled Sanitized Questions & Embargo-Projected Result Slip"| E2
    E1 -->|"Manual Release Marking Scheme Action"| P3
    P3 -->|"Unlocked Collective Window Timestamp"| E1
    D2 -->|"Active Classroom Membership Check"| P3
    D3 <-->|"Prompts, Answer Keys & Manual Release Timestamp"| P3
    P3 <-->|"Sessions, Graded Responses & Integrity Events"| D4

    E1 -->|"Simama Query, Remedial Trigger & Script Inspector Request"| P4
    P4 -->|"By-Student / By-Question Scripts, Clusters & Remedial Code"| E1
    D3 <-->|"Questions, Explanations & Remedial Exam Record"| P4
    D4 -->|"Submitted Sessions, Responses & Integrity Audit Log"| P4

    E2 -->|"Anonymized Hall, Sitting & Scheme Interaction Beacons"| P5
    E3 -->|"Copyright Moderation Verdict & Payout Batch Settlement"| P5
    P5 -->|"Copyright Review Queue & M-Pesa Payout Ledger"| E3
    E4 -->|"Zero-PII Funnel & Friction Dashboard Request"| P5
    P5 -->|"Hashed Funnel, Friction & Static Seeded Alerts"| E4
    P5 <-->|"Hashed Telemetry, Book Moderation & Payout Batches"| D5
    D3 -->|"Question Catalog Metadata"| P5
    D4 -->|"Non-Remedial Attempt Statistics"| P5
```

### 2.2 As-Is vs. To-Be DFD Boundary Delta

| Architectural Element | Planned To-Be (`dfd_model.json`) | Actual As-Is (`as_is_dfd_model.json` / Code Reality) | Operational Impact |
|---|---|---|---|
| **E3: Guardian (Minor Consent)** | Live OTP verification flow via SMS/WhatsApp | **Not wired** — minor consent is toggled only by Institution Admin via `POST /api/institution/students/:id/verify-consent` (`server/app.ts:1400`) | Manual admin bottleneck; no parent self-service verification trail |
| **E5: M-Pesa Daraja Gateway** | Live STK Push checkout + B2C lecturer payout callbacks | **Not wired** — payouts exist as seeded ledger rows (`mpesa_transactions`, `2` refs in `app.ts`) settled in bulk via `POST /api/admin/payouts/settle` | No real revenue collection or automatic teacher disbursement yet |
| **E6: Gemini AI Examiner** | Automated rubric grading & semantic concept hints | **Not wired** — all grading is 100% deterministic (`gradeQuestionCanonical` keyword/numeric matcher) | Free zero-latency grading, but nuanced structured biology/essay phrasing cannot earn partial credit beyond keyword groups |
| **Process 2.0 Exam Authoring** | Teachers create, import, dry-run, and publish exams & books | **Not wired in V2** — only `POST /api/teacher/examinations/:id/remedial` auto-creates a remedial stub (`app.ts:911`); V1's `CreateExamModal` & `ImportPaperModal` are unported | Teachers cannot author original tests or upload KCSE/KCPE papers in V2 without DB seeding |
| **D3 Study Topics & D6 Subscriptions** | Active Study Topic Library & per-book student subscriptions | **`0` refs in `server/app.ts`** for both `study_topics` and `subscriptions` | Students cannot click "Read More on Topic" from mistakes (`TopicReaderView`), nor subscribe/pay for teacher books |

---

## 3. As-Is Data Architecture & Normalization Audit

### 3.1 Physical Table Utilization Heatmap (`server/app.ts`)

Across the `19` tables defined in [`schema.ts`](file:///c:/Users/user/Documents/TEmurugatCom/New%20tab/mtihani-platform/modules/core-engine/db/schema.ts#L7-L266), static reference analysis of `server/app.ts` reveals three utilization tiers:

- **Core Active (`5`–`18` refs/table):** `lecturers` (`18`), `classrooms` (`14`), `examinations` (`14`), `class_enrollments` (`12`), `students` (`11`), `exam_questions` (`11`), `exam_sessions` (`10`), `audit_logs` (`7`), `exam_windows` (`6`), `institutions` (`5`).
- **Secondary / Edge (`2`–`4` refs/table):** `classroom_invites` (`4`), `mcq_options` (`4`), `teacher_books` (`3`), `session_responses` (`3`), `integrity_events` (`3`), `mpesa_transactions` (`2`), `interaction_events` (`2`).
- **Dormant / Orphaned As-Is (`0` refs in `server/app.ts`):**
  1. `study_topics` (`schema.ts:85`) — seeded metadata never exposed via any API route.
  2. `subscriptions` (`schema.ts:221`) — billing entitlement table completely unwired.

Conversely, three live API responses still fall back to **hardcoded static arrays** instead of SQL aggregation:
- `SEED_STREAM_MASTERY` at `server/app.ts:1340` (`/api/institution/dashboard`)
- `SEED_ANOMALY_ALERTS` at `server/app.ts:2393` (`/api/analytics/dashboard`)
- `SEED_AGENT_RECOMMENDATIONS` at `server/app.ts:2394` (`/api/analytics/dashboard`)

### 3.2 Empirical Normalization Audit (`normalization_analyzer.py`)

While the logical design spec (`schema_3nf.json`) achieved 3NF on paper, the physical As-Is implementation of `exam_sessions` (`schema.ts#L168-L193`) was evaluated with `normalization_analyzer.py` via [`as_is_exam_sessions_audit.json`](./as_is_exam_sessions_audit.json):

```json
{
  "relation": "AS_IS_EXAM_SESSIONS (mtihani-platform/modules/core-engine/db/schema.ts#L168-L193)",
  "current_normal_form": "2NF (Second Normal Form)",
  "is_1nf": true,
  "is_2nf": true,
  "is_3nf": false,
  "violations_1nf": [],
  "violations_2nf": [],
  "violations_3nf": [
    "TRANSITIVE DEPENDENCY: ['student_id'] -> ['student_name', 'admission_number'] (Non-key attribute(s) determine another non-key attribute).",
    "TRANSITIVE DEPENDENCY: ['percentage'] -> ['grade_points', 'grade'] (Non-key attribute(s) determine another non-key attribute).",
    "TRANSITIVE DEPENDENCY: ['grade'] -> ['grade_points'] (Non-key attribute(s) determine another non-key attribute).",
    "TRANSITIVE DEPENDENCY: ['duration_seconds', 'started_at'] -> ['expires_at'] (Non-key attribute(s) determine another non-key attribute)."
  ],
  "recommendation": "Decompose relation to eliminate dependencies as indicated."
}
```

#### Additional Structural Deviations in Physical DDL
1. **JSON Serialization Blobs (Functional 1NF Bypass):** Four scalar `TEXT` columns store structured collections inside single attributes: `exam_sessions.option_order_json`, `exam_sessions.full_result_json`, `exam_questions.marking_points_json`, and `interaction_events.props_json`. Notably, `full_result_json` duplicates data already stored relationally in `session_responses` + `exam_questions` + `integrity_events`, creating two sources of truth (which surfaced cleanly when building the Script Inspector—forcing `loadTeacherScriptsReport` to read directly from normalized `session_responses` rather than stale `full_result_json`).
2. **Duplicate Candidate Keys:** `examinations` (`schema.ts:113,117`) carries both `exam_code TEXT NOT NULL UNIQUE` and `code TEXT NOT NULL`.
3. **Nullable Foreign Keys Used for Dual Semantics:** `exam_sessions.student_id` is `NULL` both for guest practice sittings and for the 10 historical seeded cohort sessions (`seed.ts:383`), making it impossible to distinguish historical mock rows from guest attempts cleanly in SQL without checking naming prefixes.

---

## 4. Dennis, Wixom & Roth Chapter 3 Analysis Techniques

### 4.1 Problem Analysis (Observed Symptoms vs. Evidence)

| ID | Observed Problem / Gap | Verified As-Is Evidence | Severity |
|---|---|---|---|
| **PRB-01** | Users cannot self-register students or log in cleanly; every portal auto-signs in a hardcoded demo account | `src/App.tsx:79-82` injects `'Mtihani2026!'` via `ROLE_EMAILS` whenever switching routes | **Critical** |
| **PRB-02** | Teachers cannot create custom exams or import existing KCSE/KCPE papers inside V2 | Authoring (`CreateExamModal.tsx`) & import (`ImportPaperModal.tsx`) live only in V1 (`mtihani/`); V2 `app.ts` has no `POST /api/teacher/examinations` create endpoint | **Critical** |
| **PRB-03** | Students still cannot open topic explanations from wrong answers, view SVG math diagrams, or export viral PNG/WhatsApp/X slips in V2 | `study_topics` has `0` refs in `app.ts`; V1's `TopicReaderView.tsx` (`379` lines), `MathDiagram.tsx` (`606` lines), and `ResultView.tsx` (`914` lines) share helpers were not ported into `StudentView.tsx` | **High** |
| **PRB-04** | Institutional Stream Mastery, Agent Anomaly Alerts, and Agent Recommendations are non-reactive fixtures | `server/app.ts:1340, 2393, 2394` inject static `SEED_*` constants instead of SQL aggregations over real submissions and telemetry | **High** |
| **PRB-05** | Live student sitting & release workflow relies on manual clicks/polling (`Check If Released`) and single-writer SQLite | `StudentView.tsx` polls `GET /api/sessions/:id`; `SqliteConnectionPool` (`pool.ts:109`) serializes all writes inside one Node process | **Medium** |
| **PRB-06** | Production security hygiene falls back silently to hardcoded dev secrets if env vars are omitted | `modules/core-engine/security/auth.ts:44, 105` defaults `AUTH_SECRET` and `ANALYTICS_SALT` instead of failing fast when `NODE_ENV=production` | **High** |
| **PRB-07** | Client JS bundle exceeds Vite's 500 kB chunk budget (`608.37 kB` / `174.04 kB` gzip) | All 5 portals + KaTeX + Lucide load eagerly in a single bundle without `React.lazy()` route splitting | **Medium** |
| **PRB-08** | Three minor seeded data hygiene anomalies pollute teacher views | (a) `seed.ts:308` renders `%% Profit` (double `%`); (b) `seed.ts:431` marks `Cohort Pupil 2` as `FLAGGED` with `0` `integrity_events` and `0` counts; (c) `seed.ts:435-469` seeds `0` blank responses so `Has Blanks (0)` shows nothing | **Low** |

### 4.2 Root Cause Analysis

```mermaid
flowchart TD
    RC1["RC-1: Split-Brain Migration Between V1 Prototype and V2 Platform"]
    RC2["RC-2: Single-File Monolith Sprawl (server/app.ts = 2,457 lines; StudentView = 1,080 lines)"]
    RC3["RC-3: Deferred External Gateways Left Commerce, Consent & Study Tables Stubbed"]
    RC4["RC-4: Single-Node SQLite Pool & Poll-Based UI Sync Built for Prototype Speed"]
    RC5["RC-5: Incomplete Test-Data Realism in server/seed.ts"]

    RC1 --> PRB2["PRB-02: Missing V2 Exam Creator & Paper Importer"]
    RC1 --> PRB3["PRB-03: Missing Topic Backlinks, Diagrams & Share Cards in V2"]
    RC2 --> PRB7["PRB-07: Oversized 608.37 kB Bundle & Cross-Route Regression Surface"]
    RC3 --> PRB1["PRB-01: Demo-Only Auto-Login & No Real Password/Reset Flow"]
    RC3 --> PRB4["PRB-04: SEED_* Static Metrics on Institution & Analytics Views"]
    RC3 --> PRB6["PRB-06: Silent Dev-Secret Defaults in auth.ts"]
    RC4 --> PRB5["PRB-05: Manual Check-If-Released Polling & Write Serialization Bottleneck"]
    RC5 --> PRB8["PRB-08: Q2 %% Typo, Phantom FLAGGED Row & Zero Seeded Blanks"]
```

### 4.3 Duration & Workflow Bottleneck Analysis

| Core User Workflow | Current As-Is Touchpoints & Wait Friction | Root Bottleneck |
|---|---|---|
| **1. Teacher Authoring -> Assigning a Test** | **Broken in V2** -> Teacher must switch to V1 (`:4000`) to test authoring/import UX, or seed rows directly into SQLite for V2 (`:4100`) | Missing `POST /api/teacher/examinations` + UI creator/importer modal in V2 |
| **2. 8:00 a.m. Collective Sitting -> Student Scheme Unlock** | Student submits (`POST /api/sessions/:id/submit`) -> sees `SCHEME EMBARGOED` -> waits -> **must manually click `Check If Released`** after teacher clicks release | Pull-only polling (`GET /api/sessions/:id`) instead of SSE / WebSocket event push |
| **3. Minor Consent Verification (DPA Compliance)** | Student cannot trigger Guardian OTP; Institution Admin must manually open Portal -> `Pending Consent` -> click **Verify Consent** per student | Missing E3 Guardian SMS/WhatsApp OTP flow |
| **4. Post-Test Revision & Peer Viral Loop** | Student reads KaTeX explanation in V2 `StudentView`, then hits dead end (no topic reading backlink, no 1080x1350 PNG slip, no WhatsApp/X deep share in V2) | `TopicReaderView` and `ResultView` social share utilities reside only in `mtihani/` (V1) |
| **5. Teacher Book Monetization** | Lecturer card displays `80% M-Pesa Due: KES 18,400`, but students cannot subscribe/buy books and Daraja STK Push does not execute | `subscriptions` (`0` refs) and `mpesa_transactions` disconnected from external Daraja API |

---

## 5. Architecture, Cohesion/Coupling & Security Audit (Chapter 10 + OWASP)

| Architectural Area | Chapter 10 Cohesion / Coupling Rating | Security / Reliability Posture | Evidence |
|---|---|---|---|
| **`modules/core-engine/domain/` & `rbac.ts`** | **High (Functional Cohesion / Data Coupling)** | Strong: pure deterministic functions (`gradeQuestionCanonical`, `IntegrityEvaluator`, `ResultSanitizer`, `KnecGradeCalculator`) covered by `8` unit tests | `domain/grading.ts` (`452` lines), `rbac.ts` (`141` lines) |
| **`modules/core-engine/db/pool.ts`** | **High (Sequential / Functional Cohesion)** | Good: clean `IDatabasePool` abstraction supporting WAL SQLite & `pg.Pool`; caveat: in-process write mutex does not protect across multiple Node workers | `pool.ts` (`362` lines) |
| **`server/app.ts`** | **Low-Medium (Logical/Temporal Sprawl)** | Mixed: strong Helmet/CORS/rate-limit/HMAC RBAC/constant-time session token checks & `11` passing integration contracts; weak maintainability at `2,457` lines mixing Auth, Teacher, Institution, Admin, Session, Script Inspector, Analytics & SPA static serving | `server/app.ts` lines `1`–`2457` |
| **`modules/student-module/StudentView.tsx`** | **Medium (Communicational Cohesion)** | Good integrity defenses (`split_screen` desktop `< 0.85` width check, focus shield, fullscreen mandatory mode, 3s submit cooldown, `<50%` client + server lock); `1,080` lines handles hall + invites + exam room + result slip in one component | `StudentView.tsx` (`1,080` lines) |
| **`modules/teacher-module/ScriptInspector.tsx`** | **High (Functional Cohesion)** | Strong owner-only REST isolation (`assertTeacherOwnsExam`), clean sub-component separation from `TeacherView.tsx` | `ScriptInspector.tsx` (`723` lines) |
| **`modules/core-engine/security/auth.ts` & `src/App.tsx`** | **Critical Production Blocker** | `AUTH_SECRET` & `ANALYTICS_SALT` fall back to static literals if env vars are missing; `App.tsx` auto-authenticates roles via hardcoded `'Mtihani2026!'` | `auth.ts:41-44, 105`, `App.tsx:81` |

---

## 6. Prioritized Improvement Roadmap (BPA -> BPI -> BPR)

Following **Dennis, Wixom & Roth Chapter 3** process-improvement strategies, remediation is ordered from lowest-risk immediate fixes (**BPA**) to targeted process redesign (**BPI**) and full external/architectural transformation (**BPR**):

### Phase A — Business Process Automation / Quick Wins (1–2 Days, Minimal Risk)
1. **Fix Seed Data & Rendering Anomalies (`server/seed.ts`)**: Replace `\\%\\%` with `\%` in Q2 explanation (`seed.ts:308`), attach realistic `integrity_events` rows (`tab_switch`, `split_screen`) and counts (`prevented_count`, `breach_count`) to `Cohort Pupil 2` (`seed.ts:431`), and give 2 historical cohort pupils realistic blank answers (`is_blank = 1`) so the `Has Blanks` filter and collapsed blank bucket operate out of the box.
2. **Fail-Closed Secret Enforcement & Login Gate**: Throw startup error in `RoleTokenService` / `hashActorPseudonym` when `NODE_ENV=production` lacks `AUTH_SECRET` / `ANALYTICS_SALT`; add a clean email/password login + registration modal behind a `Demo Switcher` toggle that only renders in non-production builds.
3. **Vite Route-Level Code Splitting (`src/App.tsx`)**: Convert `StudentView`, `TeacherView`, `InstitutionAdminView`, `PlatformAdminView`, and `AnalyticsView` to `React.lazy()` + `Suspense` so candidates on low-end mobile phones do not download teacher/admin bundles (`608 kB` -> `<250 kB` initial JS).

### Phase B — Business Process Improvement / V1-to-V2 Parity & Cleanup (Sprint 2)
4. **Port Authoring, Diagrams & Topic Library into V2**:
   - Add `POST /api/teacher/examinations` and port V1's `CreateExamModal.tsx` + `ImportPaperModal.tsx` into `modules/teacher-module/`.
   - Wire `study_topics` (`GET /api/topics`, `GET /api/topics/:slug`) and port `TopicReaderView.tsx` + `MathDiagram.tsx` into `modules/student-module/` so post-exam mistake links launch in-app study notes cleanly.
   - Port `ResultView.tsx`'s 1080x1350 Canvas PNG Result Slip + WhatsApp/X deep links + `/api/share/:shareId` with strict embargo guard (never include question explanations on public shares before scheme release!).
5. **Decompose Monoliths & Eliminate Static `SEED_*` Stubs**:
   - Split `server/app.ts` (`2,457` lines) into Express `Router` modules (`routes/auth.ts`, `routes/teacher.ts`, `routes/institution.ts`, `routes/admin.ts`, `routes/student.ts`, `routes/analytics.ts`) mirroring our DFD processes `1.0`–`5.0`.
   - Replace `SEED_STREAM_MASTERY`, `SEED_ANOMALY_ALERTS`, and `SEED_AGENT_RECOMMENDATIONS` with live SQL queries over `classrooms`, `exam_sessions`, `session_responses`, and `interaction_events`.
6. **Resolve 3NF & `full_result_json` Redundancy**: Refactor `exam_sessions` projection to treat relational `session_responses` as single source of truth (keeping KNEC grade computed via domain helper rather than stored redundantly unless explicitly frozen per historical grading rubric), and separate guest display identity from enrolled `students` joins cleanly.

### Phase C — Business Process Reengineering / Production Scale & External Gateways (Sprint 3)
7. **Real-Time SSE Classroom Push (`Process 3.0`)**: Replace manual `Check If Released` clicks with a Server-Sent Events stream (`/api/sessions/:id/stream`) so when a teacher clicks **Release Marking Scheme**, every student's locked slip transitions live within `<2s`, and the teacher sees live candidate submission progress.
8. **Live M-Pesa Daraja + Subscriptions (`subscriptions` & `mpesa_transactions`)**: Activate STK Push book/tuition checkout (`Daraja C2B`) and verified payout disbursements (`Daraja B2C`), gating paid `teacher_books` access through active `subscriptions` rows.
9. **Guardian Minor Consent (`E3`) & PostgreSQL Cutover**: Add SMS/WhatsApp OTP guardian consent workflow satisfying Kenya Data Protection Act (2019) Section 33, deploy onto pooled PostgreSQL (`PostgresConnectionPool`, `max = 20`) behind PM2/container workers, and optionally integrate Gemini AI (`E6`) as an assistive partial-mark suggester for long structured biology/chemistry answers with teacher approval.
