# Mtihani — Additive / Deductive / Reinforcement (ADR) Iteration Backlog

> **Methodology:** Every improvement discovered from comparing **V1 (`../mtihani`)**, **V2 (`docs/`)**, and **The Ideal** is classified deliberately into one of three tracks:
> - **Additive (`ADD-*`):** Net-new high-leverage capabilities moving us from V1 → V2 → Ideal.
> - **Deductive (`DED-*`):** Removing V1 shortcuts, UI friction, tight coupling, and over-engineering traps.
> - **Reinforcement (`REI-*`):** Hardening and amplifying proven V1 strengths that already create delight and virality.

---

## Track A: Additive Improvements (`ADD-01` .. `ADD-12`)

| ID | Capability | Source Need / Kano Tier | Target Module | Priority |
| :-: | :--- | :--- | :--- | :-: |
| **ADD-01** | **Lecturer Verification Gate (`PENDING -> VERIFIED`)** | Prevents fake teachers (`UC-05`, Must-Be `M`) | `core-engine`, `teacher-module` | P0 |
| **ADD-02** | **Teacher-Initiated Classrooms, Bound Single-Use Invites & Rotating PIN** | Bidirectional classroom isolation (`UC-06..09`, `O`/`M`) | `core-engine`, `teacher-module`, `student-module` | P0 |
| **ADD-03** | **Marking Scheme Embargo Engine + Manual/Timed Release Controls** | Eliminates first-finisher collective leaks (`UC-15..16`, `RSK-01`) | `core-engine`, `teacher-module`, `student-module` | P0 |
| **ADD-04** | **Self-Paced Practice Effort Gate (`>=70%` answered & `>=20%` duration)** | Stops 20-second scraping of paid Digital Jesma books (`UC-11`) | `core-engine`, `student-module` | P0 |
| **ADD-05** | **`"Kama umefail Number 2, simama!"` Simama Distractor Clustering & Fail Heatmap** | Signature teacher insight across shuffled MCQ orders (`UC-20`, `CS=1.00`) | `teacher-module` | P0 |
| **ADD-06** | **1-Click Remedial Micro-Quiz Generator (`topics < 60%`)** | Turns Simama insight into immediate homework (`UC-21`, `CS=0.92`) | `teacher-module`, `student-module` | P1 |
| **ADD-07** | **Non-Blocking Interaction Analytics Pipeline & Autonomous `mtihani-analytics-reporter` Agent** | Tracks dwell, option flips, friction & viral funnel (`INTERACTION_ANALYTICS_AND_AGENT_SPEC.md`) | `core-engine`, `teacher-module`, `student-module` | P0 |
| **ADD-08** | **Kenya DPA 2019 Minor Age-Gate & Verifiable Guardian OTP Consent** | Legal compliance for schools & buyers (`UC-08`, `RSK-07`) | `core-engine`, `student-module` | P1 |
| **ADD-09** | **M-Pesa Daraja STK Push, Idempotent Ledger & 75/80% Teacher B2C Payouts** | Core Kenyan B2B2C monetization (`UC-23..24`, `M`) | `core-engine`, `teacher-module`, `student-module` | P1 |
| **ADD-10** | **Live Classroom "Phones-Out" SSE Invigilation Grid** | Synchronous tuition-center quiz supervision (`UC-19`, `CS=0.92`) | `core-engine`, `teacher-module` | P2 |
| **ADD-11** | **Parameterized Dynamic Math Variants (Morning Form A vs. Afternoon Form B)** | Eliminates cross-shift leakage in same-day remedial/make-up sittings | `core-engine`, `teacher-module` | P2 |
| **ADD-12** | **Offline-First PWA Sitting Buffer (IndexedDB + Atomic Sync)** | Unlocks rural 3G reliability for Kenyan learners | `student-module` | P3 |

---

## Track B: Deductive Improvements (`DED-01` .. `DED-08`)

*Moving away from what is NOT ideal in V1 or bloated in V2:*

| ID | What We Are Removing / Cutting | Why It Is Non-Ideal | Target Wave |
| :-: | :--- | :--- | :-: |
| **DED-01** | **Delete Anonymous `POST /api/papers/import` & `ensureDefaultTeacher()` Ownership Fallback** | Lets anyone inject unvetted/copyrighted papers into the shared catalog under a fake demo teacher. | Iteration 1 |
| **DED-02** | **Remove Coupled Monolithic Route/Bundle Mixing `TeacherPortal` and `ExamHall`** | Inflates student mobile bundle size and blurs RBAC boundaries; replace with isolated `teacher-module` & `student-module`. | Iteration 1 |
| **DED-03** | **Remove Unconditional Immediate Answer-Key Return in `POST /submit`** | Causes critical 8:00 a.m. marking-scheme leakage (`RSK-01`) and zero-effort scraping. | Iteration 1 |
| **DED-04** | **Retire Name-Only Unverified Identity on Classroom Exams** | Keep guest zero-login Quick Sprints strictly for public nostalgia challenges; disallow anonymous names inside teacher classrooms. | Iteration 1 |
| **DED-05** | **Reject Webcam / Native Lockdown Proctoring Scope** | Fails on shared low-end Android devices and burns metered student data; rely on Soft Honor Guard + server embargoes. | Permanent Guardrail |
| **DED-06** | **Eliminate Stale HTML Caching & Ambiguous Exam Questions Triggering `ANOM-Q-AMBIG`** | Uses `no-store` HTML headers + Analytics Agent ambiguity flags to prune poorly phrased stems or confusing diagrams. | Iteration 1 / Continuous |
| **DED-07** | **Remove Any Reliance on Raw JSON Blobs (`store.json`) for Active Sittings & Analytics** | Replace monolithic `questions_json`/`result_json` query bottlenecks with normalized 3NF PostgreSQL tables (`schema_3nf`). | Iteration 2 |
| **DED-08** | **Avoid Raw Display-Slot (`A/B/C/D`) Analytics Grouping** | Forbid letter-level analytics that break under per-student option shuffling; cluster exclusively by canonical `mcq_option_id`. | Iteration 2 |

---

## Track C: Reinforcement Improvements (`REI-01` .. `REI-08`)

*Hardening and amplifying proven V1 winners:*

| ID | Proven V1 Asset | Reinforcement Upgrade | Target Wave |
| :-: | :--- | :--- | :-: |
| **REI-01** | **1-Question-Per-Screen Archival UI + `<MathDiagram>`** | Wrap KaTeX & routes in a Fail-Closed `ErrorBoundary` + `localStorage` draft recovery + expand SVG diagrams to Chemistry/Biology schematics. | Iteration 1 |
| **REI-02** | **Canonical Grader (`McqGrader`, `RubricGrader`, 8s AI Fallback)** | Snapshot immutable `paper_version_id` onto every session so teacher edits mid-exam never shift marks, plus `"Dry-Run Marking Scheme"` preview. | Iteration 2 |
| **REI-03** | **Soft Honor Guard (80% Prevention / 20% Detection)** | Add diagonal per-student watermark (`Name • AdmNo • Timestamp`) on unlocked Marking Schemes + single-active-device enforcement during collective exams. | Iteration 2 |
| **REI-04** | **Adult Nostalgia Funnel + 1080×1350 PNG Slip (`/share/:shareId`)** | Add server-rendered OpenGraph `og:image` tags + scannable QR verification code on Result Slips to make WhatsApp Status links 3× more clickable. | Iteration 3 |
| **REI-05** | **Per-Option Distractor Rationales** | Surface the exact same teacher-authored rationales directly inside Simama Class Heatmap bars AND student progressive hint retries. | Iteration 2 |
| **REI-06** | **In-App Revision Study Library (`/api/library`)** | Link failing topics automatically into Simama 1-Click Remedial Drills and track `library_topic_clicked` conversion. | Iteration 2 |
| **REI-07** | **Layered Answer Sheet Navigator & Anti-Bounce Submit Guard** | Keep zero-request `<50%` client lock, 3s cooldown, and green/dashed/ring Answer Sheet pills; measure effectiveness via `jump_to_unanswered_clicked` analytics. | Iteration 1 (Verify via Analytics) |
| **REI-08** | **Pooled DB Engine & Rate Limiting** | Pair `PgBouncer` + `maxConnections` bounds with `QA-PERF-01..06` 500-concurrent-student storm CI checks. | Iteration 2 |

---

## Iteration Roadmap & Analytics KPIs

| Wave | Scope (`ADD` / `DED` / `REI`) | Primary Goal | How Analytics Agent Verifies Success |
| :--- | :--- | :--- | :--- |
| **Iteration 1: Separation, Trust & Telemetry Foundation** | `ADD-01`, `ADD-02`, `ADD-07`, `DED-01`, `DED-02`, `DED-04`, `REI-01`, `REI-07` | Extract `core-engine`, stand up separated `teacher-module` & `student-module` over 3NF schema, enforce verified lecturers + teacher-initiated classrooms, and turn on zero-PII interaction telemetry. | `100%` of `QA-SEC-01..05` pass; telemetry ingestion `p95 <= 100ms` with `0` impact on submit; baseline funnel measured (`hall_viewed -> session_submitted`). |
| **Iteration 2: Anti-Harvesting + `"Kama umefail Number 2, simama!"` Launch** | `ADD-03`, `ADD-04`, `ADD-05`, `ADD-06`, `DED-03`, `DED-07`, `DED-08`, `REI-02`, `REI-03`, `REI-05`, `REI-06`, `REI-08` | Ship 8:00 a.m. embargo windows, effort gates, forensic watermarks, canonical Simama distractor clustering, and 1-Click Remedial Quiz generation. | `0` scheme leaks during embargo; Simama heatmap viewed by `>= 75%` of active teachers; `remedial_quiz_generated` follow-through `>= 35%`; 500-VU submit storm passes `QA-PERF-02`. |
| **Iteration 3: Viral Loops, Compliance & M-Pesa Commercialization** | `ADD-08`, `ADD-09`, `REI-04` | Enable Kenya DPA guardian OTP consent, dynamic `/share/` `og:image` previews, M-Pesa STK Push, Digital Jesma book storefronts, and 75/80% teacher payouts. | Share-card CTR (`challenge_link_clicked / share_toggled_on`) rises `>= 2x`; M-Pesa webhook settlement `100%` idempotent (`QA-SEC-12`). |
| **Iteration 4: Synchronous Classroom & Anti-Make-Up Leakage** | `ADD-10`, `ADD-11`, `DED-06` | Launch Live "Phones-Out" SSE Grid + Form A/B parameterized math variants + automated Analytics Agent weekly digests. | `< 1s` SSE breach propagation; `0` make-up leaks across morning vs. afternoon cohorts; `ANOM-Q-AMBIG` fixes drop item false-failures. |
| **Iteration 5: Offline-First Rural PWA Scale** | `ADD-12` | Add IndexedDB sitting buffer & encrypted sanitized paper cache for zero-dropouts on weak 3G connections. | Timeout auto-submit loss rate `< 0.1%` across simulated flaky 3G profiles. |

---

## Recommended First Move (What To Do Now)

Based on the prototype audit, Kano (`CS/DS`), and Risk Matrix (`RSK-01`, `RSK-02`, `RSK-04`), execute in this exact order:

1. **Freeze `../mtihani` as your live Demo & Marketing Nostalgia Preview** while keeping the prototype running for stakeholder demos.
2. **Sign Off on Gate 3 Tech Stack (`docs/sad/phase_3_design/07_architecture_and_structure_charts.md`)** — pick **Option A (TypeScript/Node.js 22 Monorepo, scored `8.95/10`)** unless an institutional buyer specifically requires **Option B (Java 21 Spring Boot, scored `8.05/10`)**.
3. **Connect `mtihani-platform` to GitHub** (`git remote add origin <URL> && git push -u origin main`).
4. **Launch Iteration 1 + Iteration 2 Core First:**
   - **Deductive first:** Cut anonymous `/api/papers/import`, separate `teacher-module` and `student-module` entrypoints, and close immediate post-submit answer leakage.
   - **Additive + Reinforcement next:** Ship **Teacher-Initiated Bound Classrooms**, **8:00 a.m. Marking Scheme Embargo**, **Interaction Telemetry (`interaction_events`)**, and **`"Kama umefail Number 2, simama!"` Distractor Analytics + 1-Click Remedial**—because those exact capabilities convert adult nostalgia trials into paying schools and tuition centers while giving the Analytics Agent immediate signal on every live paper.
