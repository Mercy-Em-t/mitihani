# Phase 2: Fully-Dressed Use Case Specifications (`04_use_case_specifications.md`)

> **Methodology:** Dennis, Wixom, & Roth — *Systems Analysis and Design (5th Edition)*, Chapter 4: Use Case Modeling (pp. 146–170)  
> **Document ID:** `MTI-SAD-P2-UC-004`  
> **Scope:** Fully-dressed specifications (Trigger, Preconditions, Postconditions, Normal Flow, Sub-flows, Exceptions) for the **5 highest-risk architectural flows** mapped to `02_uml_use_cases.md` and `MTIHANI_MASTER_SRS_ISO29148.md`.

---

## Specification 1: Lecturer Onboarding & Institution Verification (`UC-05` / Prompt Ref `UC-04`)

*(Note: In `02_uml_use_cases.md` and `MTIHANI_MASTER_SRS_ISO29148.md`, **Lecturer Verification Onboarding** is catalogued as `UC-05`, while `UC-04` is Public Challenge Duel. Both IDs are cross-referenced below for traceability.)*

| Attribute | Specification |
| :--- | :--- |
| **Use Case ID & Name** | **UC-05** (Prompt Ref: `UC-04`) — **Lecturer Onboarding & Institution Verification** |
| **Primary Actor** | Prospective Lecturer (`ACT-03` pre-KYC), Platform Admin (`ACT-05`), Institution Admin (`ACT-04`) |
| **Importance / Risk Level** | **High (`S0` Security Gate)** — Prevents credential spoofing ("fake Mwalimu" fraud) and unvetted catalog pollution (`RSK-03`). |
| **Trigger** | Educator submits a registration + KYC credential dossier (`TSC number` or institutional employment letter) via `/teacher/register`, or Institution Admin invites a branch teacher. |

### Preconditions
1. Anonymous `POST /api/papers/import` is disabled; educator has a valid email/phone (`+254`) not previously banned.
2. Target `institution_id` (if affiliated) exists in `ACTIVE` state with available teacher/seat capacity, or educator registers as an independent Digital Jesma author.

### Postconditions
- **Success:** `lecturers` row transitions from `PENDING_VERIFICATION` to `VERIFIED`; `kyc_verified_at` and `verified_by` are populated; immutable `audit_logs` entry written; Teacher Module authoring, classroom creation, and invite APIs return `200/201`.
- **Failure / Rejected:** `lecturers.verification_status` set to `REJECTED` (with `rejection_reason`); all classroom/exam/invite endpoints continue returning `403 LECTURER_VERIFICATION_REQUIRED`.

### Normal Flow
1. Educator navigates to `/teacher/onboarding` and submits full name, `+254` phone, email, password, optional `institution_code`, and KYC dossier (`tsc_number` or school appointment document reference).
2. System hashes password via per-hash random salt (`PasswordHasher`), creates `lecturers` record with `verification_status = 'PENDING_VERIFICATION'`, and issues a scoped JWT permitting **read-only onboarding status** checks only.
3. System enqueues KYC dossier into the Platform Admin / Institution Admin Verification Queue and notifies reviewer.
4. Reviewer (`ACT-05` or `ACT-04` for affiliated institution teachers) inspects TSC/institutional credentials and clicks **Approve Verification**.
5. System updates `verification_status = 'VERIFIED'`, records `verified_by` + timestamp, appends `LECTURER_VERIFIED` to `audit_logs`, and notifies the lecturer via SMS/email.
6. Lecturer reloads `/teacher/dashboard`; `LecturerVerificationGuard` now permits Classroom Creation, Paper Studio, and Invite Provisioning (`QA-SYS-01`).

### Sub-Flows & Alternate Flows
- **S1 — Pre-Verification Attempt:** If a `PENDING_VERIFICATION` lecturer calls `POST /api/teacher/classes`, `POST /invites`, or `POST /examinations`, `LecturerVerificationGuard` rejects immediately with `403 LECTURER_VERIFICATION_REQUIRED` (`QA-COMP-01`, `QA-SEC-02`).
- **S2 — Institutional Admin Fast-Track:** An `Institution Admin` (`ACT-04`) with an active `Academy 300` or `Enterprise` tenant pre-approves teachers belonging strictly to their own `institution_id` (cannot approve external independent teachers).

### Exception Flows
- **E1 — Duplicate TSC Number or Forged Document:** Admin clicks **Reject** (`REJECTED`), enters reason, logs `LECTURER_REJECTED`, and blocks re-submission cooldown for 24h.
- **E2 — Post-Approval Suspension:** On copyright infringement or roster abuse, Platform Admin transitions status to `SUSPENDED`; active teacher JWTs fail `LecturerVerificationGuard` on next request (`403`).

---

## Specification 2: Teacher-Initiated Classroom Enrollment & Bound Invite/PIN Provisioning (`UC-06` / `UC-07` / `UC-08`)

| Attribute | Specification |
| :--- | :--- |
| **Use Case ID & Name** | **UC-06 / UC-07 / UC-08** — **Teacher-Initiated Classroom Enrollment, Bound Invite/PIN Provisioning & DPA Minor Consent** |
| **Primary Actor** | Verified Lecturer/Teacher (`ACT-03`), Enrolled Student (`ACT-02`), Guardian (SMS/WhatsApp OTP) |
| **Importance / Risk Level** | **Critical (`S0` IDOR & Kenya DPA 2019 Gate)** — Enforces tuition-center roster isolation and statutory minor consent. |
| **Trigger** | Verified teacher creates an isolated classroom (`UC-06`) and provisions a bound invite/PIN (`UC-07`) for a specific student (`ADM-204`). |

### Preconditions
1. Teacher holds `verification_status === 'VERIFIED'` and active institutional seat quota (`used_seats < seat_limit` if institutional).
2. Student cannot self-discover or self-join private classrooms via public search (`GET /api/papers?public=true`).

### Postconditions
- **Success:** `classrooms` and single-use `classroom_invites` (`CLAIMED`) rows exist; `class_enrollments` row created in `ACTIVE` state (or `AWAITING_GUARDIAN_CONSENT` until guardian OTP succeeds); Teacher A's roster is isolated from Teacher B (`403`).
- **Failure:** Invite remains `PENDING` or transitions to `EXPIRED`/`REVOKED`; zero unauthorized `class_enrollments` created.

### Normal Flow
1. Teacher creates classroom (`name`, `level`, `subject`, `academic_year`) in `/teacher/classes`; system generates a rotating 6-digit `classroom_pin` and binds `teacher_id` + `institution_id` (`UC-06`).
2. Teacher enters target student identity (`bound_admission_no = 'ADM-204'`, `bound_phone` or `bound_email`, `ttl = 72h`) and clicks **Issue Bound Invite** (`UC-07`).
3. System checks seat quota, generates a 192-bit cryptographic `invite_token` (stored hashed or high-entropy unique token), sets `max_uses = 1`, `status = 'PENDING'`, and returns shareable link + Classroom PIN.
4. Student authenticates in `/student` (or registers with phone, name, `admission_number`, and `date_of_birth`) and opens `/invite/:token`, entering the 6-digit Classroom PIN (`UC-08`).
5. System validates inside a serializable transaction (`QA-UNIT-12`, `QA-INT-04`):
   - Invite exists, `status === 'PENDING'`, `expires_at > now`, and `classroom_pin` matches.
   - Authenticated student's `admission_number` / `email` / `phone` matches the invite's bound identity.
6. System checks `student.date_of_birth`:
   - **If age `>= 18`:** Inserts `class_enrollments (status = 'ACTIVE')`, marks invite `CLAIMED`, increments seat count, and writes `ENROLLMENT_ACTIVATED` audit log.
   - **If age `< 18`:** Inserts `class_enrollments (status = 'AWAITING_GUARDIAN_CONSENT')` and dispatches 6-digit OTP to `guardian_phone` via WhatsApp Cloud API / Africa's Talking SMS. Upon guardian OTP verification, transitions enrollment to `ACTIVE` (`NFR-15`).

### Sub-Flows & Alternate Flows
- **S1 — Teacher Instant Revocation (`UC-09`):** Teacher clicks **Revoke Access** on a student row; system sets `class_enrollments.status = 'REVOKED'`, records `revoked_at`, invalidates active classroom exam access tokens (`403` on next call, `QA-SEC-05`), while preserving historical `exam_sessions` scripts.
- **S2 — Bulk CSV Institutional Onboarding (`UC-24`):** Institution Admin uploads verified roster CSV to batch-generate bound invites up to `seat_limit`.

### Exception Flows
- **E1 — Invite Hijack Attempt (`QA-SEC-04`):** Student `ADM-999` attempts to claim an invite bound to `ADM-204`. System rejects with `403 INVITE_IDENTITY_MISMATCH` and logs security event; invite stays `PENDING`.
- **E2 — Replay Attack:** Any user attempts to claim an already `CLAIMED` invite. System rejects with `409 INVITE_ALREADY_CLAIMED`.
- **E3 — Cross-Teacher IDOR (`QA-SEC-01`):** Teacher B requests `GET /api/teacher/classes/:c1/roster`. Ownership predicate fails; system returns `403 Forbidden` within `<= 50ms`.

---

## Specification 3: Collective 8:00 a.m. Exam Window, Marking Scheme Embargo & Manual/Timed Release (`UC-10` / `UC-15` / `UC-16`)

| Attribute | Specification |
| :--- | :--- |
| **Use Case ID & Name** | **UC-15 / UC-16** (with **UC-10** Window Lock) — **Collective 8:00 a.m. Exam Window, Marking Scheme Embargo & Release** |
| **Primary Actor** | Verified Lecturer/Teacher (`ACT-03`), Enrolled Student (`ACT-02`) |
| **Importance / Risk Level** | **Critical (`S0` Anti-Harvesting Gate — Highest Scored Risk `RSK-01`, `RC=3.5`)** — Stops 08:02 a.m. WhatsApp answer-key leaks during synchronous mocks. |
| **Trigger** | Teacher schedules a collective `exam_window` (`08:00–09:00 EAT`, `embargo_enabled = true`) and students submit scripts while the window is still open. |

### Preconditions
1. Examination paper is published and snapshotted (`paper_version_id`).
2. `exam_windows` row exists with `classroom_id`, `opens_at`, `closes_at`, `scheme_release_at`, `max_attempts = 1`, `scheme_released = false`.
3. Student holds `ACTIVE` enrollment in `classroom_id`.

### Postconditions
- **During Embargo:** `exam_sessions` is graded and persisted in DB, but `ResultSanitizer` returns `schemeUnlocked: false` with score, KNEC grade, and integrity summary only (`0` answer-key bytes over wire).
- **Post-Release:** `exam_windows.scheme_released = true` (via `manual_released_at` or `now >= scheme_release_at`); students refresh `ResultView` and receive watermarked marking breakdowns and distractor rationales.

### Normal Flow
1. Teacher schedules `exam_window` (`opens_at = 08:00 EAT`, `closes_at = 09:00 EAT`, `scheme_release_at = 09:00 EAT`) (`UC-10`).
2. At `08:00 EAT`, Enrolled Student calls `POST /api/sessions` with `examWindowId`. System verifies `ACTIVE` enrollment, `opens_at <= now <= closes_at`, and `UNIQUE(exam_window_id, student_id)` (`QA-COMP-03`), then creates `exam_sessions` with `crypto.randomInt` shuffled `option_order` and sanitized questions (`QA-UNIT-07`).
3. Student finishes early at `08:18 EAT` and submits (`UC-15`).
4. `GradingEngine` grades all responses accurately in the database and computes `ExamResult`.
5. `ResultSanitizer` evaluates `exam_window.scheme_released` and `now < scheme_release_at`: seeing embargo active, it projects `ExamResultDTO` with `schemeUnlocked: false`, `embargoReason: 'COLLECTIVE_WINDOW_EMBARGO'`, `windowEndAt`, total score, percentage, KNEC grade, and integrity badge—stripping `correctAnswerDisplay`, `explanation`, `wrongOptionRationale`, and `markingBreakdown` (`QA-UNIT-10`, `QA-INT-06`).
6. Student's `ResultView` displays their verified Result Slip plus a countdown banner: *"Marking scheme embargoed until 09:00 EAT or teacher release."*
7. At `09:00 EAT` (or earlier when Teacher clicks **Release Marking Scheme Now** via `POST /api/teacher/windows/:id/release-scheme`, `UC-16`), system updates `manual_released_at = now` / `scheme_released = true` and writes an immutable `SCHEME_RELEASED` audit entry.
8. Student re-fetches `GET /api/sessions/:id` (subject to `<= 30 req/min` rate limiter) and views full watermarked marking scheme and distractor rationales (`UC-17`).

### Sub-Flows & Alternate Flows
- **S1 — Resuming Active In-Progress Session:** If a student loses 3G connectivity at 08:12 and reloads before `closes_at`, system returns the existing `IN_PROGRESS` session token rather than creating a second attempt row.
- **S2 — Teacher Early Release:** Teacher sees all 45/45 classroom students have submitted at 08:42 and clicks **Release Marking Scheme Now** (`UC-16`), immediately unlocking `ResultView` for the cohort.

### Exception Flows
- **E1 — Forged Client Unlock Flag (`QA-SEC-07`):** Student sends `{ unlockScheme: true }` in query/body. Server ignores all client flags; `ResultSanitizer` enforces DB window timestamps unconditionally.
- **E2 — Second Attempt Replay (`QA-SYS-04`):** Student attempts `POST /api/sessions` for the same `exam_window_id` after submitting. `UNIQUE(exam_window_id, student_id)` / guard returns `409 WINDOW_ATTEMPT_ALREADY_EXISTS`.

---

## Specification 4: Student Exam Sitting, Effort-Gated Self-Paced Practice & `00:00` Auto-Submit (`UC-10`–`UC-14`)

| Attribute | Specification |
| :--- | :--- |
| **Use Case ID & Name** | **UC-10 / UC-11 / UC-12 / UC-13 / UC-14** — **Student Exam Sitting, Effort-Gated Practice, Integrity & `00:00` Auto-Submit** |
| **Primary Actor** | Enrolled Student (`ACT-02`) / Guest Candidate (`ACT-01`), AI Rubric Engine (`ACT-07`) |
| **Importance / Risk Level** | **Critical (`S0` Data Integrity & UX Regression Guard)** — Prevents lost scripts on `00:00`, accidental blank submits, and low-effort scheme harvesting. |
| **Trigger** | Candidate launches a Collective, Self-Paced Normal, Remedial, or Guest Quick Sprint sitting in `ExamRoom`. |

### Preconditions
1. Candidate passes access gate (Public `public=true`, Active Subscription/Book Pass, or Active Classroom Enrollment).
2. SPA serves `index.html` with `Cache-Control: no-store` and local bundled KaTeX assets (`QA-INT-02`, `QA-COMP-07`).

### Postconditions
- **Success:** `exam_sessions` transitions `IN_PROGRESS -> SUBMITTED` exactly once (idempotent); `session_responses` and `integrity_events` persisted; `schemeUnlocked` set according to mode (Window Embargo OR Self-Paced Effort Gate).

### Normal Flow
1. Candidate starts session; server stores `expires_at = started_at + duration_seconds`, generates `192-bit` `owner_token`, and returns sanitized questions (`MathContent` renders `$...$`/`$$...$$` via KaTeX, `MathDiagram` renders SVG).
2. Candidate navigates 1-question-per-screen using the Answer Sheet sidebar (green answered + current ring vs. dashed-white unanswered + amber flag dot, `QA-COMP-11`). Answers autosave continuously to `localStorage` draft buffer (`NFR-10`).
3. `useExamIntegrity` intercepts copy/paste/context-menu/back-navigation (`PREVENTED`) and logs `tab_switch`/`window_blur`/`fullscreen_exit` (`BREACHED`), streaming telemetry to `POST /api/sessions/:id/telemetry` (and SSE if live).
4. **Manual Submit Path:**
   - If answered `< 50%` and time remains: `ExamRoom` modal blocks submission client-side with **0 network calls** (`QA-COMP-08`).
   - If `50% <= answered < 100%`: Modal requires checking `allowIncomplete` (`QA-INT-07`). Editing any answer immediately clears `submitError` and resets `confirmIncomplete` (`QA-COMP-09`).
5. **Grading & Mode Projection:**
   - Server validates `x-owner-token` via constant-time compare (`QA-SEC-08`) and acquires idempotent submit lock (repeat/double-tap returns cached result, `NFR-09`).
   - `McqGrader` grades MCQs by canonical `optionId`; `RubricGrader` grades structured items (with optional `AiAssistedGrader` capped at `8,000ms` timeout, `QA-UNIT-05`).
   - `IntegrityEvaluator` grants 15s overtime grace (`overtimeSeconds = max(0, timeTaken - duration - 15)`).
   - **If Self-Paced Normal Mode (`UC-11`):** `ResultSanitizer` checks Effort Gate (`answeredRatio >= 0.70 AND timeTaken >= 0.20 * durationSeconds`, or `timeTaken >= durationSeconds`). If failed, returns `schemeUnlocked: false` with `embargoReason: 'EFFORT_GATE_NOT_MET'` (`QA-UNIT-11`, `QA-SYS-03`).
6. **Remediation Bridge (`UC-14`):** Once `schemeUnlocked: true`, student clicks `Read Topic` on any question to open the matching `study_topics` card.

### Sub-Flows & Alternate Flows
- **S1 — `00:00` Countdown Auto-Submit (`QA-COMP-10`, `QA-SYS-07`):** When client timer reaches `00:00`, `ExamRoom` sets `autoSubmittedRef`, **bypasses** `submitCooldown` and incomplete gates, and fires `submitSession(..., allowIncomplete=true, isTimeout=true)`. Server verifies `now >= expiresAt - 5000ms` and accepts even `0%` answered.
- **S2 — Server Expiry Sweep:** If the student's phone dies before `00:00` submit, a background expiry sweep reconciles unsubmitted sessions from saved draft/partial responses within `<= 30s` of `expires_at`.
- **S3 — Remedial Mode (`UC-12`):** Session flagged `attempt_kind = 'remedial'` so grades unlock targeted practice without distorting primary cohort merit rankings.

### Exception Flows
- **E1 — Rotated Chunk `404` or Malformed LaTeX (`NFR-10`):** Fail-closed `ErrorBoundary` catches render/import failure, preserves `localStorage` draft answers, and triggers a clean single reload recovery.
- **E2 — Submit Spam (`429`):** Exceeding `25 req / 5 min` triggers `submitRateLimiter` HTTP `429` (`QA-INT-09`).

---

## Specification 5: `"Kama umefail Number 2, simama!"` Distractor Magnet Analytics & Targeted Remedial Generation (`UC-20` / `UC-21`)

| Attribute | Specification |
| :--- | :--- |
| **Use Case ID & Name** | **UC-20 / UC-21** (extending **UC-18** Paper Studio) — **`"Kama umefail Number 2, simama!"` Distractor Magnet Analytics & 1-Click Remedial Generation** |
| **Primary Actor** | Verified Lecturer/Teacher (`ACT-03`), Institution Admin (`ACT-04`) |
| **Importance / Risk Level** | **High (Core Competitive Moat — `RSK-09` Shuffle Inversion Risk)** — Transforms raw exam scores into classroom-ready misconception interventions. |
| **Trigger** | Teacher opens `/teacher/analytics/:examId` (or clicks a failing item on a completed collective window) to debrief the class and assign a remedial micro-quiz. |

### Preconditions
1. Teacher is `VERIFIED` and owns the target `examinations` / `exam_windows` record (`403` otherwise, `QA-SEC-01`).
2. At least one primary cohort session (`attempt_kind != 'remedial'`) has `status = 'SUBMITTED'`.

### Postconditions
- **Success:** Teacher receives shuffle-invariant per-question failure rates, canonical distractor cluster percentages mapped to `mcq_options.rationale`, a `"Simama List"` of failing students, topic mastery deltas, and (on `UC-21`) a newly persisted remedial `examinations` draft + assignment.

### Normal Flow
1. Teacher navigates to `/teacher/analytics/:examId` (`UC-20`).
2. `SimamaAnalyticsService` verifies teacher ownership and queries `session_responses` joined with `exam_sessions` (`attempt_kind IN ('collective', 'normal')`), `exam_questions`, and `mcq_options`.
3. For each question, the engine computes:
   - `failRatePct = (incorrectCount + omittedCount) / totalPrimaryScripts * 100` (and `partialRatePct`).
   - Ranks questions descending by `failRatePct`; marks `simamaTriggered = true` when `failRatePct >= 40%` (or top failing items).
4. **Canonical Distractor Magnet Clustering (`QA-UNIT-13`):** Regardless of each student's per-session `displayed_option_order` (`['d','b','a','c']` vs `['a','b','c','d']`), the engine groups MCQ responses strictly by **canonical `chosen_option_id`**, returning e.g.:
   - Option `a` (`"Forgot to convert km/h to m/s"`): `60.0%` (`12` students — **Dominant Distractor Magnet**)
   - Option `c` (Correct): `25.0%` (`5` students)
   - Option `b`: `15.0%` (`3` students)
5. Teacher clicks Question 2 (`"Kama umefail Number 2, simama!"`); UI opens the **Simama List Drawer** displaying the 15 students who missed Q2 so the teacher can debrief them immediately in class.
6. Engine aggregates cross-exam **Topic Mastery Trendlines** (e.g., `Algebra: 40% -> 68% (+28%)`, `Geometry: 60% -> 52% (-8%)`) (`QA-UNIT-14`).
7. Teacher clicks **Generate Remedial Quiz (`< 60%` Topics)** (`UC-21`).
8. `RemedialService` filters questions belonging strictly to topics with latest mastery `< 60%` (e.g., `Geometry`, excluding `Algebra >= 60%`), creates a new `examinations` record (`is_remedial = true`, `source_exam_id = examId`) preserving canonical `correct_option_id` and `marking_points`, and pre-targets the union of failing students (`QA-COMP-06`, `QA-INT-08`).

### Sub-Flows & Alternate Flows
- **S1 — Cohort Isolation (`UC-12`):** When assigned students sit the generated remedial quiz (`attempt_kind = 'remedial'`), their scores improve personal topic mastery tracking without altering the original collective exam's merit rankings or primary Simama percentages.
- **S2 — Structured Question Breakdown:** For non-MCQ structured questions, Simama aggregates missed `marking_points` IDs (`p1`, `p2`, `p3`) to pinpoint which exact derivation step caused mark loss.

### Exception Flows
- **E1 — Zero Submissions:** Returns valid empty-cohort analytics payload (`totalPrimaryScripts: 0`, `questions: []`) and disables 1-click remedial button (`400` if invoked directly).
- **E2 — No Topics Below Threshold:** If all topics score `>= 60%`, `RemedialService` returns `400 NO_REMEDIAL_TOPICS_BELOW_THRESHOLD` (unless teacher manually overrides threshold/item selection).
