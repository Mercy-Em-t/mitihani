# Phase 2: Actor Taxonomy & UML Use Case Modeling

> **Standard:** ISO/IEC/IEEE 29148:2018 — Operational Concepts & Use Case Decomposition  
> **Coverage:** 5 Primary Human Actors, 2 Secondary System Actors, 24 Core Use Cases (`UC-01` – `UC-24`), and Master System Boundary Diagram.

---

## 1. Actor Taxonomy

### 1.1 Primary Human Actors

| Actor ID | Actor Name | Role Definition & Privilege Boundary |
| :--- | :--- | :--- |
| **ACT-01** | `Guest Candidate` | Unauthenticated adult alumni, parent, or prospective learner accessing the Public Exam Hall, Nostalgia Quick Sprints, Public Challenge links (`/share/:shareId`), and free Revision Library previews. Has zero access to private classrooms or paid books. |
| **ACT-02** | `Enrolled Student` | Authenticated learner (phone OTP / credentials, with guardian OTP consent if `<18` under Kenya DPA 2019) holding active **teacher-initiated classroom memberships** and/or **M-Pesa book subscriptions**. Scoped strictly to Student Module routes (`/student/*`, `/hall/*`). |
| **ACT-03** | `Verified Lecturer/Teacher` | KYC-vetted educator (TSC number or institutional verification approved by Platform/Institution Admin) operating exclusively inside the Separated Teacher Module (`/teacher/*`). Owns authored papers/books, classroom cohorts, invite tokens, embargo controls, and `"Simama"` analytics—strictly isolated from other teachers' students. |
| **ACT-04** | `Institution Admin` | School principal, academic dean, or tuition-chain director managing an institutional tenant (`Starter 60`, `Academy 300`, `Enterprise`), approving affiliated teachers, allocating seat quotas, and viewing branch-level audit & benchmark rollups. |
| **ACT-05** | `Platform Admin` | Mtihani Trust & Safety / Operations administrator responsible for lecturer KYC credential approval, copyright takedowns, Daraja B2C payout oversight, and statutory Kenya DPA 2019 erasure audits. |

### 1.2 Secondary / External System Actors

| Actor ID | Actor Name | System Interface & Contract |
| :--- | :--- | :--- |
| **ACT-06** | `M-Pesa Gateway` | Safaricom Daraja API (STK Push initiation, asynchronous C2B/STK webhook callbacks, and B2C creator payout disbursement APIs). |
| **ACT-07** | `AI Rubric Engine` | Optional external LLM examiner (`gemini-2.5-flash` with 8s timeout circuit breaker) invoked for unstructured `MarkingPoint` evaluation, backed deterministically by `RubricGrader`. |

---

## 2. Core Use Case Catalogue (`UC-01` – `UC-24`)

### Cluster 1: Viral Nostalgia & Public Acquisition
| UC ID | Use Case Name | Primary / Secondary Actors | Harvested Feature Links | Core Functional Summary |
| :--- | :--- | :--- | :--- | :--- |
| **UC-01** | Browse Public Exam Hall & Nostalgia Catalog | `Guest Candidate`, `Enrolled Student` | `FH-001`, `FH-007`, `FH-013`, `FH-094` | Filter public KCPE, Classic KCSE, KPSEA, and KJSEA papers by level, subject, and Daily Challenge pin without login. |
| **UC-02** | Sit Unauthenticated Quick Sprint / Nostalgia Challenge | `Guest Candidate` | `FH-001`, `FH-019`, `FH-044` | Launch a 5–12 minute Quick Sprint (`quickQuestionCount`), enforce server `expiresAt` countdown and soft integrity tracking. |
| **UC-03** | Generate & Share Verified Clean-Run Result Slip | `Guest Candidate`, `Enrolled Student` | `FH-002`, `FH-003`, `FH-004`, `FH-014`, `FH-015` | Opt-in public share toggle, alias privacy selection, 1080×1350 PNG Slip export, and dynamic OpenGraph card at `/share/:shareId`. |
| **UC-04** | View Public Challenge Card & Accept Duel | `Guest Candidate` | `FH-005`, `FH-006`, `FH-008`, `FH-011` | Inspect challenger's verified score/time/`CLEAN_RUN` stamp and launch an immediate head-to-head sitting on the same paper. |

### Cluster 2: Lecturer Onboarding & Teacher-Initiated Classrooms
| UC ID | Use Case Name | Primary / Secondary Actors | Harvested Feature Links | Core Functional Summary |
| :--- | :--- | :--- | :--- | :--- |
| **UC-05** | Submit & Review Lecturer Verification Onboarding | `Verified Lecturer/Teacher`, `Platform Admin`, `Institution Admin` | `FH-061`, `FH-078` | Prospective teacher submits TSC/institutional proof; Admin verifies KYC before unlocking classroom creation & marketplace publishing. |
| **UC-06** | Create & Manage Isolated Classroom Cohort | `Verified Lecturer/Teacher`, `Institution Admin` | `FH-021`, `FH-039`, `FH-065` | Teacher creates a level/subject classroom inside their tenant boundary; enforces hard IDOR isolation against other teachers. |
| **UC-07** | Generate Bound Single-Use Student Invite & Classroom PIN | `Verified Lecturer/Teacher` | `FH-062`, `FH-063`, `FH-064` | Teacher binds an invite token to a specific student name/admission/phone with TTL and rotating 6-digit Classroom PIN. |
| **UC-08** | Claim Teacher-Initiated Invite with DPA Minor Consent | `Enrolled Student` | `FH-020`, `FH-062`, `FH-077`, `FH-109` | Student redeems bound invite + PIN; if age `<18`, system gates activation on verifiable parent/guardian phone OTP consent. |
| **UC-09** | Revoke Student Membership & Terminate Active Access | `Verified Lecturer/Teacher`, `Institution Admin` | `FH-066`, `FH-078` | Teacher/Admin removes student from classroom roster, invalidating future access and revoking active classroom tokens with audit log. |

### Cluster 3: Separated Student Module & Examination Sitting
| UC ID | Use Case Name | Primary / Secondary Actors | Harvested Feature Links | Core Functional Summary |
| :--- | :--- | :--- | :--- | :--- |
| **UC-10** | Sit Collective Scheduled Exam (8:00 a.m. Window Lock) | `Enrolled Student`, `AI Rubric Engine` | `FH-044`, `FH-045`, `FH-067`, `FH-079` | Student enters strictly within `[opens_at, closes_at]` window with single-device lock, shuffled options, and synchronized countdown. |
| **UC-11** | Sit Self-Paced / Normal Mode Exam with Effort Gate | `Enrolled Student`, `AI Rubric Engine` | `FH-043`, `FH-049`, `FH-070` | Student completes practice/book exam at own pace with local draft autosave; scheme unlock gated by effort threshold. |
| **UC-12** | Sit Teacher-Assigned Remedial / Make-Up Exam | `Enrolled Student`, `AI Rubric Engine` | `FH-054`, `FH-071` | Absentee or struggling student sits teacher-targeted remedial subset without polluting primary collective cohort rankings. |
| **UC-13** | Stream Exam Integrity Telemetry & Anti-Bounce / 00:00 Auto-Submit | `Enrolled Student`, `Verified Lecturer/Teacher` | `FH-049`, `FH-072`, `FH-073`, `FH-082` | Records `PREVENTED`/`BREACHED` events, blocks accidental double-tap submits, enforces `<50%` guard, and guarantees `00:00` auto-submit. |
| **UC-14** | Browse In-App Revision Library & Topic Remediation | `Guest Candidate`, `Enrolled Student` | `FH-051`, `FH-052`, `FH-053` | Study curated `StudyTopic` cards (key points, exam traps, worked examples, diagrams) linked directly from missed exam topics. |

### Cluster 4: Marking Scheme Embargo & Anti-Harvesting
| UC ID | Use Case Name | Primary / Secondary Actors | Harvested Feature Links | Core Functional Summary |
| :--- | :--- | :--- | :--- | :--- |
| **UC-15** | Enforce Post-Submit Marking Scheme Embargo | `Enrolled Student`, `Verified Lecturer/Teacher` | `FH-068`, `FH-075`, `FH-076`, `FH-081` | During collective window lock, submission returns score, grade, and `EMBARGOED` countdown banner—suppressing correct answers & explanations. |
| **UC-16** | Release Embargoed Marking Scheme (Manual or Scheduled) | `Verified Lecturer/Teacher` | `FH-069`, `FH-078` | Teacher triggers immediate manual release or scheduled `scheme_release_at` timer unlocks full worked marking schemes for the cohort. |
| **UC-17** | Inspect Graded Script, Marking Points & Distractor Rationale | `Enrolled Student`, `Guest Candidate` | `FH-050`, `FH-074`, `FH-080` | View watermarked per-question marking breakdown, canonical explanation, and specific rationale for chosen wrong option once unlocked. |

### Cluster 5: Separated Teacher Module & "Simama" Analytics
| UC ID | Use Case Name | Primary / Secondary Actors | Harvested Feature Links | Core Functional Summary |
| :--- | :--- | :--- | :--- | :--- |
| **UC-18** | Author, Import & Dry-Run Test Examination with KaTeX | `Verified Lecturer/Teacher`, `AI Rubric Engine` | `FH-031`, `FH-032`, `FH-033`, `FH-034`, `FH-038` | Build/import MCQ & structured papers, preview KaTeX & vector diagrams, dry-run `RubricGrader`, and snapshot immutable paper versions. |
| **UC-19** | Monitor Live Classroom "Phones Out" SSE Grid | `Verified Lecturer/Teacher`, `Enrolled Student` | `FH-029`, `FH-030` | Manage 6-digit live lobby, start/end test simultaneously, and watch `<1s` SSE integrity flags (`CLEAN_RUN` vs `FLAGGED`) per student tile. |
| **UC-20** | Inspect "Simama" Question Failure & Distractor Trend Analytics | `Verified Lecturer/Teacher` | `FH-022`, `FH-023`, `FH-024`, `FH-025`, `FH-027`, `FH-028` | Aggregate canonical item fail rates across shuffled options, cluster dominant wrong distractors, list failed students ("Simama List"), and plot topic trends. |
| **UC-21** | Generate 1-Click Remedial Micro-Quiz from Failed Questions | `Verified Lecturer/Teacher` | `FH-026`, `FH-040`, `FH-071` | Auto-assemble a targeted remedial exam from top failed items (`failRatePct >= threshold`) and assign to the affected student subset. |
| **UC-22** | Export Merit List CSV/PDF & Parent WhatsApp Summaries | `Verified Lecturer/Teacher`, `Institution Admin` | `FH-035`, `FH-036`, `FH-042`, `FH-098` | Download KNEC merit lists, identify non-submitters, and generate 1-click Parent WhatsApp report cards. |

### Cluster 6: Commercialization & Institutional Scale
| UC ID | Use Case Name | Primary / Secondary Actors | Harvested Feature Links | Core Functional Summary |
| :--- | :--- | :--- | :--- | :--- |
| **UC-23** | Purchase Digital Revision Book / Term Pass via M-Pesa | `Enrolled Student`, `Guest Candidate`, `M-Pesa Gateway` | `FH-083`, `FH-084`, `FH-088`, `FH-089`, `FH-090`, `FH-101` | Initiate Daraja STK Push, handle idempotent callback webhook, unlock book/pass entitlement, and credit author revenue split. |
| **UC-24** | Manage Institutional Seats, B2C Payouts & Governance | `Institution Admin`, `Platform Admin`, `M-Pesa Gateway` | `FH-086`, `FH-087`, `FH-091`, `FH-092`, `FH-093`, `FH-105` | Provision B2B seat blocks, bulk-onboard school rosters, execute batched Daraja B2C teacher payouts, and enforce copyright/DPA governance. |

---

## 3. Master UML Use Case Diagram (Mermaid)

```mermaid
flowchart LR
    %% Primary Human Actors
    GC["Guest Candidate"]
    ES["Enrolled Student"]
    VT["Verified Lecturer / Teacher"]
    IA["Institution Admin"]
    PA["Platform Admin"]

    %% Secondary System Actors
    MP["M-Pesa Gateway (Daraja)"]
    AI["AI Rubric Engine (Gemini)"]

    subgraph MTIHANI["Mtihani Platform Boundary"]
        subgraph VIRAL["Public Hall & Viral Nostalgia"]
            UC01(["UC-01: Browse Public Exam Hall"])
            UC02(["UC-02: Sit Quick Sprint"])
            UC03(["UC-03: Share Result Slip & OG Card"])
            UC04(["UC-04: Accept Public Challenge"])
        end

        subgraph TRUST["Onboarding, Isolation & Embargo"]
            UC05(["UC-05: Lecturer KYC Verification"])
            UC06(["UC-06: Manage Isolated Classroom"])
            UC07(["UC-07: Bound Invite & Classroom PIN"])
            UC08(["UC-08: Claim Invite + Minor Consent"])
            UC09(["UC-09: Revoke Student Membership"])
            UC15(["UC-15: Enforce Scheme Embargo"])
            UC16(["UC-16: Release Marking Scheme"])
        end

        subgraph STUDENT_MOD["Separated Student Module"]
            UC10(["UC-10: Sit Collective Exam 8AM Lock"])
            UC11(["UC-11: Sit Normal Exam Effort-Gated"])
            UC12(["UC-12: Sit Remedial Make-Up Exam"])
            UC13(["UC-13: Integrity & 00:00 Auto-Submit"])
            UC14(["UC-14: Browse Revision Library"])
            UC17(["UC-17: Inspect Unlocked Script & Rationale"])
        end

        subgraph TEACHER_MOD["Separated Teacher Module & Simama"]
            UC18(["UC-18: Author & Dry-Run Paper"])
            UC19(["UC-19: Live Phones-Out SSE Grid"])
            UC20(["UC-20: Simama Distractor Analytics"])
            UC21(["UC-21: 1-Click Remedial Quiz"])
            UC22(["UC-22: Export Merit & WhatsApp Cards"])
        end

        subgraph COMMERCE["Commercial & Institutional Scale"]
            UC23(["UC-23: M-Pesa STK Book / Pass Checkout"])
            UC24(["UC-24: B2B Seats & B2C Payouts"])
        end
    end

    %% Actor Associations
    GC --> UC01
    GC --> UC02
    GC --> UC03
    GC --> UC04
    GC --> UC14
    GC --> UC23

    ES --> UC01
    ES --> UC03
    ES --> UC08
    ES --> UC10
    ES --> UC11
    ES --> UC12
    ES --> UC13
    ES --> UC14
    ES --> UC15
    ES --> UC17
    ES --> UC23

    VT --> UC05
    VT --> UC06
    VT --> UC07
    VT --> UC09
    VT --> UC16
    VT --> UC18
    VT --> UC19
    VT --> UC20
    VT --> UC21
    VT --> UC22

    IA --> UC05
    IA --> UC06
    IA --> UC09
    IA --> UC22
    IA --> UC24

    PA --> UC05
    PA --> UC24

    %% Include / Extend & System Actor Links
    UC10 -. "<<include>>" .-> UC13
    UC11 -. "<<include>>" .-> UC13
    UC12 -. "<<include>>" .-> UC13
    UC10 -. "<<include>>" .-> UC15
    UC16 -. "<<unlocks>>" .-> UC17
    UC20 -. "<<extends>>" .-> UC21

    UC10 --- AI
    UC11 --- AI
    UC12 --- AI
    UC18 --- AI
    UC23 --- MP
    UC24 --- MP
```
