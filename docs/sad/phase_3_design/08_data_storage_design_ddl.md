# Phase 3: Data Storage Design, Physical DDL & Volumetric Sizing (`08_data_storage_design_ddl.md`)

> **Methodology:** Dennis, Wixom, & Roth — *Systems Analysis and Design (5th Edition)*, Chapter 11: Data Storage Design (pp. 440–465)  
> **Document ID:** `MTI-SAD-P3-DB-008`  
> **Gate 3 Status:** **PASS** (PostgreSQL 16 Production DDL, SQLite Parity Notes, Composite Storm/Simama Indexes, 3-Year Volumetric Sizing)

---

## 1. Storage Format Selection

- **Primary Operational RDBMS:** **PostgreSQL 16** behind **PgBouncer** (Transaction Pooling mode) with Read Replica support for Simama analytics and Merit CSV exports.
  - *Justification:* Strict ACID transactions for bound invite claims, single-attempt collective window locks, and `SELECT ... FOR UPDATE` M-Pesa B2C payout locking; Row-Level Security (RLS) for multi-tenant isolation; partial unique indexes and JSONB support for `diagram_spec_json` and `marking_points_json`.
- **Fast Local / CI Parity Engine:** **SQLite 3 (WAL mode)** as secondary dev/test target (`QA-INT-01` validates `up -> down -> up` migration parity on both PostgreSQL 16 and SQLite).
- **Ephemeral Cache / Rate-Limit Tier:** **Redis 7.2** (sliding-window rate limits, sanitized public paper cache, SSE pub/sub).

---

## 2. Production SQL DDL (PostgreSQL 16 Primary)

```sql
-- ============================================================================
-- MTIHANI PLATFORM PRODUCTION DDL (PostgreSQL 16)
-- Strictly derived from 3NF Schema (phase_2_analysis/schema_3nf.json)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. INSTITUTIONS
CREATE TABLE institutions (
    institution_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_code VARCHAR(32)  NOT NULL UNIQUE,
    name             VARCHAR(180) NOT NULL,
    plan_tier        VARCHAR(32)  NOT NULL CHECK (plan_tier IN ('STARTER_60', 'ACADEMY_300', 'ENTERPRISE', 'INDEPENDENT')),
    seat_limit       INTEGER      NOT NULL CHECK (seat_limit > 0),
    county           VARCHAR(80),
    status           VARCHAR(24)  NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED')),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. LECTURERS (KYC Verified Educators)
CREATE TABLE lecturers (
    lecturer_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id       UUID REFERENCES institutions(institution_id) ON DELETE SET NULL,
    full_name            VARCHAR(150) NOT NULL,
    email                VARCHAR(255) NOT NULL UNIQUE,
    phone_number         VARCHAR(24)  NOT NULL UNIQUE,
    password_hash        TEXT         NOT NULL,
    tsc_number           VARCHAR(40)  UNIQUE,
    kyc_document_ref     TEXT,
    verification_status  VARCHAR(32)  NOT NULL DEFAULT 'PENDING_VERIFICATION'
                         CHECK (verification_status IN ('PENDING_VERIFICATION', 'VERIFIED', 'REJECTED', 'SUSPENDED')),
    verified_by_admin_id UUID,
    verified_at          TIMESTAMPTZ,
    payout_phone         VARCHAR(24),
    rev_share_tier_bps   INTEGER      NOT NULL DEFAULT 7500 CHECK (rev_share_tier_bps IN (7500, 8000)),
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_lecturers_inst_status ON lecturers(institution_id, verification_status);

-- 3. STUDENTS (Kenya DPA 2019 Minor Consent Aware)
CREATE TABLE students (
    student_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name               VARCHAR(150) NOT NULL,
    email                   VARCHAR(255) UNIQUE,
    phone_number            VARCHAR(24)  NOT NULL UNIQUE,
    password_hash           TEXT         NOT NULL,
    admission_number        VARCHAR(64),
    date_of_birth           DATE         NOT NULL,
    guardian_phone          VARCHAR(24),
    guardian_consent_status VARCHAR(32)  NOT NULL DEFAULT 'NOT_REQUIRED'
                            CHECK (guardian_consent_status IN ('NOT_REQUIRED', 'AWAITING_GUARDIAN_CONSENT', 'VERIFIED')),
    guardian_consented_at   TIMESTAMPTZ,
    erasure_status          VARCHAR(24)  NOT NULL DEFAULT 'ACTIVE' CHECK (erasure_status IN ('ACTIVE', 'ERASED')),
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_students_admission ON students(admission_number) WHERE admission_number IS NOT NULL;

-- 4. CLASSROOMS (Isolated Teacher-Owned Cohorts)
CREATE TABLE classrooms (
    classroom_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id     UUID REFERENCES institutions(institution_id) ON DELETE RESTRICT,
    lecturer_id        UUID NOT NULL REFERENCES lecturers(lecturer_id) ON DELETE RESTRICT,
    name               VARCHAR(150) NOT NULL,
    exam_level         VARCHAR(16)  NOT NULL CHECK (exam_level IN ('KCPE', 'KCSE', 'KPSEA', 'KJSEA')),
    subject            VARCHAR(80)  NOT NULL,
    academic_year      INTEGER      NOT NULL CHECK (academic_year BETWEEN 2024 AND 2100),
    classroom_pin_hash TEXT         NOT NULL,
    pin_rotated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    status             VARCHAR(24)  NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_classrooms_lecturer ON classrooms(lecturer_id, status);

-- 5. CLASSROOM INVITES (Single-Use Bound Invites)
CREATE TABLE classroom_invites (
    invite_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    classroom_id           UUID         NOT NULL REFERENCES classrooms(classroom_id) ON DELETE CASCADE,
    issued_by_lecturer_id  UUID         NOT NULL REFERENCES lecturers(lecturer_id) ON DELETE RESTRICT,
    invite_token_hash      VARCHAR(128) NOT NULL UNIQUE,
    bound_admission_number VARCHAR(64),
    bound_email            VARCHAR(255),
    bound_phone            VARCHAR(24),
    max_uses               INTEGER      NOT NULL DEFAULT 1 CHECK (max_uses = 1),
    status                 VARCHAR(24)  NOT NULL DEFAULT 'PENDING'
                           CHECK (status IN ('PENDING', 'CLAIMED', 'EXPIRED', 'REVOKED')),
    expires_at             TIMESTAMPTZ  NOT NULL,
    claimed_by_student_id  UUID REFERENCES students(student_id) ON DELETE SET NULL,
    claimed_at             TIMESTAMPTZ,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CHECK (bound_admission_number IS NOT NULL OR bound_email IS NOT NULL OR bound_phone IS NOT NULL)
);
CREATE INDEX idx_invites_classroom_status ON classroom_invites(classroom_id, status);

-- 6. CLASS ENROLLMENTS (Teacher-Initiated Membership Roster)
CREATE TABLE class_enrollments (
    enrollment_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    classroom_id           UUID NOT NULL REFERENCES classrooms(classroom_id) ON DELETE CASCADE,
    student_id             UUID NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    invite_id              UUID REFERENCES classroom_invites(invite_id) ON DELETE SET NULL,
    status                 VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'
                           CHECK (status IN ('AWAITING_GUARDIAN_CONSENT', 'ACTIVE', 'REVOKED')),
    enrolled_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at             TIMESTAMPTZ,
    revoked_by_lecturer_id UUID REFERENCES lecturers(lecturer_id) ON DELETE SET NULL,
    CONSTRAINT uq_class_enrollments_pair UNIQUE (classroom_id, student_id)
);
CREATE INDEX idx_enrollments_student_active ON class_enrollments(student_id, status);

-- 7. STUDY TOPICS (Revision Library)
CREATE TABLE study_topics (
    study_topic_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_level           VARCHAR(16)  NOT NULL CHECK (exam_level IN ('KCPE', 'KCSE', 'KPSEA', 'KJSEA')),
    subject              VARCHAR(80)  NOT NULL,
    topic_slug           VARCHAR(128) NOT NULL UNIQUE,
    title                VARCHAR(180) NOT NULL,
    key_points_json      JSONB        NOT NULL DEFAULT '[]'::jsonb,
    exam_traps_json      JSONB        NOT NULL DEFAULT '[]'::jsonb,
    worked_example_latex TEXT,
    diagram_spec_json    JSONB,
    is_seeded            BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_study_topics_lookup ON study_topics(exam_level, subject, title);

-- 8. TEACHER BOOKS (Digital Jesma Commercial Catalog)
CREATE TABLE teacher_books (
    teacher_book_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecturer_id     UUID         NOT NULL REFERENCES lecturers(lecturer_id) ON DELETE RESTRICT,
    title           VARCHAR(200) NOT NULL,
    exam_level      VARCHAR(16)  NOT NULL CHECK (exam_level IN ('KCPE', 'KCSE', 'KPSEA', 'KJSEA')),
    subject         VARCHAR(80)  NOT NULL,
    price_kes       INTEGER      NOT NULL CHECK (price_kes >= 0),
    status          VARCHAR(24)  NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    published_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 9. EXAMINATIONS
CREATE TABLE examinations (
    examination_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecturer_id          UUID         NOT NULL REFERENCES lecturers(lecturer_id) ON DELETE RESTRICT,
    teacher_book_id      UUID REFERENCES teacher_books(teacher_book_id) ON DELETE SET NULL,
    source_exam_id       UUID REFERENCES examinations(examination_id) ON DELETE SET NULL,
    exam_code            VARCHAR(64)  NOT NULL UNIQUE,
    title                VARCHAR(200) NOT NULL,
    exam_level           VARCHAR(16)  NOT NULL CHECK (exam_level IN ('KCPE', 'KCSE', 'KPSEA', 'KJSEA')),
    subject              VARCHAR(80)  NOT NULL,
    duration_minutes     INTEGER      NOT NULL CHECK (duration_minutes BETWEEN 1 AND 240),
    quick_question_count INTEGER      CHECK (quick_question_count IS NULL OR quick_question_count > 0),
    is_public            BOOLEAN      NOT NULL DEFAULT FALSE,
    is_remedial          BOOLEAN      NOT NULL DEFAULT FALSE,
    version_number       INTEGER      NOT NULL DEFAULT 1 CHECK (version_number >= 1),
    published_at         TIMESTAMPTZ,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_examinations_public ON examinations(is_public, exam_level, subject) WHERE is_public = TRUE;
CREATE INDEX idx_examinations_lecturer ON examinations(lecturer_id, created_at DESC);

-- 10. EXAM QUESTIONS
CREATE TABLE exam_questions (
    question_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_id      UUID          NOT NULL REFERENCES examinations(examination_id) ON DELETE CASCADE,
    study_topic_id      UUID          NOT NULL REFERENCES study_topics(study_topic_id) ON DELETE RESTRICT,
    sequence_no         INTEGER       NOT NULL CHECK (sequence_no > 0),
    question_type       VARCHAR(24)   NOT NULL CHECK (question_type IN ('mcq', 'structured')),
    prompt_latex        TEXT          NOT NULL,
    diagram_spec_json   JSONB,
    marks               NUMERIC(6, 2) NOT NULL CHECK (marks > 0),
    correct_option_id   UUID,
    marking_points_json JSONB,
    model_answer_latex  TEXT,
    explanation_latex   TEXT,
    CONSTRAINT uq_exam_questions_seq UNIQUE (examination_id, sequence_no)
);
CREATE INDEX idx_exam_questions_topic ON exam_questions(examination_id, study_topic_id);

-- 11. MCQ OPTIONS (Canonical Anchor for Shuffle-Invariant Simama Clustering)
CREATE TABLE mcq_options (
    mcq_option_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id          UUID    NOT NULL REFERENCES exam_questions(question_id) ON DELETE CASCADE,
    canonical_label      CHAR(1) NOT NULL CHECK (canonical_label IN ('A', 'B', 'C', 'D', 'E')),
    option_text_latex    TEXT    NOT NULL,
    is_correct           BOOLEAN NOT NULL DEFAULT FALSE,
    distractor_rationale TEXT,
    CONSTRAINT uq_mcq_options_label UNIQUE (question_id, canonical_label)
);
CREATE INDEX idx_mcq_options_question ON mcq_options(question_id);

-- 12. EXAM WINDOWS (8:00 a.m. Collective Lock & Embargo Control)
CREATE TABLE exam_windows (
    exam_window_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    classroom_id           UUID        NOT NULL REFERENCES classrooms(classroom_id) ON DELETE CASCADE,
    examination_id         UUID        NOT NULL REFERENCES examinations(examination_id) ON DELETE RESTRICT,
    created_by_lecturer_id UUID        NOT NULL REFERENCES lecturers(lecturer_id) ON DELETE RESTRICT,
    sitting_mode           VARCHAR(24) NOT NULL CHECK (sitting_mode IN ('collective', 'normal', 'remedial')),
    opens_at               TIMESTAMPTZ NOT NULL,
    closes_at              TIMESTAMPTZ NOT NULL,
    embargo_enabled        BOOLEAN     NOT NULL DEFAULT TRUE,
    scheme_release_at      TIMESTAMPTZ,
    manual_released_at     TIMESTAMPTZ,
    max_attempts           INTEGER     NOT NULL DEFAULT 1 CHECK (max_attempts >= 1),
    live_lobby_state       VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED'
                           CHECK (live_lobby_state IN ('SCHEDULED', 'LOBBY', 'RUNNING', 'ENDED')),
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (closes_at > opens_at)
);
CREATE INDEX idx_exam_windows_classroom_time ON exam_windows(classroom_id, opens_at, closes_at);

-- 13. EXAM SESSIONS (Single-Attempt Collective Lock + Idempotent Submit)
CREATE TABLE exam_sessions (
    session_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_window_id    UUID REFERENCES exam_windows(exam_window_id) ON DELETE RESTRICT,
    examination_id    UUID          NOT NULL REFERENCES examinations(examination_id) ON DELETE RESTRICT,
    student_id        UUID REFERENCES students(student_id) ON DELETE SET NULL,
    guest_alias       VARCHAR(80),
    owner_token_hash  VARCHAR(128)  NOT NULL UNIQUE,
    attempt_kind      VARCHAR(24)   NOT NULL CHECK (attempt_kind IN ('collective', 'normal', 'remedial', 'quick')),
    status            VARCHAR(24)   NOT NULL DEFAULT 'IN_PROGRESS'
                      CHECK (status IN ('IN_PROGRESS', 'SUBMITTED', 'TIMED_OUT')),
    total_marks       NUMERIC(7, 2) NOT NULL DEFAULT 0,
    awarded_marks     NUMERIC(7, 2) NOT NULL DEFAULT 0,
    percentage_score  NUMERIC(5, 2) NOT NULL DEFAULT 0,
    knec_grade        VARCHAR(4),
    knec_points       INTEGER,
    integrity_status  VARCHAR(24)   NOT NULL DEFAULT 'CLEAN_RUN' CHECK (integrity_status IN ('CLEAN_RUN', 'FLAGGED')),
    overtime_seconds  INTEGER       NOT NULL DEFAULT 0 CHECK (overtime_seconds >= 0),
    share_id          VARCHAR(64)   UNIQUE,
    share_enabled     BOOLEAN       NOT NULL DEFAULT FALSE,
    started_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    expires_at        TIMESTAMPTZ   NOT NULL,
    submitted_at      TIMESTAMPTZ
);
-- CRITICAL: Enforces single-attempt lock per student in collective exam windows (QA-COMP-03 / QA-SYS-04)
CREATE UNIQUE INDEX uq_exam_sessions_window_student
    ON exam_sessions(exam_window_id, student_id)
    WHERE exam_window_id IS NOT NULL AND student_id IS NOT NULL;
-- Optimized for 00:00 server expiry sweep & teacher results queries
CREATE INDEX idx_exam_sessions_window_status ON exam_sessions(exam_window_id, status, attempt_kind);
CREATE INDEX idx_exam_sessions_expiry_sweep  ON exam_sessions(expires_at) WHERE status = 'IN_PROGRESS';

-- 14. SESSION RESPONSES (Atomic Item Answers + Simama Aggregation Index)
CREATE TABLE session_responses (
    session_response_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id                  UUID          NOT NULL REFERENCES exam_sessions(session_id) ON DELETE CASCADE,
    question_id                 UUID          NOT NULL REFERENCES exam_questions(question_id) ON DELETE RESTRICT,
    chosen_option_id            UUID REFERENCES mcq_options(mcq_option_id) ON DELETE SET NULL,
    displayed_option_order_json JSONB,
    response_text               TEXT,
    awarded_marks               NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (awarded_marks >= 0),
    is_correct                  BOOLEAN       NOT NULL DEFAULT FALSE,
    is_partial                  BOOLEAN       NOT NULL DEFAULT FALSE,
    grader_mode                 VARCHAR(16)   NOT NULL CHECK (grader_mode IN ('mcq', 'rubric', 'ai')),
    answered_at                 TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_session_responses_pair UNIQUE (session_id, question_id)
);
-- CRITICAL: Composite covering index for "Kama umefail Number 2, simama!" distractor aggregation (NFR-07)
CREATE INDEX idx_simama_distractor_agg
    ON session_responses(question_id, chosen_option_id, is_correct)
    INCLUDE (session_id, is_partial, awarded_marks);

-- 15. INTEGRITY EVENTS
CREATE TABLE integrity_events (
    integrity_event_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id           UUID        NOT NULL REFERENCES exam_sessions(session_id) ON DELETE CASCADE,
    event_type           VARCHAR(32) NOT NULL,
    disposition          VARCHAR(16) NOT NULL CHECK (disposition IN ('PREVENTED', 'BREACHED')),
    duration_ms          INTEGER     NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
    client_metadata_json JSONB,
    occurred_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_integrity_events_session ON integrity_events(session_id, occurred_at);

-- 16. SUBSCRIPTIONS
CREATE TABLE subscriptions (
    subscription_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id      UUID REFERENCES students(student_id) ON DELETE CASCADE,
    institution_id  UUID REFERENCES institutions(institution_id) ON DELETE CASCADE,
    teacher_book_id UUID REFERENCES teacher_books(teacher_book_id) ON DELETE RESTRICT,
    plan_code       VARCHAR(32) NOT NULL,
    seat_quota      INTEGER     NOT NULL DEFAULT 1 CHECK (seat_quota >= 1),
    status          VARCHAR(24) NOT NULL CHECK (status IN ('PENDING', 'ACTIVE', 'EXPIRED', 'CANCELLED')),
    starts_at       TIMESTAMPTZ NOT NULL,
    expires_at      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (student_id IS NOT NULL OR institution_id IS NOT NULL)
);
CREATE INDEX idx_subscriptions_active_student ON subscriptions(student_id, teacher_book_id, status, expires_at);

-- 17. MPESA TRANSACTIONS (Idempotent Daraja STK + B2C Ledger)
CREATE TABLE mpesa_transactions (
    mpesa_transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id      UUID REFERENCES subscriptions(subscription_id) ON DELETE RESTRICT,
    student_id           UUID REFERENCES students(student_id) ON DELETE SET NULL,
    lecturer_id          UUID REFERENCES lecturers(lecturer_id) ON DELETE RESTRICT,
    institution_id       UUID REFERENCES institutions(institution_id) ON DELETE SET NULL,
    tx_direction         VARCHAR(16) NOT NULL CHECK (tx_direction IN ('INBOUND_STK', 'OUTBOUND_B2C')),
    checkout_request_id  VARCHAR(96) NOT NULL UNIQUE,
    mpesa_receipt_no     VARCHAR(64) UNIQUE,
    phone_number         VARCHAR(24) NOT NULL,
    amount_kes           INTEGER     NOT NULL CHECK (amount_kes > 0),
    author_share_kes     INTEGER     NOT NULL DEFAULT 0 CHECK (author_share_kes >= 0),
    platform_fee_kes     INTEGER     NOT NULL DEFAULT 0 CHECK (platform_fee_kes >= 0),
    status               VARCHAR(24) NOT NULL DEFAULT 'PENDING'
                         CHECK (status IN ('PENDING', 'SETTLED', 'CANCELLED', 'FAILED')),
    result_code          VARCHAR(16),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    settled_at           TIMESTAMPTZ
);
CREATE INDEX idx_mpesa_lecturer_payout ON mpesa_transactions(lecturer_id, tx_direction, status);

-- 18. AUDIT LOGS (Append-Only Governance & Kenya DPA 2019 Trail)
CREATE TABLE audit_logs (
    audit_log_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_role    VARCHAR(32) NOT NULL,
    actor_id      UUID        NOT NULL,
    action_type   VARCHAR(64) NOT NULL,
    target_entity VARCHAR(64) NOT NULL,
    target_id     UUID        NOT NULL,
    payload_hash  VARCHAR(128),
    metadata_json JSONB,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_target ON audit_logs(target_entity, target_id, created_at DESC);
```

### SQLite 3 Compatibility Notes (`QA-INT-01`)
To preserve identical `up -> down -> up` migration parity in fast local/CI SQLite test runs:
- `UUID` maps to `TEXT` (generated application-side via `crypto.randomUUID()`), `TIMESTAMPTZ` maps to ISO-8601 `TEXT`, `JSONB` maps to `TEXT` (`CHECK (json_valid(...))`), and `INCLUDE` in `idx_simama_distractor_agg` degrades cleanly to a standard multi-column covering index `CREATE INDEX idx_simama_distractor_agg ON session_responses(question_id, chosen_option_id, is_correct, session_id)`.

---

## 3. Selective Denormalization & Concurrency Optimization

*(Dennis, Wixom & Roth Ch. 11, pp. 445–452)*

| Table | Denormalized / Derived Attribute | Source Relation | Justification & 8:00 a.m. / Simama Optimization | Consistency Mechanism |
| :--- | :--- | :--- | :--- | :--- |
| **`exam_sessions`** | `total_marks`, `awarded_marks`, `percentage_score`, `knec_grade`, `integrity_status` | `session_responses` + `integrity_events` | Cohort Merit Lists (`UC-22`) and `ResultView` reads execute 100× faster without summing 40 response rows per student on every page load. | Computed atomically inside the single `submitSession()` transaction; immutable once `SUBMITTED`. |
| **`examinations`** *(Redis Cache)* | Serialized `SanitizedExamDTO` (JSON) | `examinations` + `exam_questions` + `mcq_options` | During a 5,000-student 8:00 a.m. collective start storm (`NFR-05`), reading static sanitized paper templates from Redis eliminates 5,000 redundant multi-table joins. | Cache invalidated on paper version publish (`version_number` key suffix guarantees immutability). |

---

## 4. 3-Year Volumetric Sizing & Capacity Estimation (Gate 3 Check)

*(Dennis, Wixom & Roth Ch. 11, pp. 458–461)*

**Formula:**
$$\text{Total Table Size} = \text{Average Row Size (Bytes)} \times \text{Expected Year 3 Row Count} \times 1.35\ (\text{B-tree indexes, WAL & overhead factor})$$

**Growth Assumptions (Aligned with Phase 1 Economic Feasibility):**
- Year 1: 8 schools / 2,500 active B2C learners (~15,000 exam sessions, ~450,000 responses).
- Year 3: 50+ institutional campuses / 14,000+ active B2C learners (~350,000 exam sessions cumulative, ~10,500,000 responses at 30 Q/session avg, ~1,500,000 integrity events).

| Table Name | Avg Row Size (Bytes) | Expected Year 1 Rows | Expected Year 3 Cumulative Rows | Year 3 Storage (`RowSize × Rows × 1.35`) |
| :--- | ---: | ---: | ---: | ---: |
| `institutions` | 280 B | 12 | 80 | 0.03 MB |
| `lecturers` | 420 B | 180 | 1,200 | 0.68 MB |
| `students` | 360 B | 5,000 | 45,000 | 21.87 MB |
| `classrooms` | 260 B | 220 | 1,800 | 0.63 MB |
| `classroom_invites` | 320 B | 6,000 | 55,000 | 23.76 MB |
| `class_enrollments` | 180 B | 5,500 | 50,000 | 12.15 MB |
| `study_topics` | 2,400 B | 150 | 600 | 1.94 MB |
| `teacher_books` | 260 B | 60 | 450 | 0.16 MB |
| `examinations` | 340 B | 900 | 6,500 | 2.98 MB |
| `exam_questions` | 950 B | 25,000 | 180,000 | 230.85 MB |
| `mcq_options` | 280 B | 90,000 | 640,000 | 241.92 MB |
| `exam_windows` | 240 B | 1,200 | 12,000 | 3.89 MB |
| `exam_sessions` | 380 B | 25,000 | 350,000 | 179.55 MB |
| **`session_responses`** | **420 B** | **750,000** | **10,500,000** | **5,953.50 MB (~5.81 GB)** |
| **`integrity_events`** | **260 B** | **120,000** | **1,500,000** | **526.50 MB** |
| `subscriptions` | 220 B | 4,000 | 40,000 | 11.88 MB |
| `mpesa_transactions` | 300 B | 4,500 | 48,000 | 19.44 MB |
| `audit_logs` | 480 B | 50,000 | 600,000 | 388.80 MB |
| **Total Year 3 Primary Database Footprint** | — | — | **14,030,630 rows** | **~7.62 GB** *(incl. 1.35× index/WAL)* |

### Capacity & Lifecycle Recommendations
- **Working-Set RAM Fit:** Even at Year 3 scale (`~7.62 GB` total), hot active-window indexes (`idx_simama_distractor_agg`, `uq_exam_sessions_window_student`) fit comfortably inside a `16–32 GB` RAM PostgreSQL instance, preserving `<= 400ms` p95 storm SLAs.
- **Partitioning & Retention:** Range-partition `audit_logs` and `integrity_events` annually by `created_at`/`occurred_at` once exceeding `5M` rows, and archive anonymized expired logs >24 months to cold object storage while preserving financial `mpesa_transactions` for 7 years per Kenyan statutory tax retention.

### Gate 3 Sign-Off Checklist
- [x] Separated `core-engine`, `teacher-module`, `student-module` architecture with Functional Cohesion and Data Coupling (`07_architecture_and_structure_charts.md`).
- [x] Objective Gate 3 Decision Matrix comparing TypeScript/Node Monorepo vs. Java 21 Spring Boot.
- [x] Production PostgreSQL 16 DDL + SQLite parity notes + storm/Simama composite indexes.
- [x] 3-year volumetric sizing (`~7.62 GB`) verified with `1.35×` index/WAL factor.
- **Gate 3 Decision:** **APPROVED PENDING STACK SELECTION — Proceed to Phase 4: Implementation & Transition Planning.**
