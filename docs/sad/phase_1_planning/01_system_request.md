# Phase 1: System Request (`01_system_request.md`)

> **Methodology:** Dennis, Wixom, & Roth — *Systems Analysis and Design (5th Edition)*, Chapter 1: The Systems Analyst and Information Systems Development (pp. 12–16)  
> **Document ID:** `MTI-SAD-P1-REQ-001`  
> **Project Name:** **Mtihani v2+ Platform** (Enterprise Multi-Tenant Assessment, Anti-Harvesting & Misconception Analytics System)  
> **Target Repository:** `mtihani-platform/` (Read-only prototype baseline preserved untouched at `../mtihani`)

---

## 1. Project Sponsor & Steering Ownership

| Role | Stakeholder | Responsibility |
| :--- | :--- | :--- |
| **Project Sponsor** | **Mtihani Founding Product & Commercial Leadership** (Tryphen Emurugat Labs / Mtihani Venture) | Approves scope, KES 1,800,000 Year-0 engineering budget, Gate 1–4 sign-offs, and B2B pilot school/tuition-center contracts. |
| **Academic & Institutional Advisory Stakeholders** | Partner Kenyan Secondary Schools, National Tuition Centers, and Verified KNEC/CBC Subject Matter Lecturers | Validate pedagogical workflows (`"Kama umefail Number 2, simama!"`), 8:00 a.m. collective mock window governance, and Digital Jesma book licensing. |
| **Technical & QA Architecture Lead** | Principal Systems Architect & Independent QA Architect | Enforces strict 3-module separation (`core-engine`, `teacher-module`, `student-module`), 3NF data integrity, and the 64-contract QA Test Pyramid (`MTI-QA-PLAN-001`). |

---

## 2. Business Need

Kenyan primary, junior, and secondary exam preparation (**KCPE, KCSE, KPSEA Grade 6, KJSEA Grade 9**) suffers from four acute structural problems that neither legacy newsprint pamphlets (*Jesma*, *KCSE Made Familiar*, *Golden Tips*) nor the unisolated `../mtihani` v1 prototype solve cleanly:

1. **The "Digital Jesma" Commercialization & IP Protection Gap:** Tuition centers and star teachers distribute printed revision booklets and Friday mock sheets at high photocopying cost, yet digital PDFs or open assessment links are leaked on WhatsApp within minutes. In `../mtihani` v1, `SessionService.submitSession()` returns full `correctAnswerDisplay`, `explanation`, `wrongOptionRationale`, and `markingBreakdown` immediately on submission—enabling a first finisher at 08:02 a.m. to harvest and leak an entire 8:00 a.m. collective exam before classmates finish.
2. **Absence of Teacher-Initiated Classrooms & Roster Protection:** Kenyan tuition chains fiercely guard their enrolled student cohorts against rival-tutor poaching. The v1 prototype exposes flat `GET /api/papers` and unauthenticated `POST /api/papers/import` endpoints with no `institutions`, `classrooms`, `class_enrollments`, or lecturer KYC verification (`PENDING_VERIFICATION -> VERIFIED`).
3. **Zero Item-Level Misconception & Distractor Analytics (`"Kama umefail Number 2, simama!"`):** When a teacher debriefs a mock exam, aggregate cohort scores (`meanScore`, `passRate`) do not answer *which specific question* broke the class or *which wrong MCQ distractor* misled 60%+ of candidates across per-student shuffled `optionOrder` permutations—nor can the teacher click once to assign a targeted remedial micro-quiz to the failing subset.
4. **Missing M-Pesa Monetization & Kenya DPA 2019 Minor Governance:** Without Safaricom Daraja STK Push / B2C teacher payouts and verifiable parent/guardian OTP consent for learners under age 18, acquiring school networks and national EdTech buyers cannot legally or commercially procure the platform.

### Two-Stage Product Thesis
- **Stage 1 — Viral Adult Nostalgia Wedge (Zero-CAC):** Open Public Exam Hall (`/`, `/hall/*`) offering unauthenticated 5–12 minute Quick Sprints (*"Could you still pass KCPE/KCSE today?"*) and 1080×1350 `CLEAN_RUN` Result Slips (`/share/:shareId` with dynamic OpenGraph cards).
- **Stage 2 — B2B2C Core Engine:** Verified teachers and institutional branches operating isolated classrooms, collective 8:00 a.m. embargoed windows, live `"Phones Out"` SSE invigilation, `"Simama"` distractor clustering, and M-Pesa-powered Digital Revision Books (`75%–80%` author revenue share) and B2B term seat blocks (`Starter 60`, `Academy 300`, `Enterprise`).

---

## 3. Business Requirements (`BR-01` – `BR-10`)

| Business Req ID | Business Requirement Statement | Linked Stage 1 SRS / Use Case Baseline | Measurable Target KPI |
| :--- | :--- | :--- | :--- |
| **BR-01** | **Strict 3-Module Architectural Separation:** Isolate `core-engine`, `teacher-module`, and `student-module` behind explicit public DTO/service contracts so zero student bundle contains teacher analytics/payout code and zero cross-module DB snooping occurs. | `MTI-SRS §2.1`, `NFR-13`, `NFR-14` | `0` forbidden cross-module imports; `<= 250 KB` gzipped Student Hall/Exam Room 3G initial payload. |
| **BR-02** | **Lecturer KYC & Institutional Multi-Tenancy:** Gate classroom creation, invite issuance, and exam publishing behind `VERIFIED` lecturer status (TSC/institution proof) within isolated institutional tenants. | `UC-05`, `REQ-F04`, `UC-24` | `0` unverified lecturers able to publish live exams or issue invites (`100%` HTTP `403` enforcement). |
| **BR-03** | **Teacher-Initiated Classroom Isolation & Bound Invites:** Replace open self-enrollment with teacher-issued, single-use bound invite tokens (`admissionNo`/`email`/`phone`) + rotating 6-digit Classroom PINs and instant revocation. | `UC-06`–`UC-09`, `REQ-F05`, `REQ-F06`, `REQ-F08` | `0%` cross-teacher IDOR leakage; `100%` immediate `403` post-revocation. |
| **BR-04** | **Anti-Harvesting Collective Window Embargo & Effort Gates:** Suppress answer keys, explanations, and marking breakdowns during active 8:00 a.m. windows (`EMBARGOED`) until manual teacher release or `scheme_release_at`, and enforce `>= 70%` answered AND `>= 20%` duration effort gates (plus `00:00` full-duration exemption) on self-paced practice. | `UC-10`, `UC-11`, `UC-15`–`UC-17`, `REQ-F12`–`REQ-F14` | `0` pre-release answer-key bytes transmitted; `<= 30 req/min` anti-scrape ceiling. |
| **BR-05** | **Preservation of Proven Assessment & UX Invariants:** Retain KNEC 12-point grading (`A`–`E`), deterministic `RubricGrader` + 8s `AiAssistedGrader` fallback, Soft Honor Guard (`PREVENTED` vs `BREACHED`, 15s overtime grace), KaTeX + SVG `MathDiagram`, `50%` early-submit lock, `00:00` auto-submit cooldown bypass, and Answer Sheet pill states. | `UC-01`–`UC-04`, `UC-13`, `REQ-F10`, `REQ-F11` | `100%` pass rate across all `QA-UNIT-01..09` and `QA-COMP-07..11` regression contracts. |
| **BR-06** | **`"Kama umefail Number 2, simama!"` Misconception Analytics & 1-Click Remedial:** Aggregate item failure rates and canonical `mcq_option.id` distractor clusters invariant to per-student option shuffling, track multi-exam topic mastery deltas, and generate `< 60%` remedial micro-quizzes in 1 click. | `UC-12`, `UC-20`, `UC-21`, `REQ-F17` | `<= 800ms` (`p95`) Simama aggregation for `500 × 40` scripts; remedial sittings segregated from primary merit ranks. |
| **BR-07** | **Live `"Phones Out"` SSE Classroom Invigilation & Parent Exports:** Stream `< 1s` integrity/progress updates via Server-Sent Events and export RFC-4180 formula-safe Merit CSVs and Parent WhatsApp summary cards. | `UC-19`, `UC-22`, `REQ-F16`, `REQ-F18` | `<= 1,000ms` (`p95`) SSE push latency for `300` concurrent classroom candidates. |
| **BR-08** | **8:00 a.m. Thundering-Herd Concurrency & `00:00` Submit Reliability:** Sustain synchronous morning mock start and submit bursts via connection pooling and atomic transactions without lost student scripts. | `NFR-05`, `NFR-09`, `QA-PERF-01` | `p95 <= 400ms` (`500` concurrent start storm) / `<= 500ms` (`5,000` burst); `99.99%` auto-submit persistence. |
| **BR-09** | **M-Pesa Daraja Commerce & Author Revenue Ledger:** Support STK Push checkouts for Digital Revision Books/Term Passes, idempotent webhook processing, `75%/80%` author revenue splits, and pessimistic-locked weekly B2C payouts (`>= KES 500`). | `UC-23`, `UC-24`, `REQ-F19`, `REQ-F20` | `0` double-credited entitlements or negative author balances (`QA-INT-12`, `QA-SEC-12`). |
| **BR-10** | **Kenya Data Protection Act (DPA) 2019 Compliance:** Gate learners `< 18` behind verifiable guardian phone OTP consent (`AWAITING_GUARDIAN_CONSENT`), maintain append-only audit logs, and fulfill Art. 40 erasure requests via cryptographic PII tombstones. | `UC-08`, `REQ-F07`, `REQ-F21`, `NFR-15`, `NFR-16` | `100%` `< 18` private-class activation gated on guardian OTP; `<= 72h` erasure SLA (`<= 60s` automated scrub). |

---

## 4. Business Value (Tangible & Intangible)

### 4.1 Tangible Value (3-Year Horizon, Kenyan KES)
- **Digital Revision Book & Term Pass Revenue:** Term passes (`KES 150–499`) and Digital Jesma-style revision books sold via M-Pesa STK Push (platform retains `20%–25%` net platform fee after `75%–80%` verified author share).
- **B2B Institutional Seat Licensing:** Tiered school and tuition-chain annual/term packages (`Starter 60`, `Academy 300`, `Enterprise` multi-branch).
- **Photocopying & Script-Marking Elimination:** Schools running weekly 40-question Friday mocks for 300 students save ~`KES 35–60` per student/week in paper, toner, and manual invigilation/marking labor (`~KES 360,000+` per term per academy), creating strong willingness-to-pay for B2B licenses.
- **Zero-Cost Deterministic Marking Margin:** `RubricGrader` + `McqGrader` evaluate the majority of KCPE/KCSE/CBC items at `KES 0` marginal LLM cost, reserving `gemini-2.5-flash` (with 8s timeout fallback) strictly for unstructured prose.

### 4.2 Intangible Value
- **Tuition-Center Trust & Anti-Poaching Credibility:** Teacher-initiated bound invites and strict IDOR isolation convert skeptical star tutors into platform advocates.
- **Pedagogical Precision:** Replacing vague "class average was 54%" feedback with *"68% picked Option C because they forgot km/h to m/s conversion"* establishes clear differentiation over Google Forms, Kahoot, and static PDF repositories.
- **Acquisition & Regulatory Readiness:** Full Kenya DPA 2019 minor consent, append-only auditability, and 3NF relational integrity remove due-diligence blockers for institutional EdTech acquirers.
- **Zero-CAC Viral Brand Equity:** Verified `CLEAN_RUN` 1080×1350 Result Slips shared across Kenyan WhatsApp Status and X timelines drive organic student and alumni acquisition.

---

## 5. Special Issues & Constraints

1. **Read-Only Prototype Constraint:** All engineering under `mtihani-platform` MUST leave `../mtihani` completely unmodified. Verified prototype logic may be cleanly re-implemented/extracted into `modules/core-engine`, never runtime-imported from `../mtihani`.
2. **Low-End Android & 3G Network Reality:** Target student devices include budget Kenyan Android phones (`360×800` viewport, Chrome Android `>= 110`) on congested 3G connections; initial exam bundle must stay `<= 250 KB` gzipped with offline `localStorage` draft recovery and local bundled KaTeX assets (no brittle external CDN).
3. **8:00 a.m. Synchronous Concurrency:** Kenyan school/tuition timetables trigger simultaneous logins at 08:00:00 EAT and simultaneous `00:00` timeouts at 09:00:00 EAT, requiring PgBouncer/pooled Postgres and non-blocking submission idempotency.
4. **External Dependency Volatility:** Gemini AI API outages/rate-limits must degrade deterministically to `RubricGrader` within `8,000ms`; Safaricom Daraja webhook delays/duplicates must reconcile idempotently via `checkout_request_id` uniqueness and STK Query fallback.
5. **Dual-Stack Governance Gate (`Gate 3`):** Before Phase 4 construction begins, Steering Committee must sign off on the Phase 3 runtime decision (**TypeScript/Node Monorepo** vs. **Java 21 Spring Boot**), while preserving identical `QA-*` contract parity and PostgreSQL 16 (production) + SQLite (local/CI parity) schema semantics.
