# Phase 3: System Architecture & Program Structure Charts (`07_architecture_and_structure_charts.md`)

> **Methodology:** Dennis, Wixom, & Roth — *Systems Analysis and Design (5th Edition)*, Chapter 8: Architecture Design & Chapter 10: Program Design (`CARD-0744`, `CARD-0758`, `CARD-0759`, pp. 400–424)  
> **Document ID:** `MTI-SAD-P3-ARCH-007`  
> **Gate 3 Status:** **READY FOR TECH STACK SIGN-OFF** (Separated 3-Module Architecture, Functional Cohesion, Data Coupling, and Objective TS/Node vs. Java 21 Decision Matrix)

---

## 1. Separated 3-Module Physical & Logical Architecture

To eliminate the monolithic coupling in `../mtihani` (`NFR-13`, `NFR-14`, `BUILDER_QUALITY_GATES §1`), `mtihani-platform` is partitioned into three strictly bounded modules communicating exclusively through public service interfaces and allowlist DTOs:

1. **`modules/core-engine`** — Pure domain kernels (`Examination`, `GradingEngine`, `IntegrityEvaluator`, `ResultSanitizer`, `EmbargoPolicyEngine`), IAM/RBAC (`PasswordHasher`, `TokenService`, `LecturerVerificationGuard`, `KenyaDpaConsentGuard`), M-Pesa Daraja Ledger, and PostgreSQL/SQLite persistence adapters.
2. **`modules/teacher-module`** — Separated `/teacher/*` UI chunk and `/api/teacher/*` API surface: KYC onboarding status, isolated Classroom & Bound Invite/PIN management, Paper Studio + dry-run sandbox, collective 8:00 a.m. Window & manual Scheme Release controls, Live `"Phones Out"` SSE Grid, `"Simama"` Distractor Analytics & 1-Click Remedial Generator, RFC-4180 Merit CSV & WhatsApp exporters, and B2C Payout Ledger.
3. **`modules/student-module`** — Separated `/`, `/hall/*`, `/student/*`, `/invite/:token` UI chunks (strictly `<= 250 KB` gzipped 3G budget, `0 KB` of Teacher UI code) and `/api/student/*` + `/api/sessions/*` APIs: Public Exam Hall, Bound Invite + Guardian OTP claim, 1-Question-Per-Screen `ExamRoom`, Fail-Closed KaTeX `MathContent` + SVG `MathDiagram`, Soft Honor Guard client, `00:00` auto-submit, Embargoed/Unlocked `ResultView`, 1080×1350 Clean-Run Share Slip, and In-App `StudyTopic` Library.

### 1.1 Deployment & Module Boundary Topology (Mermaid)

```mermaid
flowchart TB
    subgraph CLIENT["Client Presentation Tier (Code-Split SPAs, HTTPS)"]
        ST_SPA["Student & Public SPA (/, /hall/*, /student/*) <=250KB gzip, 0KB Teacher Code"]
        TC_SPA["Teacher Portal SPA (/teacher/*, Paper Studio, Simama, SSE Grid)"]
        AD_SPA["Admin Console (/admin/* KYC & DPA Erasure)"]
    end

    subgraph EDGE["Edge & Gateway Tier"]
        CDN["CDN / Nginx TLS 1.3 (HTML: no-store; /assets: immutable 1y)"]
        GW["API Gateway & SecurityMiddleware (Helmet, CORS, 429 Rate Limiters, OG /share/:shareId SSR)"]
    end

    subgraph APP["Application Tier (Strict Dependency Boundaries)"]
        direction TB
        TM["modules/teacher-module (/api/teacher/*) - KYC Guard, Classroom/Invite, Simama, Remedial, SSE"]
        SM["modules/student-module (/api/student/*, /api/sessions/*) - Sitting, Embargo View, Share, Checkout"]
        CE["modules/core-engine (Public Barrel API Only) - GradingEngine, ResultSanitizer, IAM/RLS, M-Pesa Ledger, Repositories"]
    end

    subgraph DATA["Data & External Integration Tier"]
        PGB["PgBouncer (Transaction Pooling)"]
        PG[("PostgreSQL 16 Primary + Read Replica (3NF + RLS)")]
        RED[("Redis 7.2 (Rate Limits, Sanitized Paper Cache, SSE Pub/Sub)")]
        DARAJA["Safaricom Daraja API (STK Push / B2C)"]
        GEMINI["Gemini 2.5 Flash (8s Timeout Circuit Breaker)"]
        OTP["WhatsApp Cloud / Africa's Talking SMS"]
    end

    ST_SPA --> CDN
    TC_SPA --> CDN
    AD_SPA --> CDN
    CDN --> GW

    GW -->|/api/teacher/*| TM
    GW -->|/api/student/*, /api/sessions/*, /api/papers| SM
    GW -->|/api/payments/*, /api/admin/*| CE

    TM -->|Public API / DTOs Only| CE
    SM -->|Public API / DTOs Only| CE
    TM -. "FORBIDDEN: Zero Cross-Imports" .-x SM

    CE --> PGB
    PGB --> PG
    CE --> RED
    TM --> RED
    CE --> DARAJA
    CE --> GEMINI
    CE --> OTP
```

### 1.2 Hardware, Software & Network Specification

| Tier / Component | Target Specification | Redundancy & 8:00 a.m. Storm Scaling |
| :--- | :--- | :--- |
| **Edge Proxy / Nginx** | 2 vCPU, 4 GB RAM, TLS 1.3, Brotli/Gzip | Active-active pair; serves static `/assets/*` (`immutable`) and `no-store` HTML; injects dynamic OG tags for `/share/:shareId`. |
| **Application Nodes** | Horizontal stateless containers (2–6 replicas, 2–4 vCPU, 4–8 GB RAM) | Auto-scales on CPU/RPS before 07:55 EAT; `teacher-module` and `student-module` deploy cleanly from one monorepo or separated processes. |
| **PgBouncer + PostgreSQL 16** | PgBouncer (`max_client_conn = 1000`, `default_pool_size = 20`); PG 16 Primary (4–8 vCPU, 16–32 GB RAM, NVMe) + Read Replica | Transaction pooling prevents 5,000-student pool exhaustion (`NFR-05`); Read Replica serves Simama analytics & Merit CSVs (`NFR-07`). |
| **Redis 7.2** | 2 vCPU, 4 GB RAM (Sentinel HA) | Sliding-window rate limiting (`submitRateLimiter`, `30 req/min` anti-scrape), sanitized paper DTO cache, and SSE event pub/sub. |

---

## 2. Modular Program Design: Structure Charts

*(Dennis, Wixom & Roth Ch. 10, pp. 400–424 — High Fan-In, Low Fan-Out, Functional Cohesion, Data Coupling)*

### 2.1 Structure Chart A — Collective Exam Submit, Embargo & Grading Flow (`student-module` → `core-engine`)

```mermaid
flowchart TD
    Root["submitExamSessionController (student-module)"]

    Auth["verifyOwnerAndWindowAccess (core-engine)"]
    Idem["acquireIdempotentSubmitLock (core-engine)"]
    EvalInt["evaluateIntegrityStatus (core-engine)"]
    GradeAll["gradeSessionResponses (core-engine)"]
    GradeMcq["gradeMcqCanonical (core-engine)"]
    GradeStruct["gradeStructuredWithAiFallback (core-engine)"]
    CalcKnec["calculateKnecGrade (core-engine)"]
    Sanitize["projectResultWithEmbargoAndEffortGate (core-engine)"]

    Root -->|"sessionId, ownerToken [Data]"| Auth
    Auth -->|"sessionContext [Data], authOkFlag [Control]"| Root

    Root -->|"sessionId, answersPayload, isTimeout [Data]"| Idem
    Idem -->|"cachedResultOrNull [Data], alreadySubmittedFlag [Control]"| Root

    Root -->|"integrityEvents, timeTaken, duration [Data]"| EvalInt
    EvalInt -->|"integritySummary [Data]"| Root

    Root -->|"canonicalQuestions, submittedAnswers [Data]"| GradeAll
    GradeAll -->|"mcqQuestion, chosenOptionId [Data]"| GradeMcq
    GradeMcq -->|"mcqItemScore [Data]"| GradeAll
    GradeAll -->|"structQuestion, responseText [Data]"| GradeStruct
    GradeStruct -->|"structItemScore [Data], aiFallbackFlag [Control]"| GradeAll
    GradeAll -->|"awardedMarks, totalMarks [Data]"| CalcKnec
    CalcKnec -->|"knecGrade, knecPoints [Data]"| GradeAll
    GradeAll -->|"fullGradedResult [Data]"| Root

    Root -->|"fullGradedResult, windowSchedule, effortMetrics [Data]"| Sanitize
    Sanitize -->|"studentSafeExamResultDTO [Data], schemeUnlockedFlag [Control]"| Root
```

### 2.2 Structure Chart B — `"Kama umefail Number 2, simama!"` Analytics & 1-Click Remedial (`teacher-module` → `core-engine`)

```mermaid
flowchart TD
    TRoot["getSimamaAndRemedialController (teacher-module)"]

    VerifyOwn["assertTeacherOwnsExamAndVerified (core-engine)"]
    FetchCohort["loadPrimaryCohortResponses (core-engine)"]
    Cluster["clusterCanonicalDistractors (teacher-module)"]
    TopicDelta["computeTopicMasteryDeltas (teacher-module)"]
    GenRemedial["buildAndPersistRemedialQuiz (teacher-module)"]

    TRoot -->|"lecturerId, examId [Data]"| VerifyOwn
    VerifyOwn -->|"examMetadata [Data], authorizedFlag [Control]"| TRoot

    TRoot -->|"examId [Data]"| FetchCohort
    FetchCohort -->|"canonicalResponseRows, optionRationales [Data]"| TRoot

    TRoot -->|"canonicalResponseRows, optionRationales [Data]"| Cluster
    Cluster -->|"rankedItemFailHeatmap, simamaList [Data]"| TRoot

    TRoot -->|"classroomId, studentTopicScores [Data]"| TopicDelta
    TopicDelta -->|"topicTrendSeries [Data]"| TRoot

    TRoot -->|"examId, below60Topics, targetStudentIds [Data]"| GenRemedial
    GenRemedial -->|"remedialExamDTO [Data], createdFlag [Control]"| TRoot
```

---

## 3. Cohesion & Coupling Audit (Dennis, Wixom & Roth Ch. 10)

Grounded directly in textbook rules (`CARD-0744`, `CARD-0758`, `CARD-0759`):

### 3.1 Cohesion Evaluation (Target: **Functional Cohesion**)
| Module / Function | Cohesion Classification | Justification |
| :--- | :---: | :--- |
| `gradeMcqCanonical`, `calculateKnecGrade`, `evaluateIntegrityStatus` | **Functional Cohesion** | Each unit performs exactly one domain responsibility with deterministic inputs/outputs (`QA-UNIT-01..06`). |
| `projectResultWithEmbargoAndEffortGate` (`ResultSanitizer`) | **Functional Cohesion** | Exclusively computes allowlist DTO projection given embargo timestamps and effort metrics (`QA-UNIT-10/11`). |
| `clusterCanonicalDistractors` (`SimamaAnalyticsEngine`) | **Functional Cohesion** | Exclusively aggregates canonical `mcq_option_id` frequencies across shuffled orders (`QA-UNIT-13`). |
| *Forbidden Forms Eliminated* | **Zero Coincidental / Logical Cohesion** | No monolithic `handleAction(actionCode, payload)` dispatcher or mixed `TeacherPortal` mega-component (`NFR-13`). |

### 3.2 Coupling Evaluation (Target: **Data Coupling**)
- **Data Coupling Across Module Boundaries:** `teacher-module` and `student-module` pass explicit, schema-validated Data Transfer Objects (`SanitizedPaperSummary`, `ExamResultDTO`, `SimamaAnalyticsDTO`) into/out of `@mtihani/core-engine` (`com.mtihani.core.api.*`).
- **Minimal Control Coupling:** Control flags returned to callers are strictly limited to single-purpose boolean status indicators (`authOkFlag`, `alreadySubmittedFlag`, `schemeUnlockedFlag`)—never downward control flags that alter internal sub-module logic.
- **Forbidden Couplings Strictly Prohibited (`BUILDER_QUALITY_GATES §1`):**
  - *Content Coupling:* Zero direct internal file imports across `teacher-module` and `student-module`, and zero raw SQL inside controllers bypassing `core-engine` repositories (enforced via `dependency-cruiser` / ArchUnit CI Gate 1).
  - *Common Coupling:* Zero mutable shared globals (session state lives in PostgreSQL/Redis, not process memory).

---

## 4. Gate 3 Tech Stack Decision Matrix (TypeScript/Node vs. Java 21)

Before Phase 4 construction begins, the Steering Committee must sign off on the backend runtime stack. Both stacks satisfy 100% of the 64 `QA-*` contracts (`MASTER_QA_PLAN.md §4`).

| Evaluation Criterion | Weight | Option A: TypeScript / Node.js 22 Monorepo *(Express 5 / Fastify + `pg`/PgBouncer + Vitest)* | Option B: Java 21 Backend + React TS Frontend *(Spring Boot 3.x + HikariCP + Flyway + JUnit 5 + Testcontainers)* |
| :--- | :---: | :--- | :--- |
| **1. Prototype Extraction & Speed-to-Market** | `25%` | **9.5 / 10** — Direct reuse/port of `../mtihani` Zod schemas, `GradingEngine`, `IntegrityEvaluator`, and `Examination` domain rules without rewriting into Java. | **6.5 / 10** — Requires clean-room re-implementation of `RubricGrader`, `Examination`, and Zod DTOs into Java records + Jackson Bean Validation. |
| **2. TypeScript / KaTeX / Zod Contract Sharing** | `20%` | **10.0 / 10** — Single `packages/shared-contracts` shares `ExamPaperSchema`, `DiagramSpec`, LaTeX tokenizer, and `ExamResultDTO` types across React SPA and Node API (`0` drift). | **6.5 / 10** — Requires OpenAPI / JSON Schema codegen bridge between Java DTOs and TypeScript React components. |
| **3. Concurrency, Connection Pooling & 8:00 a.m. Storm** | `20%` | **8.0 / 10** — Non-blocking event loop handles high SSE fan-out (`300` live tiles) effortlessly; relies on **PgBouncer** + `node-postgres` (`max` bounded) for DB pool discipline. | **9.5 / 10** — Virtual Threads (Java 21) + **HikariCP** built-in bounded pool + Actuator pool metrics excel under heavy CPU/DB contention and strict thread isolation. |
| **4. M-Pesa Daraja & Webhook Ergonomics** | `15%` | **9.0 / 10** — Native JSON/HMAC/Express middleware ergonomics, rapid webhook testing with Vitest + Supertest/nock. | **8.5 / 10** — Spring WebClient + `@Transactional` pessimistic locking (`@Lock(PESSIMISTIC_WRITE)`) is rock-solid, slightly more boilerplate. |
| **5. Enterprise Buyer Auditability & Boundary Enforcement** | `20%` | **8.0 / 10** — Enforced cleanly via workspace packages (`@mtihani/core-engine`, `@mtihani/teacher-module`, `@mtihani/student-module`) + `dependency-cruiser` + TypeScript `strict` + Vitest coverage gates. | **9.5 / 10** — Multi-module Gradle/Maven visibility + **ArchUnit** compile-time architectural assertions + JaCoCo/Flyway are gold-standard for institutional JVM diligence teams. |
| **Weighted Score** | **`100%`** | **8.95 / 10 (Recommended for v2 Launch)** | **8.05 / 10 (Enterprise JVM Alternative)** |

### Gate 3 Recommendation & Sign-Off Path
- **Primary Recommendation:** **Option A — TypeScript / Node.js 22 Monorepo** (`pnpm` / `npm` workspaces: `modules/core-engine`, `modules/teacher-module`, `modules/student-module`, `apps/web`, `apps/api`) backed by **PostgreSQL 16 + PgBouncer + Redis 7.2** (with SQLite dev/CI parity). This maximizes extraction velocity from verified `../mtihani` domain code, eliminates DTO/KaTeX schema drift, and meets `QA-PERF-01..06` SLAs cleanly.
- **Concrete Alternate Path (Option B):** If an acquiring institutional buyer mandates a JVM stack, `modules/core-engine`, `modules/teacher-module`, and `modules/student-module` map 1:1 to Gradle subprojects (`:core-engine`, `:teacher-module`, `:student-module`) with **Java 21, Spring Boot 3.x, HikariCP, Flyway, ArchUnit, JUnit 5, and Testcontainers** while retaining the exact same React/TypeScript SPA and PostgreSQL 16 DDL (`08_data_storage_design_ddl.md`).
- **Action Required Before Phase 4 Coding:** Steering Sponsor selects **Option A** (default) or **Option B** at Gate 3 sign-off.
