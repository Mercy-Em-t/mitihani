# Phase 2: Requirements Definition (`03_requirements_definition.md`)

> **Methodology:** Dennis, Wixom, & Roth — *Systems Analysis and Design (5th Edition)*, Chapter 3: Requirements Determination (pp. 104–138)  
> **Document ID:** `MTI-SAD-P2-REQ-003`  
> **Upstream Baseline:** `MTIHANI_MASTER_SRS_ISO29148.md` (`REQ-F01`–`REQ-F21`, `NFR-01`–`NFR-18`) & `02_uml_use_cases.md` (`UC-01`–`UC-24`)

---

## 1. Functional Requirements (`FR-*`) by Separated Module & Domain

### 1.1 Group A: Core Engine & Identity/Access Management (`FR-CORE-*`)

| SAD FR ID | Requirement Title & Specification | SRS Mapping | Business Req | Priority |
| :--- | :--- | :--- | :---: | :---: |
| **FR-CORE-01** | **Public Exam Hall Catalog & Nostalgia Sprints:** Expose unauthenticated `GET /api/papers?public=true` filtered by `level` (`KCPE \| KCSE \| KPSEA \| KJSEA`) and `subject`, returning `SanitizedPaperSummary` DTOs with zero answer keys, and support 5–12 minute guest Quick Sprints issuing `>= 192-bit` `ownerToken` and per-session `crypto.randomInt` shuffled `optionOrder`. | `REQ-F01`, `REQ-F02`, `UC-01`, `UC-02` | `BR-05` | Must-Have |
| **FR-CORE-02** | **KNEC Grading, RubricGrader & 8s AI Circuit Breaker:** Execute official 12-point KNEC scale (`A` 80%+ to `E` <30%), canonical `optionId`-based MCQ grading invariant to shuffle order, deterministic `RubricGrader` (numeric tolerance, mixed/simple fractions, percentages, `keywordGroups`, mark cap), and `AiAssistedGrader` (`gemini-2.5-flash`) with strict `8,000ms` timeout fallback. | `MTI-SRS §2.1`, `QA-UNIT-01..05` | `BR-05` | Must-Have |
| **FR-CORE-03** | **Soft Honor Guard Telemetry Evaluator:** Classify `PREVENTED` (`copy_attempt`, `context_menu`, `paste_attempt`, `devtools_shortcut`, `print_attempt`, `exit_attempt`) vs. `BREACHED` (`tab_switch`, `window_blur`, `fullscreen_exit`, `split_screen`) plus `overtimeSeconds` (>15s grace), stamping `CLEAN_RUN` vs. `FLAGGED`. | `MTI-SRS §2.1`, `QA-UNIT-06` | `BR-05` | Must-Have |
| **FR-CORE-04** | **Lecturer KYC State Machine & Deprecation of Anonymous Imports:** Remove anonymous `POST /api/papers/import`; enforce `LecturerVerificationGuard` (`PENDING_VERIFICATION -> VERIFIED \| REJECTED \| SUSPENDED`) before unlocking classroom creation, invite issuance, paper publishing, or marketplace payouts. | `REQ-F04`, `UC-05`, `QA-INT-03` | `BR-02` | Must-Have |
| **FR-CORE-05** | **Multi-Tenant RBAC, Hard IDOR Isolation & Immutable Audit Log:** Enforce strict tenant/teacher/classroom ownership predicates (`teacherId`, `institutionId`) + PostgreSQL RLS returning HTTP `403` (`<= 50ms`) on cross-teacher or non-enrolled probes, constant-time `TokenService` comparison, and append-only `audit_logs` for KYC, revocations, releases, and DPA erasures. | `REQ-F06`, `NFR-01`, `NFR-04`, `NFR-16` | `BR-03`, `BR-10` | Must-Have |
| **FR-CORE-06** | **Kenya DPA 2019 Minor Consent & Statutory Erasure:** On student registration or invite claim, evaluate `date_of_birth`; learners `< 18` remain in `AWAITING_GUARDIAN_CONSENT` for private classrooms until verifiable guardian phone OTP consent is logged. Support Art. 40 erasure via PII cryptographic tombstones within `<= 72h`. | `REQ-F07`, `REQ-F21`, `NFR-15`, `NFR-16` | `BR-10` | Must-Have |

### 1.2 Group B: Separated Teacher Module (`FR-TCH-*`)

| SAD FR ID | Requirement Title & Specification | SRS Mapping | Business Req | Priority |
| :--- | :--- | :--- | :---: | :---: |
| **FR-TCH-01** | **Isolated Classroom Cohort Management:** Verified teachers create and manage level/subject classrooms inside their `institution_id` boundary, enforce seat caps, and revoke student memberships instantaneously (`ACTIVE -> REVOKED`) while preserving historical graded scripts. | `REQ-F05`, `REQ-F08`, `UC-06`, `UC-09` | `BR-03` | Must-Have |
| **FR-TCH-02** | **Bound Single-Use Invite & Rotating 6-Digit PIN Provisioning:** Issue single-use (`max_uses = 1`, 72h TTL) invite tokens cryptographically bound to target `admission_number` / `email` / `phone` and paired with a rotating 6-digit Classroom PIN; reject mismatched identities (`403`) and replays (`409`/`410`). | `REQ-F05`, `UC-07`, `UC-08`, `QA-UNIT-12` | `BR-03` | Must-Have |
| **FR-TCH-03** | **Paper Studio, KaTeX/Diagram Preview & Dry-Run Sandbox:** Author/import MCQ and structured questions with KaTeX math and vector `DiagramSpec`, preview rendered items, execute `"Test My Marking Scheme"` dry-runs against `GradingEngine`, and snapshot immutable `paper_version` records on active windows. | `REQ-F15`, `UC-18` | `BR-05` | Must-Have |
| **FR-TCH-04** | **Collective 8:00 a.m. Exam Window Scheduler & Manual Release:** Schedule collective windows (`opens_at`, `closes_at`, `scheme_release_at`, `max_attempts = 1`), lock embargo state by default during active windows, and trigger 1-click `"Release Marking Scheme Now"` (`UC-16`). | `REQ-F09`, `REQ-F13`, `UC-10`, `UC-16` | `BR-04` | Must-Have |
| **FR-TCH-05** | **Live `"Phones Out"` SSE Classroom Invigilation Grid:** Synchronize classroom lobby (`lobby -> running -> ended`) and push `< 1s` Server-Sent Events (`CLEAN_RUN`, `FLAGGED`, `DONE`, `Q k/N`) with 15s heartbeats and reconnect snapshot hydration. | `REQ-F16`, `UC-19`, `NFR-06` | `BR-07` | High |
| **FR-TCH-06** | **Merit List RFC-4180 CSV/PDF & Parent WhatsApp Cards:** Compute cohort metrics (`meanScore`, `meanPercentage`, `passRate`, `cleanRunRate`), list non-submitters, export RFC-4180 formula-safe CSVs (`Prevented,Breaches` columns, `\r\n`), and generate 1-click Parent WhatsApp report cards. | `REQ-F18`, `UC-22`, `QA-INT-05`, `QA-SEC-10` | `BR-07` | Must-Have |

### 1.3 Group C: Separated Student & Public Module (`FR-STU-*`)

| SAD FR ID | Requirement Title & Specification | SRS Mapping | Business Req | Priority |
| :--- | :--- | :--- | :---: | :---: |
| **FR-STU-01** | **Classroom Roster & Window Eligibility Gate:** Authenticate students via phone OTP/credentials, execute bound invite claim + minor guardian OTP gate (`UC-08`), and verify `ACTIVE` enrollment + window bounds `[opens_at, closes_at]` + single-attempt uniqueness `(exam_window_id, student_id)` prior to starting a session. | `REQ-F05`, `REQ-F07`, `REQ-F09`, `UC-08`, `UC-10`, `QA-COMP-03` | `BR-03`, `BR-04` | Must-Have |
| **FR-STU-02** | **Exam Sitting Modes (Collective, Self-Paced Normal, Remedial):** Support Collective Windowed Mode (`EMBARGOED` by default), Self-Paced Normal Mode (gated by book pass/free preview + effort gate), and Remedial Make-Up Mode (`attempt_kind = 'remedial'` excluded from primary cohort rankings). | `REQ-F09`, `UC-10`, `UC-11`, `UC-12` | `BR-04`, `BR-06` | Must-Have |
| **FR-STU-03** | **1-Question-Per-Screen ExamRoom UX & Fail-Closed Resilience:** Render KaTeX (`MathContent`) and SVG `MathDiagram` with zero literal `$`/`\frac`, preserve Answer Sheet pill states (green answered + ring vs. dashed-white unanswered + amber flag), buffer local drafts in `localStorage`, and wrap lazy chunks in a reload-safe ErrorBoundary. | `REQ-F11`, `NFR-10`, `QA-COMP-07`, `QA-COMP-11` | `BR-05` | Must-Have |
| **FR-STU-04** | **50% Early-Submit Guard, Anti-Bounce & `00:00` Auto-Submit:** Block `< 50%` manual submit client-side (`0` network calls) and server-side (`400`), clear `submitError`/`confirmIncomplete` immediately on answer edit, ensure idempotent re-submission (`SessionService.submitSession`), and bypass `submitCooldown` + incomplete gates at `00:00` (`expiresAt - 5000ms`). | `REQ-F10`, `UC-13`, `QA-COMP-08..10`, `QA-INT-07` | `BR-05`, `BR-08` | Must-Have |
| **FR-STU-05** | **In-App `StudyTopic` Revision Library & Topic Bridge:** Provide `Read Topic` links from unlocked exam items directly into curated/fallback `StudyTopic` cards (key points, exam traps, worked KaTeX examples, vector diagrams). | `UC-14`, `QA-INT-11` | `BR-05` | Should-Have |
| **FR-STU-06** | **Opt-In 1080×1350 Clean-Run Share Slip & Dynamic OG Cards:** Default `share_enabled = false` (`404` when disabled); upon opt-in, render 1080×1350 PNG Slip and inject dynamic OpenGraph tags + 1200×630 `og:image` on `/share/:shareId` without raw `integrity_events` or PII. | `REQ-F03`, `UC-03`, `UC-04`, `QA-INT-10` | `BR-05` | High |

### 1.4 Group D: `"Kama umefail Number 2, simama!"` Misconception Analytics (`FR-SIM-*`)

| SAD FR ID | Requirement Title & Specification | SRS Mapping | Business Req | Priority |
| :--- | :--- | :--- | :---: | :---: |
| **FR-SIM-01** | **Shuffle-Invariant Item Failure Ranking:** Aggregate primary cohort (`attempt_kind != 'remedial'`) item outcomes per `exam_question_id`, ranking questions descending by `failRatePct`, `partialRatePct`, and `omittedPct`, flagging items exceeding failure threshold (`simamaTriggered`). | `REQ-F17(1)`, `UC-20`, `QA-UNIT-13` | `BR-06` | Must-Have |
| **FR-SIM-02** | **Canonical `mcq_option.id` Distractor Magnet Clustering:** Map each student's chosen answer back to canonical `mcq_option.id` (ignoring per-student `displayed_option_order` shuffles) to compute exact distractor selection counts/percentages and surface each distractor's `rationale` (e.g., *"60% picked canonical option A: forgot km/h to m/s"*). | `REQ-F17(2)`, `UC-20`, `QA-UNIT-13` | `BR-06` | Must-Have |
| **FR-SIM-03** | **"Simama List" Cohort Drawer & Multi-Exam Topic Mastery Delta:** Display the exact list of failing students per question (`"Simama List"`) and compute cross-exam topic mastery percentages and period-over-period deltas (e.g., `Algebra +28%`, `Geometry -8%`). | `REQ-F17(3)`, `UC-20`, `QA-UNIT-14` | `BR-06` | High |
| **FR-SIM-04** | **1-Click `< 60%` Remedial Micro-Quiz Generator:** Auto-assemble a draft remedial examination containing strictly questions from topics scoring `< 60%` (excluding `>= 60%` topics), preserving `correctOptionId`/`markingPoints`, linked via `source_exam_id` and assigned to failing students. | `REQ-F17(4)`, `UC-21`, `QA-COMP-06`, `QA-INT-08` | `BR-06` | High |

### 1.5 Group E: Anti-Harvesting Embargo & M-Pesa Commerce (`FR-ANTI-*`, `FR-COM-*`)

| SAD FR ID | Requirement Title & Specification | SRS Mapping | Business Req | Priority |
| :--- | :--- | :--- | :---: | :---: |
| **FR-ANTI-01** | **Pre-Submit Zero-Key Sanitization:** Strip `correctOptionId`, `markingPoints`, `modelAnswer`, `explanation`, and `option.rationale` from all catalog, session-start, and pre-submit endpoints via explicit allowlist DTOs; return `409` on pre-submit `GET /api/sessions/:id`. | `REQ-F01`, `QA-UNIT-07`, `QA-SEC-06` | `BR-04` | Must-Have |
| **FR-ANTI-02** | **Collective Window Embargo (`EMBARGOED`):** When `scheme_released = false` and `now < scheme_release_at`, `submit` and `GET /api/sessions/:id` return score, KNEC grade, integrity status, and `schemeUnlocked: false`, omitting all answers/rationales/marking breakdowns regardless of forged client flags. | `REQ-F12`, `UC-15`, `QA-UNIT-10`, `QA-SEC-07` | `BR-04` | Must-Have |
| **FR-ANTI-03** | **Self-Paced Practice Effort Gate:** For non-window practice sittings, require `answeredCount / totalQuestions >= 0.70` AND `timeTakenSeconds >= 0.20 * durationSeconds` (unless `timeTakenSeconds >= durationSeconds` full `00:00` completion) before setting `schemeUnlocked: true`. | `REQ-F09(2)`, `QA-UNIT-11`, `QA-SYS-03` | `BR-04` | Must-Have |
| **FR-ANTI-04** | **Anti-Scrape Throttling & Per-Student Watermarks:** Rate-limit unlocked marking-scheme reads to `<= 30 req/min` (`429` overflow) and embed per-student cryptographic watermark metadata on paid/unlocked scheme views. | `REQ-F14`, `NFR-03` | `BR-04` | High |
| **FR-COM-01** | **M-Pesa Daraja STK Push & Idempotent Webhook Ledger:** Initiate STK Push (`POST /api/payments/mpesa/stk-push`), verify webhook authenticity, enforce `UNIQUE(checkout_request_id)` and `UNIQUE(mpesa_receipt_no)` inside atomic DB transactions (with STK Query reconciliation fallback), grant `subscriptions` entitlement, and credit author ledger (`8000 bps` referral / `7500 bps` marketplace). | `REQ-F19`, `UC-23`, `QA-INT-12`, `QA-SEC-12` | `BR-09` | Must-Have |
| **FR-COM-02** | **B2B Seat Quotas & Weekly B2C Teacher Payouts:** Manage institutional seat blocks (`Starter 60`, `Academy 300`, `Enterprise`), enforce seat caps on invite creation, and execute weekly Daraja B2C payouts (`>= KES 500`) under pessimistic `SELECT ... FOR UPDATE` row locking. | `REQ-F20`, `REQ-F21`, `UC-24`, `NFR-12` | `BR-09` | Must-Have |

---

## 2. Non-Functional Requirements (`NFR-*`, ISO/IEC 25010 Mapping)

All 18 quantified NFRs trace directly from `05_iso25010_quality_attributes.md` and `MTIHANI_MASTER_SRS_ISO29148.md §3.3`:

| SAD NFR Category | SRS NFR IDs | Quantified SLA / Target | Verification Contract |
| :--- | :--- | :--- | :--- |
| **Security & Access Isolation** | `NFR-01` – `NFR-04` | `0%` cross-teacher IDOR (`403 <= 50ms`); `0` pre-release answer-key bytes; `<= 30 req/min` scheme anti-scrape + watermarks; `>= 192-bit` `ownerToken`, constant-time compare, `<= 8h` JWT. | `QA-SEC-01..12`, `QA-UNIT-07/09/10` |
| **Performance Efficiency** | `NFR-05` – `NFR-08` | `500` concurrent start storm `p95 <= 400ms` (`5,000` burst `p95 <= 500ms`); `< 1s` SSE push (`300` students); `<= 800ms` Simama (`500 × 40`, `p95 <= 500ms` under `QA-PERF`); `<= 250 KB` gzipped 3G payload (`TTI <= 2.5s`). | `QA-PERF-01..06` |
| **Reliability & Resilience** | `NFR-09` – `NFR-12` | `99.99%` `00:00` auto-submit persistence + `0` duplicate submits; `0` white-screen KaTeX/chunk crashes + 100% `localStorage` draft recovery; `8,000ms` AI circuit breaker; `0` double M-Pesa credits. | `QA-UNIT-05`, `QA-COMP-07..10`, `QA-INT-07/12` |
| **Maintainability & Separation** | `NFR-13` – `NFR-14` | `0` forbidden cross-module imports (`core-engine` ↔ `teacher-module` ↔ `student-module`); `0 KB` teacher UI code inside Student Exam Room chunk. | `BUILDER_QUALITY_GATES §1`, `dependency-cruiser` / ArchUnit |
| **Regulatory & Cultural/Usability** | `NFR-15` – `NFR-18` | `100%` `< 18` minor guardian OTP gate (Kenya DPA 2019); `100%` immutable audit logs + `<= 72h` erasure SLA; `>= 44×44 px` touch targets + WCAG 2.1 AA; Chrome Android `>= 110` / iOS Safari `>= 15` parity. | `QA-INT-03/04`, `QA-SYS-01..08` |
