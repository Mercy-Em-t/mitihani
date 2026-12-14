# Phase 3: Agile User Story Decomposition (`US-01` – `US-52`)

> **Standard:** ISO/IEC/IEEE 29148:2018 — Stakeholder Requirements Decomposition  
> **Format:** Strict `As a <Actor>, I want <Action>, so that <Value>` with executable `Given / When / Then` Gherkin acceptance criteria traced 100% to `UC-01` – `UC-24`.

---

## Cluster 1: Viral Nostalgia & Public Acquisition (`UC-01` – `UC-04`)

### `US-01` — Browse Public Nostalgia & CBC Catalog without Login (`UC-01`)
As a `Guest Candidate`, I want to browse free KCPE, Classic KCSE, KPSEA, and KJSEA papers filtered by level and subject without creating an account, so that I can immediately try an exam.
- **Given** an unauthenticated visitor lands on the Public Exam Hall (`/`)
- **When** they filter by `level = KCSE` or tap the pinned "Today's Nostalgia Challenge"
- **Then** the server returns only `is_public = true` sanitized paper summaries (`correctOptionId` and `markingPoints` stripped) within `<= 300ms`, while private classroom papers remain hidden.

### `US-02` — Instant Unauthenticated Quick Sprint Launch (`UC-02`)
As a `Guest Candidate`, I want to enter only a display name and start a 5–12 minute Quick Sprint, so that I experience Mtihani's 1-question-per-screen UX before registering.
- **Given** a public paper with `quickQuestionCount = 5`
- **When** the guest clicks "Start Quick Sprint"
- **Then** the server creates an `ExamSession` with a 48-char hex `ownerToken`, shuffles MCQ options via `crypto.randomInt`, anchors `expiresAt`, and delivers Question 1 immediately.

### `US-03` — Generate 1080×1350 Verified Clean-Run Result Slip (`UC-03`)
As a `Guest Candidate`, I want to download a 1080×1350 Result Slip PNG stamped `VERIFIED CLEAN RUN` or `FLAGGED`, so that I can post my score on WhatsApp Status.
- **Given** a submitted Quick Sprint session
- **When** the candidate toggles public sharing ON with an optional alias and clicks "Download Result Slip"
- **Then** the client renders an archival 1080×1350 PNG displaying score, KNEC grade, time taken, integrity seal, and QR/URL to `/share/:shareId`, while omitting raw `integrity.events`.

### `US-04` — Server-Rendered OpenGraph Preview on `/share/:shareId` (`UC-03`)
As a `Guest Candidate`, I want my shared `/share/:shareId` link to display my score and `CLEAN_RUN` badge in WhatsApp and X previews, so that friends are intrigued enough to click.
- **Given** a session with `share.enabled = true`
- **When** a social crawler requests `GET /share/:shareId`
- **Then** the server intercepts the route before the SPA fallback, injects dynamic `og:title`, `og:description`, and `og:image` (`/api/share/:shareId/og.png` 1200×630), and returns HTTP `200`.

### `US-05` — Accept "Beat This Score" Public Challenge (`UC-04`)
As a `Guest Candidate`, I want to open a friend's `/share/:shareId` card and start the exact same paper in one tap, so that I can try to beat their percentage and time.
- **Given** a valid public `/share/:shareId` challenge card
- **When** the challenger taps "Think you can beat this? Sit This Paper"
- **Then** the app pre-selects the matching `paperId` and `mode`, opens the Exam Briefing modal showing the target score to beat, and tracks the referral attribution ID.

---

## Cluster 2: Lecturer Onboarding & Teacher-Initiated Classrooms (`UC-05` – `UC-09`)

### `US-06` — Submit Lecturer Verification KYC Application (`UC-05`)
As a `Verified Lecturer/Teacher`, I want to submit my TSC number or institutional appointment letter during onboarding, so that schools and parents trust my credentials.
- **Given** an educator registering for a Teacher Module account
- **When** they upload their TSC ID / institutional letter and institution name
- **Then** their account is created in `PENDING_VERIFICATION` status, allowing private draft authoring while blocking public marketplace publishing and live classroom creation until approved.

### `US-07` — Approve or Reject Lecturer KYC Queue (`UC-05`)
As a `Platform Admin` or `Institution Admin`, I want to review pending lecturer verification applications with an audit reason, so that impersonators cannot pose as verified teachers.
- **Given** a teacher account in `PENDING_VERIFICATION`
- **When** the Admin approves or rejects the dossier
- **Then** the system updates `verification_status` to `VERIFIED` or `REJECTED`, records an immutable audit log entry with timestamp and reviewer ID, and notifies the educator.

### `US-08` — Create Isolated Classroom Cohort (`UC-06`)
As a `Verified Lecturer/Teacher`, I want to create a classroom cohort (e.g., "Form 4 East Mathematics") scoped strictly to my teacher and institution boundary, so that my students and tests remain private.
- **Given** a `VERIFIED` teacher inside the Separated Teacher Module (`/teacher/classes`)
- **When** they submit classroom name, level (`KCSE`/`KJSEA`), and subject
- **Then** the system persists a `classrooms` row owned by `teacher_id` and rejects any read/write request from another teacher with HTTP `403`.

### `US-09` — Enforce Cross-Teacher Student Roster Isolation (`UC-06`)
As a `Verified Lecturer/Teacher`, I want strict server-side isolation so no competing teacher can view my classroom roster or contact my students, so that my tuition business is protected.
- **Given** Teacher A owns Classroom 1 with Student S1, and Teacher B belongs to the same or another center
- **When** Teacher B requests `GET /api/teacher/classes/:class1Id/students` or `GET /api/teacher/students/:s1Id`
- **Then** the server returns HTTP `403 Forbidden` (without leaking existence) and logs the unauthorized IDOR attempt.

### `US-10` — Generate Bound Single-Use Student Invite & Classroom PIN (`UC-07`)
As a `Verified Lecturer/Teacher`, I want to generate an invite link bound to a specific student's admission number or phone plus a rotating 6-digit Classroom PIN, so that unauthorized outsiders cannot join my class.
- **Given** a verified teacher on their Classroom Roster panel
- **When** they input student full name, admission number, and target phone/guardian phone and click "Generate Bound Invite"
- **Then** the server creates a single-use cryptographic token (`expires_at = +72h`, `max_uses = 1`) paired with the classroom's active 6-digit PIN.

### `US-11` — Claim Teacher-Initiated Invite (`UC-08`)
As an `Enrolled Student`, I want to redeem my teacher's single-use invite link by entering the 6-digit Classroom PIN and verifying my OTP, so that I join only the classrooms assigned to me.
- **Given** an unused, non-expired bound invite token
- **When** the student submits matching phone/admission identity and the correct 6-digit Classroom PIN
- **Then** the system marks the invite `CONSUMED` atomically, creates the `classroom_memberships` record, and rejects any second attempt to reuse the token with HTTP `409`.

### `US-12` — Kenya DPA 2019 Minor Age-Gate & Guardian OTP Consent (`UC-08`)
As an `Enrolled Student` under age 18, I want my parent or guardian to approve my account via SMS/WhatsApp OTP before my profile activates, so that the platform complies with Kenya DPA 2019.
- **Given** a student claiming an invite reports date-of-birth `< 18 years`
- **When** they submit their guardian's Kenyan phone number (`+2547...`)
- **Then** enrollment remains in `AWAITING_GUARDIAN_CONSENT` until the guardian enters the 6-digit OTP and accepts the minor data-processing notice, recording timestamped consent proof.

### `US-13` — Instant Student Membership Revocation (`UC-09`)
As a `Verified Lecturer/Teacher`, I want to revoke a student's classroom membership at any time, so that a transferred or suspended learner immediately loses access to my exams and analytics.
- **Given** an active `classroom_memberships` record for Student S1
- **When** the teacher clicks "Revoke Membership"
- **Then** the membership transitions to `REVOKED`, all active classroom exam sessions for S1 are terminated/frozen, S1's future requests to that classroom return HTTP `403`, and historical grade records remain archived per audit policy.

---

## Cluster 3: Separated Student Module & Examination Sitting (`UC-10` – `UC-14`)

### `US-14` — Strict Collective Exam Window Lock (8:00 a.m. Start) (`UC-10`)
As an `Enrolled Student`, I want to enter a scheduled collective mock strictly during its `[opens_at, closes_at]` window, so that all classmates sit under identical timing rules.
- **Given** a collective exam scheduled for `08:00–09:00 EAT`
- **When** an enrolled student attempts `POST /api/sessions` at `07:55 EAT` or `09:05 EAT`
- **Then** the server rejects entry with HTTP `403` and displays the exact countdown or closed-window status.

### `US-15` — Single-Device Session Lock During Collective Exams (`UC-10`)
As an `Enrolled Student`, I want my collective exam session locked to one active browser session at a time, so that nobody else can log in simultaneously to answer questions for me.
- **Given** an active in-flight collective `ExamSession`
- **When** the same student account initiates a new login/session token on a second device for the same `scheduled_test_id`
- **Then** the server either blocks concurrent second-device start (`409`) or invalidates the prior `ownerToken` and logs a `concurrent_session_attempt` integrity flag.

### `US-16` — Self-Paced Normal Exam with Local Draft Recovery (`UC-11`)
As an `Enrolled Student`, I want my MCQ choices and structured workings autosaved locally every 2 seconds during a self-paced exam, so that a brief network drop does not erase my work.
- **Given** an active student exam session in the Student Module
- **When** the student types a structured answer or selects an MCQ option and briefly loses connectivity
- **Then** answers persist in local storage keyed by `sessionId` and re-hydrate automatically upon page reload while server `expiresAt` remains authoritative.

### `US-17` — Effort-Gated Marking Scheme Unlock for Self-Paced Exams (`UC-11`)
As an `Enrolled Student`, I want normal self-paced practice exams to require genuine attempt effort before revealing solutions, so that I do not cheat myself by submitting blank sheets.
- **Given** a normal self-paced exam session
- **When** the student attempts early submit with `<50%` questions answered or `< minimum_dwell_seconds` elapsed
- **Then** the server rejects premature reveal (`400`) and instructs the student to attempt at least 50% of questions before the scheme unlocks.

### `US-18` — Sit Teacher-Assigned Remedial Make-Up Exam (`UC-12`)
As an `Enrolled Student`, I want to access my assigned remedial make-up quiz from a dedicated "Remedial Queue" card in my Student Module, so that I can close my weak-topic gaps.
- **Given** a teacher has assigned a `remedial` exam to Student S1
- **When** S1 opens `/student/remedial` and launches the exam
- **Then** S1 sits only the targeted remedial questions and their score updates their personal topic mastery without altering the original collective exam's cohort merit ranking.

### `US-19` — Real-Time Integrity Telemetry Classification (`UC-13`)
As a `Verified Lecturer/Teacher`, I want student tab switches, copy/paste attempts, and fullscreen exits captured with `PREVENTED` vs. `BREACHED` distinction, so that I know who actually left the exam tab.
- **Given** an active exam session monitored by `useExamIntegrity`
- **When** a student triggers `copy_attempt` (blocked) vs. `tab_switch` (left tab)
- **Then** the telemetry endpoint logs `PREVENTED` vs. `BREACHED` outcomes, recomputes `IntegritySummary`, and updates `CLEAN_RUN` vs. `FLAGGED` status immediately.

### `US-20` — Anti-Bounce Submission Guard (`UC-13`)
As an `Enrolled Student`, I want the Submit button protected by an explicit incomplete-answer confirmation modal and single-flight request lock, so that a double-tap on mobile never submits an unfinished exam accidentally.
- **Given** a student taps "Submit Paper" while 2 of 20 questions are blank
- **When** the first click fires
- **Then** the UI enters a locked `confirming/submitting` state, shows unanswered question numbers (`Q4, Q11`), and ignores duplicate rapid taps (`idempotency_key` / cached result).

### `US-21` — Unconditional `00:00` Server Auto-Submit (`UC-13`)
As an `Enrolled Student`, I want my current answers automatically submitted and graded when the server clock hits `00:00`, even if questions are blank, so that I never lose marks to a timeout error.
- **Given** an active exam where `now >= expiresAt - 5000ms`
- **When** the client timer reaches `00:00` (or the background sweep triggers)
- **Then** `SessionService.submitSession` bypasses the `<50%` incomplete guard, grades all recorded answers deterministically/via AI, and persists the final `ExamResult`.

### `US-22` — Browse & Deep-Link In-App Revision Library (`UC-14`)
As an `Enrolled Student`, I want to tap "Revise This Topic" directly on a failed question to open the matching `StudyTopic` card with key points, exam traps, and worked examples, so that I immediately fix misconceptions.
- **Given** a graded question tagged `topic = "Quadratics"`
- **When** the student clicks "Revise Quadratics"
- **Then** the Student Module opens `/student/library/quadratics` (falling back to generated topic summary if curated card is absent) showing structured points, `ExamTraps`, and `MathDiagram`.

---

## Cluster 4: Marking Scheme Embargo & Anti-Harvesting (`UC-15` – `UC-17`)

### `US-23` — Enforce Post-Submit Marking Scheme Embargo (`UC-15`)
As a `Verified Lecturer/Teacher`, I want collective exam submissions to withhold correct answers, explanations, and marking breakdowns until release, so that early finishers cannot leak the marking scheme on WhatsApp.
- **Given** a collective exam configured with `embargo_mode = MANUAL_OR_SCHEDULED` and `scheme_released = false`
- **When** Student S1 submits at `08:18 EAT` while the window closes at `09:00 EAT`
- **Then** `POST /api/sessions/:id/submit` and `GET /api/sessions/:id` return `schemeStatus = EMBARGOED` with total score, grade, and time taken ONLY—omitting `correctAnswerDisplay`, `explanation`, `wrongOptionRationale`, and `markingBreakdown`.

### `US-24` — Display Embargo Countdown Receipt to Student (`UC-15`)
As an `Enrolled Student`, I want to see my score, KNEC grade, and the exact unlock time when my marking scheme is embargoed, so that I know my submission succeeded without pinging my teacher.
- **Given** an `EMBARGOED` result view
- **When** the student views `/student/result/:sessionId`
- **Then** the UI displays the verified score summary, an "Embargoed until 09:30 AM EAT" lock banner, and disables scheme/rationale drawers until unlocked.

### `US-25` — Manual or Scheduled Marking Scheme Release (`UC-16`)
As a `Verified Lecturer/Teacher`, I want to unlock an embargoed marking scheme either manually with one button after class debrief or automatically at `scheme_release_at`, so that students review solutions when pedagogically ready.
- **Given** a collective exam with `scheme_released = false`
- **When** the teacher clicks "Release Marking Scheme Now" (or `now >= scheme_release_at`)
- **Then** `scheme_released` flips to `true`, an audit event logs the release timestamp/actor, and all submitted students immediately gain access to full marking breakdowns.

### `US-26` — Anti-Harvesting Rate Limit & Sequential Scrape Guard (`UC-15`)
As a `Platform Admin`, I want API endpoints serving unlocked marking schemes and questions protected by user-scoped rate limits and per-student watermarks, so that automated scrapers cannot harvest paid books.
- **Given** an authenticated student account requesting >30 distinct question/scheme views per minute
- **When** the burst threshold is exceeded
- **Then** the API throttles further requests with HTTP `429`, alerts the anomaly monitor, and embeds the student's subtle watermark identifier inside rendered scheme responses.

### `US-27` — Inspect Watermarked Breakdown & Wrong-Option Rationale (`UC-17`)
As an `Enrolled Student`, I want to see which exact marking points (`M1`, `A1`) I earned or missed and why my selected wrong MCQ distractor was incorrect once the scheme unlocks, so that I learn from every mark lost.
- **Given** a submitted session where `schemeStatus = UNLOCKED`
- **When** the student opens `/student/result/:sessionId`
- **Then** the UI renders their answer vs. model answer, per-point `awarded: true|false` badges, `wrongOptionRationale` (if MCQ incorrect), and full KaTeX `explanation`.

---

## Cluster 5: Separated Teacher Module & "Simama" Analytics (`UC-18` – `UC-22`)

### `US-28` — Visual Exam Authoring with KaTeX & Vector Diagram Builder (`UC-18`)
As a `Verified Lecturer/Teacher`, I want to author MCQ and structured questions with live KaTeX math preview and `DiagramSpec` forms inside `/teacher/studio`, so that I never have to hand-edit raw JSON.
- **Given** an authenticated verified teacher in `/teacher/studio`
- **When** they add a question with `$x^2 - 5x + 6 = 0$` and a `right_triangle` diagram
- **Then** the editor validates against `ExamPaperSchema` in real time and renders an accurate KaTeX + SVG preview identical to the student exam canvas.

### `US-29` — Live "Test My Marking Scheme" Dry-Run Sandbox (`UC-18`)
As a `Verified Lecturer/Teacher`, I want to test sample student answers against my `MarkingPoint` keyword groups and numeric tolerances before publishing, so that my automated marking is fair and accurate.
- **Given** a structured question with `numeric: { value: 12.5, tolerance: 0.1 }` and `keywordGroups`
- **When** the teacher enters `"12 1/2 cm"` in the dry-run box and clicks "Test Scheme"
- **Then** the backend executes `GradingEngine` without creating a session and returns the exact `MarkingBreakdownItem[]` score preview.

### `US-30` — Immutable Paper Version Snapshot on Active Sittings (`UC-18`)
As a `Verified Lecturer/Teacher`, I want active student sessions pinned to an immutable snapshot of the paper version they started, so that fixing a typo later never corrupts in-flight grading.
- **Given** 40 students are actively sitting Paper Version 1
- **When** the teacher edits Question 3 wording and saves Paper Version 2
- **Then** in-flight sessions continue grading against Version 1 while new sessions receive Version 2.

### `US-31` — Launch & Control Live Classroom "Phones Out" Lobby (`UC-19`)
As a `Verified Lecturer/Teacher`, I want to open a 6-digit join lobby, see enrolled students connect, and tap "Start Test for Everyone" simultaneously, so that all learners start at the exact same second.
- **Given** a `classroom_live` scheduled test in `LOBBY` state
- **When** students enter the 6-digit code + PIN and the teacher clicks "Start Test for Everyone"
- **Then** the server transitions `live_state = RUNNING`, sets uniform `startedAt` and `expiresAt`, and pushes the start signal to all connected lobbies within `<1s`.

### `US-32` — Real-Time SSE Invigilation Grid (`UC-19`)
As a `Verified Lecturer/Teacher`, I want a live tile grid showing Green (`CLEAN_RUN`), Amber (`FLAGGED`), and Blue (`SUBMITTED`) student states via Server-Sent Events, so that I can spot tab-switching immediately in class.
- **Given** the teacher has `/teacher/live/:testId` open
- **When** Student S4 triggers a `tab_switch` or `paste_attempt`
- **Then** `GET /api/teacher/live/:testId/stream` pushes an SSE update in `<1s`, pulsing S4's tile Amber with `"1 tab switch"` and incrementing `breachCount`.

### `US-33` — "Kama umefail Number 2, simama!" Question Failure Heatmap (`UC-20`)
As a `Verified Lecturer/Teacher`, I want an interactive question-by-question failure heatmap sorted by failure rate, so that I can stand in front of the class and address the exact questions students failed most.
- **Given** a completed or submitted examination with >= 1 student submission
- **When** the teacher opens the `"Simama" Misconception Analytics` tab
- **Then** the dashboard ranks Q1..Qn by `failRatePct` (e.g., `Q2: 74% failed`), shows `partialRatePct` and `omittedRatePct`, and clicking Q2 opens the **"Simama List"** of students who failed Q2.

### `US-34` — Canonical Shuffled-Option Distractor Clustering (`UC-20`)
As a `Verified Lecturer/Teacher`, I want MCQ wrong answers clustered by **canonical option ID** regardless of how options were shuffled per student, so that I know *which* misconception misled the class.
- **Given** Student A saw `opt_3` in position `A` and Student B saw `opt_3` in position `D`, and both picked `opt_3`
- **When** the analytics engine aggregates submissions for that question
- **Then** both responses aggregate under canonical `opt_3` (e.g., `"opt_3 ('72 km/h' — forgot m/s conversion): 61% of class"`), highlighting the dominant distractor badge.

### `US-35` — Cross-Exam Topic Mastery Trend Analytics (`UC-20`)
As a `Verified Lecturer/Teacher`, I want to view topic-level mastery trends across multiple exams in my classroom over a term, so that I know whether my re-teaching actually improved student understanding.
- **Given** a classroom with >= 2 graded exams sharing canonical topics (e.g., `"Quadratics"`, `"Trigonometry"`)
- **When** the teacher opens the Topic Trends view
- **Then** the system plots week-over-week average percentage per topic (`>=80%` Green, `50-79%` Amber, `<50%` Red) scoped strictly to that classroom.

### `US-36` — 1-Click Remedial Micro-Quiz Generation ("Simama Action") (`UC-21`)
As a `Verified Lecturer/Teacher`, I want to click "Generate Remedial Quiz" directly from the top failed questions (`failRatePct >= 40%`), so that I can assign targeted practice to struggling learners in under 10 seconds.
- **Given** the Simama heatmap identifies Q2 (74% failed), Q5 (61% failed), and Q9 (48% failed)
- **When** the teacher clicks "Create 1-Click Remedial Quiz"
- **Then** the system pre-populates a new `remedial` paper containing those 3 questions (plus optional similar topic-bank variants) and pre-selects the union of students who failed them for assignment.

### `US-37` — Export KNEC Merit List CSV & Printable PDF (`UC-22`)
As a `Verified Lecturer/Teacher`, I want to export a formula-safe CSV and printable PDF merit sheet containing ranks, KNEC grades, scores, and integrity flags, so that I can submit official marks to the academic office.
- **Given** a graded classroom examination
- **When** the teacher clicks "Export Merit List CSV" or "Print PDF"
- **Then** the server generates an RFC-4180 escaped CSV (and CSV-injection-safe cells) plus PDF summary sorted by percentage descending with `CLEAN_RUN` / `FLAGGED` indicators.

### `US-38` — Generate 1-Click Parent WhatsApp Summary Cards (`UC-22`)
As a `Verified Lecturer/Teacher`, I want to generate formatted WhatsApp progress messages per student citing their score, integrity badge, and weakest topic, so that I keep parents engaged every week.
- **Given** a submitted classroom exam
- **When** the teacher selects a student or batch and clicks "Copy/Send Parent WhatsApp Summary"
- **Then** the system produces a concise message (*"Mtihani Report: Brian O. scored 16/20 (80% • Grade A) • Clean Run • Focus topic: Quadratics"*) ready for WhatsApp dispatch.

---

## Cluster 6: Commercialization, M-Pesa & Institutional Scale (`UC-23` – `UC-24`)

### `US-39` — Initiate Safaricom Daraja M-Pesa STK Push Checkout (`UC-23`)
As an `Enrolled Student` or parent, I want to pay KES 150–499 for a Digital Revision Book or Term Pass via M-Pesa STK Push on my phone, so that I unlock content in seconds without a credit card.
- **Given** a learner viewing a paid book or term pass (`price_kes > 0`)
- **When** they enter a valid Kenyan M-Pesa number (`+2547...` / `07...` / `01...`) and tap "Pay via M-Pesa"
- **Then** the backend records a `PENDING` `mpesa_transactions` row with unique `checkout_request_id` and invokes Daraja STK Push, prompting the user's SIM toolkit within `<= 5s`.

### `US-40` — Idempotent M-Pesa Callback & Instant Book Unlock (`UC-23`)
As an `Enrolled Student`, I want my paid book unlocked immediately upon M-Pesa confirmation without ever being double-charged or stuck on duplicate callbacks, so that checkout feels reliable.
- **Given** a `PENDING` transaction matching `checkout_request_id`
- **When** `M-Pesa Gateway` posts a valid `ResultCode = 0` callback (even if delivered twice by Safaricom retries)
- **Then** the server verifies callback signature/IP allowlist, locks the row in an ACID transaction, marks `SUCCEEDED` once, activates `subscriptions`, and credits the author's net ledger (`75%` or `80%`).

### `US-41` — STK Pending-Status Polling & Receipt Reconciliation (`UC-23`)
As an `Enrolled Student`, I want the checkout modal to poll transaction status and let me verify via M-Pesa receipt code if a callback is delayed, so that I am never left stranded after paying.
- **Given** an M-Pesa STK Push whose callback has not arrived after 15 seconds
- **When** the UI polls `GET /api/payments/mpesa/status/:checkoutRequestId`
- **Then** the backend executes a Daraja STK Query fallback and updates the subscription state deterministically.

### `US-42` — Teacher-Author Public Storefront & Attribution Split (`UC-23`)
As a `Verified Lecturer/Teacher`, I want a branded storefront (`/t/:teacherSlug`) displaying my bio, free sample Quick Sprint, and paid books, so that buyers who convert via my link earn me the 80% creator split.
- **Given** a buyer purchases a KES 200 book reached via `/t/mwalimu-ochieng`
- **When** the M-Pesa payment succeeds
- **Then** the ledger records `attribution = AUTHOR_REFERRAL` and credits `80%` (KES 160) to the author's payout balance vs. `75%` for marketplace-discovered sales.

### `US-43` — Batched M-Pesa B2C Creator Payouts (`UC-24`)
As a `Verified Lecturer/Teacher`, I want my accumulated book and test earnings settled automatically to my verified M-Pesa number on weekly payout runs, so that I receive reliable income.
- **Given** a verified author with `withdrawable_balance_kes >= 500` and `payout_verified = true`
- **When** the weekly payout batch executes
- **Then** the system moves funds to `PAYOUT_IN_FLIGHT` under row-level locking, triggers Daraja B2C disbursement, and reconciles `mpesa_receipt_no` or rolls back to available balance on failure.

### `US-44` — Provision & Enforce Tuition Center Seat Blocks (`UC-24`)
As an `Institution Admin`, I want to purchase a `Starter 60` or `Academy 300` term license and enforce active student seat caps across my branch teachers, so that my institutional subscription scales predictably.
- **Given** an institution on `starter_60` (`seat_limit = 60`) with 60 active enrolled students
- **When** a branch teacher tries to issue a 61st active student invite
- **Then** the server blocks creation with HTTP `402/409` ("Seat limit reached — upgrade or archive graduated students") and prompts the Institution Admin.

### `US-45` — Bulk Student Roster CSV Onboarding (`UC-24`)
As an `Institution Admin`, I want to upload a validated CSV of students (name, admission number, class, guardian phone) to pre-generate bound invites under our school license, so that onboarding 300 learners takes minutes.
- **Given** an Institution Admin uploads a 300-row CSV
- **When** the server validates schema, phone formats, and seat quota
- **Then** it generates bound single-use invites in batch and provides a downloadable dispatch sheet/SMS trigger report.

### `US-46` — Cross-Branch Institutional Benchmark Rollup (`UC-24`)
As an `Institution Admin`, I want to compare pass rates, Clean-Run integrity percentages, and topic weaknesses across my center's classrooms and branches, so that I can deploy academic interventions early.
- **Given** an institution with multiple verified teachers and classrooms
- **When** the Institution Admin opens `/institution/analytics`
- **Then** the dashboard renders aggregated per-branch and per-subject KPIs without allowing cross-institution tenant leakage.

---

## Cluster 7: Resilience, Security, CBC & Governance Cross-Cutting Stories (`UC-05`..`UC-24` Hardening)

### `US-47` — Fail-Closed Stale SPA Bundle & KaTeX ErrorBoundary (`UC-10`, `UC-13`)
As an `Enrolled Student`, I want the exam room to detect stale cached JS chunks or KaTeX rendering errors safely without crashing to a blank white screen, so that I can finish my test reliably.
- **Given** a deployment updates hashed Vite assets while a student holds an old tab open
- **When** a dynamic chunk load fails or KaTeX throws on malformed input
- **Then** the React ErrorBoundary catches the fault, preserves local draft answers, shows a safe recovery/reload prompt (or raw-text fallback for single malformed formula), and prevents silent answer loss.

### `US-48` — 8:00 a.m. Thundering-Herd Pool Protection (`UC-10`)
As a `Platform Admin`, I want collective exam starts routed through PgBouncer connection pooling and Redis paper caching, so that 5,000 students starting at 08:00:00 EAT do not exhaust PostgreSQL connections.
- **Given** 5,000 concurrent students call `POST /api/sessions` between `08:00:00` and `08:00:30 EAT`
- **When** requests hit the API tier
- **Then** sanitized paper definitions are served from Redis cache and session writes flow through pooled connections with p95 latency `<= 500ms`.

### `US-49` — AI Rubric Cost-Cap Circuit Breaker (`UC-10`, `UC-11`, `UC-18`)
As a `Platform Admin`, I want Gemini AI grading calls bounded by an 8-second timeout and per-tenant/daily token budget with deterministic `RubricGrader` fallback, so that API spikes or outages never stall exam submission.
- **Given** Gemini API latency exceeds 8s or returns HTTP `429/500`
- **When** `AiAssistedGrader.grade()` runs on a structured answer
- **Then** it aborts cleanly and falls back to `RubricGrader.gradeSync()`, marking `graderMode = 'rubric'` with zero lost submissions.

### `US-50` — CBC KPSEA / KJSEA Strand & Competency Descriptor Support (`UC-18`, `UC-22`)
As a `Verified Lecturer/Teacher`, I want to tag Grade 6 (`KPSEA`) and Grade 9 (`KJSEA`) papers with CBC `strand`, `subStrand`, and competency descriptors (`Exceeding`, `Meeting`, `Approaching`, `Below`), so that primary/junior schools adopt Mtihani.
- **Given** a teacher authors a `KJSEA` Integrated Science paper
- **When** student scripts are graded
- **Then** the Result Slip displays both numerical percentage and official CBC competency level badge alongside strand breakdowns.

### `US-51` — Teacher Manual Grade Override with Audit Trail (`UC-20`, `UC-22`)
As a `Verified Lecturer/Teacher`, I want to override a borderline AI/rubric structured mark with a written justification, so that human teacher judgment remains final.
- **Given** a student's structured response scored 1/3 on `graderMode = 'rubric'`
- **When** the teacher adjusts the awarded marks to 2/3 with reason `"Valid alternative physics derivation"`
- **Then** the system recalculates total score/KNEC grade, flags the item `graderMode = 'manual_override'`, and writes an immutable audit log entry.

### `US-52` — Kenya DPA 2019 Data Export & Erasure Workflow (`UC-08`, `UC-24`)
As an `Enrolled Student` (or guardian) and `Platform Admin`, I want to request a portable JSON/PDF export of personal data or account erasure under Kenya DPA 2019, so that statutory privacy rights are honored.
- **Given** a verified erasure request from a student/guardian
- **When** `Platform Admin` or self-service workflow executes erasure after retention checks
- **Then** PII (`name`, `phone`, `admissionNumber`) is scrubbed/anonymized while preserving anonymized statistical aggregates and legally required M-Pesa tax ledger identifiers.
