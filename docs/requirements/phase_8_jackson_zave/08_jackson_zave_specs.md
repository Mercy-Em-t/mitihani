# Phase 8: Jackson-Zave Formal Specification & Domain Model

> **Standard:** Michael Jackson & Pamela Zave (1997) Problem Frames / ISO/IEC/IEEE 29148:2018  
> **Verification Command:** `python C:\Users\user\.gemini\config\skills\requirements-engineering-protocol\scripts\jackson_zave_analyzer.py --file phase_8_jackson_zave/jackson_zave.json --json`  
> **Verified Output:** `"status": "PASS"`, `"total_specifications": 8`, `"total_errors": 0`, `"total_warnings": 0` (Exit Code: `0`)

---

## 1. Phenomenon Boundary Rules ($E \land S \implies R$)

Under Jackson-Zave Problem Frames, a software machine can only observe and constrain **Shared Phenomena ($s$)** at the machine–environment interface:
- **Environmental Phenomena ($e$):** Real-world events/intent controlled by humans, Safaricom, or physical classrooms. Requirements ($R$) may reference $e$; Specifications ($S$) **MUST NOT** reference $e$ directly.
- **Shared Interface Phenomena ($s$):** HTTP requests, tokens, callbacks, and rendered responses crossing the boundary. Both $R$ and $S$ may reference $s$.
- **Machine Phenomena ($m$):** Internal database rows, locks, clocks, and algorithms. Specifications ($S$) may reference $m$; Requirements ($R$) **MUST NOT** leak $m$.

```mermaid
flowchart LR
    ENV["Environment Domain (e): Students, Teachers, Guardians, Daraja, Classroom"]
    SH["Shared Interface (s): HTTP Requests, Tokens, Callbacks, Receipts, Heatmaps"]
    MCH["Machine Domain (m): Postgres Rows, RLS Guards, GradingEngine, Embargo Flags"]

    ENV <-->|"Observed & Constrained via"| SH
    SH <-->|"Executed by"| MCH
```

---

## 2. Verified Formal Specifications (`E ∧ S ⟹ R`)

### 2.1 `UC-15` — Post-Submit Marking Scheme Embargo Enforcement
- **Status:** `VALID` (`Verified (E and S implies R)`, Errors: `0`, Warnings: `0`)
- **Requirement ($R$):** Students submitting a collective timed assessment must receive their official score and grade immediately while worked solutions and marking breakdowns remain withheld until cohort release.
- **Environmental Assumption ($E$):** Verified educators configure scheduled collective windows accurately and students do not share external screen photos outside the digital boundary.
- **Machine Specification ($S$):** On `submit_request_event` or `result_fetch_request` for a session tied to a `scheduled_window_record` where `scheme_released_flag` is false and `current_utc_timestamp` is less than `scheme_release_at`, Machine shall emit `score_receipt_payload` with `scheme_status` set to `EMBARGOED` and omit `answer_key_fields`.
- **Phenomena Partition:**
  - $e$: `student_leaks_answers_on_whatsapp`, `teacher_bell_rings`
  - $s$: `submit_request_event`, `result_fetch_request`, `score_receipt_payload`, `scheme_status`, `answer_key_fields`
  - $m$: `scheduled_window_record`, `scheme_released_flag`, `current_utc_timestamp`, `scheme_release_at`

### 2.2 `UC-06` — Teacher-Initiated Classroom Membership & Bidirectional Isolation
- **Status:** `VALID` (`Verified (E and S implies R)`, Errors: `0`, Warnings: `0`)
- **Requirement ($R$):** Only students explicitly invited and activated by a classroom owner may access private classroom papers, and no educator may view rosters or results belonging to another educator.
- **Environmental Assumption ($E$):** Educators safeguard their authentication credentials and issue bound invites only to legitimate learners.
- **Machine Specification ($S$):** On `classroom_resource_request`, Machine shall verify `caller_identity_claim` against `classroom_owner_id` or active `classroom_membership_row` with status `ACTIVE`; any mismatch shall emit `http_403_forbidden` and append an `idor_audit_entry`.
- **Phenomena Partition:**
  - $e$: `rival_tutor_poaching_intent`, `student_transfers_physically`
  - $s$: `classroom_resource_request`, `http_403_forbidden`
  - $m$: `caller_identity_claim`, `classroom_owner_id`, `classroom_membership_row`, `idor_audit_entry`

### 2.3 `UC-10` — Canonical Grading Across Shuffled Options & Structured Rubrics
- **Status:** `VALID` (`Verified (E and S implies R)`, Errors: `0`, Warnings: `0`)
- **Requirement ($R$):** Every submitted candidate script must be graded accurately against the official paper scheme regardless of per-student option shuffling or external AI service interruptions.
- **Environmental Assumption ($E$):** Authoring teachers define accurate canonical option identifiers, keyword groups, and numeric tolerances during paper creation.
- **Machine Specification ($S$):** On `grade_submission_command`, Machine shall evaluate MCQ responses by matching `submitted_option_id` against `canonical_correct_option_id` independent of `session_option_order`, and evaluate structured responses via `external_ai_rubric_call` with an `8000ms` timeout falling back deterministically to `local_rubric_evaluator`.
- **Phenomena Partition:**
  - $e$: `neighbor_desk_peeking`, `ai_provider_outage`
  - $s$: `grade_submission_command`, `submitted_option_id`, `graded_result_payload`
  - $m$: `canonical_correct_option_id`, `session_option_order`, `external_ai_rubric_call`, `local_rubric_evaluator`

### 2.4 `UC-20` — Simama Question Failure Heatmap & Canonical Distractor Clustering
- **Status:** `VALID` (`Verified (E and S implies R)`, Errors: `0`, Warnings: `0`)
- **Requirement ($R$):** Educators reviewing a cohort exam must see exact question failure rates and dominant wrong-option misconception counts across all students regardless of shuffled option positions.
- **Environmental Assumption ($E$):** Students submit honest individual attempts so aggregate wrong-option patterns reflect genuine conceptual misconceptions.
- **Machine Specification ($S$):** On `simama_analytics_request` from verified `classroom_owner_id`, Machine shall aggregate `submitted_attempt_rows` excluding `remedial_kind_flag`, group wrong MCQ selections by `canonical_option_id` across all `session_option_order` permutations, and emit `item_heatmap_metrics` with ranked `fail_rate_pct`.
- **Phenomena Partition:**
  - $e$: `classroom_misconception_gap`, `teacher_chalkboard_debrief`
  - $s$: `simama_analytics_request`, `item_heatmap_metrics`, `fail_rate_pct`
  - $m$: `classroom_owner_id`, `submitted_attempt_rows`, `remedial_kind_flag`, `canonical_option_id`, `session_option_order`

### 2.5 `UC-13` — Anti-Bounce Submission & Unconditional `00:00` Auto-Submit
- **Status:** `VALID` (`Verified (E and S implies R)`, Errors: `0`, Warnings: `0`)
- **Requirement ($R$):** Rapid double-taps must never submit incomplete exams accidentally, while expired timers must always preserve and grade recorded candidate answers.
- **Environmental Assumption ($E$):** Candidate device maintains brief connectivity or client draft recovery transmits answers upon reconnection.
- **Machine Specification ($S$):** On `submit_session_command`, Machine shall return `cached_exam_result` idempotently if `submitted_at_column` is populated; if `current_utc_clock` is within `5000ms` of `session_expires_at`, Machine shall bypass `incomplete_ratio_guard` and persist graded answers atomically.
- **Phenomena Partition:**
  - $e$: `nervous_mobile_double_tap`, `exam_bell_expiry`
  - $s$: `submit_session_command`, `cached_exam_result`
  - $m$: `submitted_at_column`, `current_utc_clock`, `session_expires_at`, `incomplete_ratio_guard`

### 2.6 `UC-08` — Kenya DPA 2019 Minor Age-Gate & Guardian OTP Consent
- **Status:** `VALID` (`Verified (E and S implies R)`, Errors: `0`, Warnings: `0`)
- **Requirement ($R$):** Learners under eighteen years of age must not activate private classroom accounts until a parent or guardian provides verifiable consent.
- **Environmental Assumption ($E$):** Student enters truthful birth date and guardian possesses an active mobile phone capable of receiving OTP messages.
- **Machine Specification ($S$):** On `invite_claim_request` where `submitted_birth_date` indicates age under 18 years, Machine shall set `enrollment_state` to `AWAITING_GUARDIAN_CONSENT`, dispatch `otp_challenge_sms` to `guardian_phone_e164`, and activate membership only upon matching `guardian_otp_verification`.
- **Phenomena Partition:**
  - $e$: `underage_learner_parent_approval`, `kenya_dpa_statutory_duty`
  - $s$: `invite_claim_request`, `submitted_birth_date`, `otp_challenge_sms`, `guardian_otp_verification`
  - $m$: `enrollment_state`, `guardian_phone_e164`

### 2.7 `UC-23` — Idempotent M-Pesa STK Push Settlement & Revenue Split
- **Status:** `VALID` (`Verified (E and S implies R)`, Errors: `0`, Warnings: `0`)
- **Requirement ($R$):** Paid digital revision books must unlock reliably once mobile money payment succeeds without duplicate charges or lost credits.
- **Environmental Assumption ($E$):** Safaricom Daraja API delivers authentic signed callbacks or responds accurately to STK Query status checks.
- **Machine Specification ($S$):** On `daraja_stk_callback_webhook` with `result_code` zero, Machine shall lock `mpesa_transaction_row` matching unique `checkout_request_id`, transition status from `PENDING` to `SUCCEEDED` once, activate `student_subscription_row`, and credit `author_ledger_entry` at `8000` or `7500` basis points.
- **Phenomena Partition:**
  - $e$: `parent_enters_sim_pin`, `safaricom_network_retry`
  - $s$: `daraja_stk_callback_webhook`, `checkout_request_id`
  - $m$: `mpesa_transaction_row`, `student_subscription_row`, `author_ledger_entry`

### 2.8 `UC-11` — Self-Paced Effort-Gated Marking Scheme Unlock
- **Status:** `VALID` (`Verified (E and S implies R)`, Errors: `0`, Warnings: `0`)
- **Requirement ($R$):** Self-paced practice learners must demonstrate genuine attempt effort before viewing worked solutions and marking schemes.
- **Environmental Assumption ($E$):** Learner genuinely engages with questions during elapsed dwell time rather than idling to bypass effort thresholds.
- **Machine Specification ($S$):** On `normal_mode_submit_request`, Machine shall verify `answered_question_ratio >= 0.50` and `elapsed_dwell_seconds >= min_effort_seconds` before setting `scheme_status` to `UNLOCKED`; otherwise Machine shall emit `http_400_effort_required`.
- **Phenomena Partition:**
  - $e$: `student_peeking_temptation`, `genuine_practice_effort`
  - $s$: `normal_mode_submit_request`, `scheme_status`, `http_400_effort_required`
  - $m$: `answered_question_ratio`, `elapsed_dwell_seconds`, `min_effort_seconds`

---

## 3. Automated Validation Receipt (Exact JSON Summary)

```json
{
  "status": "PASS",
  "total_specifications": 8,
  "total_errors": 0,
  "total_warnings": 0
}
```
