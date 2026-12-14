# Phase 7: Quantitative Project Risk Analysis (`RSK-01` – `RSK-32`)

> **Standard:** ISO 31000 & ISO/IEC/IEEE 29148:2018  
> **Verification Command:** `python C:\Users\user\.gemini\config\skills\requirements-engineering-protocol\scripts\risk_matrix_calc.py --file phase_7_risks/risk_register.json` (Exit Code: `0`)  
> **Formulas:**
> $$RC = P \times I, \qquad LOO = RC \times W$$

---

## 1. Risk Criticality Summary (Verified Script Output)

- **Total Risks Assessed**: **32**
- **Critical Risks ($RC \ge 3.0$ or $LOO \ge 6.0$)**: **1** (Immediate engineering safeguards required)
- **High Risks ($2.0 \le RC < 3.0$)**: **8** (Active mitigation & monitoring)
- **Moderate Risks ($1.0 \le RC < 2.0$)**: **21**
- **Low Risks ($RC < 1.0$)**: **2**

> **High-LOO Governance Note:** Note that `RSK-02` (*Cross-Teacher Student Roster or Script Leakage via IDOR*, $P=0.35, I=5.0 \implies RC=1.75$) carries maximum strategic weight ($W=2.5 \implies LOO=4.38$) and is treated alongside Critical/High security gates in CI.

---

## 2. Full Quantitative Risk Register (Ranked Descending by $RC$, Verified)

| Risk ID | Category | Risk Description | Prob ($P$) | Impact ($I$) | Crit ($RC$) | Weight ($W$) | $LOO$ | Tier | Affected UCs | Mitigation Strategy |
|:---|:---|:---|:---:|:---:|:---:|:---:|:---:|:---|:---|:---|
| **RSK-01** | Security / Anti-Harvesting | First-Finisher Marking Scheme Leakage During Collective 8:00 AM Window | 0.7 | 5.0 | **3.5** | 2.0 | 7.0 | **CRITICAL** | `UC-10, UC-15, UC-16` | Enforce server-side EMBARGOED state returning score-only receipt until teacher release or scheme_release_at passes. |
| **RSK-04** | Infrastructure / Concurrency | 8:00 AM Collective Exam Thundering-Herd DB Connection Pool Exhaustion | 0.55 | 5.0 | **2.75** | 2.0 | 5.5 | **HIGH** | `UC-10, UC-13, UC-19` | Deploy PgBouncer transaction pooling, Redis caching for sanitized papers, and k6 5,000-VU 8:00 AM start-burst load tests. |
| **RSK-05** | Financial / Payment | Safaricom Daraja M-Pesa STK Callback Delay, Outage, or Duplicate Delivery | 0.5 | 4.5 | **2.25** | 2.0 | 4.5 | **HIGH** | `UC-23, UC-24` | Idempotent checkout_request_id ledger constraint, STK Query polling fallback after 15s, and callback IP/signature verification. |
| **RSK-12** | Access Control | Forwarded Classroom Invite Link Allows Unauthorized Outsiders to Join Class | 0.6 | 3.5 | **2.1** | 1.5 | 3.15 | **HIGH** | `UC-07, UC-08` | Bind single-use invite tokens to target phone/admission number + 72h TTL + rotating 6-digit Classroom PIN. |
| **RSK-03** | Trust / Identity | Unverified Lecturer Impersonation or Fraudulent Exam Publishing | 0.45 | 4.5 | **2.02** | 2.0 | 4.05 | **HIGH** | `UC-05, UC-18, UC-23` | Gate live classrooms and marketplace publishing behind Platform/Institution Admin KYC approval (TSC number or appointment letter). |
| **RSK-06** | Reliability / Frontend | Stale Cached SPA Bundle Breaks KaTeX or Dynamic Chunks Mid-Exam | 0.45 | 4.5 | **2.02** | 1.8 | 3.65 | **HIGH** | `UC-10, UC-11, UC-18` | Serve index.html with Cache-Control: no-store, wrap KaTeX/routes in Fail-Closed ErrorBoundary, and preserve answers in localStorage before reload. |
| **RSK-07** | Legal / Compliance | Kenya DPA 2019 Violation from Unconsented Under-18 Minor Data Processing | 0.4 | 5.0 | **2.0** | 2.2 | 4.4 | **HIGH** | `UC-08, UC-24` | Mandatory DOB age-gate on invite claim blocking classroom activation until verifiable guardian phone OTP consent is logged. |
| **RSK-08** | Reliability / Assessment | 00:00 Timeout Auto-Submit Blocked by Incomplete-Paper Guard or Network Drop | 0.4 | 5.0 | **2.0** | 2.0 | 4.0 | **HIGH** | `UC-10, UC-13` | Bypass <50% guard when now >= expiresAt - 5000ms, autosave drafts locally, and run server-side expiry sweep job. |
| **RSK-09** | Analytics / Pedagogy | Shuffled MCQ Option Order Corrupts Simama Distractor Clustering | 0.5 | 4.0 | **2.0** | 1.5 | 3.0 | **HIGH** | `UC-20, UC-21` | Aggregate exclusively on canonical McqOption.id stored in userAnswer rather than display slot letters A/B/C/D. |
| **RSK-14** | Usability / Assessment | Accidental Mobile Double-Tap Submits Blank or Half-Finished Exam | 0.55 | 3.5 | **1.93** | 1.2 | 2.31 | **MODERATE** | `UC-13` | Single-flight client submit lock, idempotent server result cache, and explicit unanswered-question confirmation modal. |
| **RSK-10** | Security / Anti-Harvesting | Automated Bot Scraping of Paid Revision Books & Worked Marking Schemes | 0.45 | 4.0 | **1.8** | 1.8 | 3.24 | **MODERATE** | `UC-11, UC-17, UC-23` | User-scoped sliding rate limits (<=30 scheme views/min), per-student scheme watermarks, and effort-gated self-paced unlock. |
| **RSK-16** | Legal / IP | Teacher Uploads Copyrighted Third-Party Publisher Book (e.g. Jesma/KNEC Scan) | 0.4 | 4.5 | **1.8** | 1.6 | 2.88 | **MODERATE** | `UC-18, UC-24` | Mandatory originality attestation on publish, takedown SLA workflow for Platform Admin, and author payout escrow hold. |
| **RSK-13** | AI / Economics | Gemini AI API Latency Spike or Token Cost Overrun on Structured Grading | 0.45 | 4.0 | **1.8** | 1.5 | 2.7 | **MODERATE** | `UC-10, UC-11, UC-18` | Hard 8,000ms AbortController timeout, per-tenant daily AI cap, and deterministic RubricGrader fallback. |
| **RSK-15** | Security / Integrity | Simultaneous Multi-Device Login Sharing During Collective Exam Window | 0.45 | 4.0 | **1.8** | 1.5 | 2.7 | **MODERATE** | `UC-10, UC-13` | Single-active-device session binding per scheduled_test_id that blocks concurrent login or flags prior session. |
| **RSK-02** | Security / Isolation | Cross-Teacher Student Roster or Script Leakage via IDOR | 0.35 | 5.0 | **1.75** | 2.5 | 4.38 | **MODERATE** | `UC-06, UC-09, UC-20, UC-22` | Enforce PostgreSQL RLS + mandatory service-layer teacherId/classroomId ownership predicates and automated negative IDOR CI tests. |
| **RSK-18** | Integrity / Data Consistency | Mid-Exam Teacher Question Edit Corrupts In-Flight Student Grading | 0.35 | 4.5 | **1.57** | 1.5 | 2.36 | **MODERATE** | `UC-10, UC-18` | Snapshot immutable paper_version_id onto every ExamSession at start time. |
| **RSK-19** | Infrastructure / Real-Time | SSE Connection Dropouts Degrade Live Phones-Out Classroom Invigilation | 0.5 | 3.0 | **1.5** | 1.2 | 1.8 | **MODERATE** | `UC-19` | Automatic EventSource exponential backoff reconnect + snapshot state hydration on reconnect. |
| **RSK-25** | Network / Mobile | 3G Rural Latency Causes Viral Guest Challenge Abandonment (>2.5s Load) | 0.5 | 3.0 | **1.5** | 1.2 | 1.8 | **MODERATE** | `UC-01, UC-02, UC-04` | Enforce <=250 KB gzipped critical bundle budget, inline critical CSS, and lazy-load secondary teacher/canvas modules. |
| **RSK-20** | Analytics / Integrity | Remedial Make-Up Scores Contaminate Primary Collective Class Merit Ranks | 0.4 | 3.5 | **1.4** | 1.4 | 1.96 | **MODERATE** | `UC-12, UC-20, UC-22` | Segregate attempt_kind (collective vs normal vs remedial) in all cohort queries and Simama primary aggregations. |
| **RSK-23** | Commercial / B2B | Tuition Center Exceeds Purchased Seat Cap via Unbounded Invites | 0.4 | 3.5 | **1.4** | 1.3 | 1.82 | **MODERATE** | `UC-07, UC-24` | Atomic seat_count check inside PostgreSQL transaction before issuing or activating classroom memberships. |
| **RSK-30** | Product / Viral Loop | Low Share-to-Click Conversion on /share/:shareId Without Dynamic OG Images | 0.55 | 2.5 | **1.38** | 1.1 | 1.51 | **MODERATE** | `UC-03, UC-04` | Server-side OG meta injection + 1200x630 satori/resvg PNG card generation before SPA fallback. |
| **RSK-11** | Financial / Payouts | Concurrent M-Pesa B2C Payout Race Condition Over-Disbursing Teacher Balance | 0.25 | 5.0 | **1.25** | 2.5 | 3.12 | **MODERATE** | `UC-24` | Wrap payout sweeps in PostgreSQL SELECT FOR UPDATE pessimistic locks transitioning balance to PAYOUT_IN_FLIGHT. |
| **RSK-29** | Infrastructure / Messaging | SMS/WhatsApp OTP Delivery Failure Blocks Minor Consent or Student Login | 0.35 | 3.5 | **1.22** | 1.3 | 1.59 | **MODERATE** | `UC-08` | Dual-channel OTP routing (WhatsApp Cloud API + Africa's Talking SMS automatic failover). |
| **RSK-32** | Security / Timing | Client Clock Manipulation Attempts to Extend Exam Timer Past 00:00 | 0.35 | 3.5 | **1.22** | 1.2 | 1.47 | **MODERATE** | `UC-10, UC-13` | All expiresAt validation and overtimeSeconds calculation computed strictly from server UTC clock. |
| **RSK-17** | Architecture / Coupling | Teacher Analytics or Authoring Code Leaks Into Student Bundle or Routes | 0.3 | 4.0 | **1.2** | 1.5 | 1.8 | **MODERATE** | `UC-06, UC-18, UC-20` | Enforce ESLint/dependency-cruiser boundary guards and separate Vite code-split chunks for /teacher/* and /student/*. |
| **RSK-26** | Access Control / Lifecycle | Revoked Student Retains Cached JWT Access to Classroom Exams | 0.3 | 4.0 | **1.2** | 1.5 | 1.8 | **MODERATE** | `UC-09, UC-10` | Check live classroom_memberships.status == ACTIVE on every exam start/telemetry/scheme endpoint (cached in Redis with instant invalidation). |
| **RSK-21** | Security / Privacy | Public /share/:shareId Card Leaks Private Student Integrity Events or Phone PII | 0.25 | 4.5 | **1.12** | 1.6 | 1.8 | **MODERATE** | `UC-03, UC-04` | Explicit PublicShareCard DTO projection omitting events[], phone, admissionNumber, and honoring displayName alias. |
| **RSK-22** | Security / Export | CSV Formula Injection via Malicious Student Name in Merit List Export | 0.3 | 3.5 | **1.05** | 1.3 | 1.37 | **MODERATE** | `UC-22` | Prefix leading =, +, -, @ characters with single-quote escape alongside RFC-4180 quoting in exportResultsCsv. |
| **RSK-24** | Security / Forgery | Photoshopped Fake Mtihani Clean-Run Result Slip Circulated on Social Media | 0.35 | 3.0 | **1.05** | 1.2 | 1.26 | **MODERATE** | `UC-03, UC-04` | Embed scannable QR code + cryptographic verification code resolving live against GET /api/share/:shareId. |
| **RSK-27** | Pedagogy / Grading | Structured Numeric Grader Rejects Valid Kenyan Mixed-Fraction or Unit Notation | 0.35 | 3.0 | **1.05** | 1.2 | 1.26 | **MODERATE** | `UC-11, UC-18` | Expand RubricGrader.extractNumericValues test suite + mandatory teacher 'Test My Marking Scheme' dry-run preview. |
| **RSK-31** | Curriculum / Alignment | CBC KPSEA/KJSEA Strands Mismatched With Legacy 8-4-4 Grade Scale | 0.3 | 3.0 | **0.9** | 1.1 | 0.99 | **LOW** | `UC-01, UC-18, UC-22` | Conditional curriculum formatter displaying KNEC 12-point grades for KCPE/KCSE and CBC competency bands for KPSEA/KJSEA. |
| **RSK-28** | Compliance / Audit | Disputed Teacher Grade Override or Embargo Release Lacks Audit Evidence | 0.25 | 3.5 | **0.88** | 1.3 | 1.14 | **LOW** | `UC-16, UC-22` | Write append-only audit_logs rows recording actor_id, old_value, new_value, justification, and UTC timestamp. |
