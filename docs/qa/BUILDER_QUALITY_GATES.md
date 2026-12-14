# Mtihani Platform — Builder Quality Gates & Definition of Done (`BUILDER_QUALITY_GATES.md`)

**Document ID:** `MTI-QA-GATES-003`  
**Applies To:** Any engineering agent or developer contributing to `modules/core-engine`, `modules/teacher-module`, or `modules/student-module`.  
**Enforcement:** Automated CI/CD Merge Gate + Independent QA Architect Audit.

---

## 1. Non-Negotiable Architectural & Hygiene Rules

Any pull request or build violating these rules MUST be rejected automatically before functional tests are even weighed:

1. **Read-Only Prototype Preservation:**
   - **NEVER** modify, delete, or import runtime files from `../mtihani/`. It is a strictly read-only reference baseline.
2. **Strict Module Boundary Isolation (Zero Bypass Imports):**
   - `teacher-module` and `student-module` MAY import **only** the declared public barrel/API package of `core-engine` (e.g., `@mtihani/core-engine` in TS or `com.mtihani.core.api.*` in Java 21 / Maven/Gradle multi-module visibility).
   - `teacher-module` MUST **never** import internal files/classes from `student-module`, and `student-module` MUST **never** import internal files/classes from `teacher-module`.
   - Repository/DAO classes in `core-engine` MUST **never** be bypassed by raw SQL inside controllers or UI components.
3. **No Test Weakening or Mock Cheating:**
   - Zero `.skip`, `@Disabled`, `xit`, or commented-out assertions on any `QA-*` contract.
   - Do not relax tolerances, thresholds (`50%` early submit, `70%` / `20%` practice effort gate, `< 60%` remedial threshold, `15s` overtime grace), or security status codes (`401`/`403`/`409`/`429`) to make a broken implementation pass.
4. **Zero Answer-Key / Marking-Scheme Leakage by Construction:**
   - Domain projections (`toSanitizedSummary`, `toSanitizedQuestions`, `ResultSanitizer`) MUST use explicit **allowlist DTO mapping**—never spreading raw question/session DB rows into HTTP responses.

---

## 2. Module-Specific Definition of Done (DoD)

### 2.1 `modules/core-engine` DoD
- [ ] All **14** `QA-UNIT-*` contracts pass in `< 5s`.
- [ ] Line & branch coverage **`>= 85%`** across domain, grading, embargo/effort-gate, KaTeX validator, and IAM/security packages (`100%` branch coverage on `SecurityMiddleware` / auth guards).
- [ ] Forward (`up`) and rollback (`down`) schema migrations verified cleanly against both **PostgreSQL 16** and **SQLite** (`QA-INT-01`).
- [ ] `PasswordHasher`, `TokenService` (constant-time signature verification), and parameterized query adapters verified under `QA-UNIT-09` and `QA-SEC-08/09`.
- [ ] Dual-stack parity: All DTOs conform to strict JSON schemas (`QA-COMP-12`) with zero unredacted `correctOptionId`, `markingPoints`, `modelAnswer`, `explanation`, or `option.rationale` in pre-submit or embargoed outputs.

### 2.2 `modules/teacher-module` DoD
- [ ] Lecturer onboarding & verification state machine (`PENDING_VERIFICATION` -> `VERIFIED`) blocks class creation, exam publishing, and invite issuance until verified (`QA-COMP-01`, `QA-INT-03`, `QA-SEC-02`).
- [ ] Teacher-initiated classroom membership, bound invites (`admissionNo`/`email`), and immediate revocation pass `QA-COMP-02`, `QA-INT-04`, `QA-SEC-04`, `QA-SEC-05`.
- [ ] Cross-teacher IDOR suite (`QA-SEC-01`) achieves **100% `403` isolation** across rosters, exams, scripts, CSVs, Simama analytics, and manual scheme release.
- [ ] **"Kama umefail Number 2, simama!"** Analytics Engine passes shuffle-invariant canonical failure rate, distractor option clustering mapped to `optionId` + `rationale`, multi-exam topic mastery delta, and 1-click `< 60%` remedial quiz generation (`QA-UNIT-13/14`, `QA-COMP-05/06`, `QA-INT-08`).
- [ ] RFC-4180 CSV export (`Prevented,Breaches` columns, `\r\n` endings, formula-injection safe) passes `QA-INT-05` & `QA-SEC-10`.
- [ ] Service/controller line coverage **`>= 85%`**.

### 2.3 `modules/student-module` DoD
- [ ] Single-attempt collective window lock `(windowId, studentId)` and non-enrolled/unsubscribed student `403` enforcement pass `QA-COMP-03`, `QA-SEC-03`, `QA-SYS-04`.
- [ ] Anti-harvesting marking scheme embargo (`schemeUnlocked: false` during active window until `windowEndAt` or manual release) and self-paced effort gate (`>= 70%` answered AND `>= 20%` duration) pass `QA-UNIT-10/11`, `QA-COMP-04`, `QA-INT-06`, `QA-SEC-07`.
- [ ] **All 5 Prototype UX Regression Guards Pass:**
  1. `MathContent` renders KaTeX with **zero literal `$` or `\frac` strings** in question/rationale/explanation DOM (`QA-COMP-07`, `QA-SYS-06`).
  2. `Cache-Control: no-store, no-cache, must-revalidate` enforced on HTML documents and SPA fallback (`QA-INT-02`).
  3. Early-submit `< 50%` blocked client-side with **0 network calls** (`QA-COMP-08`), and `submitError` + `confirmIncomplete` clear immediately on answer edit (`QA-COMP-09`).
  4. `00:00` countdown auto-submit bypasses client `submitCooldown` and succeeds even with incomplete answers (`QA-COMP-10`, `QA-SYS-07`).
  5. `429` returned on `submitRateLimiter` overflow (`QA-INT-09`); Answer Sheet active pill preserves green answered vs. dashed-white unanswered visual distinction + amber flag indicator (`QA-COMP-11`, `QA-SYS-06`).
- [ ] M-Pesa webhook signature validation & idempotent concurrent credit verified (`QA-INT-12`, `QA-SEC-12`).
- [ ] Service/UI component line coverage **`>= 85%`**.

---

## 3. Mandatory CI/CD Merge Gate Pipeline

Every Pull Request targeting `main` MUST pass Stages 1–5 synchronously; Release / Nightly candidates MUST additionally pass Stage 6.

```text
[PR Opened / Pushed]
   │
   ├─► Gate 1: Static Architecture & Boundary Guard
   │     • Zero imports from ../mtihani/
   │     • Zero cross-module internal imports (ArchUnit / dependency-cruiser / ESLint)
   │     • Strict TypeScript (`tsc --noEmit`) OR Java 21 (`mvn/gradle compile -Werror`)
   │     • Secret scan + CSP/KaTeX offline asset verification
   │
   ├─► Gate 2: L1 Unit + L2 Component Suites (QA-UNIT-01..14, QA-COMP-01..12)
   │     • 100% pass, 0 skipped
   │     • Coverage >= 85% lines/branches on domain & service layers
   │
   ├─► Gate 3: Migration Rollback & L3 Integration Suite (QA-INT-01..12)
   │     • Postgres 16 (Testcontainers) up -> down -> up migration parity
   │     • SQLite pool parity
   │     • Auth, rate limits (429), embargo, Simama, CSV, M-Pesa idempotency
   │
   ├─► Gate 4: L5 Security & Isolation Suite (QA-SEC-01..12)
   │     • 0 Critical/High security failures (IDOR, lecturer gate, embargo, hijack, SQLi/XSS)
   │
   ├─► Gate 5: L4 System E2E Browser Suite (QA-SYS-01..08)
   │     • Playwright against built production bundle + separated API
   │     • Verifies all 5 prototype UX invariants + full Teacher->Student->Simama->Remedial loop
   │
   └─► Gate 6 (Release / Mainline Nightly): L6 Load & Reliability (QA-PERF-01..06)
         • 500-student 8:00 a.m. start storm (p95 <= 400ms)
         • 500-student 00:00 submit storm (p95 <= 600ms, 0% lost scripts)
         • Pool exhaustion recovery & 500-script Simama aggregation (p95 <= 500ms)
```

---

## 4. Stack-Neutral Execution Matrix (Builder Reference)

Builders MUST wire standardized npm/Maven/Gradle scripts matching these exact gate stages:

| Gate Stage | TypeScript / Node Reference Commands | Java 21 / Spring Boot Reference Commands |
| --- | --- | --- |
| **Gate 1: Architecture & Lint** | `npm run typecheck && npx depcruise modules --config .dependency-cruiser.cjs` | `./gradlew spotlessCheck checkstyleMain` + ArchUnit tests (`*ArchitectureTest`) |
| **Gate 2: Unit + Component + Coverage** | `npx vitest run --coverage tests/unit tests/component` (thresholds: `lines: 85, branches: 85`) | `./gradlew test jacocoTestCoverageVerification` (minimum `0.85` on domain/service packages) |
| **Gate 3: Migrations + Integration** | `npm run db:migrate:test && npx vitest run tests/integration` | `./gradlew integrationTest` (Flyway/Liquibase `clean` + `migrate` + `validate` via Testcontainers Postgres + SQLite) |
| **Gate 4: Security & Isolation** | `npx vitest run tests/security` | `./gradlew securityTest` |
| **Gate 5: Playwright System E2E** | `npm run build && npx playwright test tests/e2e` | `./gradlew bootJar && npx playwright test tests/e2e` |
| **Gate 6: Performance Load** | `k6 run tests/perf/mtihani-storm.k6.js` | `k6 run tests/perf/mtihani-storm.k6.js` (or `./gradlew gatlingRun`) |

---

## 5. QA Sign-Off Checklist (Gate 4 / Production Release)

Before tagging any production release of `mtihani-platform`, the Independent QA Architect verifies and attaches CI artifacts confirming:

| Check | Artifact Required | Pass Criteria |
| --- | --- | --- |
| **64-Contract Traceability** | JUnit/Vitest XML + Playwright HTML report | `64 / 64` contracts executed & passed; `0` skipped. |
| **Coverage Report** | JaCoCo XML or V8/Istanbul LCOV summary | `>= 85%` on `core-engine`, `teacher-module`, `student-module` services; `100%` on auth/security guards. |
| **Boundary Isolation** | `dependency-cruiser` or ArchUnit report | `0` forbidden cross-module imports; `0` references to `../mtihani/`. |
| **Migration Rollback Proof** | CI log of `up -> down -> up` on Postgres 16 | Exit code `0`, clean schema diff. |
| **Load Storm Proof** | `k6` / Gatling summary JSON | `QA-PERF-01..06` SLAs met (`0%` `5xx`, `0` lost submissions, `p95` within bounds). |
| **Prototype Parity** | Playwright trace & screenshot proof | All 5 live prototype UX invariants verified green. |
