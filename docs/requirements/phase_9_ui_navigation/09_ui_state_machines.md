# Phase 9: UI Crazy-8 Prototyping & Separated Harel Navigation State Machines

> **Standard:** ISO/IEC/IEEE 29148:2018 — User Interface Contracts & Behavioral State Modeling  
> **Architectural Principle:** Strict code-split & route separation between the **Public Viral Hall** (`/`), the **Separated Student Module** (`/student/*`), and the **Separated Teacher Module** (`/teacher/*`).

---

## 1. Harel Navigation State Machines

### 1.1 Separated Student Module & Public Hall State Machine

```mermaid
stateDiagram-v2
    [*] --> PublicExamHall : "Guest / Unauthenticated"
    PublicExamHall --> PublicChallengeView : "Open /share/:shareId"
    PublicChallengeView --> ExamBriefingModal : "Tap Beat This Score"
    PublicExamHall --> ExamBriefingModal : "Select Quick Sprint"
    PublicExamHall --> MpesaCheckoutModal : "Buy Book / Term Pass"

    [*] --> InviteClaimGate : "Open Teacher Invite Link"
    InviteClaimGate --> GuardianConsentOTP : "DOB < 18 yrs (Kenya DPA)"
    GuardianConsentOTP --> StudentDashboard : "Guardian OTP Verified"
    InviteClaimGate --> StudentDashboard : "Age >= 18 & PIN Valid"

    state StudentModule {
        StudentDashboard --> ClassroomExamList : "My Classrooms"
        StudentDashboard --> RemedialQueueView : "Assigned Remedial"
        StudentDashboard --> RevisionLibraryView : "Study Library"
        ClassroomExamList --> CollectiveWindowGate : "8:00 AM Collective Exam"
        CollectiveWindowGate --> ExamRoom : "Inside opens_at..closes_at"
        CollectiveWindowGate --> ClassroomExamList : "403 Window Locked"
        RemedialQueueView --> ExamRoom : "Start Remedial"
        ExamBriefingModal --> ExamRoom : "Start Quick / Normal"

        state ExamRoom {
            [*] --> ActiveSitting
            ActiveSitting --> SubmitConfirmModal : "Tap Submit (Incomplete)"
            SubmitConfirmModal --> ActiveSitting : "Cancel / Resume"
            SubmitConfirmModal --> SubmittingLocked : "Confirm allowIncomplete"
            ActiveSitting --> SubmittingLocked : "All Answered OR Clock 00:00"
            SubmittingLocked --> BundleRecoveryGuard : "Chunk / KaTeX Fault"
            BundleRecoveryGuard --> ActiveSitting : "Restore Local Draft"
        }

        SubmittingLocked --> EmbargoedReceiptView : "schemeStatus == EMBARGOED"
        SubmittingLocked --> UnlockedResultView : "schemeStatus == UNLOCKED"
        EmbargoedReceiptView --> UnlockedResultView : "Manual Release OR scheme_release_at"
        UnlockedResultView --> PublicShareModal : "Toggle Share & Download 1080x1350 PNG"
        UnlockedResultView --> RevisionLibraryView : "Revise Weak Topic Deep-Link"
    }
```

### 1.2 Separated Teacher Module State Machine

```mermaid
stateDiagram-v2
    [*] --> TeacherAuthEntry
    TeacherAuthEntry --> KycPendingGate : "Status == PENDING_VERIFICATION"
    KycPendingGate --> TeacherConsole : "Admin Approves TSC/Institution"

    state TeacherConsole {
        [*] --> ClassRosterManager : "/teacher/classes"
        ClassRosterManager --> BoundInviteModal : "Generate Bound Invite + PIN"
        ClassRosterManager --> RevokeConfirmModal : "Revoke Student Access"
        ClassRosterManager --> PaperStudio : "/teacher/studio"
        PaperStudio --> SchemeDryRunDrawer : "Test My Marking Scheme"
        PaperStudio --> ScheduleExamModal : "Collective 8AM / Normal / Live"

        ScheduleExamModal --> LivePhonesOutGrid : "/teacher/live/:testId (SSE)"
        LivePhonesOutGrid --> SimamaHeatmapView : "End Test / View Analytics"
        ClassRosterManager --> SimamaHeatmapView : "/teacher/analytics/:examId"

        state SimamaHeatmapView {
            [*] --> QuestionFailRanking
            QuestionFailRanking --> SimamaStudentDrawer : "Click Q2 (74% Failed)"
            QuestionFailRanking --> DistractorClusterPanel : "Inspect Canonical Option IDs"
            QuestionFailRanking --> RemedialQuizBuilder : "1-Click Remedial Micro-Quiz"
        }

        SimamaHeatmapView --> EmbargoReleaseBar : "Manual Release Scheme Now"
        SimamaHeatmapView --> MeritExportPanel : "Export CSV / PDF / WhatsApp Cards"
        TeacherConsole --> CreatorPayoutLedger : "/teacher/payouts (M-Pesa B2C)"
    }
```

---

## 2. Crazy-8 Widget I/O Contracts

### Widget 1: `"Kama umefail Number 2, simama!"` Question Failure Heatmap & Distractor View
*Route:* `/teacher/analytics/:examId` (`UC-20`, `UC-21`)

| Component Zone | Inputs (Props / API Data) | Outputs (User Actions / API Calls) | Fail-Safe & Visual Invariants |
| :--- | :--- | :--- | :--- |
| **Heatmap Question Ranker** | `items[]: { questionId, number, topic, failRatePct, partialRatePct, omittedPct, failedCount, totalAttempted }` | Click any question row → opens **Simama Student Drawer** + **Canonical Distractor Breakdown**. | Strictly excludes `remedial` attempts from primary cohort `failRatePct`; sorted descending by `failRatePct`. |
| **Canonical Distractor Cluster Card** | `distractors[]: { canonicalOptionId, optionText, rationale, pickedCount, pickedPct, isCorrect }` | Hover/tap distractor bar to inspect misconception rationale & student count. | Aggregates strictly by `McqOption.id` (ignoring per-student `optionOrder` A/B/C/D shuffles). Dominant wrong option tagged `"Dominant Trap"`. |
| **Simama List Drawer** | `failedStudents[]: { studentId, studentName, admissionNumber, selectedOptionText, awardedMarks }` | Button: **"Copy Callout List"** or **"Assign Remedial to These Students"**. | Enforces teacher ownership (`403` on cross-teacher IDOR); zero visibility of other classrooms. |
| **1-Click Remedial Trigger Bar** | `thresholdPct` (default `40%`), `selectedQuestionIds[]`, `targetStudentIds[]` | `POST /api/teacher/examinations/remedial-from-heatmap` → creates `remedial` paper & assigns queue. | Pre-populates question subset + student union in `< 1s`; confirms assignment count before dispatch. |

---

### Widget 2: Teacher Class Roster, Bound Invite & PIN Manager
*Route:* `/teacher/classes/:classId` (`UC-06`, `UC-07`, `UC-09`)

| Component Zone | Inputs | Outputs | Fail-Safe & Security Invariants |
| :--- | :--- | :--- | :--- |
| **Active Classroom PIN Banner** | `classroomId`, `activePin` (6-digit), `pinExpiresAt`, `seatUsage` (`42 / 60`) | `POST /api/teacher/classes/:id/rotate-pin` | Displays remaining institutional seat quota; blocks invite generation if `seatUsage >= seatLimit`. |
| **Bound Single-Use Invite Generator** | `studentName`, `admissionNumber`, `targetPhoneE164`, `ttlHours` (default 72h) | `POST /api/teacher/classes/:id/invites` → outputs single-use URL + copyable WhatsApp invite snippet. | Token cryptographically bound to `targetPhoneE164` / `admissionNumber`; `max_uses = 1`. |
| **Isolated Student Roster Table** | `members[]: { membershipId, studentName, admissionNo, consentStatus, joinedAt }` | **"Revoke Membership"** button (`POST /api/teacher/classes/:id/members/:mId/revoke`). | `consentStatus = AWAITING_GUARDIAN_CONSENT` shown clearly; Revoke immediately terminates active sessions + writes audit log. |

---

### Widget 3: Exam Room Submit Lock, Anti-Bounce & Cooldown Modal
*Route:* `/student/exam/:sessionId` (`UC-10`, `UC-11`, `UC-13`)

| Component Zone | Inputs | Outputs | Fail-Safe & Behavioral Invariants |
| :--- | :--- | :--- | :--- |
| **Server-Anchored Countdown Pill** | `expiresAt` (UTC ISO), `serverOffsetMs`, `isCollective` | Visual urgency transition (`>=5m` Cream, `<5m` Amber, `<60s` Red pulse); triggers auto-submit at `00:00`. | Uses monotonic timer corrected by server response `Date` header so client clock tampering fails. |
| **Single-Flight Submit Button** | `answeredCount`, `totalQuestions`, `isSubmitting`, `cooldownMs` | First tap sets `isSubmitting = true` lock + attaches `idempotencyKey`; blocks duplicate taps (`pointer-events-none`). | Prevents mobile double-tap race conditions; shows spinner `"Grading & Securing Receipt..."`. |
| **Incomplete-Paper Confirmation Modal** | `unansweredNumbers[]` (e.g., `Q4, Q11`), `ratio` (`answered / total`) | **"Return to Exam"** (default focus) OR **"Confirm Early Submit"** (`allowIncomplete: true`). | If `ratio < 0.50` (and clock > `5s` left), Confirm button is disabled with message: `"Answer at least 50% or wait for clock"`. At `00:00`, modal closes and auto-submits unconditionally. |
| **KaTeX & Chunk ErrorBoundary** | React render fault / `ChunkLoadError` | Preserves `localStorage` draft answers, renders `"Connection / Display Update Needed — Answers Saved"` + 1-tap safe reload. | Zero white-screen crashes; raw LaTeX fallback shown if single expression fails. |

---

### Widget 4: Result Slip vs. Embargoed vs. Unlocked Marking Scheme Views
*Route:* `/student/result/:sessionId` (`UC-03`, `UC-15`, `UC-16`, `UC-17`)

| View State | Visible Output Fields | Redacted / Locked Fields | Available User Actions |
| :--- | :--- | :--- | :--- |
| **State A: `EMBARGOED` (Collective Window Open)** | `paperTitle`, `score / maxScore`, `percentage`, `grade` (or CBC band), `timeTakenSeconds`, `integrity.status`, **`schemeReleaseAt` countdown banner**. | `correctAnswerDisplay`, `explanation`, `wrongOptionRationale`, `markingBreakdown`, `correctOptionId` (`undefined` in API payload). | **"Download Score Receipt"**, **"Refresh Status"** (polls/listens for teacher release). |
| **State B: `UNLOCKED` (Post-Release / Effort-Passed)** | All State A fields + per-question `userAnswerDisplay`, `correctAnswerDisplay`, `markingBreakdown[]` (`awarded: true/false`), `wrongOptionRationale`, KaTeX `explanation`, **subtle student watermark overlay**. | Raw `integrity.events[]` hidden from public share cards; `PublicShareCard` strips PII. | **"Revise This Topic"** (links to `/student/library/:slug`), **"Share 1080×1350 Clean-Run Slip"** (if sharing permitted by exam policy). |
| **State C: `PUBLIC_SHARE_CARD` (`/share/:shareId`)** | `displayName` (or alias), `score`, `percentage`, `grade`, `timeTakenSeconds`, `integrity.status` (`CLEAN_RUN`/`FLAGGED`), dynamic `og:image`. | Zero `answers`, zero `events[]`, zero `phone`/`admissionNumber`, zero `markingBreakdown`. | **"Think you can beat this? Sit This Paper"** → launches `ExamBriefingModal`. |

---

### Widget 5: Teacher Live "Phones Out" SSE Invigilation Grid
*Route:* `/teacher/live/:testId` (`UC-19`)

| Component Zone | Inputs | Outputs | Fail-Safe & Latency Target |
| :--- | :--- | :--- | :--- |
| **Live Lobby Header** | `joinCode` (6-digit), `connectedCount`, `liveState` (`LOBBY`/`RUNNING`/`ENDED`) | **"Start Test for Everyone"**, **"End Now & Auto-Submit All"** | `EventSource` auto-reconnects with exponential backoff + full state snapshot on drop. |
| **Student Status Tile Grid** | `tiles[]: { studentName, currentQIndex, totalQ, integrityStatus, breachCount, submitted }` | Color-coded tiles: **Green** (`CLEAN_RUN`), **Amber Pulse** (`FLAGGED` + breach reason), **Blue** (`DONE` + score). | Updates in `<= 1,000ms` p95 from student telemetry POST. |

---

### Widget 6: M-Pesa STK Push Checkout & Book Storefront Modal
*Route:* `/t/:teacherSlug` & `/hall` (`UC-23`)

| Component Zone | Inputs | Outputs | Fail-Safe & Ledger Invariants |
| :--- | :--- | :--- | :--- |
| **M-Pesa Checkout Sheet** | `bookTitle`, `priceKes`, `defaultPhoneE164`, `authorReferralSlug` | `POST /api/payments/mpesa/stk-push` → enters `AWAITING_PIN` state, polls status every 3s. | Disables duplicate STK clicks for 30s; provides `"Enter M-Pesa Receipt Code"` fallback reconciliation if callback delayed >15s. |

---

### Widget 7: Teacher Paper Studio & "Test My Marking Scheme" Dry-Run Drawer
*Route:* `/teacher/studio` (`UC-18`)

| Component Zone | Inputs | Outputs | Fail-Safe & Authoring Invariants |
| :--- | :--- | :--- | :--- |
| **Question & Diagram Editor** | `type` (`mcq`/`structured`), `prompt` (KaTeX), `diagram` (`DiagramSpec`), `markingPoints[]` | Live side-by-side preview using exact Student `MathContent` + `MathDiagram` components. | Validates against `ExamPaperSchema` before save; creates new `paper_version_id` without mutating active sittings. |
| **Dry-Run Scheme Tester** | `sampleStudentAnswer` text | `POST /api/teacher/dry-run-grade` → returns `awardedMarks` + `markingBreakdown[]`. | Zero session rows created; lets teacher tune `tolerance` and `keywordGroups` interactively. |

---

### Widget 8: Kenya DPA 2019 Minor Consent & Guardian OTP Gate
*Route:* `/invite/:token` (`UC-08`)

| Component Zone | Inputs | Outputs | Fail-Safe & Legal Invariants |
| :--- | :--- | :--- | :--- |
| **Age-Gate & Guardian OTP Card** | `inviteToken`, `studentDob`, `classroomPin`, `guardianPhoneE164` | If age `<18`: triggers guardian SMS/WhatsApp OTP (`POST /api/consent/guardian-otp`) and blocks classroom access until verified. | Stores immutable `consent_proof` (guardian phone hash, OTP timestamp, policy version) before flipping membership `ACTIVE`. |
