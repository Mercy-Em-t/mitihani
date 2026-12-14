/**
 * 18 normalized 3NF relational tables + non-PII interaction_events stream
 * matching `docs/sad/phase_3_design/08_data_storage_design_ddl.md`.
 * Written cleanly in ANSI SQL compatible with both SQLite 3 (dev/CI) and PostgreSQL 16 (prod).
 */
export const PLATFORM_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS institutions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tier TEXT NOT NULL,
    seat_cap INTEGER NOT NULL,
    active_seats INTEGER NOT NULL DEFAULT 0,
    staff_verification_code TEXT NOT NULL,
    monthly_kes INTEGER NOT NULL DEFAULT 0,
    next_renewal_date TEXT NOT NULL,
    last_mpesa_receipt TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS lecturers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'VERIFIED_LECTURER',
    institution_id TEXT REFERENCES institutions(id) ON DELETE SET NULL,
    institution_name TEXT NOT NULL,
    subject_focus TEXT NOT NULL,
    tsc_number TEXT NOT NULL,
    kyc_status TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION',
    submitted_at TEXT NOT NULL,
    books_published INTEGER NOT NULL DEFAULT 0,
    pending_payout_kes INTEGER NOT NULL DEFAULT 0
  )`,

  `CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    admission_number TEXT NOT NULL UNIQUE,
    date_of_birth TEXT NOT NULL DEFAULT '2010-05-14',
    minor_consent TEXT NOT NULL DEFAULT 'PENDING_GUARDIAN_OTP',
    guardian_phone_masked TEXT NOT NULL DEFAULT '+254 7** *** 000',
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS classrooms (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL REFERENCES lecturers(id) ON DELETE CASCADE,
    institution_id TEXT REFERENCES institutions(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    level TEXT NOT NULL,
    subject TEXT NOT NULL,
    classroom_pin TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS classroom_invites (
    id TEXT PRIMARY KEY,
    classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    teacher_id TEXT NOT NULL REFERENCES lecturers(id) ON DELETE CASCADE,
    invite_code TEXT NOT NULL UNIQUE,
    bound_student_name TEXT NOT NULL,
    bound_admission_number TEXT NOT NULL,
    bound_guardian_phone TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING',
    expires_at TEXT NOT NULL,
    claimed_by_student_id TEXT REFERENCES students(id) ON DELETE SET NULL,
    claimed_at TEXT,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS class_enrollments (
    id TEXT PRIMARY KEY,
    classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    latest_score_pct REAL NOT NULL DEFAULT 0,
    enrolled_at TEXT NOT NULL,
    revoked_at TEXT,
    UNIQUE(classroom_id, student_id)
  )`,

  `CREATE TABLE IF NOT EXISTS study_topics (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    level TEXT NOT NULL,
    subject TEXT NOT NULL,
    summary TEXT NOT NULL,
    key_points_json TEXT NOT NULL,
    exam_traps_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS teacher_books (
    id TEXT PRIMARY KEY,
    lecturer_id TEXT NOT NULL REFERENCES lecturers(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    level TEXT NOT NULL,
    subject TEXT NOT NULL,
    price_kes INTEGER NOT NULL DEFAULT 0,
    moderation_status TEXT NOT NULL DEFAULT 'CLEARED',
    moderation_reason TEXT,
    escrow_held_kes INTEGER NOT NULL DEFAULT 0,
    reported_at TEXT,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS examinations (
    id TEXT PRIMARY KEY,
    exam_code TEXT NOT NULL UNIQUE,
    teacher_id TEXT REFERENCES lecturers(id) ON DELETE SET NULL,
    classroom_id TEXT REFERENCES classrooms(id) ON DELETE SET NULL,
    book_id TEXT REFERENCES teacher_books(id) ON DELETE SET NULL,
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    level TEXT NOT NULL,
    subject TEXT NOT NULL,
    description TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    total_marks REAL NOT NULL,
    is_public_practice INTEGER NOT NULL DEFAULT 0,
    is_remedial INTEGER NOT NULL DEFAULT 0,
    source_exam_id TEXT,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS exam_questions (
    id TEXT PRIMARY KEY,
    examination_id TEXT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    question_number INTEGER NOT NULL,
    question_type TEXT NOT NULL,
    topic TEXT NOT NULL,
    prompt TEXT NOT NULL,
    marks REAL NOT NULL,
    correct_option_id TEXT,
    model_answer TEXT,
    marking_points_json TEXT,
    explanation TEXT NOT NULL,
    UNIQUE(examination_id, question_number)
  )`,

  `CREATE TABLE IF NOT EXISTS mcq_options (
    id TEXT PRIMARY KEY,
    question_id TEXT NOT NULL REFERENCES exam_questions(id) ON DELETE CASCADE,
    option_id TEXT NOT NULL,
    text TEXT NOT NULL,
    is_correct INTEGER NOT NULL DEFAULT 0,
    rationale TEXT,
    UNIQUE(question_id, option_id)
  )`,

  `CREATE TABLE IF NOT EXISTS exam_windows (
    id TEXT PRIMARY KEY,
    examination_id TEXT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    teacher_id TEXT NOT NULL REFERENCES lecturers(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    window_start_at TEXT NOT NULL,
    window_end_at TEXT NOT NULL,
    release_policy TEXT NOT NULL DEFAULT 'manual_teacher',
    manual_released_at TEXT,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS exam_sessions (
    id TEXT PRIMARY KEY,
    owner_token TEXT NOT NULL,
    examination_id TEXT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    exam_window_id TEXT REFERENCES exam_windows(id) ON DELETE SET NULL,
    student_id TEXT REFERENCES students(id) ON DELETE SET NULL,
    student_name TEXT NOT NULL,
    admission_number TEXT,
    attempt_kind TEXT NOT NULL DEFAULT 'practice',
    window_mode TEXT NOT NULL DEFAULT 'fullscreen',
    option_order_json TEXT NOT NULL,
    started_at TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    submitted_at TEXT,
    time_taken_seconds INTEGER,
    score REAL,
    max_score REAL,
    percentage REAL,
    grade TEXT,
    grade_points INTEGER,
    integrity_status TEXT,
    prevented_count INTEGER NOT NULL DEFAULT 0,
    breach_count INTEGER NOT NULL DEFAULT 0,
    full_result_json TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS session_responses (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
    question_id TEXT NOT NULL REFERENCES exam_questions(id) ON DELETE CASCADE,
    question_number INTEGER NOT NULL,
    chosen_option_id TEXT,
    raw_response_text TEXT,
    is_correct INTEGER NOT NULL DEFAULT 0,
    is_partial INTEGER NOT NULL DEFAULT 0,
    is_blank INTEGER NOT NULL DEFAULT 1,
    awarded_marks REAL NOT NULL DEFAULT 0,
    max_marks REAL NOT NULL DEFAULT 1,
    is_remedial INTEGER NOT NULL DEFAULT 0,
    UNIQUE(session_id, question_id)
  )`,

  `CREATE TABLE IF NOT EXISTS integrity_events (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES exam_sessions(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    outcome TEXT NOT NULL DEFAULT 'BREACHED',
    detail TEXT,
    duration_ms INTEGER,
    occurred_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS subscriptions (
    id TEXT PRIMARY KEY,
    student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
    institution_id TEXT REFERENCES institutions(id) ON DELETE CASCADE,
    book_id TEXT REFERENCES teacher_books(id) ON DELETE SET NULL,
    plan_code TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS mpesa_transactions (
    id TEXT PRIMARY KEY,
    checkout_request_id TEXT NOT NULL UNIQUE,
    lecturer_id TEXT REFERENCES lecturers(id) ON DELETE SET NULL,
    institution_id TEXT REFERENCES institutions(id) ON DELETE SET NULL,
    gross_amount_kes INTEGER NOT NULL,
    rev_share_pct INTEGER NOT NULL DEFAULT 80,
    net_payout_kes INTEGER NOT NULL,
    mpesa_phone_masked TEXT NOT NULL,
    payout_status TEXT NOT NULL DEFAULT 'PENDING',
    settled_at TEXT,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    timestamp TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT NOT NULL,
    outcome TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS interaction_events (
    id TEXT PRIMARY KEY,
    occurred_at TEXT NOT NULL,
    actor_hash TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    session_id TEXT,
    examination_id TEXT,
    classroom_id TEXT,
    event_name TEXT NOT NULL,
    device_class TEXT NOT NULL DEFAULT 'desktop',
    props_json TEXT NOT NULL DEFAULT '{}'
  )`,

  // Critical composite indexes & single-attempt collective window constraint
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_single_window_attempt
     ON exam_sessions(exam_window_id, student_id)
     WHERE exam_window_id IS NOT NULL AND student_id IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS idx_simama_distractor_agg
     ON session_responses(question_id, chosen_option_id, is_correct, is_remedial)`,
  `CREATE INDEX IF NOT EXISTS idx_enrollments_lookup
     ON class_enrollments(classroom_id, student_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_interaction_event_time
     ON interaction_events(event_name, occurred_at)`,
];
