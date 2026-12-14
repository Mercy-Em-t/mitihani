# Phase 2: Data Models, ERD & 3NF Normalization (`06_data_models_erd_3nf.md`)

> **Methodology:** Dennis, Wixom, & Roth — *Systems Analysis and Design (5th Edition)*, Chapter 6: Data Modeling (pp. 236–275)  
> **Document ID:** `MTI-SAD-P2-DATA-006`  
> **Machine-Validated Schemas:** [`schema_3nf.json`](./schema_3nf.json) & [`schemas_3nf/`](./schemas_3nf/) (18 relations verified in strict 3NF via `normalization_analyzer.py`)

---

## 1. Enterprise Entity-Relationship Diagram (Mermaid ERD)

```mermaid
erDiagram
    INSTITUTIONS ||--o{ LECTURERS : "affiliates"
    INSTITUTIONS ||--o{ CLASSROOMS : "scopes"
    INSTITUTIONS ||--o{ SUBSCRIPTIONS : "licenses_seats"
    INSTITUTIONS ||--o{ MPESA_TRANSACTIONS : "settles"

    LECTURERS ||--o{ CLASSROOMS : "owns"
    LECTURERS ||--o{ CLASSROOM_INVITES : "issues"
    LECTURERS ||--o{ TEACHER_BOOKS : "authors"
    LECTURERS ||--o{ EXAMINATIONS : "creates"
    LECTURERS ||--o{ EXAM_WINDOWS : "schedules"
    LECTURERS ||--o{ MPESA_TRANSACTIONS : "receives_b2c"

    CLASSROOMS ||--o{ CLASS_ENROLLMENTS : "contains"
    CLASSROOMS ||--o{ CLASSROOM_INVITES : "grants"
    CLASSROOMS ||--o{ EXAM_WINDOWS : "hosts"

    STUDENTS ||--o{ CLASS_ENROLLMENTS : "holds"
    STUDENTS ||--o{ CLASSROOM_INVITES : "claims"
    STUDENTS ||--o{ EXAM_SESSIONS : "sits"
    STUDENTS ||--o{ SUBSCRIPTIONS : "purchases"
    STUDENTS ||--o{ MPESA_TRANSACTIONS : "pays_stk"

    CLASSROOM_INVITES ||--o| CLASS_ENROLLMENTS : "activates"

    TEACHER_BOOKS ||--o{ EXAMINATIONS : "bundles"
    TEACHER_BOOKS ||--o{ SUBSCRIPTIONS : "entitles"

    STUDY_TOPICS ||--o{ EXAM_QUESTIONS : "categorizes"

    EXAMINATIONS ||--o{ EXAM_QUESTIONS : "comprises"
    EXAMINATIONS ||--o{ EXAMINATIONS : "remediates_from"
    EXAMINATIONS ||--o{ EXAM_WINDOWS : "scheduled_in"
    EXAMINATIONS ||--o{ EXAM_SESSIONS : "instantiates"

    EXAM_QUESTIONS ||--o{ MCQ_OPTIONS : "offers"
    EXAM_QUESTIONS ||--o{ SESSION_RESPONSES : "answered_in"

    MCQ_OPTIONS ||--o{ SESSION_RESPONSES : "chosen_as"

    EXAM_WINDOWS ||--o{ EXAM_SESSIONS : "governs"

    EXAM_SESSIONS ||--o{ SESSION_RESPONSES : "records"
    EXAM_SESSIONS ||--o{ INTEGRITY_EVENTS : "audits"

    SUBSCRIPTIONS ||--o{ MPESA_TRANSACTIONS : "funded_by"

    INSTITUTIONS {
        uuid institution_id PK
        varchar institution_code UK
        varchar name
        varchar plan_tier
        int seat_limit
        varchar county
        varchar status
        timestamptz created_at
    }

    LECTURERS {
        uuid lecturer_id PK
        uuid institution_id FK
        varchar full_name
        varchar email UK
        varchar phone_number UK
        text password_hash
        varchar tsc_number UK
        text kyc_document_ref
        varchar verification_status
        uuid verified_by_admin_id
        timestamptz verified_at
        varchar payout_phone
        int rev_share_tier_bps
        timestamptz created_at
    }

    STUDENTS {
        uuid student_id PK
        varchar full_name
        varchar email UK
        varchar phone_number UK
        text password_hash
        varchar admission_number
        date date_of_birth
        varchar guardian_phone
        varchar guardian_consent_status
        timestamptz guardian_consented_at
        varchar erasure_status
        timestamptz created_at
    }

    CLASSROOMS {
        uuid classroom_id PK
        uuid institution_id FK
        uuid lecturer_id FK
        varchar name
        varchar exam_level
        varchar subject
        int academic_year
        text classroom_pin_hash
        timestamptz pin_rotated_at
        varchar status
        timestamptz created_at
    }

    CLASS_ENROLLMENTS {
        uuid enrollment_id PK
        uuid classroom_id FK
        uuid student_id FK
        uuid invite_id FK
        varchar status
        timestamptz enrolled_at
        timestamptz revoked_at
        uuid revoked_by_lecturer_id FK
    }

    CLASSROOM_INVITES {
        uuid invite_id PK
        uuid classroom_id FK
        uuid issued_by_lecturer_id FK
        varchar invite_token_hash UK
        varchar bound_admission_number
        varchar bound_email
        varchar bound_phone
        int max_uses
        varchar status
        timestamptz expires_at
        uuid claimed_by_student_id FK
        timestamptz claimed_at
        timestamptz created_at
    }

    STUDY_TOPICS {
        uuid study_topic_id PK
        varchar exam_level
        varchar subject
        varchar topic_slug UK
        varchar title
        jsonb key_points_json
        jsonb exam_traps_json
        text worked_example_latex
        jsonb diagram_spec_json
        boolean is_seeded
        timestamptz created_at
    }

    TEACHER_BOOKS {
        uuid teacher_book_id PK
        uuid lecturer_id FK
        varchar title
        varchar exam_level
        varchar subject
        int price_kes
        varchar status
        timestamptz published_at
        timestamptz created_at
    }

    EXAMINATIONS {
        uuid examination_id PK
        uuid lecturer_id FK
        uuid teacher_book_id FK
        uuid source_exam_id FK
        varchar exam_code UK
        varchar title
        varchar exam_level
        varchar subject
        int duration_minutes
        int quick_question_count
        boolean is_public
        boolean is_remedial
        int version_number
        timestamptz published_at
        timestamptz created_at
    }

    EXAM_QUESTIONS {
        uuid question_id PK
        uuid examination_id FK
        uuid study_topic_id FK
        int sequence_no
        varchar question_type
        text prompt_latex
        jsonb diagram_spec_json
        numeric marks
        uuid correct_option_id
        jsonb marking_points_json
        text model_answer_latex
        text explanation_latex
    }

    MCQ_OPTIONS {
        uuid mcq_option_id PK
        uuid question_id FK
        char canonical_label
        text option_text_latex
        boolean is_correct
        text distractor_rationale
    }

    EXAM_WINDOWS {
        uuid exam_window_id PK
        uuid classroom_id FK
        uuid examination_id FK
        uuid created_by_lecturer_id FK
        varchar sitting_mode
        timestamptz opens_at
        timestamptz closes_at
        boolean embargo_enabled
        timestamptz scheme_release_at
        timestamptz manual_released_at
        int max_attempts
        varchar live_lobby_state
        timestamptz created_at
    }

    EXAM_SESSIONS {
        uuid session_id PK
        uuid exam_window_id FK
        uuid examination_id FK
        uuid student_id FK
        varchar guest_alias
        varchar owner_token_hash UK
        varchar attempt_kind
        varchar status
        numeric total_marks
        numeric awarded_marks
        numeric percentage_score
        varchar knec_grade
        int knec_points
        varchar integrity_status
        int overtime_seconds
        varchar share_id UK
        boolean share_enabled
        timestamptz started_at
        timestamptz expires_at
        timestamptz submitted_at
    }

    SESSION_RESPONSES {
        uuid session_response_id PK
        uuid session_id FK
        uuid question_id FK
        uuid chosen_option_id FK
        jsonb displayed_option_order_json
        text response_text
        numeric awarded_marks
        boolean is_correct
        boolean is_partial
        varchar grader_mode
        timestamptz answered_at
    }

    INTEGRITY_EVENTS {
        uuid integrity_event_id PK
        uuid session_id FK
        varchar event_type
        varchar disposition
        int duration_ms
        jsonb client_metadata_json
        timestamptz occurred_at
    }

    SUBSCRIPTIONS {
        uuid subscription_id PK
        uuid student_id FK
        uuid institution_id FK
        uuid teacher_book_id FK
        varchar plan_code
        int seat_quota
        varchar status
        timestamptz starts_at
        timestamptz expires_at
        timestamptz created_at
    }

    MPESA_TRANSACTIONS {
        uuid mpesa_transaction_id PK
        uuid subscription_id FK
        uuid student_id FK
        uuid lecturer_id FK
        uuid institution_id FK
        varchar tx_direction
        varchar checkout_request_id UK
        varchar mpesa_receipt_no UK
        varchar phone_number
        int amount_kes
        int author_share_kes
        int platform_fee_kes
        varchar status
        varchar result_code
        timestamptz created_at
        timestamptz settled_at
    }

    AUDIT_LOGS {
        uuid audit_log_id PK
        varchar actor_role
        uuid actor_id
        varchar action_type
        varchar target_entity
        uuid target_id
        varchar payload_hash
        jsonb metadata_json
        timestamptz created_at
    }
```

---

## 2. Normalization Proofs (`UNF -> 1NF -> 2NF -> 3NF`)

*(Dennis, Wixom & Roth Ch. 6, pp. 255–268)*

### 2.1 Unnormalized Baseline (`UNF` from `../mtihani` Prototype)
In the v1 prototype (`server/db/schema.ts`), papers and sittings were stored as coarse records containing repeating JSON arrays and mixed entity attributes:
```text
RAW_EXAM_SITTING (
  session_id, exam_code, exam_title, teacher_id, teacher_name, institution_name,
  student_name, student_phone,
  questions_json [ { question_id, topic_name, prompt, options: [ { option_id, text, rationale } ] } ],
  answers_json [ { question_id, chosen_option_id, displayed_order[], awarded_marks } ],
  integrity_events_json [ { event_type, disposition, duration_ms, occurred_at } ]
)
```
**Update Anomalies in UNF:**
- **1NF Violation:** Repeating groups (`questions_json`, `options[]`, `answers_json`, `integrity_events_json`) prevent atomic SQL indexing for `"Simama"` distractor clustering or audit querying.
- **2NF Partial Dependency Violation:** In a flattened `(session_id, question_id, mcq_option_id)` composite key, `prompt_latex` and `study_topic_id` depend only on `question_id` (part of the composite key), while `option_text_latex` and `distractor_rationale` depend only on `mcq_option_id`.
- **3NF Transitive Dependency Violation:** `session_id -> examination_id -> lecturer_id -> institution_id -> institution_name`; `question_id -> study_topic_id -> topic_title`; `student_id -> date_of_birth -> is_minor` (if stored redundantly).

### 2.2 Step 1 — First Normal Form (`1NF`: Eliminate Repeating Groups & Define Atomic Keys)
1. Extract repeating questions into `exam_questions` (`PK: question_id`) and repeating MCQ choices into `mcq_options` (`PK: mcq_option_id`).
2. Extract repeating student answers and per-question shuffled orders into `session_responses` (`PK: session_response_id`, `UK: (session_id, question_id)`).
3. Extract repeating telemetry events into `integrity_events` (`PK: integrity_event_id`).
4. Every relation has a single-valued atomic primary key and `has_repeating_groups = false`.

### 2.3 Step 2 — Second Normal Form (`2NF`: Eliminate Partial Functional Dependencies)
- Every non-key attribute in all 18 relations depends on the **entire primary key**.
- Specifically, in `session_responses`: `chosen_option_id`, `displayed_option_order_json`, `response_text`, `awarded_marks`, `is_correct`, `is_partial`, `grader_mode`, and `answered_at` depend on the full sitting-item pair `(session_id, question_id)` (surrogated by `session_response_id` with `UNIQUE(session_id, question_id)`), whereas `prompt_latex` and `marks` live solely in `exam_questions`, and `option_text_latex` / `distractor_rationale` live solely in `mcq_options`.
- Similarly, in `class_enrollments`, enrollment lifecycle state (`status`, `enrolled_at`, `revoked_at`) depends strictly on the `(classroom_id, student_id)` enrollment entity (`enrollment_id`, `UK: (classroom_id, student_id)`), while classroom metadata stays in `classrooms` and student profile stays in `students`.

### 2.4 Step 3 — Third Normal Form (`3NF`: Eliminate Transitive Dependencies)
- **Institution & Lecturer Separation:** `institution_name`, `plan_tier`, and `seat_limit` depend strictly on `institutions.institution_id`; `lecturers` holds only `institution_id` FK.
- **Topic Separation:** `study_topics` holds `title`, `subject`, `exam_level`, `worked_example_latex`, and `diagram_spec_json`; `exam_questions` holds only `study_topic_id` FK (zero `study_topic_id -> topic_title` transitive dependency inside `exam_questions`).
- **DPA Age Derivation:** `students` stores `date_of_birth` without a redundant `is_minor` boolean column (`date_of_birth -> is_minor` eliminated; minor check evaluated dynamically against `CURRENT_DATE - INTERVAL '18 years'`).
- **Commerce & Ledger Separation:** `teacher_books` stores `price_kes` and `lecturer_id`; `subscriptions` stores entitlement window; `mpesa_transactions` stores immutable settled financial amounts (`amount_kes`, `author_share_kes`, `platform_fee_kes`) keyed by `mpesa_transaction_id` (`UK: checkout_request_id`, `UK: mpesa_receipt_no`).

---

## 3. Core Data Dictionary (18 Entities)

| Table Name | Primary Key | Key Foreign / Unique Keys | Business Rule & Critical Columns |
| :--- | :--- | :--- | :--- |
| **`institutions`** | `institution_id` | `UK(institution_code)` | Multi-branch tenant (`Starter 60`, `Academy 300`, `Enterprise`), `seat_limit > 0`, `status` (`ACTIVE \| SUSPENDED`). |
| **`lecturers`** | `lecturer_id` | `FK(institution_id)`, `UK(email, phone_number, tsc_number)` | `verification_status` (`PENDING_VERIFICATION \| VERIFIED \| REJECTED \| SUSPENDED`), `rev_share_tier_bps` (`7500` or `8000`). |
| **`students`** | `student_id` | `UK(email, phone_number)` | `date_of_birth`, `guardian_phone`, `guardian_consent_status` (`NOT_REQUIRED \| AWAITING_GUARDIAN_CONSENT \| VERIFIED`), `erasure_status` (`ACTIVE \| ERASED`). |
| **`classrooms`** | `classroom_id` | `FK(institution_id, lecturer_id)` | `exam_level` (`KCPE \| KCSE \| KPSEA \| KJSEA`), `classroom_pin_hash`, `pin_rotated_at`. |
| **`class_enrollments`** | `enrollment_id` | `FK(classroom_id, student_id, invite_id)`, `UK(classroom_id, student_id)` | Teacher-initiated membership state (`AWAITING_GUARDIAN_CONSENT \| ACTIVE \| REVOKED`); prevents duplicate enrollment. |
| **`classroom_invites`** | `invite_id` | `FK(classroom_id, issued_by_lecturer_id, claimed_by_student_id)`, `UK(invite_token_hash)` | Single-use (`max_uses = 1`), bound identity (`bound_admission_number`, `bound_email`, `bound_phone`), `status` (`PENDING \| CLAIMED \| EXPIRED \| REVOKED`). |
| **`study_topics`** | `study_topic_id` | `UK(topic_slug)` | Revision library card (`key_points_json`, `exam_traps_json`, `worked_example_latex`, `diagram_spec_json`). |
| **`teacher_books`** | `teacher_book_id` | `FK(lecturer_id)` | Digital Jesma revision books (`price_kes >= 0`, `status`: `DRAFT \| PUBLISHED \| ARCHIVED`). |
| **`examinations`** | `examination_id` | `FK(lecturer_id, teacher_book_id, source_exam_id)`, `UK(exam_code)` | Supports `is_public`, `is_remedial`, `source_exam_id` (self-FK for 1-click remedial), `version_number`, `duration_minutes BETWEEN 1 AND 240`. |
| **`exam_questions`** | `question_id` | `FK(examination_id, study_topic_id)`, `UK(examination_id, sequence_no)` | `question_type` (`mcq \| structured`), `prompt_latex`, `marks > 0`, `correct_option_id`, `marking_points_json`. Never exposed pre-submit or under embargo. |
| **`mcq_options`** | `mcq_option_id` | `FK(question_id)`, `UK(question_id, canonical_label)` | Canonical option ID (`A–D`) anchoring shuffle-invariant `"Simama"` distractor clustering and `distractor_rationale`. |
| **`exam_windows`** | `exam_window_id` | `FK(classroom_id, examination_id, created_by_lecturer_id)` | `sitting_mode` (`collective \| normal \| remedial`), `[opens_at, closes_at]`, `embargo_enabled`, `scheme_release_at`, `manual_released_at`, `max_attempts`, `live_lobby_state`. |
| **`exam_sessions`** | `session_id` | `FK(exam_window_id, examination_id, student_id)`, `UK(owner_token_hash, share_id)`, partial `UK(exam_window_id, student_id)` | Single-attempt collective lock, `attempt_kind` (`collective \| normal \| remedial \| quick`), KNEC grade/points, `integrity_status` (`CLEAN_RUN \| FLAGGED`), `share_enabled` (default `false`). |
| **`session_responses`** | `session_response_id` | `FK(session_id, question_id, chosen_option_id)`, `UK(session_id, question_id)` | Atomic student response + `displayed_option_order_json`, `chosen_option_id` (canonical FK for Simama), `awarded_marks`, `grader_mode` (`mcq \| rubric \| ai`). |
| **`integrity_events`** | `integrity_event_id` | `FK(session_id)` | Append-only Soft Honor Guard stream (`disposition`: `PREVENTED \| BREACHED`, `duration_ms`). |
| **`subscriptions`** | `subscription_id` | `FK(student_id, institution_id, teacher_book_id)` | B2C book/term passes and B2B institutional seat blocks (`seat_quota`, `starts_at`, `expires_at`). |
| **`mpesa_transactions`** | `mpesa_transaction_id` | `FK(subscription_id, student_id, lecturer_id, institution_id)`, `UK(checkout_request_id, mpesa_receipt_no)` | Idempotent Daraja STK (`INBOUND_STK`) and B2C (`OUTBOUND_B2C`) ledger with settled `author_share_kes` & `platform_fee_kes`. |
| **`audit_logs`** | `audit_log_id` | — | Append-only governance log for KYC decisions, membership revocations, manual scheme releases, B2C payouts, and DPA Art. 40 erasures. |

---

## 4. Automated `normalization_analyzer.py` Verification (Gate 2 Check)

All 18 relations in [`schema_3nf.json`](./schema_3nf.json) were exported to [`schemas_3nf/`](./schemas_3nf/) and evaluated individually using `normalization_analyzer.py --file <relation>.json`.

**Exact Verbatim Verification Output:**

```text
institutions: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
lecturers: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
students: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
classrooms: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
class_enrollments: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
classroom_invites: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
study_topics: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
teacher_books: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
examinations: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
exam_questions: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
mcq_options: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
exam_windows: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
exam_sessions: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
session_responses: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
integrity_events: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
subscriptions: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
mpesa_transactions: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
audit_logs: 3NF (Third Normal Form) | 1NF=True 2NF=True 3NF=True | Schema is fully normalized to 3NF.
TOTAL RELATIONS VERIFIED IN STRICT 3NF: 18
```

### Gate 2 Sign-Off Checklist
- [x] All `FR-*` and `NFR-*` requirements traced to `MTIHANI_MASTER_SRS_ISO29148.md` and `BR-01..10`.
- [x] 5 highest-risk architectural flows specified with fully-dressed Normal, Sub-flow, and Exception paths.
- [x] All 6 DFD models (`dfd_model.json` + `dfd_l1_p1..p5.json`) pass `dfd_validator.py` with **0 errors, 0 warnings, and verified parent-child balancing**.
- [x] All 18 ERD relations pass `normalization_analyzer.py` in **strict 3NF**.
- **Gate 2 Decision:** **APPROVED — Proceed to Phase 3: System Design.**
