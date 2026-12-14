# Mtihani — Interaction Analytics & Autonomous Analytics Agent Specification

> **Purpose:** Instrument student and teacher interactions across Mtihani in strict compliance with **Kenya DPA 2019** (pseudonymous, zero-PII analytics stream, non-blocking ingestion) and specify the **Mtihani Analytics Agent** that continuously diagnoses pedagogical misconceptions, UX friction, funnel leaks, and anti-harvesting anomalies—generating actionable **Additive, Deductive, and Reinforcement** recommendations.

---

## 1. Design Principles

1. **Zero Interference with Exam Execution:** Analytics calls run via asynchronous batched beacons (`navigator.sendBeacon` / non-blocking fetch every `10s` or `<= 25` events, plus pagehide flush). An analytics outage or slowdown **never** blocks `startSession`, question navigation, or `submitSession`.
2. **DPA-Compliant Pseudonymization (Zero PII in Analytics Store):** `interaction_events` stores `actor_hash = HMAC-SHA256(daily_rotating_salt, user_or_session_subject)`—never raw student names, phone numbers, emails, or IP addresses.
3. **Canonical Reference Integrity:** Question events always log `canonical_question_id` and `canonical_option_id` alongside `display_slot` so shuffling options never corrupts analytics.
4. **Actionability Over Vanity Metrics:** Every tracked event maps directly to either **(a) a product UX bottleneck**, **(b) a `"Kama umefail Number 2, simama!"` pedagogical insight**, **(c) a growth/retention funnel step**, or **(d) a security/anti-harvesting detector**.

---

## 2. Behavioral Event Taxonomy

### 2.1 Student & Guest Interaction Events (`actor_role: 'student' | 'guest'`)

| Event Name | Trigger | Structured Metadata (`props_json`) | Question It Answers |
| :--- | :--- | :--- | :--- |
| `hall_viewed` | Landing on Exam Hall / Catalog | `{ filter_level, source_ref }` | Which exam levels (`KCPE`, `KCSE`, `KPSEA`, `KJSEA`) attract entry traffic? |
| `paper_previewed` | Opening exam briefing modal or book card | `{ paper_id, exam_code, mode_selected }` | Drop-off between browsing vs. starting a sitting? |
| `session_started` | Exam Hall session begins | `{ paper_id, mode, attempt_kind, is_classroom }` | Quick Sprint vs. Full Paper conversion and mobile vs. desktop split? |
| `question_viewed` | Leaving a question or switching cards | `{ question_id, question_number, dwell_ms, view_count }` | Which questions cause abnormal cognitive load (`dwell_ms` spikes)? |
| `option_selected` | First answer chosen on an item | `{ question_id, canonical_option_id, display_slot, latency_ms }` | Speed-clicking detection & completion pace per question. |
| `option_changed` | Changing an MCQ answer before submit | `{ question_id, from_option_id, to_option_id, was_correct_to_wrong }` | **Hesitation intelligence:** Are students second-guessing the right answer into a specific trap distractor? |
| `question_flagged` | Toggling "Flag for review" bookmark | `{ question_id, flagged_state }` | Perceived difficulty & uncertainty per topic. |
| `submit_modal_opened` | Opening submit confirmation modal | `{ answered_count, total_questions, remaining_seconds }` | When do students attempt to end papers early? |
| `submit_blocked_under_50` | Trying to open/submit while `<50%` complete | `{ answered_count, total_questions, modal_open_count }` | Measures early-abandonment or speed-harvesting attempts. |
| `jump_to_unanswered_clicked` | Clicking `Q#` pill or `Jump to Next Unanswered` | `{ from_question, to_question, source }` | Proves whether Answer Sheet / modal rescue tools help students finish blanks. |
| `session_submitted` | Paper graded (`manual` vs `timeout_auto`) | `{ mode, trigger, time_taken_seconds, unanswered_count, scheme_unlocked }` | True completion rate & effort-gate pass vs. fail ratio. |
| `strike_details_expanded` | Clicking `"Why was this flagged?"` | `{ integrity_status, prevented_count, breach_count }` | How many students audit their honor seal? |
| `marking_scheme_viewed` | Switching to Marking Scheme Review tab | `{ filter_tab, question_count, scheme_unlocked }` | Do students actually review mistakes after getting their grade? |
| `wrong_rationale_read` | Scrolling/expanding wrong-option rationale card | `{ question_id, chosen_option_id, topic }` | Engagement with per-option distractor feedback. |
| `library_topic_clicked` | Clicking `"Read Topic: <X>"` inside Review | `{ topic_slug, from_question_id, subject }` | In-App Revision Library conversion from missed questions. |
| `share_toggled_on` | Enabling public challenge link on Result Slip | `{ grade, integrity_status, mode }` | Correlation between `CLEAN_RUN` / grade and viral sharing. |
| `result_slip_downloaded` | Downloading 1080×1350 PNG Result Slip | `{ grade, integrity_status }` | Viral WhatsApp Status / TikTok export volume. |
| `challenge_link_clicked` | Opening `/share/:shareId` and clicking Sit Paper | `{ share_id, origin_paper_id, referrer }` | True K-factor / viral conversion loop! |

### 2.2 Teacher & Lecturer Interaction Events (`actor_role: 'lecturer' | 'institution_admin'`)

| Event Name | Trigger | Structured Metadata (`props_json`) | Question It Answers |
| :--- | :--- | :--- | :--- |
| `lecturer_verification_submitted` | Submitting KYC/institution onboarding | `{ institution_type, has_tsc }` | Onboarding funnel drop-off & review turnaround SLA. |
| `classroom_created` | Creating an isolated class cohort | `{ level, subject, cohort_size_est }` | Teacher activation speed post-verification. |
| `invite_issued` | Generating bound invite link or class PIN | `{ invite_method, batch_count }` | Preference between individual bound invites vs. classroom PINs. |
| `invite_claimed` | Student activating membership | `{ invite_method, requires_guardian_consent, time_to_claim_hours }` | Invite completion rate & DPA consent friction. |
| `exam_window_scheduled` | Publishing timed collective window (`8:00 a.m.`) | `{ release_policy, allow_retake, effort_gate_enabled }` | Adoption of `manual_teacher` vs `after_window` embargoes. |
| `embargo_released` | Teacher unlocking scheme manually | `{ hours_after_window, cohort_submitted_pct }` | Real classroom release timing behavior. |
| `simama_heatmap_viewed` | Opening Question Failure & Distractor tab | `{ exam_id, failed_q_count, top_fail_pct }` | Engagement with core `"Kama umefail Number 2, simama!"` workflow. |
| `distractor_cluster_expanded` | Clicking into a failing question's distractor bars | `{ question_id, dominant_wrong_option_id, dominant_share_pct }` | Which distractor insights teachers inspect deepest. |
| `remedial_quiz_generated` | Clicking 1-Click Remedial Quiz for `<60%` topics | `{ source_exam_id, selected_topics_count, target_students_count }` | Conversion from insight -> pedagogical intervention! |
| `merit_csv_exported` | Downloading class merit sheet CSV | `{ exam_id, row_count }` | Administrative reporting retention driver. |

---

## 3. Storage Schema & Rollup Views (`interaction_events`)

Add alongside the 3NF core DDL in `docs/sad/phase_3_design/08_data_storage_design_ddl.md`:

```sql
-- Dedicated append-only behavioral stream (monthly range partitioned in PostgreSQL 16)
CREATE TABLE interaction_events (
  id                UUID NOT NULL DEFAULT gen_random_uuid(),
  occurred_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_hash        CHAR(64) NOT NULL,           -- HMAC pseudonym (zero raw PII)
  actor_role        VARCHAR(24) NOT NULL,        -- guest | student | lecturer | institution_admin
  session_id        UUID,                        -- Optional ExamSession correlation
  examination_id    UUID,
  classroom_id      UUID,
  event_name        VARCHAR(64) NOT NULL,
  device_class      VARCHAR(16) NOT NULL,        -- mobile | tablet | desktop
  props_json        JSONB NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);

CREATE INDEX idx_ie_event_time ON interaction_events (event_name, occurred_at DESC);
CREATE INDEX idx_ie_exam_event ON interaction_events (examination_id, event_name, occurred_at DESC);
CREATE INDEX idx_ie_session    ON interaction_events (session_id) WHERE session_id IS NOT NULL;
```

### Core Analytical Views Queryable by the Analytics Agent
1. **`v_funnel_conversion`:** Daily/weekly conversion from `hall_viewed` → `paper_previewed` → `session_started` → `session_submitted` → `marking_scheme_viewed` → `share_toggled_on` / `result_slip_downloaded` → `challenge_link_clicked`.
2. **`v_question_friction`:** Per-question `fail_rate_pct`, `median_dwell_ms`, `option_change_rate`, `right_to_wrong_flip_pct`, and `flagged_rate`.
3. **`v_simama_misconceptions`:** Per-question canonical distractor shares paired with teacher `simama_heatmap_viewed` and `remedial_quiz_generated` follow-through.
4. **`v_ux_guard_metrics`:** Counts of `submit_blocked_under_50`, `jump_to_unanswered_clicked` completion uplift, and `strike_details_expanded` rate.

---

## 4. The Autonomous Mtihani Analytics Agent (`mtihani-analytics-reporter`)

### 4.1 Agent Charter & Security Boundary
- **Role:** Read-only analytical intelligence & executive/pedagogical report generator running on a scheduled cadence (daily anomaly sweep + weekly executive digest) or on-demand for Product/Institution leads.
- **Strict Sandbox Guardrails:**
  - Connects strictly via a **read-only PostgreSQL role** (`mtihani_analytics_ro`) granted `SELECT` **only** on `interaction_events` (non-PII `actor_hash`), `v_*` aggregate views, `examinations`, `exam_questions`, `mcq_options`, and `study_topics`.
  - **Denied access** to `students`, `lecturers`, raw emails, phones, `password_hash`, `mpesa_transactions` payer numbers, and `exam_sessions` raw tokens.

### 4.2 Automated Diagnostic Rules & Anomaly Triggers

| Trigger ID | Rule Condition | Automated Diagnosis | Recommended Classification |
| :--- | :--- | :--- | :--- |
| **`ANOM-Q-AMBIG`** | `fail_rate > 65%` AND `median_dwell_ms > 2.2 * paper_median` AND `right_to_wrong_flip_pct > 20%` AND single distractor `< 40%` (even spread across all 3 wrong options) | Question wording or diagram may be ambiguous rather than measuring a genuine misconception. | **Deductive / Refine** (Review & rewrite item stem or diagram clarity) |
| **`ANOM-SIMAMA-TRAP`** | `fail_rate > 45%` AND one single `canonical_option_id` captures `>= 55%` of all wrong responses | Textbook **"Kama umefail Number 2, simama!"** misconception magnet identified! | **Reinforcement / Pedagogical** (Highlight distractor rationale in Simama report + auto-suggest 1-click remedial drill + cross-link Study Topic) |
| **`ANOM-SUBMIT-FRICTION`** | `submit_blocked_under_50` occurs on `> 12%` of active sessions OR users drop off after hitting lock without `jump_to_unanswered_clicked` | Students are confused by remaining blank questions or paper length is mismatched to timer. | **Deductive / UX** (Shorten Quick Sprint or sharpen Answer Sheet unanswered callouts) |
| **`ANOM-FUNNEL-VIRAL`** | `session_submitted` high & `CLEAN_RUN` high (`>70%`) BUT `result_slip_downloaded + share_toggled_on < 5%` | Sharing friction or CTA buried below Result Slip fold on mobile viewports. | **Additive / Growth** (Elevate challenge CTA or preview card before fold) |
| **`ANOM-HARVEST-PROBE`** | Burst of `session_started` → `session_submitted` with `< 20%` duration or rapid sequential `marking_scheme_viewed` calls across distinct papers | Suspected automated or manual marking-scheme scraping probe. | **Reinforcement / Security** (Tighten rate limit window, verify effort gate triggered `scheme_unlocked = false`) |
| **`ANOM-TEACHER-CHURN`** | Verified teacher creates class + exam, views `simama_heatmap_viewed`, but never clicks `remedial_quiz_generated` across 3+ exams | Teacher sees problem on Question 2 but remedial flow has friction. | **Additive / Workflow** (Streamline 1-click remedial quiz into a pre-filled single modal) |

### 4.3 Standard Report Output Format (Generated Weekly / Per-Cohort)
Every report generated by `mtihani-analytics-reporter` outputs four concise sections:
1. **Health & Conversion Pulse:** Funnel %, `CLEAN_RUN` %, `00:00` auto-submit vs. manual submit split, mobile vs. desktop latency, embargo compliance (`0` leaked schemes).
2. **Top 5 `"Kama umefail Number 2, simama!"` Insights:** Ranked questions by fail rate + dominant canonical distractor + right-to-wrong hesitation flip rate.
3. **Triggered Anomaly Alerts:** Exact rules fired (`ANOM-*`) with quantified metric evidence.
4. **Actionable Next Iteration Plan:** Automatically grouped into **Additive** (new high-leverage features), **Deductive** (friction/noise to cut), and **Reinforcement** (winning flows to strengthen).
