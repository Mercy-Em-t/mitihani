import crypto from 'node:crypto';
import type { IDatabasePool } from '../modules/core-engine/db/pool.ts';
import {
  gradeQuestionCanonical,
  KnecGradeCalculator,
} from '../modules/core-engine/domain/grading.ts';
import {
  hashActorPseudonym,
  PasswordHasher,
} from '../modules/core-engine/security/auth.ts';

export async function seedPlatformDatabase(pool: IDatabasePool): Promise<void> {
  const existing = await pool.query<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM institutions'
  );
  if (Number(existing.rows[0]?.cnt ?? 0) > 0) {
    return;
  }

  const demoPasswordHash = PasswordHasher.hash('Mtihani2026!');
  const now = new Date();
  const nowIso = now.toISOString();
  const inTwoHoursIso = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();
  const oneHourAgoIso = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const inviteExpiryIso = new Date(now.getTime() + 72 * 60 * 60 * 1000).toISOString();

  await pool.withTransaction(async (tx) => {
    // 1. Institutions
    await tx.query(
      `INSERT INTO institutions (id, name, tier, seat_cap, active_seats, staff_verification_code, monthly_kes, next_renewal_date, last_mpesa_receipt, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        'inst-rva',
        'Rift Valley Star Academy',
        'Academy 300',
        300,
        248,
        'RVA-STAFF-8421',
        15000,
        '2027-01-05',
        'TK84MPX91Q',
        nowIso,
      ]
    );
    await tx.query(
      `INSERT INTO institutions (id, name, tier, seat_cap, active_seats, staff_verification_code, monthly_kes, next_renewal_date, last_mpesa_receipt, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        'inst-nsh',
        'Nairobi Science Tuition Hub',
        'Starter 60',
        60,
        54,
        'NSH-STAFF-3094',
        4500,
        '2027-01-12',
        'TK91RPL20Z',
        nowIso,
      ]
    );

    // 2. Lecturers & Staff Accounts (Teachers + Institution Admin + Platform Admin + Analytics Reporter)
    const staffRows = [
      [
        'lec-wambui',
        'Mwalimu Grace Wambui',
        'grace.wambui@rva.ac.ke',
        demoPasswordHash,
        'VERIFIED_LECTURER',
        'inst-rva',
        'Rift Valley Star Academy',
        'KCPE & KCSE Mathematics',
        'TSC-482910',
        'VERIFIED',
        '2026-11-18',
        3,
        18400,
      ],
      [
        'lec-kamau',
        'Mr. Peter Kamau',
        'p.kamau@rva.ac.ke',
        demoPasswordHash,
        'VERIFIED_LECTURER',
        'inst-rva',
        'Rift Valley Star Academy',
        'KCSE Chemistry & Physics',
        'TSC-519304',
        'PENDING_VERIFICATION',
        '2026-12-14',
        0,
        0,
      ],
      [
        'lec-mutua',
        'Dr. Brian Mutua',
        'brian@mutuamath.co.ke',
        demoPasswordHash,
        'VERIFIED_LECTURER',
        null,
        'Independent Tutor • Machakos',
        'KCSE Mathematics Paper 1',
        'TSC-603112',
        'PENDING_VERIFICATION',
        '2026-12-14',
        0,
        0,
      ],
      [
        'lec-awino',
        'Md. Faith Achieng',
        'f.achieng@nsh.co.ke',
        demoPasswordHash,
        'VERIFIED_LECTURER',
        'inst-nsh',
        'Nairobi Science Tuition Hub',
        'Biology & Integrated Science',
        'TSC-398441',
        'VERIFIED',
        '2026-12-01',
        2,
        11200,
      ],
      [
        'adm-rva',
        'Principal Samuel Kiptoo',
        'principal@rva.ac.ke',
        demoPasswordHash,
        'INSTITUTION_ADMIN',
        'inst-rva',
        'Rift Valley Star Academy',
        'Academic Administration',
        'TSC-200118',
        'VERIFIED',
        '2026-10-01',
        0,
        0,
      ],
      [
        'adm-ops',
        'Mtihani Platform Ops',
        'ops@mtihani.ke',
        demoPasswordHash,
        'PLATFORM_ADMIN',
        null,
        'Mtihani Platform Governance',
        'Platform Operations',
        'SYS-001',
        'VERIFIED',
        '2026-10-01',
        0,
        0,
      ],
      [
        'ana-rep',
        'Mtihani Analytics Reporter',
        'analytics@mtihani.ke',
        demoPasswordHash,
        'ANALYTICS_REPORTER',
        null,
        'Mtihani Zero-PII Analytics',
        'Behavioral & Simama Intelligence',
        'SYS-ANA',
        'VERIFIED',
        '2026-10-01',
        0,
        0,
      ],
    ];
    for (const r of staffRows) {
      await tx.query(
        `INSERT INTO lecturers (id, name, email, password_hash, role, institution_id, institution_name, subject_focus, tsc_number, kyc_status, submitted_at, books_published, pending_payout_kes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        r
      );
    }

    // 3. Students
    const studentRows = [
      ['stu-amina', 'Amina Wanjiku', 'amina@rva.ac.ke', demoPasswordHash, 'ADM-2041', '2009-04-10', 'VERIFIED', '+254 7** *** 218', nowIso],
      ['stu-kiprop', 'Kevin Kiprop', 'kevin@rva.ac.ke', demoPasswordHash, 'ADM-2042', '2009-07-19', 'VERIFIED', '+254 7** *** 904', nowIso],
      ['stu-njoroge', 'Faith Njoroge', 'faith@rva.ac.ke', demoPasswordHash, 'ADM-2043', '2010-02-22', 'PENDING_GUARDIAN_OTP', '+254 7** *** 551', nowIso],
      ['stu-otieno', 'Daniel Otieno', 'daniel@rva.ac.ke', demoPasswordHash, 'ADM-2044', '2010-08-05', 'PENDING_GUARDIAN_OTP', '+254 7** *** 117', nowIso],
      ['stu-outsider', 'Outsider Candidate', 'outsider@school.ke', demoPasswordHash, 'ADM-9999', '2008-01-12', 'VERIFIED', '+254 7** *** 999', nowIso],
    ];
    for (const s of studentRows) {
      await tx.query(
        `INSERT INTO students (id, name, email, password_hash, admission_number, date_of_birth, minor_consent, guardian_phone_masked, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        s
      );
    }

    // 4. Classrooms, Enrollments, and Bound Invites
    await tx.query(
      `INSERT INTO classrooms (id, teacher_id, institution_id, name, level, subject, classroom_pin, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      ['cls-std8-east', 'lec-wambui', 'inst-rva', 'Standard 8 East — Morning Maths', 'KCPE', 'Mathematics', '482910', nowIso]
    );
    await tx.query(
      `INSERT INTO classrooms (id, teacher_id, institution_id, name, level, subject, classroom_pin, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      ['cls-nsh-bio', 'lec-awino', 'inst-nsh', 'KCSE Form 4 Biology', 'KCSE', 'Biology', '910422', nowIso]
    );

    await tx.query(
      `INSERT INTO class_enrollments (id, classroom_id, student_id, status, latest_score_pct, enrolled_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      ['enr-amina', 'cls-std8-east', 'stu-amina', 'ACTIVE', 82, nowIso]
    );
    await tx.query(
      `INSERT INTO class_enrollments (id, classroom_id, student_id, status, latest_score_pct, enrolled_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      ['enr-kiprop', 'cls-std8-east', 'stu-kiprop', 'ACTIVE', 54, nowIso]
    );
    await tx.query(
      `INSERT INTO class_enrollments (id, classroom_id, student_id, status, latest_score_pct, enrolled_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      ['enr-otieno', 'cls-std8-east', 'stu-otieno', 'ACTIVE', 41, nowIso]
    );

    await tx.query(
      `INSERT INTO classroom_invites (id, classroom_id, teacher_id, invite_code, bound_student_name, bound_admission_number, bound_guardian_phone, status, expires_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      ['inv-faith', 'cls-std8-east', 'lec-wambui', 'INV-2043-9F3K', 'Faith Njoroge', 'ADM-2043', '+254 7** *** 551', 'PENDING', inviteExpiryIso, nowIso]
    );

    // 5. Teacher Books, Examinations & Questions
    await tx.query(
      `INSERT INTO teacher_books (id, lecturer_id, title, level, subject, price_kes, moderation_status, moderation_reason, escrow_held_kes, reported_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      ['book-1', 'lec-wambui', 'KCSE 2019–2023 Top Mark Photocopy Pack', 'KCSE', 'Mathematics', 250, 'FLAGGED', 'Automated similarity match against external publisher scan (82% text overlap).', 12600, '2026-12-14 09:14 EAT', nowIso]
    );
    await tx.query(
      `INSERT INTO teacher_books (id, lecturer_id, title, level, subject, price_kes, moderation_status, moderation_reason, escrow_held_kes, reported_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      ['book-2', 'lec-wambui', 'Standard 8 Perimeter & Volume Visual Drills', 'KCPE', 'Mathematics', 200, 'CLEARED', 'Original diagrams verified clean during spot-check.', 0, '2026-12-12 16:40 EAT', nowIso]
    );

    // Collective Class Exam (EMBARGOED window)
    await tx.query(
      `INSERT INTO examinations (id, exam_code, teacher_id, classroom_id, book_id, code, title, level, subject, description, duration_minutes, total_marks, is_public_practice, is_remedial, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        'exam-kcpe-503',
        'KCPE-503-CLS',
        'lec-wambui',
        'cls-std8-east',
        'book-2',
        'KCPE 503',
        'Friday 8:00 a.m. Collective Mathematics Mock',
        'KCPE',
        'Mathematics',
        'Collective classroom examination for Standard 8 East with server-enforced marking scheme embargo.',
        20,
        4,
        0,
        0,
        nowIso,
      ]
    );

    // Public Nostalgia Practice Exam (effort_gated)
    await tx.query(
      `INSERT INTO examinations (id, exam_code, teacher_id, classroom_id, book_id, code, title, level, subject, description, duration_minutes, total_marks, is_public_practice, is_remedial, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        'exam-kcpe-pub',
        'NOSTALGIA-503',
        'lec-wambui',
        null,
        null,
        'KCPE 2023',
        'Could You Still Pass KCPE Math Today? (Public Quick Sprint)',
        'KCPE',
        'Mathematics',
        'Open nostalgia sprint with per-option distractor rationales gated behind genuine 70% completion effort.',
        10,
        4,
        1,
        0,
        nowIso,
      ]
    );

    const insertQuestions = async (examId: string, prefix: string) => {
      const qs = [
        {
          id: `${prefix}-q1`,
          num: 1,
          topic: 'Place Value',
          prompt: 'What is the total value of digit $7$ in the number $4,873,295$?',
          correct: 'b',
          explanation: 'Digit $7$ sits in the ten-thousands place: $$7 \\times 10,000 = 70,000$$',
          opts: [
            ['a', '$700,000$', 0, '$7$ is in the ten-thousands place, not hundred-thousands ($8$).'],
            ['b', '$70,000$', 1, null],
            ['c', '$7,000$', 0, '$7,000$ corresponds to the thousands place (occupied by $3$).'],
            ['d', '$700$', 0, '$700$ is the hundreds place value.'],
          ],
        },
        {
          id: `${prefix}-q2`,
          num: 2,
          topic: 'Commercial Arithmetic',
          prompt: 'A jacket bought for $\\text{KES } 1,600$ was marked at $\\text{KES } 2,400$ and sold at a $10\\%$ discount. What was the percentage profit?',
          correct: 'a',
          explanation: '$$\\begin{aligned} \\text{Selling Price} &= 0.9 \\times 2,400 = \\text{KES } 2,160 \\\\ \\text{Profit} &= 2,160 - 1,600 = \\text{KES } 560 \\\\ \\% \\text{ Profit} &= \\frac{560}{1,600} \\times 100\\% = 35\\% \\end{aligned}$$',
          opts: [
            ['a', '$35\\%$', 1, null],
            ['b', '$30\\%$', 0, 'Deducted $10\\%$ from a $40\\%$ figure instead of discounting the marked price $\\text{KES } 2,400$.'],
            ['c', '$40\\%$', 0, 'Trap: subtracted $10\\%$ discount straight from the $50\\%$ markup instead of discounting marked price.'],
            ['d', '$50\\%$', 0, 'Forgot to apply the $10\\%$ sale discount before finding profit.'],
          ],
        },
        {
          id: `${prefix}-q3`,
          num: 3,
          topic: 'Fractions & BODMAS',
          prompt: 'Work out: $$\\left(\\frac{3}{4} + \\frac{1}{2}\\right) \\times \\frac{2}{5}$$',
          correct: 'a',
          explanation: 'Evaluate brackets first: $$\\left(\\frac{3+2}{4}\\right) \\times \\frac{2}{5} = \\frac{5}{4} \\times \\frac{2}{5} = \\frac{1}{2}$$',
          opts: [
            ['a', '$\\frac{1}{2}$', 1, null],
            ['b', '$\\frac{2}{5}$', 0, 'Treated $\\frac{3}{4} + \\frac{1}{2}$ as $1$ instead of $\\frac{5}{4}$.'],
            ['c', '$\\frac{3}{10}$', 0, 'Multiplied $\\frac{3}{4} \\times \\frac{2}{5}$ first and dropped the $+\\frac{1}{2}$ inside the brackets.'],
            ['d', '$\\frac{5}{8}$', 0, 'Added numerators and denominators directly instead of using common denominator $4$.'],
          ],
        },
        {
          id: `${prefix}-q4`,
          num: 4,
          topic: 'Measurement & Perimeter',
          prompt: 'Calculate the perimeter of a closed semicircle whose diameter is $14\\text{ cm}$. (Take $\\pi = \\frac{22}{7}$)',
          correct: 'b',
          explanation: 'Add curved half-circumference and straight diameter: $$P = \\frac{1}{2}\\pi d + d = 22 + 14 = 36\\text{ cm}$$',
          opts: [
            ['a', '$22\\text{ cm}$', 0, '$22\\text{ cm}$ is only the curved arc; remember to add the straight $14\\text{ cm}$ diameter!'],
            ['b', '$36\\text{ cm}$', 1, null],
            ['c', '$44\\text{ cm}$', 0, '$44\\text{ cm}$ is the circumference of a full circle, not a semicircle.'],
            ['d', '$58\\text{ cm}$', 0, 'Added full-circle circumference ($44\\text{ cm}$) to the diameter ($14\\text{ cm}$).'],
          ],
        },
      ];

      for (const q of qs) {
        await tx.query(
          `INSERT INTO exam_questions (id, examination_id, question_number, question_type, topic, prompt, marks, correct_option_id, explanation)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [q.id, examId, q.num, 'mcq', q.topic, q.prompt, 1, q.correct, q.explanation]
        );
        for (const o of q.opts) {
          await tx.query(
            `INSERT INTO mcq_options (id, question_id, option_id, text, is_correct, rationale)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [`${q.id}-${o[0]}`, q.id, o[0], o[1], o[2], o[3]]
          );
        }
      }
    };

    await insertQuestions('exam-kcpe-503', 'c503');
    await insertQuestions('exam-kcpe-pub', 'pub503');

    // 6. Collective 8:00 AM Exam Window (EMBARGOED)
    await tx.query(
      `INSERT INTO exam_windows (id, examination_id, classroom_id, teacher_id, title, window_start_at, window_end_at, release_policy, manual_released_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        'win-friday-8am',
        'exam-kcpe-503',
        'cls-std8-east',
        'lec-wambui',
        'Friday 8:00 a.m. Collective Mathematics Mock',
        oneHourAgoIso,
        inTwoHoursIso,
        'manual_teacher',
        null,
        nowIso,
      ]
    );

    // 7. Seed 10 primary historical student responses (student_id = NULL so demo students can sit fresh)
    // Giving Q2 ~70% fail rate with Trap C as dominant distractor ("Kama umefail Number 2, simama!")
    const qCatalog = [
      { id: 'c503-q1', number: 1, topic: 'Place Value', prompt: 'Total value of 7', correct: 'b' },
      { id: 'c503-q2', number: 2, topic: 'Commercial Arithmetic', prompt: 'Discount profit %', correct: 'a' },
      { id: 'c503-q3', number: 3, topic: 'Fractions & BODMAS', prompt: '(3/4 + 1/2) × 2/5', correct: 'a' },
      { id: 'c503-q4', number: 4, topic: 'Measurement & Perimeter', prompt: 'Semicircle perimeter', correct: 'b' },
    ];

    for (let i = 1; i <= 10; i++) {
      const sid = `seed-sess-${i}`;
      const ansQ1 = i <= 8 ? 'b' : 'a';
      const ansQ2 = i <= 3 ? 'a' : i <= 8 ? 'c' : 'b'; // 7/10 wrong, 5/10 picked Trap C!
      const ansQ3 = i <= 5 ? 'a' : i === 10 ? '' : 'c'; // Pupil 10 leaves Q3 blank
      const ansQ4 = i <= 5 ? 'b' : i >= 9 ? '' : 'a'; // Pupils 9 & 10 leave Q4 blank

      const answers = [ansQ1, ansQ2, ansQ3, ansQ4];
      const score = answers.reduce(
        (acc, a, idx) => acc + (a === qCatalog[idx].correct ? 1 : 0),
        0
      );
      const pct = Math.round((score / 4) * 100);
      const knec = KnecGradeCalculator.calculate(pct);

      await tx.query(
        `INSERT INTO exam_sessions (id, owner_token, examination_id, exam_window_id, student_id, student_name, admission_number, attempt_kind, window_mode, option_order_json, started_at, duration_seconds, expires_at, submitted_at, time_taken_seconds, score, max_score, percentage, grade, grade_points, integrity_status, prevented_count, breach_count)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)`,
        [
          sid,
          crypto.randomBytes(12).toString('hex'),
          'exam-kcpe-503',
          'win-friday-8am',
          null,
          `Cohort Pupil ${i}`,
          `ADM-10${i}`,
          'collective',
          'fullscreen',
          '{}',
          oneHourAgoIso,
          1200,
          inTwoHoursIso,
          nowIso,
          720,
          score,
          4,
          pct,
          knec.grade,
          knec.points,
          i === 2 ? 'FLAGGED' : 'CLEAN_RUN',
          i === 2 ? 1 : 0,
          i === 2 ? 2 : 0,
        ]
      );

      if (i === 2) {
        const seedIncidents: Array<[string, string, string, string]> = [
          ['ie-seed-2-1', 'copy_attempt', 'PREVENTED', 'Blocked Ctrl+C clipboard copy during Q2'],
          ['ie-seed-2-2', 'tab_switch', 'BREACHED', 'Browser tab lost visibility for 6.4s'],
          ['ie-seed-2-3', 'split_screen', 'BREACHED', 'Window width dropped to 62% of screen width'],
        ];
        for (const [ieId, evType, outcome, detail] of seedIncidents) {
          await tx.query(
            `INSERT INTO integrity_events (id, session_id, event_type, outcome, detail, duration_ms, occurred_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [ieId, sid, evType, outcome, detail, evType === 'tab_switch' ? 6400 : null, nowIso]
          );
        }
      }

      for (let qIdx = 0; qIdx < qCatalog.length; qIdx++) {
        const qc = qCatalog[qIdx];
        const chosen = answers[qIdx];
        const isBlank = chosen.length === 0;
        const graded = gradeQuestionCanonical(
          {
            id: qc.id,
            number: qc.number,
            type: 'mcq',
            topic: qc.topic,
            prompt: qc.prompt,
            marks: 1,
            correctOptionId: qc.correct,
            explanation: '',
            options: [],
          },
          chosen
        );
        await tx.query(
          `INSERT INTO session_responses (id, session_id, question_id, question_number, chosen_option_id, raw_response_text, is_correct, is_partial, is_blank, awarded_marks, max_marks, is_remedial)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            `seed-resp-${i}-${qc.number}`,
            sid,
            qc.id,
            qc.number,
            isBlank ? null : chosen,
            chosen,
            graded.isCorrect ? 1 : 0,
            0,
            isBlank ? 1 : 0,
            graded.awardedMarks,
            1,
            0,
          ]
        );
      }
    }

    // 7b. Seed Study Topics (wired to study_topics for in-app StudentView revision backlinks & CMS)
    const seededTopics = [
      {
        id: 'topic-place-value',
        slug: 'place-value',
        title: 'Place Value & Total Value',
        level: 'KCPE',
        subject: 'Mathematics',
        summary:
          'Place value names the position of a digit (e.g. tens of thousands), whereas **total value** multiplies the digit by its place value: $\\text{Total Value} = \\text{Digit} \\times 10^k$.',
        keyPoints: [
          'Always count place positions from the right: Ones ($10^0$), Tens ($10^1$), Hundreds ($10^2$), Thousands ($10^3$), Ten Thousands ($10^4$).',
          'For decimal digits after the point, positions step down as Tenths ($10^{-1}$) and Hundredths ($10^{-2}$).',
        ],
        examTraps: [
          'Confusing **place value** ($10,000$) with **total value** ($7 \\times 10,000 = 70,000$).',
        ],
      },
      {
        id: 'topic-commercial-arithmetic',
        slug: 'commercial-arithmetic',
        title: 'Commercial Arithmetic: Profit, Loss & Discount',
        level: 'KCPE',
        subject: 'Mathematics',
        summary:
          'Discounts are **always applied to the Marked Price ($MP$)** to obtain the Selling Price ($SP$), while percentage profit or loss is **always divided by the Buying Price ($BP$)**.',
        keyPoints: [
          'Selling Price after $d\\%$ discount: $$SP = MP \\times \\left(1 - \\frac{d}{100}\\right)$$',
          'Percentage Profit: $$\\% \\text{ Profit} = \\frac{SP - BP}{BP} \\times 100\\%$$',
          'Never subtract a discount percentage directly from a markup percentage — they use different bases!',
        ],
        examTraps: [
          'Subtracting a $10\\%$ discount straight from a $50\\%$ markup ($50 - 10 = 40\\%$) instead of computing $SP = 0.9 \\times MP$ first.',
          'Dividing profit by $SP$ instead of Buying Price ($BP$).',
        ],
      },
      {
        id: 'topic-fractions-bodmas',
        slug: 'fractions-bodmas',
        title: 'Fractions & BODMAS Order of Operations',
        level: 'KCPE',
        subject: 'Mathematics',
        summary:
          'Evaluate brackets first using a common denominator ($LCM$), then multiply numerators together and denominators together before simplifying.',
        keyPoints: [
          'Convert mixed numbers to improper fractions first.',
          'Adding fractions requires a common denominator: $$\\frac{3}{4} + \\frac{1}{2} = \\frac{3 + 2}{4} = \\frac{5}{4}$$',
          'Multiply fractions straight across: $$\\frac{a}{b} \\times \\frac{c}{d} = \\frac{ac}{bd}$$',
        ],
        examTraps: [
          'Adding numerators and denominators directly ($\\frac{3+1}{4+2} = \\frac{4}{6}$).',
          'Dropping the brackets and multiplying $\\frac{1}{2} \\times \\frac{2}{5}$ before adding $\\frac{3}{4}$.',
        ],
      },
      {
        id: 'topic-measurement-perimeter',
        slug: 'measurement-perimeter',
        title: 'Measurement: Perimeter of Sectors & Semicircles',
        level: 'KCPE',
        subject: 'Mathematics',
        summary:
          'The perimeter of a closed semicircular shape equals the **curved arc length** PLUS the **closing straight diameter** ($d$).',
        keyPoints: [
          'Curved half-circumference: $$\\text{Arc} = \\frac{1}{2} \\pi d = \\pi r$$',
          'Full closed semicircle perimeter: $$P = \\frac{1}{2} \\pi d + d$$',
          'Always check whether the prompt says closed figure or curved arc only.',
        ],
        examTraps: [
          'Forgetting to add the closing diameter ($+ 14\\text{ cm}$), giving $22\\text{ cm}$ instead of $36\\text{ cm}$.',
          'Computing Area ($\\frac{1}{2} \\pi r^2$) when Perimeter was asked.',
        ],
      },
    ];
    for (const st of seededTopics) {
      await tx.query(
        `INSERT INTO study_topics (id, slug, title, level, subject, summary, key_points_json, exam_traps_json, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          st.id,
          st.slug,
          st.title,
          st.level,
          st.subject,
          st.summary,
          JSON.stringify(st.keyPoints),
          JSON.stringify(st.examTraps),
          nowIso,
        ]
      );
    }

    // 8. M-Pesa Payouts & Audit Logs
    await tx.query(
      `INSERT INTO mpesa_transactions (id, checkout_request_id, lecturer_id, institution_id, gross_amount_kes, rev_share_pct, net_payout_kes, mpesa_phone_masked, payout_status, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      ['pay-1', 'MPESA-CHK-801', 'lec-wambui', 'inst-rva', 23000, 80, 18400, '+254 7** *** 401', 'PENDING', nowIso]
    );
    await tx.query(
      `INSERT INTO mpesa_transactions (id, checkout_request_id, lecturer_id, institution_id, gross_amount_kes, rev_share_pct, net_payout_kes, mpesa_phone_masked, payout_status, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      ['pay-2', 'MPESA-CHK-802', 'lec-awino', 'inst-nsh', 14000, 80, 11200, '+254 7** *** 889', 'PENDING', nowIso]
    );

    const audits = [
      ['aud-1', '08:42:11 EAT', 'STUDENT (outsider-hash-9a1)', 'GET /api/student/hall (cls-std8-east)', 'Standard 8 East Roster', 'BLOCKED_403'],
      ['aud-2', '08:31:04 EAT', 'STUDENT (adm-2042)', 'POST /api/sessions/submit', 'win-friday-8am', 'THROTTLED_429'],
      ['aud-3', '08:05:19 EAT', 'TEACHER (lec-wambui)', 'POST /invites { admissionNo: ADM-2043 }', 'cls-std8-east', 'ALLOWED'],
    ];
    for (const a of audits) {
      await tx.query(
        `INSERT INTO audit_logs (id, timestamp, actor_role, action, target, outcome) VALUES ($1,$2,$3,$4,$5,$6)`,
        a
      );
    }

    // 9. Zero-PII baseline interaction events
    const seededEvents: Array<[string, string, string, Record<string, unknown>]> = [
      ['hall_viewed', 'guest', 'mobile', {}],
      ['paper_previewed', 'guest', 'mobile', { paperId: 'exam-kcpe-pub' }],
      ['session_started', 'student', 'mobile', { paperId: 'exam-kcpe-503' }],
      ['question_viewed', 'student', 'mobile', { questionNumber: 2, dwellMs: 52000 }],
      ['option_changed', 'student', 'mobile', { questionNumber: 2, fromOptionId: 'a', toOptionId: 'c', wasCorrectToWrong: true }],
      ['question_viewed', 'student', 'mobile', { questionNumber: 4, dwellMs: 69000 }],
      ['option_changed', 'student', 'mobile', { questionNumber: 4, fromOptionId: 'b', toOptionId: 'a', wasCorrectToWrong: true }],
      ['session_submitted', 'student', 'mobile', { mode: 'collective' }],
      ['marking_scheme_viewed', 'student', 'desktop', {}],
      ['share_toggled_on', 'guest', 'mobile', {}],
      ['challenge_link_clicked', 'guest', 'mobile', {}],
    ];
    for (let i = 0; i < seededEvents.length; i++) {
      const [evtName, role, dev, props] = seededEvents[i];
      await tx.query(
        `INSERT INTO interaction_events (id, occurred_at, actor_hash, actor_role, examination_id, event_name, device_class, props_json)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          `seed-ie-${i + 1}`,
          nowIso,
          hashActorPseudonym(`seed-actor-${i}`),
          role,
          'exam-kcpe-503',
          evtName,
          dev,
          JSON.stringify(props),
        ]
      );
    }
  });
}
