# Phase 5: ISO/IEC 25010 Non-Functional Quality Attributes (`NFR-01` – `NFR-18`)

> **Standard:** ISO/IEC 25010:2011 & ISO/IEC/IEEE 29148:2018  
> **Scope:** 18 quantified, verifiable non-functional hypotheses engineered for Kenyan mobile networks, 8:00 a.m. national/tuition-center exam spikes, strict multi-tenant isolation, anti-harvesting IP protection, and Kenya DPA 2019 compliance.

---

## 1. Security & Access Isolation (IDOR, Anti-Harvesting & RBAC)

| NFR ID | ISO 25010 Characteristic | Quantified Target / SLA | Verification Method & Architectural Mechanism |
| :--- | :--- | :--- | :--- |
| **NFR-01** | Security — Access Control (IDOR Isolation) | **0%** cross-teacher student roster leakage; **100%** of cross-tenant or cross-teacher queries return HTTP `403` within `<= 50ms`. | Automated negative integration test suite asserting Teacher A token cannot read Teacher B's classrooms, invites, scripts, or Simama analytics; PostgreSQL Row-Level Security + service-layer `teacherId`/`institutionId` scope checks. |
| **NFR-02** | Security — Answer-Key & Scheme Confidentiality | **0** pre-unlock answer-key bytes (`correctOptionId`, `markingPoints`, `modelAnswer`, `explanation`) transmitted to client during active sittings or `EMBARGOED` windows. | Contract schema assertions on `POST /api/sessions`, `GET /api/papers/:id`, and `POST /api/sessions/:id/submit` when `schemeStatus === 'EMBARGOED'`. |
| **NFR-03** | Security — Anti-Harvesting & Scrape Throttling | Rate-limit scheme/question fetches to `<= 30 req/min` per authenticated student; **100%** of unlocked paid marking schemes carry per-student cryptographic watermark metadata. | Redis sliding-window rate limiter returning HTTP `429`; deterministic watermark verification in rendered scheme payloads. |
| **NFR-04** | Security — Cryptographic Session & Token Hygiene | `ownerToken` entropy `>= 192 bits` (`crypto.randomBytes(24)`); constant-time HMAC/token comparison (`crypto.timingSafeEqual`); JWT expiry `<= 8h` with instant revocation on membership termination. | Static analysis + unit tests on `TokenService.constantTimeEquals()` and revocation blacklist check in auth middleware. |

---

## 2. Performance Efficiency & 8:00 a.m. Concurrency

| NFR ID | ISO 25010 Characteristic | Quantified Target / SLA | Verification Method & Architectural Mechanism |
| :--- | :--- | :--- | :--- |
| **NFR-05** | Performance — 8:00 a.m. Thundering-Herd Start | Support **5,000 concurrent exam-start requests** (`POST /api/sessions`) within a 60-second window at `p95 <= 500ms` and `0%` PostgreSQL pool exhaustion. | k6 load test targeting `POST /api/sessions` backed by PgBouncer transaction pooling, Redis cached sanitized paper payloads, and non-blocking session writes. |
| **NFR-06** | Performance — Live Classroom SSE Latency | Push integrity breaches (`tab_switch`, `paste_attempt`) and submission state transitions to the Teacher Live Grid in `<= 1,000ms` (`p95`) for up to 300 concurrent students per test. | WebSocket/SSE integration benchmark measuring timestamp delta from `POST /api/sessions/:id/telemetry` to teacher `EventSource` receipt. |
| **NFR-07** | Performance — Simama Analytics Aggregation | Compute `"Kama umefail Number 2, simama!"` item fail-rates and canonical distractor clusters for 500 student scripts × 40 questions in `<= 800ms` (`p95`). | Benchmark suite against indexed `question_item_outcomes` projection table / pre-aggregated JSONB summary. |
| **NFR-08** | Performance — Low-Bandwidth 3G Payload Budget | Public Exam Hall and Student Exam Room initial JS+CSS+KaTeX critical payload `<= 250 KB` gzipped; Time-to-Interactive `<= 2.5s` on simulated Fast 3G (1.6 Mbps, 150ms RTT). | Lighthouse CI budget gate in build pipeline (`vite build` bundle size check + throttled network profile). |

---

## 3. Reliability, Availability & Fail-Closed Resilience

| NFR ID | ISO 25010 Characteristic | Quantified Target / SLA | Verification Method & Architectural Mechanism |
| :--- | :--- | :--- | :--- |
| **NFR-09** | Reliability — `00:00` Auto-Submit & Anti-Bounce | **99.99%** successful persistence of valid submitted/auto-submitted exam answers; **0** duplicate grading mutations on double-tap submit retries. | Idempotency test (`submitSession` called concurrently 5× returns identical `ExamResult`); server-side expiry sweep job reconciles unsubmitted timed-out sessions within `<= 30s` of `expiresAt`. |
| **NFR-10** | Reliability — Fail-Closed KaTeX & Stale Bundle Guard | **0** unhandled React white-screen crashes on malformed LaTeX or post-deploy chunk hash rotation; local draft recovery preserves **100%** of typed answers across reload. | Playwright fault-injection test simulating `404` on rotated Vite chunk and invalid `$...$` syntax; verifies ErrorBoundary catches fault and restores `localStorage` draft. |
| **NFR-11** | Reliability — AI Rubric Circuit Breaker | Gemini AI grading timeout strictly capped at `8,000ms`; **100%** fallback to deterministic `RubricGrader` on timeout, HTTP `429/5xx`, or daily budget cap breach. | Unit/integration test mocking Gemini `AbortError` and `503`, verifying seamless `graderMode: 'rubric'` result within `<= 8.2s`. |
| **NFR-12** | Reliability — M-Pesa Idempotent Ledger | **0** double-credited subscriptions or negative author balances under duplicate Daraja callbacks or concurrent B2C payout triggers. | Concurrency stress test firing parallel identical `checkout_request_id` callbacks and parallel payout runs; verified via PostgreSQL `UNIQUE` constraints + `SELECT ... FOR UPDATE`. |

---

## 4. Maintainability & Module Boundary Isolation

| NFR ID | ISO 25010 Characteristic | Quantified Target / SLA | Verification Method & Architectural Mechanism |
| :--- | :--- | :--- | :--- |
| **NFR-13** | Maintainability — Strict 3-Module Separation | **0** direct cross-module database/UI imports bypassing defined service contracts between **(1) Core Assessment Engine**, **(2) Separated Teacher Module**, and **(3) Separated Student Module**. | ESLint/dependency-cruiser architectural boundary rules enforced in CI (`teacher/*` cannot import `student/*` internals; both consume `core/*` contracts). |
| **NFR-14** | Maintainability — Independent Code-Split Bundles | Student Exam Room bundle loads **0 KB** of Teacher Studio / Simama / Payout UI code, and vice versa. | Vite Rollup chunk analyzer verifying separate route-level chunks for `/teacher/*` and `/student/*`. |

---

## 5. Regulatory Compliance (Kenya DPA 2019) & Usability

| NFR ID | ISO 25010 Characteristic | Quantified Target / SLA | Verification Method & Architectural Mechanism |
| :--- | :--- | :--- | :--- |
| **NFR-15** | Compliance — Kenya DPA 2019 Minor Consent | **100%** of learners under age 18 blocked from active classroom/paid enrollment until verifiable guardian phone OTP consent + notice timestamp are persisted. | Integration test verifying `AWAITING_GUARDIAN_CONSENT` state blocks `POST /api/sessions` for private classrooms until guardian OTP verification succeeds. |
| **NFR-16** | Compliance — Audit Trail & Erasure SLA | **100%** of KYC approvals, membership revocations, embargo releases, and manual grade overrides logged immutably; DPA Art. 40 erasure requests completed within `<= 72 hours` (automated PII scrub within `<= 60s`). | Immutable `audit_logs` table (append-only) + automated erasure verification test confirming PII fields replaced with cryptographic tombstones while tax ledger invariants hold. |
| **NFR-17** | Usability — Mobile Touch & Keyboard Ergonomics | **>= 44×44 px** minimum interactive touch target on all mobile exam options and navigators; full keyboard navigation (`A–D`, arrows, `Enter`, `Esc`) verified at **WCAG 2.1 Level AA** contrast (`>= 4.5:1`). | Automated axe-core accessibility scan + responsive viewport test at `360×800` (common budget Kenyan Android screen). |
| **NFR-18** | Compatibility — Cross-Browser & Android WebView | Full functional parity (KaTeX, SVG `MathDiagram`, `canvas` 1080×1350 PNG Slip, `useExamIntegrity` telemetry) on Chrome Android `>= 110`, Safari iOS `>= 15`, and desktop Chrome/Edge/Firefox. | Browser matrix smoke suite covering Android Chrome mobile viewport and desktop browsers. |
