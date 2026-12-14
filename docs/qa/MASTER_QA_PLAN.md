# Mtihani Platform — Master Quality Assurance Plan (`MASTER_QA_PLAN.md`)

**Document ID:** `MTI-QA-PLAN-001`  
**Standards Alignment:** IEEE 829-2008 (Test Documentation) & ISO/IEC 25010:2011 (Systems and Software Quality Requirements and Evaluation)  
**Target Repository:** `mtihani-platform/` (`modules/core-engine`, `modules/teacher-module`, `modules/student-module`)  
**Prototype Baseline (Read-Only Reference):** `../mtihani`  
**Stack Neutrality:** Enforced identically across **TypeScript/Node** (`tsx` / `vitest` / `supertest` / Playwright) and **Java 21** (Spring Boot 3.x / JUnit 5 / MockMvc / Testcontainers / Playwright).

---

## 1. Purpose & Prototype Baseline Audit

This Master QA Plan governs all verification activities for the separated production build of **Mtihani**—a digital KCSE/KCPE/KPSEA/KJSEA assessment and revision platform featuring **"Kama umefail Number 2, simama!"** item-level misconception analytics, anti-harvesting marking-scheme embargoes, Soft Honor Guard integrity auditing, and teacher-initiated classroom isolation.

### 1.1 Baseline Audit Summary (from `../mtihani`, read-only)

Inspection of the working prototype (`../mtihani`) established the verified baseline behaviors and regressions-to-prevent that the production modules must preserve and extend:

| Prototype Artifact | Verified Capabilities & Invariants | Production Evolution Target |
| --- | --- | --- |
| `server/domain/GradingEngine.ts` & `tests/unit/grading.test.ts` | 12-point KNEC grade scale (`A=80+/12` down to `E=<30/1`); canonical `correctOptionId` MCQ grading invariant under random option shuffling; `RubricGrader` numeric tolerance, mixed/simple fractions, percentage normalization, `keywordGroups` synonyms, and blank handling; `AiAssistedGrader` 8s timeout + deterministic fallback; `IntegrityEvaluator` 15s overtime grace + `PREVENTED` vs `BREACHED` classification. | Extracted into `core-engine` as pure, stateless, side-effect-free domain services with strict interface contracts for both TS/Node and Java 21. |
| `server/domain/Examination.ts` & `tests/unit/security.test.ts` | `Examination.fromRawInput` schema validation, `examCode` normalization, per-session shuffled `optionOrder`, `toSanitizedSummary` omitting `questions`, `toSanitizedQuestions` stripping `correctOptionId`, `markingPoints`, `modelAnswer`, `explanation`, and `option.rationale`; `PasswordHasher` per-hash random salts; `TokenService` HMAC signing + constant-time comparison. | Extended in `core-engine` with **Marking Scheme Embargo** redaction (`schemeUnlocked: false` during active windows or failed practice effort gates). |
| `server/services/SessionService.ts` | `requireOwnerSession` constant-time `ownerToken` check (`403`/`404`); server-derived `expiresAt`; 50% early-submit gate + `allowIncomplete` confirmation + `isTimeout` (`expiresAt - 5000ms`) bypass; idempotent re-submission (`if (session.submittedAt && session.result) return session.result`); opt-in private-by-default sharing (`404` when disabled). | Extended across `core-engine` & `student-module` with classroom membership verification, single-attempt window locking `(windowId, studentId)`, and embargo-aware result projection. |
| `server/services/TeacherDashboardService.ts` | `requireOwnedExamination` (`403` cross-teacher block); cohort summary (`meanScore`, `meanPercentage`, `highestScore`, `lowestScore`, `passCount`, `passRate`, `cleanRunCount`, `cleanRunRate`); individual script + integrity audit trail; RFC-4180 CSV export with `Prevented,Breaches` columns and `\r\n` line endings. | Extended in `teacher-module` with lecturer verification gating, classroom & bound invite provisioning, manual window release, **Simama Analytics** (canonical question failure %, distractor clustering mapped to `optionId` + `rationale`, multi-exam topic mastery delta), and 1-click `< 60%` remedial quiz generation. |
| `server/security/SecurityMiddleware.ts` & `server/app.ts` | Helmet (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, CSP), CORS allowlist, `apiRateLimiter` (15m/400), `authRateLimiter` (15m/60), `submitRateLimiter` (5m/25 -> `429`), `Cache-Control: no-store, no-cache, must-revalidate` on `.html` and SPA fallback, immutable `/assets/`, parameterized queries (`404` on SQLi probes). | Enforced across API gateway and module boundaries alongside M-Pesa webhook HMAC/signature verification + idempotency keys. |
| `tests/integration/core-workflow.test.ts` | 5 end-to-end integration tests: pooled SQLite health + headers, auth/IDOR/SQLi/validation, 10-concurrent-student workflow + CSV export, opt-in share privacy, 50% incomplete guard, revision library + diagram sanitization. | Expanded into the 6-Layer Test Pyramid covering multi-tenant classroom isolation, embargo lifecycle, Simama analytics, and thundering-herd load tests. |
| `src/components/ExamRoom.tsx`, `ResultView.tsx`, `MathContent.tsx` | `MathContent` KaTeX rendering of `$...$` and `$$...$$` (`throwOnError: false`, `strict: false`); `ExamRoom` clearing `submitError` & `confirmIncomplete` on `answers` change; early-submit `< 50%` modal lock (0 network calls); `00:00` auto-submit bypassing `submitCooldown`; Answer Sheet preserving green answered vs dashed-white unanswered distinction on active pill + amber flag dot. | Guarded by `QA-COMP` and `QA-SYS` browser/component regression contracts so zero prototype UX fixes regress during modularization. |

---

## 2. Scope & Separated Module Architecture

Verification covers the three decoupled production modules and their boundary contracts:

1. **`modules/core-engine`**
   - Canonical domain models (`Examination`, `Question`, `ExamSession`, `ExamWindow`, `Classroom`, `ClassroomInvite`, `PaymentTransaction`).
   - `GradingEngine` (`KnecGradeCalculator`, `McqGrader`, `RubricGrader`, `AiAssistedGrader`, `IntegrityEvaluator`).
   - Anti-Harvesting Embargo & Effort-Gate Projection (`ResultSanitizer`).
   - KaTeX LaTeX tokenizer/validator, IAM (`PasswordHasher`, `TokenService`, `LecturerVerificationGuard`), and Pooled Relational Persistence (`Postgres` primary / `SQLite` dev-test parity) + migrations.
2. **`modules/teacher-module`**
   - Lecturer onboarding & verification state machine (`PENDING_VERIFICATION` -> `VERIFIED` / `REJECTED`).
   - Teacher-initiated classroom management, bound invite/PIN provisioning (`admissionNo` / `email`), and membership revocation.
   - Collective exam window scheduling (e.g., 8:00 a.m. start, `windowEndAt`, manual early release of marking scheme).
   - **"Kama umefail Number 2, simama!"** Analytics Service (canonical item failure rate across shuffles, distractor option clustering, multi-exam topic mastery delta, 1-click `< 60%` remedial exam generator) and CSV/script reporting.
3. **`modules/student-module`**
   - Student Exam Hall UI (`ExamRoom`), Soft Honor Guard telemetry client, server-synced countdown + `00:00` auto-submit, Answer Sheet navigator, KaTeX `MathContent` & SVG `MathDiagram`.
   - Embargo-aware `ResultView` (Result Slip, Strike Breakdown, Opt-In Share Card, Marking Scheme Review when `schemeUnlocked: true`).
   - In-App Revision Study Library and M-Pesa subscription checkout/entitlement consumption.

### Out of Scope
- Modifying any file inside the read-only prototype directory `../mtihani/`.
- Live Safaricom M-Pesa production money movement (verified via deterministic Daraja sandbox / signed webhook stubs in `QA-INT`).
- External LLM stochastic prose quality (AI grading is tested deterministically using mocked Gemini HTTP responses, schema-malformed payloads, and 8s timeout fallback to `RubricGrader`).

---

## 3. Roles & Responsibilities (IEEE 829)

| Role | Responsibility |
| --- | --- |
| **Independent QA Architect** | Owns `MASTER_QA_PLAN.md`, `TEST_PYRAMID_CONTRACTS.md`, and `BUILDER_QUALITY_GATES.md`; audits test coverage, boundary isolation, and gate compliance; signs off on Gate 4/Release readiness. |
| **Module Builders (`core-engine`, `teacher-module`, `student-module`)** | Implement production code and executable test suites satisfying every `QA-*` contract in their target stack (TS/Node or Java 21) without weakening assertions or bypassing public module contracts. |
| **Security & Isolation Reviewer** | Verifies zero cross-module internal imports, zero pre-submit/embargo leakage, and 100% pass of `QA-SEC-01..12`. |
| **CI/CD Gatekeeper (Automated)** | Executes all 6 layers on every PR and blocks merge if any quality gate fails. |

---

## 4. Test Environments & Stack Matrix

Every test layer MUST execute cleanly in deterministic, isolated CI environments regardless of chosen backend runtime:

| Layer | TypeScript / Node Toolchain | Java 21 / Spring Boot Toolchain | Database / External Dependencies |
| --- | --- | --- | --- |
| **L1: Unit (`QA-UNIT`)** | `tsx --test` or `vitest run` | JUnit 5 (`mvn test` / `gradle test`) + Mockito | None (pure in-memory domain objects & deterministic clocks/RNG). |
| **L2: Component (`QA-COMP`)** | `vitest` + React Testing Library (`jsdom`) + service contract suites | Spring `@WebMvcTest` / Slice Tests + React Testing Library (`vitest`) for frontend | Mocked repositories / HTTP boundary stubs; real KaTeX renderer for `MathContent`. |
| **L3: Integration (`QA-INT`)** | `vitest` / `tsx --test` + `supertest` | `@SpringBootTest` + `MockMvc` / `TestRestTemplate` | **Testcontainers PostgreSQL 16** (CI/staging parity) + ephemeral pooled **SQLite** (fast local parity); WireMock/nock for Gemini & M-Pesa webhooks. |
| **L4: System E2E (`QA-SYS`)** | Playwright (`@playwright/test`) against live separated backend + built SPA | Playwright against Spring Boot JAR + built SPA | Ephemeral Postgres/SQLite test DB seeded per spec; real browser DOM, fullscreen/visibility/paste events, real timer ticks (accelerated via test clock/short window). |
| **L5: Security (`QA-SEC`)** | `supertest` + Playwright security probes | `MockMvc` / `RestAssured` + Playwright security probes | Multi-tenant seeded fixtures (`Teacher A`, `Teacher B`, `Pending Lecturer`, `Enrolled Student`, `Outsider Student`). |
| **L6: Load & Perf (`QA-PERF`)** | `k6` or `autocannon` + Node cluster/pool harness | `k6` or Gatling + HikariCP metrics (`actuator/metrics`) | PostgreSQL 16 (Testcontainers / staging replica) with bounded pool (`maxConnections = 20`) and instrumented `p50`/`p95`/`p99` histograms. |

---

## 5. The 6-Layer Test Pyramid & ISO 25010 Mapping

```text
                    /\
                   /  \       L6: Performance & Reliability (QA-PERF-01..06)
                  /----\          8:00 a.m. Storm, 00:00 Submit Herd, Pool Bounds
                 /      \     L5: Security & Isolation (QA-SEC-01..12)
                /--------\        IDOR, Lecturer Gate, Embargo, Hijack, XSS/SQLi
               /          \   L4: System / E2E (QA-SYS-01..08)
              /------------\      Full Teacher -> Sit -> Embargo -> Simama -> Remedial
             /              \ L3: Integration (QA-INT-01..12)
            /----------------\    Pooled DB, Auth, Rate Limits, M-Pesa Idempotency
           /                  \ L2: Module / Component Contracts (QA-COMP-01..12)
          /--------------------\  ExamRoom, ResultView, MathContent, Simama Engine
         /                      \ L1: Unit Tests (QA-UNIT-01..14)
        /________________________\ Grading, Integrity, Sanitization, Grade Boundaries
```

| Test Layer | ISO/IEC 25010 Quality Characteristics | Contract Count | Target Runtime Budget |
| --- | --- | --- | --- |
| **L1: Unit (`QA-UNIT`)** | Functional Suitability (Correctness), Maintainability | **14** | `< 5s` |
| **L2: Component (`QA-COMP`)** | Functional Completeness, Usability (UI state invariants), Modularity | **12** | `< 20s` |
| **L3: Integration (`QA-INT`)** | Compatibility, Reliability (Recoverability), Security (Auth/Rate limits) | **12** | `< 45s` |
| **L4: System E2E (`QA-SYS`)** | Functional Appropriateness, Operability, User Error Protection | **8** | `< 3m` |
| **L5: Security (`QA-SEC`)** | Security (Confidentiality, Integrity, Non-repudiation, Accountability) | **12** | `< 30s` |
| **L6: Performance (`QA-PERF`)** | Performance Efficiency (Time Behavior, Resource Utilization, Capacity) | **6** | `< 5m` (nightly/release) |
| **Total** | **All 8 ISO 25010 Characteristics Covered** | **64** | **Full Gate < 10m** |

---

## 6. Entry & Exit Criteria (IEEE 829 Test Control)

### 6.1 Entry Criteria (Before Executing QA Suite on a Build)
1. **Clean Module Separation:** Static dependency check confirms zero direct internal file imports across `core-engine`, `teacher-module`, and `student-module` outside declared public module APIs/DTOs.
2. **Schema & Migration Readiness:** Forward (`up`) and rollback (`down`) migrations execute cleanly against an empty PostgreSQL 16 and SQLite database.
3. **Deterministic Test Configuration:** Test secrets (`AUTH_SECRET`), mock Gemini key/endpoint, M-Pesa webhook HMAC secret, and clock injection hooks are configured; zero reliance on external internet calls.
4. **Production Bundle Built (for L4/L5 browser tests):** Frontend SPA compiled (`dist/`) with KaTeX CSS/fonts bundled locally (no CDN dependency failures).

### 6.2 Exit Criteria (Release / Merge Sign-Off)
1. **100% Pass Rate:** All **64** contracts (`QA-UNIT-01..14`, `QA-COMP-01..12`, `QA-INT-01..12`, `QA-SYS-01..08`, `QA-SEC-01..12`, `QA-PERF-01..06`) pass with **zero skipped tests** and **zero relaxed assertions**.
2. **Coverage Floor:** `>= 85%` line and branch coverage in `core-engine` domain/grading/embargo logic and `teacher-module`/`student-module` service layers; `100%` branch coverage on `SecurityMiddleware` / authorization guards.
3. **Zero Security Defects:** `0` open Critical or High findings across IDOR, embargo leakage, invite hijacking, unverified lecturer access, or XSS/SQLi probes.
4. **Performance SLA Met:** Under `QA-PERF` synthetic 8:00 a.m. synchronous start & `00:00` submit storm (500 concurrent candidates), `p95` API latency `<= 400ms`, `0` unhandled `5xx` errors, and `0` database connection pool deadlocks/exhaustions.
5. **Regression Free vs. Prototype:** All 5 live prototype UX invariants (KaTeX DOM rendering, `Cache-Control: no-store`, `< 50%` early submit 0-network lock, `submitError` auto-clear, `00:00` cooldown bypass, Answer Sheet active-pill coloring) pass on every release candidate.

---

## 7. Defect Triage & Severity Classification

| Severity | Definition | SLA / Gate Impact |
| --- | --- | --- |
| **S0 — Blocker / Security Breach** | Answer key / marking scheme leakage before submit or during embargo; cross-teacher IDOR; unverified lecturer publishing live exams; unsubscribed/unenrolled student accessing paid/private classroom; `00:00` submit data loss. | **Immediate CI Hard-Fail.** Merge blocked; hotfix required within 4 hours if discovered in staging. |
| **S1 — Critical Functional** | Wrong KNEC grade/points; shuffled MCQ graded against display letter instead of canonical `optionId`; Simama analytics misattributing distractor counts; M-Pesa double-crediting or silent drop; `5xx` during load storm. | **CI Hard-Fail.** Blocks PR merge and release tag. |
| **S2 — Major UX / Contract** | Literal `$` or `\frac` rendered in DOM; stale SPA `Cache-Control` caching; `submitError` persisting after answer edit; Answer Sheet active pill losing green answered styling; CSV missing RFC-4180 escaping. | **CI Hard-Fail** for regression contracts in `QA-COMP`/`QA-SYS`. |
| **S3 — Minor** | Non-blocking cosmetic alignment, non-critical copy typo with intact functionality. | Tracked in backlog; does not block emergency hotfix if explicitly waived by QA Architect. |
