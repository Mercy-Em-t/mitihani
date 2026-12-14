# Phase 6: Kano Model Prioritization Plane

> **Standard:** ISO/IEC/IEEE 29148:2018 & Noriaki Kano Satisfaction Model  
> **Verification Command:** `python C:\Users\user\.gemini\config\skills\requirements-engineering-protocol\scripts\kano_evaluator.py --file phase_6_kano/kano_data.json` (Exit Code: `0`)  
> **Metrics:**
> $$CS \text{ (Better)} = \frac{A + O}{A + O + M + I}, \qquad DS \text{ (Worse)} = -\frac{O + M}{A + O + M + I}$$

---

## 1. Kano Prioritization Summary (Verified Script Output)

- **Must-Be ($M$) [Basic / Hygiene]**: **9 features** (Non-negotiable MVP baseline — absence causes immediate buyer/user rejection)
- **One-Dimensional ($O$) [Performance]**: **7 features** (Linear satisfaction drivers — faster/cleaner execution linearly improves retention)
- **Attractive ($A$) [Delighters]**: **7 features** (Key competitive differentiators driving viral adoption and teacher switching from Jesma/Zeraki)
- **Indifferent ($I$)**: **1 feature** (Secondary companion feature — build after core M/O/A baseline)

---

## 2. Complete Kano Evaluation Table (`UC-01` – `UC-24`)

| Use Case ID | Use Case Name | $\mu_{\text{func}}$ | $\mu_{\text{dys}}$ | $\sigma$ | Kano Category | CS (Better) | DS (Worse) | Engineering Rationale |
|:---|:---|:---:|:---:|:---:|:---|:---:|:---:|:---|
| **UC-01** | Browse Public Exam Hall & Nostalgia Catalog | 4.25 | 1.17 | 0.43 | **M** (Must-Be) | +0.25 | -0.83 | Expected baseline discovery catalog; clear filtering by KCPE/KCSE/KPSEA/KJSEA drives engagement. |
| **UC-02** | Sit Unauthenticated Quick Sprint / Nostalgia Challenge | 4.92 | 2.08 | 0.28 | **A** (Attractive) | +0.92 | -0.17 | Zero-login 5-12 minute Quick Sprint delights adult alumni and drives zero-CAC viral funnel. |
| **UC-03** | Generate & Share Verified Clean-Run Result Slip | 5.0 | 2.25 | 0.0 | **A** (Attractive) | +1.0 | -0.08 | 1080x1350 archival PNG Slip with Clean-Run stamp and dynamic OG card is a flagship viral differentiator. |
| **UC-04** | View Public Challenge Card & Accept Duel | 4.83 | 2.5 | 0.37 | **A** (Attractive) | +0.83 | 0.0 | Head-to-head beat-this-score challenge turns WhatsApp Status views into active sessions. |
| **UC-05** | Submit & Review Lecturer Verification Onboarding | 4.08 | 1.0 | 0.49 | **M** (Must-Be) | +0.17 | -1.0 | Non-negotiable institutional trust baseline: schools reject platforms where anyone impersonates a teacher. |
| **UC-06** | Create & Manage Isolated Classroom Cohort | 4.17 | 1.0 | 0.37 | **M** (Must-Be) | +0.17 | -1.0 | Mandatory B2B hygiene: cross-teacher student leakage destroys tuition-center trust immediately. |
| **UC-07** | Generate Bound Single-Use Student Invite & Classroom PIN | 4.83 | 1.08 | 0.37 | **O** (One-Dimensional) | +0.83 | -0.92 | Linear satisfaction driver preventing unauthorized link-forwarding while streamlining roster onboarding. |
| **UC-08** | Claim Teacher-Initiated Invite with DPA Minor Consent | 3.92 | 1.0 | 0.49 | **M** (Must-Be) | +0.08 | -1.0 | Mandatory regulatory baseline under Kenya DPA 2019 for under-18 students. |
| **UC-09** | Revoke Student Membership & Terminate Active Access | 4.0 | 1.0 | 0.41 | **M** (Must-Be) | +0.08 | -1.0 | Expected administrative hygiene for transferred or non-compliant students. |
| **UC-10** | Sit Collective Scheduled Exam (8:00 a.m. Window Lock) | 4.83 | 1.08 | 0.37 | **O** (One-Dimensional) | +0.83 | -0.92 | Core linear performance feature replicating synchronized national/tuition Friday mock windows. |
| **UC-11** | Sit Self-Paced / Normal Mode Exam with Effort Gate | 4.83 | 1.17 | 0.37 | **O** (One-Dimensional) | +0.83 | -0.83 | Core performance capability balancing student flexibility with anti-peeking effort gates. |
| **UC-12** | Sit Teacher-Assigned Remedial / Make-Up Exam | 4.92 | 2.17 | 0.28 | **A** (Attractive) | +0.92 | -0.08 | Delights educators and students by isolating make-up sittings from collective cohort rank. |
| **UC-13** | Stream Integrity Telemetry & Anti-Bounce / 00:00 Auto-Submit | 4.17 | 1.0 | 0.37 | **M** (Must-Be) | +0.17 | -1.0 | Non-negotiable reliability baseline: lost answers at 00:00 or double-tap errors destroy user trust. |
| **UC-14** | Browse In-App Revision Library & Topic Remediation | 3.75 | 2.67 | 0.6 | **I** (Indifferent) | +0.08 | 0.0 | Nice-to-have secondary companion; students primarily value exam drills first, library cards second. |
| **UC-15** | Enforce Post-Submit Marking Scheme Embargo | 4.17 | 1.0 | 0.37 | **M** (Must-Be) | +0.17 | -1.0 | Mandatory anti-harvesting protection for collective 8:00 a.m. mocks and paid teacher books. |
| **UC-16** | Release Embargoed Marking Scheme (Manual or Scheduled) | 4.83 | 1.08 | 0.37 | **O** (One-Dimensional) | +0.83 | -0.92 | Linear satisfaction driver giving teachers exact pedagogical timing over solution reveal. |
| **UC-17** | Inspect Graded Script, Marking Points & Distractor Rationale | 4.92 | 1.08 | 0.28 | **O** (One-Dimensional) | +0.92 | -0.92 | Core linear differentiator over newsprint books: step-by-step marking points plus why chosen distractor failed. |
| **UC-18** | Author, Import & Dry-Run Test Examination with KaTeX | 4.83 | 1.17 | 0.37 | **O** (One-Dimensional) | +0.83 | -0.83 | Linear performance driver for teacher productivity; dry-run scheme testing eliminates grading anxiety. |
| **UC-19** | Monitor Live Classroom Phones-Out SSE Grid | 4.92 | 2.17 | 0.28 | **A** (Attractive) | +0.92 | -0.08 | Major delighter for tuition-center directors running synchronous in-person BYOD drills. |
| **UC-20** | Inspect Simama Question Failure & Distractor Trend Analytics | 5.0 | 2.17 | 0.0 | **A** (Attractive) | +1.0 | -0.08 | Signature pedagogical delighter: clusters canonical distractors across shuffled options for instant classroom debrief. |
| **UC-21** | Generate 1-Click Remedial Micro-Quiz from Failed Questions | 4.92 | 2.58 | 0.28 | **A** (Attractive) | +0.92 | 0.0 | High-impact delighter turning Simama analytics into zero-prep remedial homework in 10 seconds. |
| **UC-22** | Export Merit List CSV/PDF & Parent WhatsApp Summaries | 4.83 | 1.17 | 0.37 | **O** (One-Dimensional) | +0.83 | -0.83 | Linear operational driver saving teachers hours of manual merit-sheet typing and parent messaging. |
| **UC-23** | Purchase Digital Revision Book / Term Pass via M-Pesa STK Push | 4.25 | 1.0 | 0.43 | **M** (Must-Be) | +0.25 | -1.0 | Mandatory commercial baseline in Kenya; lacking instant M-Pesa STK Push blocks monetization. |
| **UC-24** | Manage Institutional Seats, B2C Payouts & Governance | 4.08 | 1.0 | 0.49 | **M** (Must-Be) | +0.17 | -1.0 | Mandatory institutional scale baseline for tuition chains, creator payouts, and compliance. |

---

## 3. Kano Prioritization Plane & Release Sequencing

```mermaid
quadrantChart
    title Kano Satisfaction Plane (CS Better vs Absolute DS Worse)
    x-axis "Low Dissatisfaction if Absent (|DS| -> 0)" --> "High Dissatisfaction if Absent (|DS| -> 1)"
    y-axis "Low Satisfaction Boost (CS -> 0)" --> "High Satisfaction Boost (CS -> 1)"
    quadrant-1 "One-Dimensional (O): Core Engine & Productivity"
    quadrant-2 "Attractive (A): Viral & Simama Delighters"
    quadrant-3 "Indifferent (I): Secondary Backlog"
    quadrant-4 "Must-Be (M): Non-Negotiable Trust & M-Pesa"
    "UC-03 Clean-Run Slip": [0.08, 1.00]
    "UC-20 Simama Heatmap": [0.08, 1.00]
    "UC-21 1-Click Remedial": [0.00, 0.92]
    "UC-19 Live SSE Grid": [0.08, 0.92]
    "UC-02 Quick Sprint": [0.17, 0.92]
    "UC-17 Graded Breakdown": [0.92, 0.92]
    "UC-10 Collective 8AM Lock": [0.92, 0.83]
    "UC-16 Scheme Release": [0.92, 0.83]
    "UC-07 Bound Invite+PIN": [0.92, 0.83]
    "UC-15 Scheme Embargo": [1.00, 0.17]
    "UC-06 Classroom Isolation": [1.00, 0.17]
    "UC-05 Lecturer KYC": [1.00, 0.17]
    "UC-23 M-Pesa STK": [1.00, 0.25]
    "UC-14 Revision Library": [0.00, 0.08]
```

### Release Phasing Derived from Kano Plane
1. **Release Gate 1 — Non-Negotiable Trust & Viral Wedge (`M` + Viral `A`):** `UC-01`, `UC-02`, `UC-03`, `UC-04`, `UC-05`, `UC-06`, `UC-08`, `UC-09`, `UC-13`, `UC-15`, `UC-23`, `UC-24`.
2. **Release Gate 2 — Core B2B2C Performance (`O`):** `UC-07`, `UC-10`, `UC-11`, `UC-16`, `UC-17`, `UC-18`, `UC-22`.
3. **Release Gate 3 — Pedagogical Moat Delighters (`A`):** `UC-12`, `UC-19`, `UC-20` ("Kama umefail Number 2, simama!"), `UC-21`.
4. **Release Gate 4 — Companion Enrichment (`I`):** `UC-14` expanded Study Library topic packs (prototype `StudyLibraryService` retained as foundation).
