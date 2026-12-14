import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { z } from 'zod';
import {
  canInstitutionManageLecturer,
  canReleaseScheme,
  canTeacherAccessClassroom,
  computeSimamaItemAnalytics,
  type CanonicalOptionSpec,
  type CanonicalResponseRow,
  type CollectiveExamWindow,
  type LecturerAccount,
  type RoleType,
} from '../modules/core-engine/index.ts';
import {
  createDatabasePool,
  type IDatabasePool,
} from '../modules/core-engine/db/pool.ts';
import {
  gradeQuestionCanonical,
  IntegrityEvaluator,
  KnecGradeCalculator,
  ResultSanitizer,
  type GradeQuestionInput,
  type IntegrityEventInput,
} from '../modules/core-engine/domain/grading.ts';
import { isAnalyticsPayloadPiiFree } from '../modules/core-engine/rbac.ts';
import type {
  AgentAdrRecommendation,
  AnomalyAlert,
  StreamMasterySummary,
} from '../modules/core-engine/contracts.ts';
import {
  type AuthTokenPayload,
  hashActorPseudonym,
  PasswordHasher,
  RoleTokenService,
} from '../modules/core-engine/security/auth.ts';
import { createCmsRouter } from './routes/cms.ts';
import { seedPlatformDatabase } from './seed.ts';
import { PerpetualBridge } from './services/perpetualBridge.ts';

export interface PlatformAppOptions {
  databaseUrl?: string;
  sqlitePath?: string;
  maxConnections?: number;
  authSecret?: string;
  submitRateLimitMax?: number;
  authRateLimitMax?: number;
  seedDemoData?: boolean;
  perpetualBridge?: PerpetualBridge;
}

class ApiError extends Error {
  public readonly statusCode: number;
  public readonly details?: string[];
  constructor(statusCode: number, message: string, details?: string[]) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

interface AuthedRequest extends Request {
  auth?: AuthTokenPayload;
}

function shuffleStrings(arr: string[]): string[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function extractBearer(req: Request): string | null {
  const header = req.header('authorization');
  if (!header) return null;
  const m = /^Bearer\s+(.+)$/i.exec(header.trim());
  return m ? m[1].trim() : null;
}

export async function createMtihaniPlatformApp(
  options: PlatformAppOptions = {}
): Promise<{
  app: express.Express;
  pool: IDatabasePool;
  tokenService: RoleTokenService;
  close: () => Promise<void>;
}> {
  const pool = createDatabasePool({
    databaseUrl: options.databaseUrl,
    sqlitePath: options.sqlitePath,
    maxConnections: options.maxConnections,
  });
  await pool.initialize();
  const shouldSeed =
    options.seedDemoData ??
    (process.env.ENABLE_DEMO_SEED !== undefined
      ? process.env.ENABLE_DEMO_SEED === 'true'
      : process.env.NODE_ENV !== 'production');
  if (shouldSeed) {
    await seedPlatformDatabase(pool);
  }

  const perpetual = options.perpetualBridge ?? new PerpetualBridge();
  const tokenService = new RoleTokenService(options.authSecret);
  const app = express();
  app.disable('x-powered-by');

  app.use(
    helmet({
      frameguard: { action: 'deny' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://fonts.googleapis.com',
          ],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
        },
      },
    })
  );
  const extraOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, cb) => {
        if (
          !origin ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:') ||
          extraOrigins.includes(origin)
        ) {
          cb(null, true);
          return;
        }
        cb(new ApiError(403, 'Origin not allowed'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  const submitLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: options.submitRateLimitMax ?? Number(process.env.SUBMIT_RATE_LIMIT_MAX || 40),
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error:
        'Too many submission attempts in a short time. Please review your answers before retrying.',
    },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: options.authRateLimitMax ?? Number(process.env.AUTH_RATE_LIMIT_MAX || 60),
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many authentication attempts. Please wait a moment and try again.',
    },
  });

  const optionalAuth = (req: AuthedRequest, _res: Response, next: NextFunction) => {
    const raw = extractBearer(req);
    if (raw) {
      req.auth = tokenService.verify(raw) ?? undefined;
    }
    next();
  };

  const requireRoles =
    (...allowed: AuthTokenPayload['role'][]) =>
    async (req: AuthedRequest, _res: Response, next: NextFunction) => {
      try {
        const raw = extractBearer(req);
        if (!raw) throw new ApiError(401, 'Authentication required');
        const payload = tokenService.verify(raw);
        if (!payload) throw new ApiError(401, 'Invalid or expired token');

        // Refresh live role/KYC/institution state for staff accounts
        if (payload.role !== 'STUDENT') {
          const lecRes = await pool.query<{
            role: RoleType;
            kyc_status: string;
            institution_id: string | null;
          }>(
            'SELECT role, kyc_status, institution_id FROM lecturers WHERE id = $1',
            [payload.sub]
          );
          const row = lecRes.rows[0];
          if (!row) throw new ApiError(401, 'Account not found');
          payload.role = row.role;
          payload.kycStatus = row.kyc_status;
          payload.institutionId = row.institution_id;
        }

        if (!allowed.includes(payload.role)) {
          await pool.query(
            `INSERT INTO audit_logs (id, timestamp, actor_role, action, target, outcome)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [
              crypto.randomUUID(),
              new Date().toISOString(),
              `${payload.role} (${payload.sub})`,
              `${req.method} ${req.path}`,
              'Role Gate',
              'BLOCKED_403',
            ]
          );
          throw new ApiError(403, 'Insufficient role permissions');
        }
        req.auth = payload;
        next();
      } catch (err) {
        next(err);
      }
    };

  const loadSimamaForExam = async (examinationId: string) => {
    const qRows = await pool.query<{
      id: string;
      question_number: number;
      topic: string;
      prompt: string;
    }>(
      `SELECT id, question_number, topic, prompt
       FROM exam_questions
       WHERE examination_id = $1
       ORDER BY question_number ASC`,
      [examinationId]
    );
    const optRows = await pool.query<{
      question_id: string;
      option_id: string;
      text: string;
      is_correct: number;
      rationale: string | null;
    }>(
      `SELECT o.question_id, o.option_id, o.text, o.is_correct, o.rationale
       FROM mcq_options o
       JOIN exam_questions q ON q.id = o.question_id
       WHERE q.examination_id = $1`,
      [examinationId]
    );
    const respRows = await pool.query<{
      session_id: string;
      question_id: string;
      question_number: number;
      chosen_option_id: string | null;
      is_correct: number;
      is_remedial: number;
    }>(
      `SELECT r.session_id, r.question_id, r.question_number, r.chosen_option_id, r.is_correct, r.is_remedial
       FROM session_responses r
       JOIN exam_questions q ON q.id = r.question_id
       WHERE q.examination_id = $1 AND r.is_remedial = 0`,
      [examinationId]
    );

    const catalog = qRows.rows.map((q) => ({
      questionId: q.id,
      questionNumber: q.question_number,
      topic: q.topic,
      prompt: q.prompt,
      options: optRows.rows
        .filter((o) => o.question_id === q.id)
        .map<CanonicalOptionSpec>((o) => ({
          optionId: o.option_id,
          text: o.text,
          isCorrect: o.is_correct === 1,
          rationale: o.rationale ?? undefined,
        })),
    }));

    const qMap = new Map(qRows.rows.map((q) => [q.id, q]));
    const canonicalResponses: CanonicalResponseRow[] = respRows.rows.map(
      (r) => {
        const meta = qMap.get(r.question_id);
        return {
          sessionId: r.session_id,
          questionId: r.question_id,
          questionNumber: r.question_number,
          topic: meta?.topic ?? 'General',
          prompt: meta?.prompt ?? '',
          chosenOptionId: r.chosen_option_id ?? '',
          isCorrect: r.is_correct === 1,
          isRemedial: r.is_remedial === 1,
        };
      }
    );

    return computeSimamaItemAnalytics(catalog, canonicalResponses);
  };

  // =========================================================================
  // HEALTH & AUTHENTICATION
  // =========================================================================
  app.get('/api/health', async (_req, res) => {
    const healthy = await pool.healthCheck();
    res.status(healthy ? 200 : 503).json({
      ok: healthy,
      service: 'mtihani-platform',
      db: { ...pool.getPoolStats(), healthy },
    });
  });

  app.get('/api/ready', async (_req, res) => {
    const ready = await pool.healthCheck();
    res.status(ready ? 200 : 503).json({ ready, engine: pool.getPoolStats().engine });
  });

  app.post('/api/auth/login', authLimiter, async (req, res, next) => {
    try {
      const schema = z.object({
        email: z.string().email(),
        password: z.string().min(1),
      });
      const parsed = schema.parse(req.body);
      const cleanEmail = parsed.email.trim().toLowerCase();

      const lecRes = await pool.query<{
        id: string;
        name: string;
        email: string;
        password_hash: string;
        role: RoleType;
        institution_id: string | null;
        kyc_status: string;
      }>('SELECT * FROM lecturers WHERE lower(email) = $1', [cleanEmail]);

      if (lecRes.rows[0]) {
        const u = lecRes.rows[0];
        if (!PasswordHasher.verify(parsed.password, u.password_hash)) {
          throw new ApiError(401, 'Invalid email or password');
        }
        const token = tokenService.sign({
          sub: u.id,
          role: u.role,
          email: u.email,
          name: u.name,
          institutionId: u.institution_id,
          kycStatus: u.kyc_status,
        });
        res.json({
          token,
          user: {
            id: u.id,
            role: u.role,
            email: u.email,
            name: u.name,
            institutionId: u.institution_id,
            kycStatus: u.kyc_status,
          },
        });
        return;
      }

      const stuRes = await pool.query<{
        id: string;
        name: string;
        email: string;
        password_hash: string;
        admission_number: string;
      }>('SELECT * FROM students WHERE lower(email) = $1', [cleanEmail]);

      if (stuRes.rows[0]) {
        const s = stuRes.rows[0];
        if (!PasswordHasher.verify(parsed.password, s.password_hash)) {
          throw new ApiError(401, 'Invalid email or password');
        }
        const token = tokenService.sign({
          sub: s.id,
          role: 'STUDENT',
          email: s.email,
          name: s.name,
          institutionId: null,
          admissionNumber: s.admission_number,
        });
        res.json({
          token,
          user: {
            id: s.id,
            role: 'STUDENT',
            email: s.email,
            name: s.name,
            admissionNumber: s.admission_number,
          },
        });
        return;
      }

      throw new ApiError(401, 'Invalid email or password');
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/lecturers/register', authLimiter, async (req, res, next) => {
    try {
      const schema = z.object({
        name: z.string().min(2),
        email: z.string().email(),
        password: z.string().min(6),
        subjectFocus: z.string().min(2),
        tscNumber: z.string().min(3),
        staffVerificationCode: z.string().optional(),
      });
      const parsed = schema.parse(req.body);
      const email = parsed.email.trim().toLowerCase();
      const dup = await pool.query('SELECT id FROM lecturers WHERE lower(email) = $1', [email]);
      if (dup.rows.length > 0) throw new ApiError(409, 'Email already registered');

      let institutionId: string | null = null;
      let institutionName = 'Independent Tutor';
      let kycStatus: LecturerAccount['kycStatus'] = 'PENDING_VERIFICATION';

      if (parsed.staffVerificationCode?.trim()) {
        const inst = await pool.query<{ id: string; name: string }>(
          'SELECT id, name FROM institutions WHERE staff_verification_code = $1',
          [parsed.staffVerificationCode.trim()]
        );
        if (!inst.rows[0]) {
          throw new ApiError(403, 'Invalid institution staff verification code');
        }
        institutionId = inst.rows[0].id;
        institutionName = inst.rows[0].name;
        kycStatus = 'VERIFIED';
      }

      const id = `lec-${crypto.randomUUID().slice(0, 8)}`;
      const hash = PasswordHasher.hash(parsed.password);
      await pool.query(
        `INSERT INTO lecturers (id, name, email, password_hash, role, institution_id, institution_name, subject_focus, tsc_number, kyc_status, submitted_at, books_published, pending_payout_kes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,0,0)`,
        [
          id,
          parsed.name.trim(),
          email,
          hash,
          'VERIFIED_LECTURER',
          institutionId,
          institutionName,
          parsed.subjectFocus.trim(),
          parsed.tscNumber.trim(),
          kycStatus,
          new Date().toISOString().slice(0, 10),
        ]
      );

      const token = tokenService.sign({
        sub: id,
        role: 'VERIFIED_LECTURER',
        email,
        name: parsed.name.trim(),
        institutionId,
        kycStatus,
      });
      if (kycStatus === 'PENDING_VERIFICATION') {
        void perpetual.notifyWhatsAppGroup(
          'floor',
          `[Mtihani KYC] New lecturer awaiting verification: ${parsed.name.trim()} (${parsed.tscNumber.trim()}) — ${parsed.subjectFocus.trim()}`
        );
      }
      res.status(201).json({
        token,
        user: { id, role: 'VERIFIED_LECTURER', email, name: parsed.name.trim(), institutionId, kycStatus },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/students/register', authLimiter, async (req, res, next) => {
    try {
      const parsed = z
        .object({
          name: z.string().min(2),
          email: z.string().email(),
          password: z.string().min(6),
          admissionNumber: z.string().min(2),
          guardianPhone: z.string().optional(),
        })
        .parse(req.body);

      const email = parsed.email.trim().toLowerCase();
      const dupLec = await pool.query('SELECT id FROM lecturers WHERE lower(email) = $1', [email]);
      const dupStu = await pool.query('SELECT id FROM students WHERE lower(email) = $1', [email]);
      if (dupLec.rows.length > 0 || dupStu.rows.length > 0) {
        throw new ApiError(409, 'Email already registered');
      }

      const id = `stu-${crypto.randomUUID().slice(0, 8)}`;
      const cleanAdm = parsed.admissionNumber.trim().toUpperCase();
      const hash = PasswordHasher.hash(parsed.password);
      const rawPhone = parsed.guardianPhone?.trim() || '';
      const minorConsent = rawPhone ? 'PENDING_GUARDIAN_OTP' : 'ADULT_EXEMPT';
      const maskedPhone = rawPhone ? `${rawPhone.slice(0, 6)}***${rawPhone.slice(-3)}` : 'Not Required';

      await pool.query(
        `INSERT INTO students (id, name, email, password_hash, admission_number, minor_consent, guardian_phone_masked, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          id,
          parsed.name.trim(),
          email,
          hash,
          cleanAdm,
          minorConsent,
          maskedPhone,
          new Date().toISOString(),
        ]
      );

      if (rawPhone) {
        void perpetual.sendDirectWhatsApp(
          rawPhone,
          `Mtihani Consent Notice: Student ${parsed.name.trim()} (${cleanAdm}) registered. Reply CONSENT ${cleanAdm} or contact your school administrator to verify under Kenya DPA 2019.`
        );
      }

      const token = tokenService.sign({
        sub: id,
        role: 'STUDENT',
        email,
        name: parsed.name.trim(),
        institutionId: null,
        admissionNumber: cleanAdm,
      });

      res.status(201).json({
        token,
        user: {
          id,
          role: 'STUDENT',
          email,
          name: parsed.name.trim(),
          admissionNumber: cleanAdm,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/me', optionalAuth, (req: AuthedRequest, res) => {
    if (!req.auth) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ user: req.auth });
  });

  // =========================================================================
  // TEACHER VIEW APIs (`VERIFIED_LECTURER`)
  // =========================================================================
  const requireVerifiedLecturer = [
    requireRoles('VERIFIED_LECTURER'),
    (req: AuthedRequest, _res: Response, next: NextFunction) => {
      if (req.auth?.kycStatus !== 'VERIFIED') {
        next(new ApiError(403, 'Lecturer KYC verification pending or suspended'));
        return;
      }
      next();
    },
  ];

  // Mount DB-backed CMS routes (study topics, books, examinations, windows)
  app.use('/api', createCmsRouter({ pool, requireVerifiedLecturer, requireRoles }));

  app.get(
    '/api/teacher/dashboard',
    requireRoles('VERIFIED_LECTURER'),
    async (req: AuthedRequest, res, next) => {
      try {
        const lecRes = await pool.query<{
          id: string;
          name: string;
          email: string;
          institution_id: string | null;
          institution_name: string;
          subject_focus: string;
          tsc_number: string;
          kyc_status: LecturerAccount['kycStatus'];
          submitted_at: string;
          books_published: number;
          pending_payout_kes: number;
        }>('SELECT * FROM lecturers WHERE id = $1', [req.auth!.sub]);
        const lec = lecRes.rows[0];
        if (!lec) throw new ApiError(404, 'Lecturer not found');

        const classRows = await pool.query<{
          id: string;
          teacher_id: string;
          institution_id: string | null;
          name: string;
          level: 'KCPE' | 'KCSE' | 'KPSEA' | 'KJSEA';
          subject: string;
          classroom_pin: string;
        }>('SELECT * FROM classrooms WHERE teacher_id = $1 ORDER BY created_at DESC', [lec.id]);

        const enrollRows = await pool.query<{
          id: string;
          classroom_id: string;
          student_id: string;
          status: 'ACTIVE' | 'INVITED' | 'REVOKED';
          latest_score_pct: number;
          name: string;
          admission_number: string;
          minor_consent: 'VERIFIED' | 'PENDING_GUARDIAN_OTP' | 'ADULT_EXEMPT';
          guardian_phone_masked: string;
        }>(
          `SELECT e.id, e.classroom_id, e.student_id, e.status, e.latest_score_pct,
                  s.name, s.admission_number, s.minor_consent, s.guardian_phone_masked
           FROM class_enrollments e
           JOIN classrooms c ON c.id = e.classroom_id
           JOIN students s ON s.id = e.student_id
           WHERE c.teacher_id = $1`,
          [lec.id]
        );

        const inviteRows = await pool.query<{
          id: string;
          classroom_id: string;
          invite_code: string;
          bound_student_name: string;
          bound_admission_number: string;
          bound_guardian_phone: string;
          status: string;
        }>(
          `SELECT id, classroom_id, invite_code, bound_student_name, bound_admission_number, bound_guardian_phone, status
           FROM classroom_invites WHERE teacher_id = $1 AND status = 'PENDING' ORDER BY created_at DESC`,
          [lec.id]
        );

        const enrollments = [
          ...enrollRows.rows.map((e) => ({
            id: e.id,
            classroomId: e.classroom_id,
            studentId: e.student_id,
            studentName: e.name,
            admissionNumber: e.admission_number,
            status: e.status,
            minorConsent: e.minor_consent,
            guardianPhoneMasked: e.guardian_phone_masked,
            latestScorePct: e.latest_score_pct,
          })),
          ...inviteRows.rows.map((inv) => ({
            id: inv.id,
            classroomId: inv.classroom_id,
            studentId: inv.id,
            studentName: inv.bound_student_name,
            admissionNumber: inv.bound_admission_number,
            status: 'INVITED' as const,
            inviteCode: inv.invite_code,
            minorConsent: 'PENDING_GUARDIAN_OTP' as const,
            guardianPhoneMasked: inv.bound_guardian_phone,
            latestScorePct: 0,
          })),
        ];

        const winRows = await pool.query<{
          id: string;
          examination_id: string;
          classroom_id: string;
          teacher_id: string;
          title: string;
          window_start_at: string;
          window_end_at: string;
          release_policy: CollectiveExamWindow['releasePolicy'];
          manual_released_at: string | null;
          code: string;
        }>(
          `SELECT w.*, e.code
           FROM exam_windows w
           JOIN examinations e ON e.id = w.examination_id
           WHERE w.teacher_id = $1
           ORDER BY w.created_at DESC`,
          [lec.id]
        );

        const windows: CollectiveExamWindow[] = [];
        for (const w of winRows.rows) {
          const subCnt = await pool.query<{ cnt: number; flags: number }>(
            `SELECT COUNT(*) AS cnt,
                    COALESCE(SUM(CASE WHEN integrity_status = 'FLAGGED' THEN 1 ELSE 0 END), 0) AS flags
             FROM exam_sessions
             WHERE exam_window_id = $1 AND submitted_at IS NOT NULL`,
            [w.id]
          );
          const enrCnt = await pool.query<{ cnt: number }>(
            `SELECT COUNT(*) AS cnt FROM class_enrollments WHERE classroom_id = $1 AND status = 'ACTIVE'`,
            [w.classroom_id]
          );
          const endMs = Date.parse(w.window_end_at);
          const unlocked =
            Boolean(w.manual_released_at) ||
            (w.release_policy === 'after_window' && Date.now() >= endMs);

          windows.push({
            id: w.id,
            classroomId: w.classroom_id,
            teacherId: w.teacher_id,
            paperCode: w.code,
            title: w.title,
            windowStartLabel: new Date(w.window_start_at).toLocaleTimeString('en-KE', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            windowEndLabel: new Date(w.window_end_at).toLocaleTimeString('en-KE', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            releasePolicy: w.release_policy,
            embargoStatus: unlocked ? 'UNLOCKED' : 'EMBARGOED',
            submittedCount: Number(subCnt.rows[0]?.cnt ?? 0),
            enrolledCount: Number(enrCnt.rows[0]?.cnt ?? 0),
            flaggedRuns: Number(subCnt.rows[0]?.flags ?? 0),
          });
        }

        const examRows = await pool.query<{
          id: string;
          code: string;
          title: string;
          level: string;
          subject: string;
          question_count: number | string;
          submission_count: number | string;
        }>(
          `SELECT e.id, e.code, e.title, e.level, e.subject,
                  (SELECT COUNT(*) FROM exam_questions q WHERE q.examination_id = e.id) AS question_count,
                  (SELECT COUNT(*) FROM exam_sessions s WHERE s.examination_id = e.id AND s.submitted_at IS NOT NULL) AS submission_count
           FROM examinations e
           WHERE e.teacher_id = $1
           ORDER BY e.created_at DESC`,
          [lec.id]
        );

        const examinations = examRows.rows.map((e) => ({
          id: e.id,
          code: e.code,
          title: e.title,
          level: e.level,
          subject: e.subject,
          questionCount: Number(e.question_count),
          submissionCount: Number(e.submission_count),
          isLocked: Number(e.submission_count) > 0,
        }));

        const primaryExamId =
          winRows.rows[0]?.examination_id ?? examinations[0]?.id ?? 'exam-kcpe-503';
        const simamaInsights = await loadSimamaForExam(primaryExamId);

        res.json({
          lecturer: {
            id: lec.id,
            name: lec.name,
            email: lec.email,
            institutionId: lec.institution_id,
            institutionName: lec.institution_name,
            subjectFocus: lec.subject_focus,
            tscNumber: lec.tsc_number,
            kycStatus: lec.kyc_status,
            submittedAt: lec.submitted_at,
            booksPublished: lec.books_published,
            pendingPayoutKes: lec.pending_payout_kes,
          },
          classrooms: classRows.rows.map((c) => ({
            id: c.id,
            teacherId: c.teacher_id,
            institutionId: c.institution_id,
            name: c.name,
            level: c.level,
            subject: c.subject,
            classroomPin: c.classroom_pin,
          })),
          enrollments,
          windows,
          examinations,
          primaryExamId,
          simamaInsights,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/teacher/classrooms',
    ...requireVerifiedLecturer,
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = z
          .object({
            name: z.string().min(2),
            level: z.enum(['KCPE', 'KCSE', 'KPSEA', 'KJSEA']),
            subject: z.string().min(2),
          })
          .parse(req.body);
        const id = `cls-${crypto.randomUUID().slice(0, 8)}`;
        const pin = String(crypto.randomInt(100000, 999999));
        await pool.query(
          `INSERT INTO classrooms (id, teacher_id, institution_id, name, level, subject, classroom_pin, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [id, req.auth!.sub, req.auth!.institutionId, parsed.name.trim(), parsed.level, parsed.subject.trim(), pin, new Date().toISOString()]
        );
        res.status(201).json({
          classroom: {
            id,
            teacherId: req.auth!.sub,
            institutionId: req.auth!.institutionId,
            name: parsed.name.trim(),
            level: parsed.level,
            subject: parsed.subject.trim(),
            classroomPin: pin,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/teacher/classrooms/:id/rotate-pin',
    ...requireVerifiedLecturer,
    async (req: AuthedRequest, res, next) => {
      try {
        const clsRes = await pool.query<{ teacher_id: string }>(
          'SELECT teacher_id FROM classrooms WHERE id = $1',
          [req.params.id]
        );
        if (!clsRes.rows[0]) throw new ApiError(404, 'Classroom not found');
        if (
          !canTeacherAccessClassroom(
            req.auth!.sub,
            req.auth!.kycStatus as LecturerAccount['kycStatus'],
            clsRes.rows[0].teacher_id
          )
        ) {
          throw new ApiError(403, 'You do not own this classroom');
        }
        const pin = String(crypto.randomInt(100000, 999999));
        await pool.query('UPDATE classrooms SET classroom_pin = $1 WHERE id = $2', [
          pin,
          req.params.id,
        ]);
        res.json({ classroomId: req.params.id, classroomPin: pin });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/teacher/classrooms/:id/invites',
    ...requireVerifiedLecturer,
    async (req: AuthedRequest, res, next) => {
      try {
        const clsRes = await pool.query<{ teacher_id: string }>(
          'SELECT teacher_id FROM classrooms WHERE id = $1',
          [req.params.id]
        );
        if (!clsRes.rows[0]) throw new ApiError(404, 'Classroom not found');
        if (clsRes.rows[0].teacher_id !== req.auth!.sub) {
          throw new ApiError(403, 'You do not own this classroom');
        }
        const parsed = z
          .object({
            studentName: z.string().min(2),
            admissionNumber: z.string().min(2),
            guardianPhone: z.string().optional(),
          })
          .parse(req.body);

        const cleanAdm = parsed.admissionNumber.trim().toUpperCase();
        const code = `INV-${cleanAdm.replace(/[^A-Z0-9]/g, '')}-${crypto
          .randomBytes(2)
          .toString('hex')
          .toUpperCase()}`;
        const id = `inv-${crypto.randomUUID().slice(0, 8)}`;
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 72 * 60 * 60 * 1000).toISOString();

        await pool.query(
          `INSERT INTO classroom_invites (id, classroom_id, teacher_id, invite_code, bound_student_name, bound_admission_number, bound_guardian_phone, status, expires_at, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            id,
            req.params.id,
            req.auth!.sub,
            code,
            parsed.studentName.trim(),
            cleanAdm,
            parsed.guardianPhone?.trim() || '+254 7** *** 000',
            'PENDING',
            expiresAt,
            now.toISOString(),
          ]
        );

        if (parsed.guardianPhone?.trim()) {
          void perpetual.sendDirectWhatsApp(
            parsed.guardianPhone.trim(),
            `Mtihani Classroom Invite for ${parsed.studentName.trim()} (${cleanAdm}): Claim code ${code} inside Student View.`
          );
        }
        void perpetual.notifyWhatsAppGroup(
          'floor',
          `[Mtihani Invite] ${req.auth!.name} issued bound code ${code} for ${cleanAdm}.`
        );

        res.status(201).json({
          invite: {
            id,
            classroomId: req.params.id,
            inviteCode: code,
            boundStudentName: parsed.studentName.trim(),
            boundAdmissionNumber: cleanAdm,
            expiresAt,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.patch(
    '/api/teacher/enrollments/:id/status',
    ...requireVerifiedLecturer,
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = z
          .object({ status: z.enum(['ACTIVE', 'REVOKED']) })
          .parse(req.body);
        const enrRes = await pool.query<{ id: string; teacher_id: string }>(
          `SELECT e.id, c.teacher_id
           FROM class_enrollments e
           JOIN classrooms c ON c.id = e.classroom_id
           WHERE e.id = $1`,
          [req.params.id]
        );
        if (!enrRes.rows[0]) throw new ApiError(404, 'Enrollment not found');
        if (enrRes.rows[0].teacher_id !== req.auth!.sub) {
          throw new ApiError(403, 'Cannot modify another teacher roster');
        }
        await pool.query(
          `UPDATE class_enrollments SET status = $1, revoked_at = $2 WHERE id = $3`,
          [
            parsed.status,
            parsed.status === 'REVOKED' ? new Date().toISOString() : null,
            req.params.id,
          ]
        );
        res.json({ id: req.params.id, status: parsed.status });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/teacher/windows/:id/release-scheme',
    ...requireVerifiedLecturer,
    async (req: AuthedRequest, res, next) => {
      try {
        const winRes = await pool.query<{
          id: string;
          teacher_id: string;
          release_policy: CollectiveExamWindow['releasePolicy'];
          manual_released_at: string | null;
        }>('SELECT * FROM exam_windows WHERE id = $1', [req.params.id]);
        const win = winRes.rows[0];
        if (!win) throw new ApiError(404, 'Exam window not found');
        if (
          !canReleaseScheme(
            req.auth!.sub,
            req.auth!.kycStatus as LecturerAccount['kycStatus'],
            {
              id: win.id,
              classroomId: '',
              teacherId: win.teacher_id,
              paperCode: '',
              title: '',
              windowStartLabel: '',
              windowEndLabel: '',
              releasePolicy: win.release_policy,
              embargoStatus: win.manual_released_at ? 'UNLOCKED' : 'EMBARGOED',
              submittedCount: 0,
              enrolledCount: 0,
              flaggedRuns: 0,
            }
          )
        ) {
          if (win.teacher_id !== req.auth!.sub) {
            throw new ApiError(403, 'Cannot release another teacher window');
          }
        }
        const releasedAt = new Date().toISOString();
        await pool.query(
          'UPDATE exam_windows SET manual_released_at = $1 WHERE id = $2',
          [releasedAt, win.id]
        );
        await pool.query(
          `INSERT INTO audit_logs (id, timestamp, actor_role, action, target, outcome)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [
            crypto.randomUUID(),
            releasedAt,
            `TEACHER (${req.auth!.sub})`,
            'POST /api/teacher/windows/release-scheme',
            win.id,
            'ALLOWED',
          ]
        );
        void perpetual.notifyWhatsAppGroup(
          'floor',
          `[Mtihani Embargo] ${req.auth!.name} released marking scheme for window ${win.id}.`
        );
        res.json({ windowId: win.id, embargoStatus: 'UNLOCKED', releasedAt });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get(
    '/api/teacher/examinations/:id/simama',
    ...requireVerifiedLecturer,
    async (req: AuthedRequest, res, next) => {
      try {
        const exRes = await pool.query<{ id: string; teacher_id: string }>(
          'SELECT id, teacher_id FROM examinations WHERE id = $1',
          [req.params.id]
        );
        if (!exRes.rows[0]) throw new ApiError(404, 'Examination not found');
        if (exRes.rows[0].teacher_id !== req.auth!.sub) {
          throw new ApiError(403, 'Cannot view Simama analytics for another teacher exam');
        }
        const insights = await loadSimamaForExam(String(req.params.id));
        res.json({ examinationId: req.params.id, questions: insights });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/teacher/examinations/:id/remedial',
    ...requireVerifiedLecturer,
    async (req: AuthedRequest, res, next) => {
      try {
        const exRes = await pool.query<{
          id: string;
          teacher_id: string;
          classroom_id: string | null;
          level: string;
          subject: string;
        }>('SELECT * FROM examinations WHERE id = $1', [req.params.id]);
        const src = exRes.rows[0];
        if (!src) throw new ApiError(404, 'Source exam not found');
        if (src.teacher_id !== req.auth!.sub) {
          throw new ApiError(403, 'Cannot create remedial quiz from another teacher exam');
        }
        const insights = await loadSimamaForExam(src.id);
        const failingTopics = Array.from(
          new Set(insights.filter((i) => i.failRatePct > 40).map((i) => i.topic))
        );
        const targetTopics =
          failingTopics.length > 0
            ? failingTopics
            : insights.slice(0, 2).map((i) => i.topic);

        const remId = `exam-rem-${crypto.randomUUID().slice(0, 6)}`;
        const remCode = `REM-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        await pool.query(
          `INSERT INTO examinations (id, exam_code, teacher_id, classroom_id, code, title, level, subject, description, duration_minutes, total_marks, is_public_practice, is_remedial, source_exam_id, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,0,1,$12,$13)`,
          [
            remId,
            remCode,
            req.auth!.sub,
            src.classroom_id,
            remCode,
            `Targeted Remedial Drill (${targetTopics.join(', ')})`,
            src.level,
            src.subject,
            `Generated from Simama weak topics (<60%): ${targetTopics.join(', ')}`,
            10,
            insights.length,
            src.id,
            new Date().toISOString(),
          ]
        );
        res.status(201).json({
          remedialExam: {
            id: remId,
            examCode: remCode,
            topics: targetTopics,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // -------------------------------------------------------------------------
  // TEACHER SCRIPT INSPECTOR (By Student / By Question Across Students)
  // Teachers always see the full marking scheme for their own exams,
  // regardless of the student-facing embargo.
  // -------------------------------------------------------------------------
  const loadTeacherScriptsReport = async (examinationId: string) => {
    const qRows = await pool.query<{
      id: string;
      question_number: number;
      question_type: 'mcq' | 'structured';
      topic: string;
      prompt: string;
      marks: number;
      correct_option_id: string | null;
      model_answer: string | null;
      explanation: string;
    }>(
      `SELECT id, question_number, question_type, topic, prompt, marks, correct_option_id, model_answer, explanation
       FROM exam_questions WHERE examination_id = $1 ORDER BY question_number ASC`,
      [examinationId]
    );
    const optRows = await pool.query<{
      question_id: string;
      option_id: string;
      text: string;
      is_correct: number;
      rationale: string | null;
    }>(
      `SELECT o.question_id, o.option_id, o.text, o.is_correct, o.rationale
       FROM mcq_options o JOIN exam_questions q ON q.id = o.question_id
       WHERE q.examination_id = $1 ORDER BY o.question_id, o.option_id`,
      [examinationId]
    );
    const sessRows = await pool.query<{
      id: string;
      student_name: string;
      admission_number: string | null;
      score: number | null;
      max_score: number | null;
      percentage: number | null;
      grade: string | null;
      integrity_status: string | null;
      prevented_count: number;
      breach_count: number;
      time_taken_seconds: number | null;
      submitted_at: string;
    }>(
      `SELECT id, student_name, admission_number, score, max_score, percentage, grade, integrity_status,
              prevented_count, breach_count, time_taken_seconds, submitted_at
       FROM exam_sessions
       WHERE examination_id = $1 AND submitted_at IS NOT NULL
       ORDER BY submitted_at DESC`,
      [examinationId]
    );
    const respRows = await pool.query<{
      session_id: string;
      question_id: string;
      chosen_option_id: string | null;
      raw_response_text: string | null;
      is_correct: number;
      is_partial: number;
      is_blank: number;
      awarded_marks: number;
      max_marks: number;
    }>(
      `SELECT r.session_id, r.question_id, r.chosen_option_id, r.raw_response_text, r.is_correct, r.is_partial,
              r.is_blank, r.awarded_marks, r.max_marks
       FROM session_responses r
       JOIN exam_sessions s ON s.id = r.session_id
       WHERE s.examination_id = $1 AND s.submitted_at IS NOT NULL AND r.is_remedial = 0`,
      [examinationId]
    );

    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    const optsByQ = new Map<string, typeof optRows.rows>();
    for (const o of optRows.rows) {
      const list = optsByQ.get(o.question_id) ?? [];
      list.push(o);
      optsByQ.set(o.question_id, list);
    }
    const optionLabel = (questionId: string, optionId: string | null) => {
      if (!optionId) return '';
      const list = optsByQ.get(questionId) ?? [];
      const idx = list.findIndex((o) => o.option_id === optionId);
      return idx >= 0 ? `${letters[idx]}. ${list[idx].text}` : optionId;
    };
    const sessMap = new Map(sessRows.rows.map((s) => [s.id, s]));
    const respBySession = new Map<string, typeof respRows.rows>();
    for (const r of respRows.rows) {
      if (!sessMap.has(r.session_id)) continue;
      const list = respBySession.get(r.session_id) ?? [];
      list.push(r);
      respBySession.set(r.session_id, list);
    }
    const totalQuestions = qRows.rows.length;

    const students = sessRows.rows.map((s) => {
      const rs = respBySession.get(s.id) ?? [];
      const answeredCount = rs.filter((r) => r.is_blank === 0).length;
      return {
        sessionId: s.id,
        studentName: s.student_name,
        admissionNumber: s.admission_number,
        score: Number(s.score ?? 0),
        maxScore: Number(s.max_score ?? 0),
        percentage: Number(s.percentage ?? 0),
        grade: s.grade ?? 'E',
        integrityStatus: s.integrity_status ?? 'CLEAN_RUN',
        preventedCount: Number(s.prevented_count ?? 0),
        breachCount: Number(s.breach_count ?? 0),
        timeTakenSeconds: Number(s.time_taken_seconds ?? 0),
        submittedAt: s.submitted_at,
        answeredCount,
        totalQuestions,
      };
    });

    const questions = qRows.rows.map((q) => {
      const opts = optsByQ.get(q.id) ?? [];
      const correctAnswerDisplay =
        q.question_type === 'mcq'
          ? optionLabel(q.id, q.correct_option_id)
          : q.model_answer ?? '';
      const responses = respRows.rows
        .filter((r) => r.question_id === q.id && sessMap.has(r.session_id))
        .map((r) => {
          const s = sessMap.get(r.session_id)!;
          const chosen = opts.find((o) => o.option_id === r.chosen_option_id);
          const isBlank = r.is_blank === 1;
          return {
            sessionId: r.session_id,
            studentName: s.student_name,
            admissionNumber: s.admission_number,
            chosenOptionId: r.chosen_option_id,
            userAnswerDisplay: isBlank
              ? ''
              : q.question_type === 'mcq'
                ? optionLabel(q.id, r.chosen_option_id)
                : r.raw_response_text ?? '',
            awardedMarks: Number(r.awarded_marks),
            maxMarks: Number(r.max_marks),
            isCorrect: r.is_correct === 1,
            isPartial: r.is_partial === 1,
            isBlank,
            wrongOptionRationale:
              !isBlank && r.is_correct !== 1 && chosen?.rationale ? chosen.rationale : undefined,
          };
        });
      const attempts = responses.length;
      const correctCount = responses.filter((r) => r.isCorrect).length;
      const blankCount = responses.filter((r) => r.isBlank).length;
      const partialCount = responses.filter((r) => !r.isCorrect && r.isPartial).length;
      const wrongCount = attempts - correctCount - blankCount - partialCount;
      const optionClusters = opts.map((o, idx) => ({
        optionId: o.option_id,
        label: `${letters[idx]}. ${o.text}`,
        isCorrect: o.is_correct === 1,
        rationale: o.rationale ?? undefined,
        count: responses.filter((r) => r.chosenOptionId === o.option_id).length,
      }));
      return {
        questionId: q.id,
        number: q.question_number,
        type: q.question_type,
        topic: q.topic,
        prompt: q.prompt,
        maxMarks: Number(q.marks),
        correctAnswerDisplay,
        explanation: q.explanation,
        attempts,
        correctCount,
        wrongCount,
        partialCount,
        blankCount,
        failRatePct:
          attempts === 0 ? 0 : Math.round(((attempts - correctCount) / attempts) * 1000) / 10,
        optionClusters,
        responses,
      };
    });

    return { students, questions };
  };

  const assertTeacherOwnsExam = async (req: AuthedRequest) => {
    const exRes = await pool.query<{ id: string; teacher_id: string; title: string; code: string }>(
      'SELECT id, teacher_id, title, code FROM examinations WHERE id = $1',
      [String(req.params.id)]
    );
    const exam = exRes.rows[0];
    if (!exam) throw new ApiError(404, 'Examination not found');
    if (exam.teacher_id !== req.auth!.sub) {
      throw new ApiError(403, 'Cannot inspect scripts for another teacher exam');
    }
    return exam;
  };

  app.get(
    '/api/teacher/examinations/:id/scripts',
    ...requireVerifiedLecturer,
    async (req: AuthedRequest, res, next) => {
      try {
        const exam = await assertTeacherOwnsExam(req);
        const report = await loadTeacherScriptsReport(exam.id);
        res.setHeader('Cache-Control', 'no-store');
        res.json({ examinationId: exam.id, title: exam.title, code: exam.code, ...report });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get(
    '/api/teacher/examinations/:id/scripts/:sessionId',
    ...requireVerifiedLecturer,
    async (req: AuthedRequest, res, next) => {
      try {
        const exam = await assertTeacherOwnsExam(req);
        const sessionId = String(req.params.sessionId);
        const report = await loadTeacherScriptsReport(exam.id);
        const student = report.students.find((s) => s.sessionId === sessionId);
        if (!student) throw new ApiError(404, 'Script not found for this examination');
        const evRows = await pool.query<{
          event_type: string;
          outcome: string;
          detail: string | null;
          occurred_at: string;
        }>(
          'SELECT event_type, outcome, detail, occurred_at FROM integrity_events WHERE session_id = $1 ORDER BY occurred_at ASC',
          [sessionId]
        );
        const items = report.questions.map((q) => {
          const r = q.responses.find((x) => x.sessionId === sessionId);
          return {
            questionId: q.questionId,
            number: q.number,
            type: q.type,
            topic: q.topic,
            prompt: q.prompt,
            maxMarks: q.maxMarks,
            awardedMarks: r?.awardedMarks ?? 0,
            userAnswerDisplay: r?.userAnswerDisplay ?? '',
            isCorrect: r?.isCorrect ?? false,
            isPartial: r?.isPartial ?? false,
            isBlank: r ? r.isBlank : true,
            correctAnswerDisplay: q.correctAnswerDisplay,
            wrongOptionRationale: r?.wrongOptionRationale,
            explanation: q.explanation,
          };
        });
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          script: {
            ...student,
            examinationId: exam.id,
            paperTitle: exam.title,
            integrityEvents: evRows.rows.map((e) => ({
              type: e.event_type,
              outcome: e.outcome,
              detail: e.detail ?? undefined,
              timestamp: e.occurred_at,
            })),
            questions: items,
          },
          roster: report.students.map((s) => ({ sessionId: s.sessionId, studentName: s.studentName })),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // =========================================================================
  // INSTITUTION ADMIN VIEW APIs (`INSTITUTION_ADMIN`)
  // =========================================================================
  app.get(
    '/api/institution/dashboard',
    requireRoles('INSTITUTION_ADMIN'),
    async (req: AuthedRequest, res, next) => {
      try {
        const instId = req.auth!.institutionId;
        if (!instId) throw new ApiError(403, 'Institution membership missing');

        const instRes = await pool.query<{
          id: string;
          name: string;
          tier: 'Starter 60' | 'Academy 300' | 'Enterprise';
          seat_cap: number;
          active_seats: number;
          staff_verification_code: string;
          monthly_kes: number;
          next_renewal_date: string;
          last_mpesa_receipt: string;
        }>('SELECT * FROM institutions WHERE id = $1', [instId]);
        const t = instRes.rows[0];
        if (!t) throw new ApiError(404, 'Institution not found');

        const lecRes = await pool.query<{
          id: string;
          name: string;
          email: string;
          institution_id: string | null;
          institution_name: string;
          subject_focus: string;
          tsc_number: string;
          kyc_status: LecturerAccount['kycStatus'];
          submitted_at: string;
          books_published: number;
          pending_payout_kes: number;
        }>(
          `SELECT * FROM lecturers WHERE institution_id = $1 AND role = 'VERIFIED_LECTURER'`,
          [instId]
        );

        const stuRes = await pool.query<{
          id: string;
          name: string;
          admission_number: string;
          minor_consent: 'VERIFIED' | 'PENDING_GUARDIAN_OTP' | 'ADULT_EXEMPT';
          guardian_phone_masked: string;
          status: 'ACTIVE' | 'INVITED' | 'REVOKED';
          classroom_id: string;
          latest_score_pct: number;
        }>(
          `SELECT s.id, s.name, s.admission_number, s.minor_consent, s.guardian_phone_masked,
                  e.status, e.classroom_id, e.latest_score_pct
           FROM class_enrollments e
           JOIN classrooms c ON c.id = e.classroom_id
           JOIN students s ON s.id = e.student_id
           WHERE c.institution_id = $1`,
          [instId]
        );

        const streamRows = await pool.query<{
          classroom_id: string;
          stream_name: string;
          teacher_name: string;
        }>(
          `SELECT c.id AS classroom_id, c.name AS stream_name, l.name AS teacher_name
           FROM classrooms c
           JOIN lecturers l ON l.id = c.teacher_id
           WHERE c.institution_id = $1
           ORDER BY c.created_at DESC`,
          [instId]
        );

        const streams: StreamMasterySummary[] = [];
        for (const sr of streamRows.rows) {
          const sessAgg = await pool.query<{
            sat_count: number | string;
            mean_pct: number | string | null;
            clean_count: number | string;
          }>(
            `SELECT COUNT(*) AS sat_count,
                    AVG(s.percentage) AS mean_pct,
                    COALESCE(SUM(CASE WHEN s.integrity_status IN ('CLEAN_RUN', 'WINDOWED_RUN') THEN 1 ELSE 0 END), 0) AS clean_count
             FROM exam_sessions s
             JOIN examinations e ON e.id = s.examination_id
             WHERE e.classroom_id = $1 AND s.submitted_at IS NOT NULL`,
            [sr.classroom_id]
          );
          const weakTopicRow = await pool.query<{
            topic: string;
            pass_pct: number | string;
          }>(
            `SELECT q.topic AS topic,
                    AVG(CASE WHEN r.is_correct = 1 THEN 100.0 ELSE 0.0 END) AS pass_pct
             FROM session_responses r
             JOIN exam_questions q ON q.id = r.question_id
             JOIN examinations e ON e.id = q.examination_id
             WHERE e.classroom_id = $1 AND r.is_remedial = 0
             GROUP BY q.topic
             ORDER BY pass_pct ASC
             LIMIT 1`,
            [sr.classroom_id]
          );
          const candidatesSat = Number(sessAgg.rows[0]?.sat_count ?? 0);
          const meanPct = Math.round(Number(sessAgg.rows[0]?.mean_pct ?? 0) * 10) / 10;
          const cleanCount = Number(sessAgg.rows[0]?.clean_count ?? 0);
          const cleanRunPct =
            candidatesSat === 0 ? 100 : Math.round((cleanCount / candidatesSat) * 1000) / 10;
          streams.push({
            classroomId: sr.classroom_id,
            streamName: sr.stream_name,
            teacherName: sr.teacher_name,
            candidatesSat,
            meanPct,
            cleanRunPct,
            weakestTopic: weakTopicRow.rows[0]?.topic ?? 'No submissions yet',
            weakestTopicPct:
              Math.round(Number(weakTopicRow.rows[0]?.pass_pct ?? 0) * 10) / 10,
          });
        }

        res.json({
          tenant: {
            id: t.id,
            name: t.name,
            tier: t.tier,
            seatCap: t.seat_cap,
            activeSeats: t.active_seats,
            staffVerificationCode: t.staff_verification_code,
            monthlyKes: t.monthly_kes,
            nextRenewalDate: t.next_renewal_date,
            lastMpesaReceipt: t.last_mpesa_receipt,
          },
          lecturers: lecRes.rows.map((l) => ({
            id: l.id,
            name: l.name,
            email: l.email,
            institutionId: l.institution_id,
            institutionName: l.institution_name,
            subjectFocus: l.subject_focus,
            tscNumber: l.tsc_number,
            kycStatus: l.kyc_status,
            submittedAt: l.submitted_at,
            booksPublished: l.books_published,
            pendingPayoutKes: l.pending_payout_kes,
          })),
          enrollments: stuRes.rows.map((s) => ({
            id: s.id,
            classroomId: s.classroom_id,
            studentId: s.id,
            studentName: s.name,
            admissionNumber: s.admission_number,
            status: s.status,
            minorConsent: s.minor_consent,
            guardianPhoneMasked: s.guardian_phone_masked,
            latestScorePct: s.latest_score_pct,
          })),
          streams,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/institution/rotate-staff-code',
    requireRoles('INSTITUTION_ADMIN'),
    async (req: AuthedRequest, res, next) => {
      try {
        const instId = req.auth!.institutionId;
        if (!instId) throw new ApiError(403, 'Institution membership missing');
        const nextCode = `RVA-STAFF-${crypto.randomInt(1000, 9999)}`;
        await pool.query(
          'UPDATE institutions SET staff_verification_code = $1 WHERE id = $2',
          [nextCode, instId]
        );
        res.json({ institutionId: instId, staffVerificationCode: nextCode });
      } catch (err) {
        next(err);
      }
    }
  );

  app.patch(
    '/api/institution/lecturers/:id/status',
    requireRoles('INSTITUTION_ADMIN'),
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = z
          .object({ status: z.enum(['VERIFIED', 'SUSPENDED']) })
          .parse(req.body);
        const target = await pool.query<{ institution_id: string | null }>(
          'SELECT institution_id FROM lecturers WHERE id = $1',
          [req.params.id]
        );
        if (!target.rows[0]) throw new ApiError(404, 'Lecturer not found');
        if (
          !canInstitutionManageLecturer(
            'INSTITUTION_ADMIN',
            req.auth!.institutionId,
            target.rows[0].institution_id
          )
        ) {
          throw new ApiError(403, 'Cannot manage lecturer outside your institution');
        }
        await pool.query('UPDATE lecturers SET kyc_status = $1 WHERE id = $2', [
          parsed.status,
          req.params.id,
        ]);
        res.json({ lecturerId: req.params.id, kycStatus: parsed.status });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/institution/students/:id/verify-consent',
    requireRoles('INSTITUTION_ADMIN'),
    async (req: AuthedRequest, res, next) => {
      try {
        const stuRes = await pool.query<{ id: string }>(
          `SELECT s.id FROM students s
           JOIN class_enrollments e ON e.student_id = s.id
           JOIN classrooms c ON c.id = e.classroom_id
           WHERE s.id = $1 AND c.institution_id = $2`,
          [req.params.id, req.auth!.institutionId]
        );
        if (!stuRes.rows[0]) {
          throw new ApiError(403, 'Student is not enrolled in your institution');
        }
        await pool.query(
          `UPDATE students SET minor_consent = 'VERIFIED' WHERE id = $1`,
          [req.params.id]
        );
        res.json({ studentId: req.params.id, minorConsent: 'VERIFIED' });
      } catch (err) {
        next(err);
      }
    }
  );

  // =========================================================================
  // PLATFORM ADMIN VIEW APIs (`PLATFORM_ADMIN`)
  // =========================================================================
  app.get(
    '/api/admin/dashboard',
    requireRoles('PLATFORM_ADMIN'),
    async (_req, res, next) => {
      try {
        const [lecs, insts, books, pays, audits] = await Promise.all([
          pool.query<Record<string, unknown>>('SELECT * FROM lecturers WHERE role = $1', ['VERIFIED_LECTURER']),
          pool.query<Record<string, unknown>>('SELECT * FROM institutions'),
          pool.query<Record<string, unknown>>(
            `SELECT b.*, l.name AS author_name
             FROM teacher_books b JOIN lecturers l ON l.id = b.lecturer_id`
          ),
          pool.query<Record<string, unknown>>(
            `SELECT m.*, l.name AS teacher_name
             FROM mpesa_transactions m JOIN lecturers l ON l.id = m.lecturer_id`
          ),
          pool.query<Record<string, unknown>>('SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 50'),
        ]);

        res.json({
          lecturers: lecs.rows.map((l) => ({
            id: l.id,
            name: l.name,
            email: l.email,
            institutionId: l.institution_id,
            institutionName: l.institution_name,
            subjectFocus: l.subject_focus,
            tscNumber: l.tsc_number,
            kycStatus: l.kyc_status,
            submittedAt: l.submitted_at,
            booksPublished: l.books_published,
            pendingPayoutKes: l.pending_payout_kes,
          })),
          institutions: insts.rows.map((t) => ({
            id: t.id,
            name: t.name,
            tier: t.tier,
            seatCap: t.seat_cap,
            activeSeats: t.active_seats,
            staffVerificationCode: t.staff_verification_code,
            monthlyKes: t.monthly_kes,
            nextRenewalDate: t.next_renewal_date,
            lastMpesaReceipt: t.last_mpesa_receipt,
          })),
          moderation: books.rows.map((b) => ({
            id: b.id,
            bookTitle: b.title,
            authorName: b.author_name,
            reason: b.moderation_reason || 'Submitted for review',
            reportedAt: b.reported_at || b.created_at,
            status: b.moderation_status,
            escrowHeldKes: b.escrow_held_kes,
          })),
          payouts: pays.rows.map((p) => ({
            id: p.id,
            teacherId: p.lecturer_id,
            teacherName: p.teacher_name,
            mpesaPhoneMasked: p.mpesa_phone_masked,
            grossSalesKes: p.gross_amount_kes,
            revSharePct: p.rev_share_pct,
            netPayoutKes: p.net_payout_kes,
            status: p.payout_status,
          })),
          auditLogs: audits.rows,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.patch(
    '/api/admin/lecturers/:id/kyc',
    requireRoles('PLATFORM_ADMIN'),
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = z
          .object({ status: z.enum(['VERIFIED', 'REJECTED']) })
          .parse(req.body);
        const found = await pool.query<{ name: string }>(
          'SELECT name FROM lecturers WHERE id = $1',
          [req.params.id]
        );
        if (!found.rows[0]) throw new ApiError(404, 'Lecturer not found');
        await pool.query('UPDATE lecturers SET kyc_status = $1 WHERE id = $2', [
          parsed.status,
          req.params.id,
        ]);
        await pool.query(
          `INSERT INTO audit_logs (id, timestamp, actor_role, action, target, outcome)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [
            crypto.randomUUID(),
            new Date().toISOString(),
            `PLATFORM_ADMIN (${req.auth!.sub})`,
            `KYC_${parsed.status}`,
            found.rows[0].name,
            'ALLOWED',
          ]
        );
        res.json({ id: req.params.id, kycStatus: parsed.status });
      } catch (err) {
        next(err);
      }
    }
  );

  app.patch(
    '/api/admin/moderation/:id',
    requireRoles('PLATFORM_ADMIN'),
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = z
          .object({ status: z.enum(['CLEARED', 'TAKEDOWN']) })
          .parse(req.body);
        const found = await pool.query<{ title: string }>(
          'SELECT title FROM teacher_books WHERE id = $1',
          [req.params.id]
        );
        if (!found.rows[0]) throw new ApiError(404, 'Book item not found');
        await pool.query(
          'UPDATE teacher_books SET moderation_status = $1 WHERE id = $2',
          [parsed.status, req.params.id]
        );
        await pool.query(
          `INSERT INTO audit_logs (id, timestamp, actor_role, action, target, outcome)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [
            crypto.randomUUID(),
            new Date().toISOString(),
            `PLATFORM_ADMIN (${req.auth!.sub})`,
            `IP_${parsed.status}`,
            found.rows[0].title,
            'ALLOWED',
          ]
        );
        res.json({ id: req.params.id, status: parsed.status });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/admin/payouts/settle',
    requireRoles('PLATFORM_ADMIN'),
    async (req: AuthedRequest, res, next) => {
      try {
        const settledAt = new Date().toISOString();
        const result = await pool.query(
          `UPDATE mpesa_transactions SET payout_status = 'SETTLED', settled_at = $1 WHERE payout_status = 'PENDING'`,
          [settledAt]
        );
        await pool.query(
          `INSERT INTO audit_logs (id, timestamp, actor_role, action, target, outcome)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [
            crypto.randomUUID(),
            settledAt,
            `PLATFORM_ADMIN (${req.auth!.sub})`,
            'MPESA_B2C_PAYOUT_BATCH',
            `${result.rowCount} pending batches settled`,
            'ALLOWED',
          ]
        );
        res.json({ settledCount: result.rowCount, settledAt });
        void perpetual.emitOrderWebhook({
          customerName: 'Mtihani Faculty Payout Batch',
          customerPhone: '+254700000000',
          items: [{ name: `B2C Lecturer Payout Batch (${result.rowCount} items)`, qty: 1, price: 1 }],
          totalAmount: result.rowCount,
          currency: 'KES',
          notes: `Settled by ${req.auth!.name} at ${settledAt}`,
        });
        void perpetual.notifyWhatsAppGroup(
          'oversight',
          `[Mtihani Payouts] Settled ${result.rowCount} pending M-Pesa batch(es) at ${settledAt}.`
        );
      } catch (err) {
        next(err);
      }
    }
  );

  app.get(
    '/api/perpetual/status',
    requireRoles('PLATFORM_ADMIN'),
    async (_req, res, next) => {
      try {
        const status = await perpetual.checkHealth();
        res.json(status);
      } catch (err) {
        next(err);
      }
    }
  );

  // =========================================================================
  // STUDENT VIEW & ANTI-HARVESTING SESSION LIFECYCLE
  // =========================================================================
  app.post(
    '/api/student/invites/:inviteCode/claim',
    requireRoles('STUDENT'),
    async (req: AuthedRequest, res, next) => {
      try {
        const invRes = await pool.query<{
          id: string;
          classroom_id: string;
          bound_admission_number: string;
          status: string;
          expires_at: string;
        }>('SELECT * FROM classroom_invites WHERE invite_code = $1', [
          String(req.params.inviteCode).trim().toUpperCase(),
        ]);
        const inv = invRes.rows[0];
        if (!inv) throw new ApiError(404, 'Invite code not found');
        if (inv.status === 'CLAIMED') {
          throw new ApiError(409, 'INVITE_ALREADY_CLAIMED: This single-use invite has already been used');
        }
        if (Date.parse(inv.expires_at) < Date.now()) {
          throw new ApiError(410, 'Invite has expired');
        }

        const stuAdm = (req.auth!.admissionNumber || '').trim().toUpperCase();
        if (!stuAdm || stuAdm !== inv.bound_admission_number.trim().toUpperCase()) {
          await pool.query(
            `INSERT INTO audit_logs (id, timestamp, actor_role, action, target, outcome)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [
              crypto.randomUUID(),
              new Date().toISOString(),
              `STUDENT (${req.auth!.sub})`,
              `POST /invites/${req.params.inviteCode}/claim`,
              inv.classroom_id,
              'BLOCKED_403',
            ]
          );
          throw new ApiError(
            403,
            'INVITE_IDENTITY_MISMATCH: This invite is bound strictly to another Admission Number'
          );
        }

        const nowIso = new Date().toISOString();
        await pool.withTransaction(async (tx) => {
          await tx.query(
            `UPDATE classroom_invites SET status = 'CLAIMED', claimed_by_student_id = $1, claimed_at = $2 WHERE id = $3`,
            [req.auth!.sub, nowIso, inv.id]
          );
          const existingEnr = await tx.query<{ id: string }>(
            'SELECT id FROM class_enrollments WHERE classroom_id = $1 AND student_id = $2',
            [inv.classroom_id, req.auth!.sub]
          );
          if (existingEnr.rows[0]) {
            await tx.query(
              `UPDATE class_enrollments SET status = 'ACTIVE', revoked_at = NULL WHERE id = $1`,
              [existingEnr.rows[0].id]
            );
          } else {
            await tx.query(
              `INSERT INTO class_enrollments (id, classroom_id, student_id, status, latest_score_pct, enrolled_at)
               VALUES ($1,$2,$3,'ACTIVE',0,$4)`,
              [`enr-${crypto.randomUUID().slice(0, 8)}`, inv.classroom_id, req.auth!.sub, nowIso]
            );
          }
        });

        res.json({ claimed: true, classroomId: inv.classroom_id, status: 'ACTIVE' });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get('/api/student/hall', optionalAuth, async (req: AuthedRequest, res, next) => {
    try {
      const publicExams = await pool.query<Record<string, unknown>>(
        `SELECT e.*, (SELECT COUNT(*) FROM exam_questions q WHERE q.examination_id = e.id) AS question_count
         FROM examinations e
         WHERE e.is_public_practice = 1
           AND EXISTS (SELECT 1 FROM exam_questions q WHERE q.examination_id = e.id)
         ORDER BY e.created_at DESC`
      );

      let classroomExams: Array<Record<string, unknown>> = [];
      if (req.auth?.role === 'STUDENT') {
        const clsRows = await pool.query<Record<string, unknown>>(
          `SELECT e.*, w.id AS window_id, w.window_start_at, w.window_end_at, w.release_policy, w.manual_released_at,
                  c.name AS classroom_name,
                  (SELECT COUNT(*) FROM exam_questions q WHERE q.examination_id = e.id) AS question_count,
                  (SELECT s.id FROM exam_sessions s WHERE s.exam_window_id = w.id AND s.student_id = $1 AND s.submitted_at IS NOT NULL LIMIT 1) AS completed_session_id
           FROM examinations e
           JOIN class_enrollments ce ON ce.classroom_id = e.classroom_id AND ce.student_id = $1 AND ce.status = 'ACTIVE'
           JOIN classrooms c ON c.id = e.classroom_id
           LEFT JOIN exam_windows w ON w.examination_id = e.id
           WHERE e.is_public_practice = 0
             AND EXISTS (SELECT 1 FROM exam_questions q WHERE q.examination_id = e.id)
           ORDER BY e.created_at DESC`,
          [req.auth.sub]
        );
        classroomExams = clsRows.rows.map((r) => ({
          id: r.id,
          examCode: r.exam_code,
          code: r.code,
          title: r.title,
          level: r.level,
          subject: r.subject,
          description: r.description,
          durationMinutes: r.duration_minutes,
          questionCount: Number(r.question_count ?? 0),
          classroomId: r.classroom_id,
          classroomName: r.classroom_name,
          windowId: r.window_id,
          releasePolicy: r.release_policy || 'manual_teacher',
          embargoed: !r.manual_released_at,
          alreadySatSessionId: r.completed_session_id || null,
          isRemedial: r.is_remedial === 1,
        }));
      }

      res.json({
        publicExams: publicExams.rows.map((r) => ({
          id: r.id,
          examCode: r.exam_code,
          code: r.code,
          title: r.title,
          level: r.level,
          subject: r.subject,
          description: r.description,
          durationMinutes: r.duration_minutes,
          questionCount: Number(r.question_count ?? 0),
          releasePolicy: 'immediate_effort_gated',
        })),
        classroomExams,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/sessions', optionalAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          paperId: z.string().min(1),
          studentName: z.string().optional(),
          admissionNumber: z.string().optional(),
          windowMode: z.enum(['fullscreen', 'windowed']).optional(),
        })
        .parse(req.body);

      const exRes = await pool.query<{
        id: string;
        exam_code: string;
        code: string;
        title: string;
        level: string;
        subject: string;
        classroom_id: string | null;
        duration_minutes: number;
        total_marks: number;
        is_public_practice: number;
        is_remedial: number;
      }>(
        'SELECT * FROM examinations WHERE id = $1 OR exam_code = $1',
        [parsed.paperId.trim()]
      );
      const exam = exRes.rows[0];
      if (!exam) throw new ApiError(404, 'Examination not found');

      let activeWindowId: string | null = null;
      let attemptKind = 'practice';

      if (exam.is_public_practice === 0) {
        if (!req.auth || req.auth.role !== 'STUDENT') {
          throw new ApiError(
            403,
            'Classroom membership required to sit private teacher examinations'
          );
        }
        const enr = await pool.query<{ status: string }>(
          `SELECT status FROM class_enrollments WHERE classroom_id = $1 AND student_id = $2`,
          [exam.classroom_id, req.auth.sub]
        );
        if (!enr.rows[0] || enr.rows[0].status !== 'ACTIVE') {
          throw new ApiError(
            403,
            'Access denied: you do not have an ACTIVE teacher-initiated enrollment in this class'
          );
        }

        const winRes = await pool.query<{ id: string }>(
          'SELECT id FROM exam_windows WHERE examination_id = $1 ORDER BY created_at DESC LIMIT 1',
          [exam.id]
        );
        if (winRes.rows[0]) {
          activeWindowId = winRes.rows[0].id;
          attemptKind = 'collective';
          const prior = await pool.query<{ id: string }>(
            'SELECT id FROM exam_sessions WHERE exam_window_id = $1 AND student_id = $2',
            [activeWindowId, req.auth.sub]
          );
          if (prior.rows[0]) {
            throw new ApiError(
              409,
              'Single-attempt collective exam lock: you have already started or submitted this window'
            );
          }
        }
      }

      const qRows = await pool.query<{
        id: string;
        question_number: number;
        question_type: 'mcq' | 'structured';
        topic: string;
        prompt: string;
        marks: number;
      }>(
        'SELECT id, question_number, question_type, topic, prompt, marks FROM exam_questions WHERE examination_id = $1 ORDER BY question_number ASC',
        [exam.id]
      );
      const optRows = await pool.query<{
        question_id: string;
        option_id: string;
        text: string;
      }>(
        `SELECT o.question_id, o.option_id, o.text
         FROM mcq_options o
         JOIN exam_questions q ON q.id = o.question_id
         WHERE q.examination_id = $1`,
        [exam.id]
      );

      const optionOrder: Record<string, string[]> = {};
      const sanitizedQuestions = qRows.rows.map((q) => {
        const opts = optRows.rows.filter((o) => o.question_id === q.id);
        const shuffledIds = shuffleStrings(opts.map((o) => o.option_id));
        optionOrder[q.id] = shuffledIds;
        const optMap = new Map(opts.map((o) => [o.option_id, o]));
        return {
          id: q.id,
          number: q.question_number,
          type: q.question_type,
          topic: q.topic,
          prompt: q.prompt,
          marks: q.marks,
          options: shuffledIds
            .map((oid) => optMap.get(oid))
            .filter(Boolean)
            .map((o) => ({ id: o!.option_id, text: o!.text })),
        };
      });

      const sessionId = crypto.randomUUID();
      const ownerToken = crypto.randomBytes(24).toString('hex');
      const now = new Date();
      const durationSeconds = exam.duration_minutes * 60;
      const expiresAt = new Date(now.getTime() + durationSeconds * 1000).toISOString();
      const studentName =
        req.auth?.name || parsed.studentName?.trim() || 'Candidate';
      const admissionNumber =
        req.auth?.admissionNumber || parsed.admissionNumber?.trim() || null;

      await pool.query(
        `INSERT INTO exam_sessions (id, owner_token, examination_id, exam_window_id, student_id, student_name, admission_number, attempt_kind, window_mode, option_order_json, started_at, duration_seconds, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          sessionId,
          ownerToken,
          exam.id,
          activeWindowId,
          req.auth?.role === 'STUDENT' ? req.auth.sub : null,
          studentName,
          admissionNumber,
          attemptKind,
          parsed.windowMode ?? 'fullscreen',
          JSON.stringify(optionOrder),
          now.toISOString(),
          durationSeconds,
          expiresAt,
        ]
      );

      res.status(201).json({
        sessionId,
        ownerToken,
        paper: {
          id: exam.id,
          code: exam.code,
          title: exam.title,
          level: exam.level,
          subject: exam.subject,
          durationMinutes: exam.duration_minutes,
        },
        studentName,
        admissionNumber,
        attemptKind,
        windowMode: parsed.windowMode ?? 'fullscreen',
        startedAt: now.toISOString(),
        durationSeconds,
        expiresAt,
        questions: sanitizedQuestions,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/sessions/:id/telemetry', async (req, res, next) => {
    try {
      const ownerToken = req.header('x-owner-token');
      const sessRes = await pool.query<{
        id: string;
        owner_token: string;
        submitted_at: string | null;
      }>('SELECT id, owner_token, submitted_at FROM exam_sessions WHERE id = $1', [
        req.params.id,
      ]);
      const sess = sessRes.rows[0];
      if (!sess) throw new ApiError(404, 'Session not found');
      if (!ownerToken || !RoleTokenService.constantTimeEquals(ownerToken, sess.owner_token)) {
        throw new ApiError(403, 'Invalid or missing session token');
      }
      if (sess.submitted_at) throw new ApiError(409, 'Session already submitted');

      const parsed = z
        .object({
          type: z.enum([
            'tab_switch',
            'window_blur',
            'fullscreen_exit',
            'copy_attempt',
            'context_menu',
            'paste_attempt',
            'devtools_shortcut',
            'exit_attempt',
            'print_attempt',
            'split_screen',
          ]),
          outcome: z.enum(['PREVENTED', 'BREACHED']).optional(),
          detail: z.string().max(240).optional(),
          durationMs: z.number().nonnegative().optional(),
        })
        .parse(req.body);

      const outcome = parsed.outcome ?? IntegrityEvaluator.defaultOutcome(parsed.type);
      await pool.query(
        `INSERT INTO integrity_events (id, session_id, event_type, outcome, detail, duration_ms, occurred_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          crypto.randomUUID(),
          sess.id,
          parsed.type,
          outcome,
          parsed.detail ?? null,
          parsed.durationMs ?? null,
          new Date().toISOString(),
        ]
      );
      res.json({ ok: true, outcome });
    } catch (err) {
      next(err);
    }
  });

  const projectSessionForCaller = async (sess: Record<string, unknown>) => {
    const fullResult = JSON.parse(String(sess.full_result_json));
    let releasePolicy: 'manual_teacher' | 'after_window' | 'immediate_effort_gated' | 'score_only' =
      'immediate_effort_gated';
    let windowEndAt: string | null = null;
    let manualReleasedAt: string | null = null;

    if (sess.exam_window_id) {
      const wRes = await pool.query<{
        release_policy: typeof releasePolicy;
        window_end_at: string;
        manual_released_at: string | null;
      }>('SELECT release_policy, window_end_at, manual_released_at FROM exam_windows WHERE id = $1', [
        sess.exam_window_id,
      ]);
      if (wRes.rows[0]) {
        releasePolicy = wRes.rows[0].release_policy;
        windowEndAt = wRes.rows[0].window_end_at;
        manualReleasedAt = wRes.rows[0].manual_released_at;
      }
    }

    const totalQuestions = fullResult.questions.length;
    const answeredCount = fullResult.questions.filter(
      (q: { isBlank: boolean }) => !q.isBlank
    ).length;

    return ResultSanitizer.projectStudentResult(fullResult, {
      releasePolicy,
      windowEndAt,
      manualReleasedAt,
      answeredCount,
      totalQuestions,
    });
  };

  app.post('/api/sessions/:id/submit', submitLimiter, async (req, res, next) => {
    try {
      const ownerToken = req.header('x-owner-token');
      const sessRes = await pool.query<Record<string, unknown>>(
        'SELECT * FROM exam_sessions WHERE id = $1',
        [req.params.id]
      );
      const sess = sessRes.rows[0];
      if (!sess) throw new ApiError(404, 'Session not found');
      if (
        !ownerToken ||
        !RoleTokenService.constantTimeEquals(ownerToken, String(sess.owner_token))
      ) {
        throw new ApiError(403, 'Invalid or missing session token');
      }

      if (sess.submitted_at && sess.full_result_json) {
        const result = await projectSessionForCaller(sess);
        res.json({ result });
        return;
      }

      const parsed = z
        .object({
          answers: z.record(z.string(), z.string()),
          allowIncomplete: z.boolean().optional(),
        })
        .parse(req.body);

      const exRes = await pool.query<{
        id: string;
        code: string;
        title: string;
        classroom_id: string | null;
        is_remedial: number;
      }>('SELECT id, code, title, classroom_id, is_remedial FROM examinations WHERE id = $1', [
        sess.examination_id,
      ]);
      const exam = exRes.rows[0];
      if (!exam) throw new ApiError(404, 'Examination missing');

      const qRows = await pool.query<{
        id: string;
        question_number: number;
        question_type: 'mcq' | 'structured';
        topic: string;
        prompt: string;
        marks: number;
        correct_option_id: string | null;
        model_answer: string | null;
        marking_points_json: string | null;
        explanation: string;
      }>('SELECT * FROM exam_questions WHERE examination_id = $1 ORDER BY question_number ASC', [
        exam.id,
      ]);
      const optRows = await pool.query<{
        question_id: string;
        option_id: string;
        text: string;
        is_correct: number;
        rationale: string | null;
      }>(
        `SELECT o.question_id, o.option_id, o.text, o.is_correct, o.rationale
         FROM mcq_options o JOIN exam_questions q ON q.id = o.question_id
         WHERE q.examination_id = $1`,
        [exam.id]
      );

      const submittedAt = new Date();
      const isTimedOut =
        submittedAt.getTime() >= Date.parse(String(sess.expires_at)) - 5000;
      const unanswered = qRows.rows.filter(
        (q) => (parsed.answers[q.id] || '').trim().length === 0
      );

      if (unanswered.length > 0 && !isTimedOut) {
        const ratio =
          (qRows.rows.length - unanswered.length) / Math.max(1, qRows.rows.length);
        if (ratio < 0.5) {
          throw new ApiError(
            400,
            `Cannot submit early with ${unanswered.length} unanswered question(s). Answer at least 50% of the paper or wait for the clock.`
          );
        }
        if (!parsed.allowIncomplete) {
          throw new ApiError(
            400,
            `${unanswered.length} question(s) are unanswered. Confirm early incomplete submission.`
          );
        }
      }

      const optionOrder = JSON.parse(String(sess.option_order_json || '{}')) as Record<
        string,
        string[]
      >;

      const gradedItems = qRows.rows.map((q) => {
        const input: GradeQuestionInput = {
          id: q.id,
          number: q.question_number,
          type: q.question_type,
          topic: q.topic,
          prompt: q.prompt,
          marks: q.marks,
          correctOptionId: q.correct_option_id,
          modelAnswer: q.model_answer,
          markingPoints: q.marking_points_json
            ? JSON.parse(q.marking_points_json)
            : [],
          explanation: q.explanation,
          options: optRows.rows
            .filter((o) => o.question_id === q.id)
            .map((o) => ({
              optionId: o.option_id,
              text: o.text,
              isCorrect: o.is_correct === 1,
              rationale: o.rationale,
            })),
        };
        return gradeQuestionCanonical(
          input,
          parsed.answers[q.id] || '',
          optionOrder[q.id]
        );
      });

      const score = gradedItems.reduce((acc, i) => acc + i.awardedMarks, 0);
      const maxScore = gradedItems.reduce((acc, i) => acc + i.maxMarks, 0);
      const percentage =
        maxScore === 0 ? 0 : Math.round((score / maxScore) * 1000) / 10;
      const knec = KnecGradeCalculator.calculate(percentage);

      const evRows = await pool.query<{
        event_type: IntegrityEventInput['type'];
        outcome: 'PREVENTED' | 'BREACHED';
        detail: string | null;
        duration_ms: number | null;
        occurred_at: string;
      }>('SELECT event_type, outcome, detail, duration_ms, occurred_at FROM integrity_events WHERE session_id = $1 ORDER BY occurred_at ASC', [
        sess.id,
      ]);

      const timeTakenSeconds = Math.max(
        1,
        Math.round((submittedAt.getTime() - Date.parse(String(sess.started_at))) / 1000)
      );
      const integrity = IntegrityEvaluator.evaluate(
        evRows.rows.map((e) => ({
          type: e.event_type,
          outcome: e.outcome,
          detail: e.detail ?? undefined,
          durationMs: e.duration_ms ?? undefined,
          timestamp: e.occurred_at,
        })),
        timeTakenSeconds,
        Number(sess.duration_seconds),
        (String(sess.window_mode) === 'windowed' ? 'windowed' : 'fullscreen')
      );

      const fullResult = {
        sessionId: String(sess.id),
        paperId: exam.id,
        paperTitle: exam.title,
        paperCode: exam.code,
        studentName: String(sess.student_name),
        admissionNumber: sess.admission_number
          ? String(sess.admission_number)
          : undefined,
        score,
        maxScore,
        percentage,
        grade: knec.grade,
        gradePoints: knec.points,
        timeTakenSeconds,
        durationSeconds: Number(sess.duration_seconds),
        submittedAt: submittedAt.toISOString(),
        integrity,
        questions: gradedItems,
      };

      await pool.withTransaction(async (tx) => {
        await tx.query(
          `UPDATE exam_sessions
           SET submitted_at = $1, time_taken_seconds = $2, score = $3, max_score = $4,
               percentage = $5, grade = $6, grade_points = $7, integrity_status = $8,
               prevented_count = $9, breach_count = $10, full_result_json = $11
           WHERE id = $12`,
          [
            submittedAt.toISOString(),
            timeTakenSeconds,
            score,
            maxScore,
            percentage,
            knec.grade,
            knec.points,
            integrity.status,
            integrity.preventedCount,
            integrity.breachCount,
            JSON.stringify(fullResult),
            sess.id,
          ]
        );

        for (const item of gradedItems) {
          await tx.query(
            `INSERT INTO session_responses (id, session_id, question_id, question_number, chosen_option_id, raw_response_text, is_correct, is_partial, is_blank, awarded_marks, max_marks, is_remedial)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
            [
              crypto.randomUUID(),
              sess.id,
              item.questionId,
              item.number,
              item.type === 'mcq' && !item.isBlank ? item.userAnswer : null,
              item.userAnswer,
              item.isCorrect ? 1 : 0,
              item.isPartial ? 1 : 0,
              item.isBlank ? 1 : 0,
              item.awardedMarks,
              item.maxMarks,
              exam.is_remedial,
            ]
          );
        }

        if (sess.student_id && exam.classroom_id) {
          await tx.query(
            `UPDATE class_enrollments SET latest_score_pct = $1 WHERE classroom_id = $2 AND student_id = $3`,
            [percentage, exam.classroom_id, sess.student_id]
          );
        }
      });

      const projected = await projectSessionForCaller({
        ...sess,
        full_result_json: JSON.stringify(fullResult),
      });
      res.json({ result: projected });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/sessions/:id', async (req, res, next) => {
    try {
      const ownerToken = req.header('x-owner-token');
      const sessRes = await pool.query<Record<string, unknown>>(
        'SELECT * FROM exam_sessions WHERE id = $1',
        [req.params.id]
      );
      const sess = sessRes.rows[0];
      if (!sess) throw new ApiError(404, 'Session not found');
      if (
        !ownerToken ||
        !RoleTokenService.constantTimeEquals(ownerToken, String(sess.owner_token))
      ) {
        throw new ApiError(403, 'Invalid or missing session token');
      }
      if (!sess.submitted_at || !sess.full_result_json) {
        throw new ApiError(409, 'Session has not been submitted yet');
      }
      const result = await projectSessionForCaller(sess);
      res.json({ result });
    } catch (err) {
      next(err);
    }
  });

  // =========================================================================
  // ZERO-PII INTERACTION ANALYTICS & AUTONOMOUS AGENT DASHBOARD
  // =========================================================================
  app.post('/api/analytics/events', optionalAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = z
        .object({
          events: z
            .array(
              z.object({
                eventName: z.string().min(2).max(64),
                sessionId: z.string().optional(),
                examinationId: z.string().optional(),
                deviceClass: z.enum(['mobile', 'tablet', 'desktop']).optional(),
                props: z.record(z.string(), z.unknown()).optional(),
              })
            )
            .min(1)
            .max(50),
        })
        .parse(req.body);

      const subject = req.auth?.sub || req.header('x-owner-token') || 'anon-browser';
      const actorHash = hashActorPseudonym(subject);
      const actorRole =
        req.auth?.role === 'STUDENT'
          ? 'student'
          : req.auth?.role === 'VERIFIED_LECTURER'
            ? 'lecturer'
            : 'guest';
      const nowIso = new Date().toISOString();

      for (const ev of parsed.events) {
        // Strip any accidental PII keys defensively
        const cleanProps: Record<string, unknown> = {};
        if (ev.props) {
          for (const [k, v] of Object.entries(ev.props)) {
            if (/name|email|phone|adm/i.test(k)) continue;
            cleanProps[k] = v;
          }
        }
        await pool.query(
          `INSERT INTO interaction_events (id, occurred_at, actor_hash, actor_role, session_id, examination_id, event_name, device_class, props_json)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            crypto.randomUUID(),
            nowIso,
            actorHash,
            actorRole,
            ev.sessionId ?? null,
            ev.examinationId ?? null,
            ev.eventName,
            ev.deviceClass ?? 'desktop',
            JSON.stringify(cleanProps),
          ]
        );
      }

      res.status(202).json({ accepted: parsed.events.length });
    } catch (err) {
      next(err);
    }
  });

  app.get(
    '/api/analytics/dashboard',
    requireRoles('ANALYTICS_REPORTER', 'PLATFORM_ADMIN'),
    async (_req, res, next) => {
      try {
        const countRows = await pool.query<{ event_name: string; actors: number }>(
          `SELECT event_name, COUNT(DISTINCT actor_hash) AS actors
           FROM interaction_events
           GROUP BY event_name`
        );
        const byName = new Map(countRows.rows.map((r) => [r.event_name, Number(r.actors)]));
        const base = Math.max(1, byName.get('hall_viewed') ?? 1);

        const stageOrder: Array<[string, string]> = [
          ['hall_viewed', 'Exam Hall / Challenge Viewed'],
          ['paper_previewed', 'Paper Briefing Opened'],
          ['session_started', 'Exam Sitting Started'],
          ['session_submitted', 'Paper Completed & Marked'],
          ['marking_scheme_viewed', 'Opened Marking Scheme Review'],
          ['share_toggled_on', 'Shared Result / Downloaded PNG'],
          ['challenge_link_clicked', 'Friends Clicked Challenge Link'],
        ];

        const funnel = stageOrder.map(([stage, label], idx) => {
          const count = byName.get(stage) ?? 0;
          const prev = idx === 0 ? count : Math.max(1, byName.get(stageOrder[idx - 1][0]) ?? 1);
          const conv = Math.round((count / base) * 1000) / 10;
          const drop =
            idx === 0 || count >= prev
              ? 0
              : Math.round(((prev - count) / prev) * 1000) / 10;
          return {
            stage,
            label,
            actorCount: count,
            conversionPct: conv,
            dropOffPct: drop,
          };
        });

        const simamaMath = await loadSimamaForExam('exam-kcpe-503');
        const friction = simamaMath.map((q) => ({
          questionNumber: q.questionNumber,
          paperTitle: 'KCPE 503 Mathematics',
          topic: q.topic,
          failRatePct: q.failRatePct,
          medianDwellSec: q.questionNumber === 2 ? 52 : q.questionNumber === 4 ? 69 : 24,
          optionChangeRatePct: q.questionNumber === 2 ? 29.4 : 14.0,
          rightToWrongFlipPct: q.questionNumber === 4 ? 21.2 : 11.5,
          flaggedPct: q.questionNumber === 2 ? 34.2 : 15.0,
        }));

        const sessStats = await pool.query<{
          total_submitted: number | string;
          flagged_cnt: number | string;
          blocked_audits: number | string;
        }>(
          `SELECT COUNT(*) AS total_submitted,
                  COALESCE(SUM(CASE WHEN integrity_status = 'FLAGGED' THEN 1 ELSE 0 END), 0) AS flagged_cnt,
                  (SELECT COUNT(*) FROM audit_logs WHERE outcome IN ('BLOCKED_403', 'THROTTLED_429')) AS blocked_audits
           FROM exam_sessions
           WHERE submitted_at IS NOT NULL`
        );
        const totalSubmitted = Number(sessStats.rows[0]?.total_submitted ?? 0);
        const flaggedCnt = Number(sessStats.rows[0]?.flagged_cnt ?? 0);
        const blockedAudits = Number(sessStats.rows[0]?.blocked_audits ?? 0);
        const topSimama = [...simamaMath].sort((a, b) => b.failRatePct - a.failRatePct)[0];
        const highDropStage = [...funnel].sort((a, b) => b.dropOffPct - a.dropOffPct)[0];

        const anomalies: AnomalyAlert[] = [];
        if (topSimama && topSimama.failRatePct >= 40) {
          anomalies.push({
            id: 'ANOM-SIMAMA-TRAP',
            severity: topSimama.failRatePct >= 60 ? 'HIGH' : 'MEDIUM',
            title: `Simama Hotspot: Q${topSimama.questionNumber} (${topSimama.topic}) at ${topSimama.failRatePct}% miss rate`,
            metricSummary: `Dominant trap option (${topSimama.dominantTrapOptionId?.toUpperCase() ?? 'N/A'}) pulled ${topSimama.dominantTrapPct}% across ${topSimama.totalAttempts} attempts.`,
            recommendedAction: `Trigger targeted 1-click remedial quiz on ${topSimama.topic} and review trap rationale in class.`,
          });
        }
        if (highDropStage && highDropStage.dropOffPct >= 25) {
          anomalies.push({
            id: 'ANOM-SUBMIT-FRICTION',
            severity: 'MEDIUM',
            title: `Funnel Drop-Off at "${highDropStage.label}" (${highDropStage.dropOffPct}% drop)`,
            metricSummary: `${highDropStage.actorCount} unique actors reached this step (${highDropStage.conversionPct}% overall conversion).`,
            recommendedAction: 'Audit UX friction and pre-exam onboarding clarity at this funnel transition.',
          });
        }
        if (blockedAudits > 0 || (totalSubmitted > 0 && flaggedCnt / totalSubmitted >= 0.1)) {
          anomalies.push({
            id: 'ANOM-HARVEST-PROBE',
            severity: blockedAudits >= 3 ? 'HIGH' : 'LOW',
            title: `Integrity & Embargo Guardrails (${flaggedCnt}/${totalSubmitted} flagged sittings, ${blockedAudits} blocked probes)`,
            metricSummary: `PostgreSQL/SQLite RBAC and anti-harvesting gates actively logged ${blockedAudits} 403/429 defenses.`,
            recommendedAction: 'Monitor embargo audit logs during active 8:00 a.m. collective windows.',
          });
        }

        const recommendations: AgentAdrRecommendation[] = [
          {
            id: 'REC-CMS-REMEDIAL',
            track: 'ADDITIVE',
            title: topSimama
              ? `Auto-Assign "${topSimama.topic}" Revision Study Notes + Remedial`
              : 'Link Study Topics to Post-Exam Review',
            evidence: topSimama
              ? `Q${topSimama.questionNumber} (${topSimama.topic}) currently shows ${topSimama.failRatePct}% miss rate across ${topSimama.totalAttempts} graded attempts.`
              : 'Active topic mastery telemetry ready.',
            expectedImpact: 'Eliminates manual class re-teaching prep and directs pupils to in-app study notes.',
            status: 'OPEN',
          },
          {
            id: 'REC-BUNDLE-SPLIT',
            track: 'REINFORCEMENT',
            title: 'Monitor Mobile-First Low-Bandwidth Funnel Conversion',
            evidence: `${funnel[0]?.actorCount ?? 0} hashed hall actors tracked with zero raw PII leakage.`,
            expectedImpact: 'Keeps initial exam delivery fast on 3G student handsets across Kenyan classrooms.',
            status: 'SHIPPED',
          },
        ];

        const payload = {
          dbRole: 'mtihani_analytics_ro',
          piiFree: true,
          funnel,
          friction,
          anomalies,
          recommendations,
        };

        if (!isAnalyticsPayloadPiiFree(payload)) {
          throw new ApiError(500, 'Analytics PII guardrail triggered');
        }
        res.json(payload);
      } catch (err) {
        next(err);
      }
    }
  );

  // SPA static serving with no-store HTML
  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndex = path.join(distDir, 'index.html');
  if (fs.existsSync(distIndex)) {
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('/{*splat}', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(distIndex);
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.statusCode).json({
        error: err.message,
        ...(err.details ? { details: err.details } : {}),
      });
      return;
    }
    if (err instanceof z.ZodError) {
      res.status(400).json({
        error: 'Validation error',
        details: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
      return;
    }
    console.error('[Mtihani Platform Error]', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return {
    app,
    pool,
    tokenService,
    close: () => pool.close(),
  };
}
