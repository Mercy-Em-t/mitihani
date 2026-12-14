# Phase 4: Implementation, Quality Gates & Cutover Plan (`09_implementation_and_cutover_plan.md`)

> **Methodology:** Dennis, Wixom, & Roth — *Systems Analysis and Design (5th Edition)*, Chapter 12: Moving into Implementation & Chapter 13: Transition to the New System (pp. 478–525)  
> **Document ID:** `MTI-SAD-P4-IMPL-009`  
> **Upstream QA Governance:** [`MASTER_QA_PLAN.md`](../../qa/MASTER_QA_PLAN.md) (`64` contracts), [`BUILDER_QUALITY_GATES.md`](../../qa/BUILDER_QUALITY_GATES.md) (6 CI Merge Gates)

---

## 1. Phased Module Construction Sequence

Construction proceeds strictly bottom-up along the dependency DAG (`core-engine` → `teacher-module` → `student-module`) so downstream modules bind exclusively to verified, tested public contracts (`NFR-13`, `BUILDER_QUALITY_GATES §1`). **No runtime code or asset may ever be imported from or modified inside `../mtihani`.**

```mermaid
flowchart LR
    G3{"Gate 3: Stack Sign-Off"} --> S1["Wave 1: modules/core-engine"]
    S1 -->|"14/14 QA-UNIT + Pg/SQLite Migrations"| S2["Wave 2: modules/teacher-module"]
    S1 -->|"Public Barrel API Only"| S3["Wave 3: modules/student-module"]
    S2 -->|"IDOR + Simama + Window Gates Pass"| S4["Wave 4: L4 E2E + L6 500-VU Storm"]
    S3 -->|"5 UX Regression Guards Pass"| S4
    S4 --> G4{"Gate 4: Pilot Cutover Readiness"}
```

### Wave 1 — `modules/core-engine` (Weeks 1–3)
- **Scope:**
  1. Forward/rollback SQL migrations (`up -> down -> up`) for all 18 3NF tables on **PostgreSQL 16** + **SQLite 3** (`QA-INT-01`).
  2. Pure domain extraction/implementation: `Examination` (`normalizeExamCode`, `generateShuffledOptionOrder`, `toSanitizedSummary`, `toSanitizedQuestions`), `GradingEngine` (`KnecGradeCalculator`, `McqGrader`, `RubricGrader`, `AiAssistedGrader` 8s circuit breaker), `IntegrityEvaluator` (`PREVENTED` vs. `BREACHED`, 15s grace), and `ResultSanitizer` (`EMBARGOED` + Effort Gate `>= 70%` answered AND `>= 20%` duration).
  3. IAM & Security kernels: `PasswordHasher` (per-hash random salt), `TokenService` (`>= 192-bit` `ownerToken`, constant-time verification), `LecturerVerificationGuard`, `KenyaDpaConsentGuard` (`AWAITING_GUARDIAN_CONSENT`), and `AuditLogService`.
  4. M-Pesa Daraja STK Push / B2C Ledger (`UNIQUE(checkout_request_id)`, `SELECT ... FOR UPDATE`).
- **Exit Gate (`BUILDER_QUALITY_GATES §2.1`):** `14/14` `QA-UNIT-*` pass in `< 5s`; `>= 85%` line/branch coverage (`100%` on auth/security guards); `QA-INT-01` & `QA-INT-12` green.

### Wave 2 — `modules/teacher-module` (Weeks 4–6)
- **Scope:**
  1. Lecturer KYC onboarding workflow (`PENDING_VERIFICATION -> VERIFIED`) + Admin verification queue (`QA-COMP-01`, `QA-INT-03`).
  2. Isolated Classroom & Bound Single-Use Invite/PIN service + instant membership revocation (`QA-COMP-02`, `QA-INT-04`, `QA-SEC-01..05`).
  3. Paper Studio (`/teacher/studio`) with KaTeX/SVG preview, `"Test My Marking Scheme"` dry-run sandbox, and immutable `paper_version` snapshotting.
  4. Collective 8:00 a.m. Window scheduler + 1-click `"Release Marking Scheme Now"` (`QA-INT-06`).
  5. Live `"Phones Out"` SSE Invigilation Grid (`<= 1s` push, 15s heartbeats) and **Simama Analytics Engine** (shuffle-invariant canonical failure %, distractor magnet clustering, multi-exam topic mastery delta, 1-click `< 60%` remedial quiz generator, RFC-4180 formula-safe CSV + Parent WhatsApp cards) (`QA-COMP-05/06`, `QA-INT-05/08`).
- **Exit Gate (`BUILDER_QUALITY_GATES §2.2`):** `100%` `403` isolation across `QA-SEC-01..02`; zero imports from `student-module`; `>= 85%` coverage.

### Wave 3 — `modules/student-module` & Public Hall (Weeks 7–9)
- **Scope:**
  1. Code-split Student/Public SPA (`/`, `/hall/*`, `/student/*`, `/invite/:token`) enforcing `<= 250 KB` gzipped 3G payload budget and `0 KB` Teacher UI bundle leakage (`NFR-08`, `NFR-14`).
  2. Bound Invite claim + `< 18` Guardian OTP consent gate (`UC-08`, `NFR-15`).
  3. Single-attempt collective window lock `(exam_window_id, student_id)` (`QA-COMP-03`, `QA-SYS-04`), Embargoed/Unlocked `ResultView` (`QA-COMP-04`), `StudyTopic` library bridge (`QA-INT-11`), and `/share/:shareId` dynamic OG + 1080×1350 Clean-Run PNG Slip (`QA-INT-10`).
  4. **Mandatory Verification of All 5 Prototype UX Regression Guards (`BUILDER_QUALITY_GATES §2.3`):**
     - `MathContent` KaTeX renders zero literal `$` or `\frac` (`QA-COMP-07`).
     - `Cache-Control: no-store, no-cache, must-revalidate` on HTML & SPA fallback (`QA-INT-02`).
     - `< 50%` early-submit blocked client-side with `0` network calls (`QA-COMP-08`) + `submitError`/`confirmIncomplete` clear on answer edit (`QA-COMP-09`).
     - `00:00` auto-submit bypasses `submitCooldown` and incomplete gates (`QA-COMP-10`, `QA-SYS-07`).
     - `429` rate limit (`QA-INT-09`) + Answer Sheet active-pill green vs. dashed-white + amber flag dot (`QA-COMP-11`).

### Wave 4 — Full 6-Layer QA & Performance Sign-Off (Week 10)
- Execute all **64 contracts** across the 6-Layer Test Pyramid (`BUILDER_QUALITY_GATES §3` Stages 1–6):
  - **Gate 1:** `tsc --noEmit` / `compile -Werror` + `dependency-cruiser` / ArchUnit (`0` cross-module violations, `0` references to `../mtihani/`).
  - **Gate 2–4:** `QA-UNIT-01..14`, `QA-COMP-01..12`, `QA-INT-01..12`, `QA-SEC-01..12` (`100%` pass, `0` skipped).
  - **Gate 5:** Playwright E2E `QA-SYS-01..08` against production bundle.
  - **Gate 6:** `k6` Load Storm (`QA-PERF-01..06`: 500-student 8:00 a.m. start `p95 <= 400ms`, 500-student `00:00` submit `p95 <= 600ms`, `0%` lost scripts, `500`-script Simama aggregation `p95 <= 500ms`).

---

## 2. System Conversion & Parallel Pilot Cutover Strategy

*(Dennis, Wixom & Roth Ch. 13, pp. 500–507)*

### 2.1 Three-Dimensional Cutover Selection
| Conversion Dimension | Selected Strategy | Rationale for Kenyan Tuition Centers & Schools |
| :--- | :--- | :--- |
| **Conversion Style** | **Parallel Conversion (14–30 Days)** | Legacy `../mtihani` (for public nostalgia sprints) and paper Friday mocks run alongside `mtihani-platform` during the initial window, guaranteeing zero exam-day disruption if a school network encounters local ISP issues. |
| **Conversion Location** | **Pilot Conversion (2–3 Anchor Tuition Centers / Schools)** | Onboard 2–3 partner centers (`~300–600` learners) first to validate 8:00 a.m. collective windows, guardian OTP delivery across Safaricom/Airtel networks, and `"Simama"` debrief workflows before national rollout. |
| **Conversion Modules** | **Modular Conversion** | Activate **(1) Public Exam Hall & Core Grading** → **(2) Verified Teacher Classrooms, Bound Invites & Collective 8:00 a.m. Embargo** → **(3) M-Pesa Digital Jesma Books & B2C Payouts**. |

### 2.2 Prototype Preservation & Seed Migration Runbook
1. **Read-Only Guarantee:** `../mtihani` remains completely untouched as the v1 reference artifact and fallback public nostalgia demo during Pilot Week 1.
2. **Idempotent Content ETL:** A standalone one-way seed importer reads curated public KCPE/KCSE/KPSEA/KJSEA papers and `study_topics` from `mtihani-platform` seed fixtures (modeled after verified `../mtihani` items) into the normalized `examinations`, `exam_questions`, `mcq_options`, and `study_topics` tables—never sharing runtime files or SQLite DB files with `../mtihani`.
3. **Cutover Rehearsal & Rollback Trigger:** Execute a 500-VU staging `k6` rehearsal 48 hours before Pilot Day 1. Instant DNS/reverse-proxy rollback switches public `/hall` traffic back to read-only static backup if `5xx > 0.5%` or `00:00` submit persistence drops below `99.99%`.

---

## 3. Organizational Change Management Plan (Kurt Lewin Model)

*(Dennis, Wixom & Roth Ch. 13, pp. 509–522)*

### Phase 1: Unfreezing (Weeks 8–9 Pre-Pilot)
- **Tuition-Center Director Briefings:** Quantify weekly photocopying savings (`~KES 35–60/student/week`) and demonstrate **hard IDOR isolation + bound single-use invites** to eliminate fear of rival-tutor student poaching.
- **Anti-Harvesting Live Demo:** Show teachers how `../mtihani`-style instant answer keys leak at 08:02 a.m. on WhatsApp, contrasting with `mtihani-platform`'s `EMBARGOED` Result Slip countdown.
- **Parent/Guardian DPA Briefing:** Distribute simple 1-page English/Kiswahili WhatsApp circulars explaining why under-18 students trigger a guardian SMS/WhatsApp OTP (Kenya DPA 2019 child protection).

### Phase 2: Moving / Transition (Pilot Weeks 1–4)
- **Role-Based Hands-On Workshops:**
  - *Teachers (90-min live lab):* Complete TSC KYC upload → create classroom → issue 5 bound invites → run 10-minute `"Phones Out"` SSE quiz → debrief Q2 via `"Kama umefail Number 2, simama!"` → click **Generate Remedial Quiz (`< 60%`)**.
  - *Students (15-min orientation):* Practice 3-question Quick Sprint to learn Answer Sheet pill colors, Soft Honor Guard (`PREVENTED` warnings vs. `BREACHED` tab switches), and `localStorage` draft survival.
- **Branch "Super-User Champions":** Appoint 1 tech-savvy teacher per pilot campus with direct WhatsApp escalation to Mtihani Engineering during Friday 07:45–09:15 a.m. exam windows.
- **Dedicated Cutover Support Desk:** Live war-room monitoring PgBouncer connections, Daraja callbacks, and Africa's Talking OTP delivery during every 8:00 a.m. pilot sitting.

### Phase 3: Refreezing (Post-Pilot Week 5+)
- **Pedagogical Habit Lock-In:** Embed the `"Simama"` Distractor Heatmap + Parent WhatsApp Summary Card into schools' standard Friday afternoon academic debrief routine.
- **Economic Incentive Alignment:** Execute the first automated Friday/weekly M-Pesa B2C author payout (`>= KES 500`) so verified lecturers experience tangible earnings from Digital Jesma revision packs.
- **Decommission Legacy Paper/Unisolated Flows:** Transition pilot cohorts off photocopied Friday MCQ sheets and retire public access to any unverified/non-isolated legacy endpoints.

---

## 4. Post-Implementation Review & Gate 4 Audit

Scheduled **60 days post-pilot cutover** (Dennis, Wixom & Roth Ch. 13, p. 524):
1. **Financial Variance Audit:** Compare actual Year-1 cloud/OTP/AI burn and pilot M-Pesa/seat revenue against Phase 1 Feasibility projections (`KES 1.8M` dev / `KES 450k` Y1 opex / `KES 1.4M` Y1 benefits).
2. **Production SLA & Telemetry Audit:** Verify live `p95` 8:00 a.m. start latency (`<= 400ms`), `00:00` auto-submit completion (`>= 99.99%`), `0` embargo/IDOR incidents, and `0` Daraja double-credits.
3. **Gate 4 Release Sign-Off:** Independent QA Architect verifies all 5 artifacts in `BUILDER_QUALITY_GATES.md §5` (64-contract XML/HTML report, `>= 85%` coverage, `0` boundary violations, `up -> down -> up` migration proof, `k6` storm summary, Playwright UX parity traces) before Phase 4 production scale-out.
