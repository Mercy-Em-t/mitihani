# Phase 4: Behavioral Workflow Modeling (Activity & DFD Level 1 Suite)

> **Standard:** ISO/IEC/IEEE 29148:2018 — Behavioral & Data-Flow Specification  
> **Scope:** Swimlane Activity Diagrams and Level 1 Data Flow Diagrams (DFD) covering the four mission-critical Mtihani workflows.

---

## 1. Master Workflow Index

| Workflow ID | Diagram Type | Workflow Title | Linked Use Cases |
| :--- | :--- | :--- | :--- |
| **WF-01** | Swimlane Activity | Teacher-Initiated Student Enrollment, Minor Consent & Instant Revocation | `UC-05`, `UC-06`, `UC-07`, `UC-08`, `UC-09` |
| **WF-02** | Swimlane Activity | 8:00 a.m. Collective Exam Embargo & Release vs. Effort-Gated Self-Paced Revision | `UC-10`, `UC-11`, `UC-15`, `UC-16`, `UC-17` |
| **WF-03** | Swimlane Activity | "Kama umefail Number 2, simama!" Distractor Trend Aggregation & 1-Click Remedial Quiz | `UC-12`, `UC-20`, `UC-21` |
| **WF-04** | Swimlane Activity | Anti-Bounce Exam Submission & Unconditional `00:00` Auto-Submit | `UC-10`, `UC-13` |
| **WF-05** | DFD Level 1 | Mtihani Core, Separated Modules, Analytics & M-Pesa Data Flows | `UC-01` – `UC-24` |

---

## 2. WF-01: Teacher-Initiated Student Enrollment & Revocation

```mermaid
flowchart TD
    subgraph T["Verified Lecturer / Teacher (Teacher Module)"]
        T1["Select Isolated Classroom"] --> T2["Enter Student Name, Admission No & Phone"]
        T2 --> T3["Generate Bound Single-Use Invite + 6-Digit PIN"]
        T9["Click Revoke Membership on Roster"] --> T10["Confirm Revocation"]
    end

    subgraph S["API & Auth Isolation Engine"]
        S1{"Teacher KYC Verified & Classroom Owner?"}
        S1 -- "No" --> S1ERR["Return 403 Forbidden + Log IDOR"]
        S1 -- "Yes" --> S2["Mint Single-Use Token (72h TTL) + Bind Target"]
        S3{"Token Valid, Unused & PIN Matches?"}
        S3 -- "No" --> S3ERR["Return 409 / 403 Invalid Invite"]
        S3 -- "Yes" --> S4{"Student Age < 18 (Kenya DPA 2019)?"}
        S4 -- "Yes" --> S5["Set AWAITING_GUARDIAN_CONSENT + Send Guardian OTP"]
        S4 -- "No" --> S6["Activate classroom_memberships Atomically"]
        S7{"Guardian OTP Verified?"}
        S7 -- "Yes" --> S6
        S7 -- "No" --> S7ERR["Keep Pending / Expire After 24h"]
        S8["Mark Token CONSUMED & Unlock Student Classroom View"]
        S11["Flip Membership REVOKED + Invalidate Active Exam Tokens + Audit Log"]
    end

    subgraph ST["Enrolled Student / Guardian (Student Module)"]
        ST1["Open Bound Invite Link"] --> ST2["Enter 6-Digit Classroom PIN & DOB"]
        ST3["Guardian Enters SMS/WhatsApp OTP & Accepts DPA Notice"]
        ST4["Access Assigned Classroom Papers Only"]
        ST5["Receive 403 Access Revoked Immediately"]
    end

    T3 --> S1
    S2 --> ST1
    ST2 --> S3
    S5 --> ST3
    ST3 --> S7
    S6 --> S8 --> ST4
    T10 --> S11 --> ST5
```

---

## 3. WF-02: 8:00 a.m. Collective Exam Embargo & Release vs. Effort-Gated Self-Paced Revision

```mermaid
flowchart TD
    subgraph STU["Enrolled Student (Student Module)"]
        A1["Select Assigned Exam"] --> A2["Submit Exam Answers"]
        A5["View Score-Only Receipt + Embargo Countdown"]
        A6["View Full Watermarked Marking Scheme & Rationale"]
        A7["Blocked: Attempt >=50% + Min Dwell Required"]
    end

    subgraph ENG["Assessment & Embargo Policy Engine"]
        B1{"Sitting Mode?"}
        B1 -- "COLLECTIVE (e.g. 08:00-09:00)" --> B2{"Current Time in opens_at..closes_at?"}
        B2 -- "No" --> B2ERR["Reject 403 Window Locked"]
        B2 -- "Yes" --> B3["Grade Answers Server-Side (DB Persist)"]
        B3 --> B4{"scheme_released == true OR now >= scheme_release_at?"}
        B4 -- "No (EMBARGOED)" --> B5["Strip correctAnswerDisplay, explanation, markingBreakdown"]
        B4 -- "Yes (UNLOCKED)" --> B6["Return Watermarked Breakdown + Wrong-Option Rationale"]

        B1 -- "NORMAL (Self-Paced)" --> B7{"Answered >= 50% AND Dwell >= Threshold?"}
        B7 -- "No" --> A7
        B7 -- "Yes" --> B3N["Grade & Unlock Marking Scheme Immediately"]
        B3N --> B6
    end

    subgraph TCH["Verified Lecturer (Teacher Module)"]
        C1["Monitor Collective Submissions & Simama Heatmap"]
        C2["Click Manual 'Release Marking Scheme Now' or Wait for Timer"]
        C3["Audit Log Records Release Event & Unlocks Cohort"]
    end

    A1 --> B1
    A2 --> B3
    B5 --> A5
    C1 --> C2 --> C3 --> B4
    B6 --> A6
```

---

## 4. WF-03: "Kama umefail Number 2, simama!" Distractor Trend Aggregation & 1-Click Remedial Generation

```mermaid
flowchart TD
    subgraph IN["Graded Session Store (PostgreSQL)"]
        D1["Submitted Sessions: questionIds, optionOrder, answers, gradedQuestions"]
    end

    subgraph ANA["Simama Analytics & Canonical Clustering Service"]
        E1["Verify Teacher Ownership of Classroom & Exam"]
        E2["Iterate Each Question Q1..Qn Across Cohort Submissions"]
        E3{"Question Type?"}
        E3 -- "MCQ" --> E4["Map Student Choice Back to Canonical optionId (Ignore optionOrder Shuffle)"]
        E4 --> E5["Compute Canonical Option Frequency & Dominant Wrong Distractor %"]
        E3 -- "Structured" --> E6["Aggregate Per-MarkingPoint Pass/Fail Rates (M1/A1)"]
        E5 --> E7["Compute failRatePct, partialRatePct, omittedPct & Failed Student IDs"]
        E6 --> E7
        E7 --> E8["Rank Questions Descending by failRatePct + Update Cross-Exam Topic Trends"]
        E9["Select Questions with failRatePct >= Threshold (e.g. 40%)"]
        E10["Create New 'remedial' Paper + Pre-Target Union of Failed Students"]
    end

    subgraph TUI["Teacher Module UI (/teacher/analytics)"]
        F1["Render Simama Heatmap: 'Q2 Failed by 74% — 61% Picked Opt C'"]
        F2["Open 'Simama List' Drawer (Students Who Failed Q2)"]
        F3["Click '1-Click Generate Remedial Micro-Quiz'"]
        F4["Review & Assign Remedial Quiz to Student Queue"]
    end

    D1 --> E1 --> E2 --> E3
    E8 --> F1
    F1 --> F2
    F1 --> F3 --> E9 --> E10 --> F4
```

---

## 5. WF-04: Anti-Bounce Exam Submission & `00:00` Auto-Submit

```mermaid
flowchart TD
    subgraph UI["Student Exam Room Client"]
        U1["Student Clicks 'Submit Exam' OR Timer Reaches 00:00"]
        U2{"Trigger Source?"}
        U2 -- "Manual Click" --> U3{"Client Flight Lock Active?"}
        U3 -- "Yes (Double-Tap)" --> U3IGN["Ignore Duplicate Click"]
        U3 -- "No" --> U4["Set Lock + Attach Idempotency Key"]
        U2 -- "Clock 00:00" --> U5["Bypass Confirmation + Force Auto-Submit"]
        U6["Show Modal: 'Q4, Q11 Unanswered — Confirm?'"]
        U7["Show Locked Result Receipt / Embargo View"]
    end

    subgraph SRV["SessionService.submitSession()"]
        S1["Validate ownerToken (constantTimeEquals)"]
        S2{"Already Submitted (session.submittedAt != null)?"}
        S2 -- "Yes" --> S2RET["Return Cached ExamResult (Idempotent)"]
        S2 -- "No" --> S3{"now >= expiresAt - 5000ms (Timed Out)?"}
        S3 -- "Yes" --> S6["Grade All Recorded Answers Unconditionally"]
        S3 -- "No" --> S4{"Answered Ratio >= 50%?"}
        S4 -- "No" --> S4ERR["Reject 400: Complete >= 50% or Wait for Clock"]
        S4 -- "Yes" --> S5{"All Answered OR allowIncomplete == true?"}
        S5 -- "No" --> S5CONF["Return 400 with Unanswered List"]
        S5 -- "Yes" --> S6
        S6 --> S7["Run GradingEngine + IntegrityEvaluator + Embargo Filter"]
        S7 --> S8["Atomic DB Save (submitted_at, answers, result)"]
    end

    U1 --> U2
    U4 --> S1
    U5 --> S1
    S1 --> S2
    S5CONF --> U6 -->|"User Confirms allowIncomplete=true"| S1
    S2RET --> U7
    S8 --> U7
```

---

## 6. WF-05: DFD Level 1 — Mtihani Platform Architecture & Module Boundaries

```mermaid
flowchart LR
    %% External Entities
    EXT_G["Guest Candidate"]
    EXT_S["Enrolled Student / Guardian"]
    EXT_T["Verified Lecturer"]
    EXT_A["Institution / Platform Admin"]
    EXT_MP["Safaricom Daraja M-Pesa"]
    EXT_AI["Gemini AI Rubric Engine"]

    %% Processes
    P1(("1.0 Public Hall & Viral Share"))
    P2(("2.0 Auth, KYC & Classroom Isolation"))
    P3(("3.0 Core Exam Engine & Embargo"))
    P4(("4.0 Simama Analytics & Studio"))
    P5(("5.0 M-Pesa Commerce & Payouts"))

    %% Data Stores
    DS1[("D1: Users, KYC & Consent Log")]
    DS2[("D2: Classrooms, Invites & Memberships")]
    DS3[("D3: Books, Papers & Study Topics")]
    DS4[("D4: Sessions, Answers & Integrity Events")]
    DS5[("D5: M-Pesa Ledger & Subscriptions")]

    EXT_G <-->|"Browse / Quick Sprint / Share PNG"| P1
    P1 <-->|"Public Papers & Share Cards"| DS3
    P1 <-->|"Guest Sessions"| DS4

    EXT_T -->|"KYC Docs, Classroom & Invites"| P2
    EXT_A <-->|"Approve KYC, Seats & DPA Erasure"| P2
    EXT_S <-->|"Invite PIN, Phone OTP & Guardian Consent"| P2
    P2 <--> DS1
    P2 <--> DS2

    EXT_S <-->|"Start Exam, Telemetry, Answers & Scheme"| P3
    P3 <-->|"Membership & Embargo Check"| DS2
    P3 <-->|"Sanitized Questions & Schemes"| DS3
    P3 <-->|"Session State & Graded Results"| DS4
    P3 <-->|"Structured Rubric Eval (8s Timeout)"| EXT_AI

    EXT_T <-->|"Author Papers, SSE Live Grid & Simama"| P4
    P4 <-->|"Versioned Papers & Remedial Quizzes"| DS3
    P4 <-->|"Cohort Scripts & Distractor Agg"| DS4
    P4 -->|"Check Teacher Ownership"| DS2

    EXT_S -->|"STK Push Purchase"| P5
    EXT_T -->|"B2C Payout Settlement"| P5
    P5 <-->|"STK Push / Callback / B2C"| EXT_MP
    P5 <-->|"Transactions, Rev-Share & Subs"| DS5
```
