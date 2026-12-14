import crypto from 'node:crypto';
import express, { type RequestHandler, type Response } from 'express';
import { z } from 'zod';
import type { IDatabasePool } from '../../modules/core-engine/db/pool.ts';
import type { AuthTokenPayload } from '../../modules/core-engine/security/auth.ts';

interface AuthedReq extends express.Request {
  auth?: AuthTokenPayload;
}

export interface CmsRouterDeps {
  pool: IDatabasePool;
  requireVerifiedLecturer: RequestHandler[];
  requireRoles: (...allowed: AuthTokenPayload['role'][]) => RequestHandler;
}

const CmsMcqOptionSchema = z.object({
  optionId: z.string().min(1).max(16).optional(),
  text: z.string().min(1),
  isCorrect: z.boolean(),
  rationale: z.string().optional(),
});

const CmsMarkingPointSchema = z.object({
  id: z.string().min(1),
  description: z.string().min(1),
  marks: z.number().positive(),
  keywordGroups: z.array(z.array(z.string())).optional(),
  numeric: z.object({ value: z.number(), tolerance: z.number().nonnegative() }).optional(),
});

const CmsQuestionSchema = z
  .object({
    questionType: z.enum(['mcq', 'structured']),
    topic: z.string().min(2),
    prompt: z.string().min(3),
    marks: z.number().positive().max(100),
    explanation: z.string().min(2),
    modelAnswer: z.string().optional(),
    markingPoints: z.array(CmsMarkingPointSchema).optional(),
    options: z.array(CmsMcqOptionSchema).optional(),
  })
  .superRefine((q, ctx) => {
    if (q.questionType === 'mcq') {
      const opts = q.options ?? [];
      if (opts.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'MCQ questions must have at least 2 answer options.',
        });
      }
      const correctCount = opts.filter((o) => o.isCorrect).length;
      if (correctCount !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'MCQ questions must mark exactly 1 option as correct.',
        });
      }
    } else if (!q.modelAnswer || q.modelAnswer.trim().length < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Structured questions require a non-empty model answer.',
      });
    }
  });

const CmsExaminationSchema = z.object({
  title: z.string().min(3).max(160),
  code: z.string().min(2).max(40).optional(),
  level: z.enum(['KCPE', 'KCSE', 'KPSEA', 'KJSEA']),
  subject: z.string().min(2).max(80),
  description: z.string().min(3).max(600),
  durationMinutes: z.number().int().min(5).max(300),
  classroomId: z.string().nullable().optional(),
  bookId: z.string().nullable().optional(),
  isPublicPractice: z.boolean().default(false),
  questions: z.array(CmsQuestionSchema).min(1, 'At least 1 question is required'),
});

const CmsTopicSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, or hyphens'),
  title: z.string().min(2).max(120),
  level: z.enum(['KCPE', 'KCSE', 'KPSEA', 'KJSEA']),
  subject: z.string().min(2).max(80),
  summary: z.string().min(10),
  keyPoints: z.array(z.string().min(2)).min(1),
  examTraps: z.array(z.string().min(2)).default([]),
});

const CmsBookSchema = z.object({
  title: z.string().min(3).max(160),
  level: z.enum(['KCPE', 'KCSE', 'KPSEA', 'KJSEA']),
  subject: z.string().min(2).max(80),
  priceKes: z.number().int().min(0).max(50000),
});

const CmsWindowSchema = z.object({
  title: z.string().min(3).max(160),
  classroomId: z.string().min(1),
  windowStartAt: z.string().min(10),
  windowEndAt: z.string().min(10),
  releasePolicy: z.enum(['manual_teacher', 'after_window', 'immediate_effort_gated', 'score_only']),
});

function parseJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function createCmsRouter(deps: CmsRouterDeps): express.Router {
  const { pool, requireVerifiedLecturer, requireRoles } = deps;
  const router = express.Router();

  const sendErr = (res: Response, status: number, error: string, details?: string[]) => {
    res.status(status).json({ error, ...(details ? { details } : {}) });
  };

  // =========================================================================
  // STUDY TOPICS LIBRARY (wires study_topics table + post-exam backlinks)
  // =========================================================================
  router.get('/topics', async (_req, res, next) => {
    try {
      const rows = await pool.query<{
        id: string;
        slug: string;
        title: string;
        level: string;
        subject: string;
        summary: string;
        key_points_json: string;
        exam_traps_json: string;
        created_at: string;
      }>('SELECT * FROM study_topics ORDER BY subject ASC, title ASC');

      res.json({
        topics: rows.rows.map((r) => ({
          id: r.id,
          slug: r.slug,
          title: r.title,
          level: r.level,
          subject: r.subject,
          summary: r.summary,
          keyPoints: parseJsonArray(r.key_points_json),
          examTraps: parseJsonArray(r.exam_traps_json),
          createdAt: r.created_at,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/topics/lookup', async (req, res, next) => {
    try {
      const rawTopic = String(req.query.topic ?? '').trim().toLowerCase();
      if (!rawTopic) {
        sendErr(res, 400, 'topic query parameter is required');
        return;
      }
      const slugNorm = rawTopic.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const rows = await pool.query<{
        id: string;
        slug: string;
        title: string;
        level: string;
        subject: string;
        summary: string;
        key_points_json: string;
        exam_traps_json: string;
      }>('SELECT * FROM study_topics');

      const tokens = rawTopic.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
      let best = rows.rows.find((r) => r.slug.toLowerCase() === slugNorm);
      if (!best) {
        best = rows.rows.find(
          (r) =>
            r.title.toLowerCase().includes(rawTopic) ||
            rawTopic.includes(r.slug.replace(/-/g, ' '))
        );
      }
      if (!best && tokens.length > 0) {
        let bestScore = 0;
        for (const r of rows.rows) {
          const hay = `${r.slug} ${r.title}`.toLowerCase();
          const score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
          if (score > bestScore) {
            bestScore = score;
            best = r;
          }
        }
      }
      if (!best) {
        sendErr(res, 404, `No study topic found matching "${req.query.topic}"`);
        return;
      }
      res.json({
        topic: {
          id: best.id,
          slug: best.slug,
          title: best.title,
          level: best.level,
          subject: best.subject,
          summary: best.summary,
          keyPoints: parseJsonArray(best.key_points_json),
          examTraps: parseJsonArray(best.exam_traps_json),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/topics/:slug', async (req, res, next) => {
    try {
      const rows = await pool.query<{
        id: string;
        slug: string;
        title: string;
        level: string;
        subject: string;
        summary: string;
        key_points_json: string;
        exam_traps_json: string;
      }>('SELECT * FROM study_topics WHERE slug = $1', [String(req.params.slug).trim().toLowerCase()]);
      const r = rows.rows[0];
      if (!r) {
        sendErr(res, 404, 'Study topic not found');
        return;
      }
      res.json({
        topic: {
          id: r.id,
          slug: r.slug,
          title: r.title,
          level: r.level,
          subject: r.subject,
          summary: r.summary,
          keyPoints: parseJsonArray(r.key_points_json),
          examTraps: parseJsonArray(r.exam_traps_json),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/cms/topics',
    requireRoles('VERIFIED_LECTURER', 'PLATFORM_ADMIN'),
    async (req: AuthedReq, res, next) => {
      try {
        const parsed = CmsTopicSchema.parse(req.body);
        const dup = await pool.query<{ id: string }>(
          'SELECT id FROM study_topics WHERE slug = $1',
          [parsed.slug]
        );
        if (dup.rows[0]) {
          sendErr(res, 409, `A study topic with slug "${parsed.slug}" already exists`);
          return;
        }
        const id = `topic-${crypto.randomUUID().slice(0, 8)}`;
        const nowIso = new Date().toISOString();
        await pool.query(
          `INSERT INTO study_topics (id, slug, title, level, subject, summary, key_points_json, exam_traps_json, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            id,
            parsed.slug,
            parsed.title.trim(),
            parsed.level,
            parsed.subject.trim(),
            parsed.summary.trim(),
            JSON.stringify(parsed.keyPoints),
            JSON.stringify(parsed.examTraps),
            nowIso,
          ]
        );
        res.status(201).json({
          topic: {
            id,
            slug: parsed.slug,
            title: parsed.title.trim(),
            level: parsed.level,
            subject: parsed.subject.trim(),
            summary: parsed.summary.trim(),
            keyPoints: parsed.keyPoints,
            examTraps: parsed.examTraps,
            createdAt: nowIso,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/cms/topics/:id',
    requireRoles('VERIFIED_LECTURER', 'PLATFORM_ADMIN'),
    async (req: AuthedReq, res, next) => {
      try {
        const id = String(req.params.id);
        const parsed = CmsTopicSchema.parse(req.body);
        const cur = await pool.query<{ id: string }>(
          'SELECT id FROM study_topics WHERE id = $1',
          [id]
        );
        if (!cur.rows[0]) {
          sendErr(res, 404, 'Study topic not found');
          return;
        }
        await pool.query(
          `UPDATE study_topics SET slug = $1, title = $2, level = $3, subject = $4, summary = $5, key_points_json = $6, exam_traps_json = $7 WHERE id = $8`,
          [
            parsed.slug,
            parsed.title.trim(),
            parsed.level,
            parsed.subject.trim(),
            parsed.summary.trim(),
            JSON.stringify(parsed.keyPoints),
            JSON.stringify(parsed.examTraps),
            id,
          ]
        );
        res.json({
          topic: {
            id,
            slug: parsed.slug,
            title: parsed.title.trim(),
            level: parsed.level,
            subject: parsed.subject.trim(),
            summary: parsed.summary.trim(),
            keyPoints: parsed.keyPoints,
            examTraps: parsed.examTraps,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // =========================================================================
  // TEACHER REVISION BOOKS (`teacher_books`)
  // =========================================================================
  router.get('/cms/books', ...requireVerifiedLecturer, async (req: AuthedReq, res, next) => {
    try {
      const rows = await pool.query<{
        id: string;
        title: string;
        level: string;
        subject: string;
        price_kes: number;
        moderation_status: string;
        created_at: string;
        exam_count: number | string;
      }>(
        `SELECT b.*, (SELECT COUNT(*) FROM examinations e WHERE e.book_id = b.id) AS exam_count
         FROM teacher_books b WHERE b.lecturer_id = $1 ORDER BY b.created_at DESC`,
        [req.auth!.sub]
      );
      res.json({
        books: rows.rows.map((b) => ({
          id: b.id,
          title: b.title,
          level: b.level,
          subject: b.subject,
          priceKes: Number(b.price_kes),
          moderationStatus: b.moderation_status,
          examCount: Number(b.exam_count),
          createdAt: b.created_at,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/cms/books', ...requireVerifiedLecturer, async (req: AuthedReq, res, next) => {
    try {
      const parsed = CmsBookSchema.parse(req.body);
      const id = `book-${crypto.randomUUID().slice(0, 8)}`;
      const nowIso = new Date().toISOString();
      await pool.query(
        `INSERT INTO teacher_books (id, lecturer_id, title, level, subject, price_kes, moderation_status, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,'CLEARED',$7)`,
        [id, req.auth!.sub, parsed.title.trim(), parsed.level, parsed.subject.trim(), parsed.priceKes, nowIso]
      );
      res.status(201).json({
        book: {
          id,
          title: parsed.title.trim(),
          level: parsed.level,
          subject: parsed.subject.trim(),
          priceKes: parsed.priceKes,
          moderationStatus: 'CLEARED',
          examCount: 0,
          createdAt: nowIso,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // =========================================================================
  // EXAMINATIONS & QUESTION BANK CMS (PostgreSQL + SQLite transactional)
  // =========================================================================
  const insertExamQuestionsAndOptions = async (
    tx: { query: IDatabasePool['query'] },
    examId: string,
    questions: z.infer<typeof CmsQuestionSchema>[]
  ) => {
    const letters = ['a', 'b', 'c', 'd', 'e', 'f'];
    for (let idx = 0; idx < questions.length; idx++) {
      const q = questions[idx];
      const qId = `${examId}-q${idx + 1}-${crypto.randomUUID().slice(0, 4)}`;
      const opts = q.options ?? [];
      const resolvedOpts = opts.map((o, oIdx) => ({
        optionId: (o.optionId?.trim() || letters[oIdx] || `opt${oIdx + 1}`).toLowerCase(),
        text: o.text.trim(),
        isCorrect: o.isCorrect,
        rationale: o.rationale?.trim() || null,
      }));
      const correctOptionId =
        q.questionType === 'mcq'
          ? resolvedOpts.find((o) => o.isCorrect)?.optionId ?? null
          : null;

      await tx.query(
        `INSERT INTO exam_questions (id, examination_id, question_number, question_type, topic, prompt, marks, correct_option_id, model_answer, marking_points_json, explanation)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          qId,
          examId,
          idx + 1,
          q.questionType,
          q.topic.trim(),
          q.prompt.trim(),
          q.marks,
          correctOptionId,
          q.questionType === 'structured' ? q.modelAnswer?.trim() ?? null : null,
          q.questionType === 'structured' && q.markingPoints
            ? JSON.stringify(q.markingPoints)
            : null,
          q.explanation.trim(),
        ]
      );

      if (q.questionType === 'mcq') {
        for (const o of resolvedOpts) {
          await tx.query(
            `INSERT INTO mcq_options (id, question_id, option_id, text, is_correct, rationale)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [
              `${qId}-${o.optionId}`,
              qId,
              o.optionId,
              o.text,
              o.isCorrect ? 1 : 0,
              o.rationale,
            ]
          );
        }
      }
    }
  };

  router.get('/cms/examinations', ...requireVerifiedLecturer, async (req: AuthedReq, res, next) => {
    try {
      const rows = await pool.query<{
        id: string;
        exam_code: string;
        code: string;
        title: string;
        level: string;
        subject: string;
        description: string;
        duration_minutes: number;
        total_marks: number;
        classroom_id: string | null;
        book_id: string | null;
        is_public_practice: number;
        is_remedial: number;
        created_at: string;
        question_count: number | string;
        submission_count: number | string;
        window_count: number | string;
      }>(
        `SELECT e.*,
                (SELECT COUNT(*) FROM exam_questions q WHERE q.examination_id = e.id) AS question_count,
                (SELECT COUNT(*) FROM exam_sessions s WHERE s.examination_id = e.id AND s.submitted_at IS NOT NULL) AS submission_count,
                (SELECT COUNT(*) FROM exam_windows w WHERE w.examination_id = e.id) AS window_count
         FROM examinations e
         WHERE e.teacher_id = $1
         ORDER BY e.created_at DESC`,
        [req.auth!.sub]
      );

      res.json({
        examinations: rows.rows.map((e) => {
          const submissionCount = Number(e.submission_count);
          return {
            id: e.id,
            examCode: e.exam_code,
            code: e.code,
            title: e.title,
            level: e.level,
            subject: e.subject,
            description: e.description,
            durationMinutes: Number(e.duration_minutes),
            totalMarks: Number(e.total_marks),
            classroomId: e.classroom_id,
            bookId: e.book_id,
            isPublicPractice: e.is_public_practice === 1,
            isRemedial: e.is_remedial === 1,
            questionCount: Number(e.question_count),
            submissionCount,
            windowCount: Number(e.window_count),
            isLocked: submissionCount > 0,
            createdAt: e.created_at,
          };
        }),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/cms/examinations/:id', ...requireVerifiedLecturer, async (req: AuthedReq, res, next) => {
    try {
      const id = String(req.params.id);
      const exRes = await pool.query<{
        id: string;
        exam_code: string;
        code: string;
        teacher_id: string | null;
        classroom_id: string | null;
        book_id: string | null;
        title: string;
        level: string;
        subject: string;
        description: string;
        duration_minutes: number;
        total_marks: number;
        is_public_practice: number;
      }>('SELECT * FROM examinations WHERE id = $1', [id]);
      const exam = exRes.rows[0];
      if (!exam) {
        sendErr(res, 404, 'Examination not found');
        return;
      }
      if (exam.teacher_id !== req.auth!.sub) {
        sendErr(res, 403, 'Cannot view or edit another teacher exam');
        return;
      }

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
      }>('SELECT * FROM exam_questions WHERE examination_id = $1 ORDER BY question_number ASC', [id]);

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
        [id]
      );

      const subCnt = await pool.query<{ cnt: number | string }>(
        'SELECT COUNT(*) AS cnt FROM exam_sessions WHERE examination_id = $1 AND submitted_at IS NOT NULL',
        [id]
      );
      const submissionCount = Number(subCnt.rows[0]?.cnt ?? 0);

      res.json({
        examination: {
          id: exam.id,
          examCode: exam.exam_code,
          code: exam.code,
          title: exam.title,
          level: exam.level,
          subject: exam.subject,
          description: exam.description,
          durationMinutes: Number(exam.duration_minutes),
          totalMarks: Number(exam.total_marks),
          classroomId: exam.classroom_id,
          bookId: exam.book_id,
          isPublicPractice: exam.is_public_practice === 1,
          submissionCount,
          isLocked: submissionCount > 0,
          questions: qRows.rows.map((q) => ({
            id: q.id,
            number: q.question_number,
            questionType: q.question_type,
            topic: q.topic,
            prompt: q.prompt,
            marks: Number(q.marks),
            modelAnswer: q.model_answer ?? '',
            markingPoints: q.marking_points_json ? JSON.parse(q.marking_points_json) : [],
            explanation: q.explanation,
            options: optRows.rows
              .filter((o) => o.question_id === q.id)
              .map((o) => ({
                optionId: o.option_id,
                text: o.text,
                isCorrect: o.is_correct === 1,
                rationale: o.rationale ?? '',
              })),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/cms/examinations', ...requireVerifiedLecturer, async (req: AuthedReq, res, next) => {
    try {
      const parsed = CmsExaminationSchema.parse(req.body);
      if (parsed.classroomId) {
        const clsRes = await pool.query<{ teacher_id: string }>(
          'SELECT teacher_id FROM classrooms WHERE id = $1',
          [parsed.classroomId]
        );
        if (!clsRes.rows[0]) {
          sendErr(res, 404, 'Classroom not found');
          return;
        }
        if (clsRes.rows[0].teacher_id !== req.auth!.sub) {
          sendErr(res, 403, 'Cannot assign an exam to another teacher classroom');
          return;
        }
      }

      const id = `exam-${crypto.randomUUID().slice(0, 8)}`;
      const baseCode = (parsed.code?.trim() || `${parsed.level}-${crypto.randomBytes(2).toString('hex')}`)
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '-');
      const dup = await pool.query<{ id: string }>(
        'SELECT id FROM examinations WHERE exam_code = $1',
        [baseCode]
      );
      const examCode = dup.rows[0]
        ? `${baseCode}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
        : baseCode;

      const totalMarks = parsed.questions.reduce((acc, q) => acc + q.marks, 0);
      const nowIso = new Date().toISOString();

      await pool.withTransaction(async (tx) => {
        await tx.query(
          `INSERT INTO examinations (id, exam_code, teacher_id, classroom_id, book_id, code, title, level, subject, description, duration_minutes, total_marks, is_public_practice, is_remedial, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,0,$14)`,
          [
            id,
            examCode,
            req.auth!.sub,
            parsed.classroomId ?? null,
            parsed.bookId ?? null,
            examCode,
            parsed.title.trim(),
            parsed.level,
            parsed.subject.trim(),
            parsed.description.trim(),
            parsed.durationMinutes,
            totalMarks,
            parsed.isPublicPractice ? 1 : 0,
            nowIso,
          ]
        );
        await insertExamQuestionsAndOptions(tx, id, parsed.questions);
        await tx.query(
          `INSERT INTO audit_logs (id, timestamp, actor_role, action, target, outcome)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [
            crypto.randomUUID(),
            nowIso,
            `TEACHER (${req.auth!.sub})`,
            'POST /api/cms/examinations',
            id,
            'CREATED',
          ]
        );
      });

      res.status(201).json({
        examination: {
          id,
          examCode,
          code: examCode,
          title: parsed.title.trim(),
          level: parsed.level,
          subject: parsed.subject.trim(),
          totalMarks,
          questionCount: parsed.questions.length,
          submissionCount: 0,
          isLocked: false,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.put('/cms/examinations/:id', ...requireVerifiedLecturer, async (req: AuthedReq, res, next) => {
    try {
      const id = String(req.params.id);
      const parsed = CmsExaminationSchema.parse(req.body);
      const exRes = await pool.query<{ id: string; teacher_id: string | null }>(
        'SELECT id, teacher_id FROM examinations WHERE id = $1',
        [id]
      );
      const exam = exRes.rows[0];
      if (!exam) {
        sendErr(res, 404, 'Examination not found');
        return;
      }
      if (exam.teacher_id !== req.auth!.sub) {
        sendErr(res, 403, 'Cannot edit another teacher exam');
        return;
      }

      // Usage Rail: Immutable snapshot lock once student scripts have been submitted
      const subCnt = await pool.query<{ cnt: number | string }>(
        'SELECT COUNT(*) AS cnt FROM exam_sessions WHERE examination_id = $1 AND submitted_at IS NOT NULL',
        [id]
      );
      if (Number(subCnt.rows[0]?.cnt ?? 0) > 0) {
        sendErr(
          res,
          409,
          'EXAM_LOCKED_WITH_SUBMISSIONS: This exam already has submitted student scripts. Clone it as a new draft to preserve grading history.'
        );
        return;
      }

      if (parsed.classroomId) {
        const clsRes = await pool.query<{ teacher_id: string }>(
          'SELECT teacher_id FROM classrooms WHERE id = $1',
          [parsed.classroomId]
        );
        if (!clsRes.rows[0] || clsRes.rows[0].teacher_id !== req.auth!.sub) {
          sendErr(res, 403, 'Cannot assign exam to another teacher classroom');
          return;
        }
      }

      const totalMarks = parsed.questions.reduce((acc, q) => acc + q.marks, 0);
      await pool.withTransaction(async (tx) => {
        await tx.query(
          `UPDATE examinations
           SET title = $1, level = $2, subject = $3, description = $4, duration_minutes = $5, total_marks = $6, classroom_id = $7, book_id = $8, is_public_practice = $9
           WHERE id = $10`,
          [
            parsed.title.trim(),
            parsed.level,
            parsed.subject.trim(),
            parsed.description.trim(),
            parsed.durationMinutes,
            totalMarks,
            parsed.classroomId ?? null,
            parsed.bookId ?? null,
            parsed.isPublicPractice ? 1 : 0,
            id,
          ]
        );
        await tx.query('DELETE FROM exam_questions WHERE examination_id = $1', [id]);
        await insertExamQuestionsAndOptions(tx, id, parsed.questions);
      });

      res.json({
        updated: true,
        examinationId: id,
        totalMarks,
        questionCount: parsed.questions.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/cms/examinations/:id/clone',
    ...requireVerifiedLecturer,
    async (req: AuthedReq, res, next) => {
      try {
        const sourceId = String(req.params.id);
        const exRes = await pool.query<{
          id: string;
          exam_code: string;
          teacher_id: string | null;
          classroom_id: string | null;
          book_id: string | null;
          title: string;
          level: string;
          subject: string;
          description: string;
          duration_minutes: number;
          total_marks: number;
          is_public_practice: number;
        }>('SELECT * FROM examinations WHERE id = $1', [sourceId]);
        const src = exRes.rows[0];
        if (!src) {
          sendErr(res, 404, 'Examination not found');
          return;
        }
        if (src.teacher_id !== req.auth!.sub) {
          sendErr(res, 403, 'Cannot clone another teacher exam');
          return;
        }

        const qRows = await pool.query<{
          id: string;
          question_type: 'mcq' | 'structured';
          topic: string;
          prompt: string;
          marks: number;
          model_answer: string | null;
          marking_points_json: string | null;
          explanation: string;
        }>('SELECT * FROM exam_questions WHERE examination_id = $1 ORDER BY question_number ASC', [
          sourceId,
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
           WHERE q.examination_id = $1 ORDER BY o.question_id, o.option_id`,
          [sourceId]
        );

        const cloneId = `exam-${crypto.randomUUID().slice(0, 8)}`;
        const cloneCode = `${src.exam_code}-V${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        const nowIso = new Date().toISOString();

        const questionsToCopy: z.infer<typeof CmsQuestionSchema>[] = qRows.rows.map((q) => ({
          questionType: q.question_type,
          topic: q.topic,
          prompt: q.prompt,
          marks: Number(q.marks),
          explanation: q.explanation,
          modelAnswer: q.model_answer ?? undefined,
          markingPoints: q.marking_points_json ? JSON.parse(q.marking_points_json) : undefined,
          options:
            q.question_type === 'mcq'
              ? optRows.rows
                  .filter((o) => o.question_id === q.id)
                  .map((o) => ({
                    optionId: o.option_id,
                    text: o.text,
                    isCorrect: o.is_correct === 1,
                    rationale: o.rationale ?? undefined,
                  }))
              : undefined,
        }));

        await pool.withTransaction(async (tx) => {
          await tx.query(
            `INSERT INTO examinations (id, exam_code, teacher_id, classroom_id, book_id, code, title, level, subject, description, duration_minutes, total_marks, is_public_practice, is_remedial, source_exam_id, created_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,0,$14,$15)`,
            [
              cloneId,
              cloneCode,
              req.auth!.sub,
              src.classroom_id,
              src.book_id,
              cloneCode,
              `${src.title} (Copy)`,
              src.level,
              src.subject,
              src.description,
              Number(src.duration_minutes),
              Number(src.total_marks),
              src.is_public_practice,
              src.id,
              nowIso,
            ]
          );
          await insertExamQuestionsAndOptions(tx, cloneId, questionsToCopy);
        });

        res.status(201).json({
          examination: {
            id: cloneId,
            examCode: cloneCode,
            code: cloneCode,
            title: `${src.title} (Copy)`,
            questionCount: questionsToCopy.length,
            isLocked: false,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/cms/examinations/:id/windows',
    ...requireVerifiedLecturer,
    async (req: AuthedReq, res, next) => {
      try {
        const examId = String(req.params.id);
        const parsed = CmsWindowSchema.parse(req.body);
        const exRes = await pool.query<{ id: string; teacher_id: string | null; classroom_id: string | null }>(
          'SELECT id, teacher_id, classroom_id FROM examinations WHERE id = $1',
          [examId]
        );
        const exam = exRes.rows[0];
        if (!exam) {
          sendErr(res, 404, 'Examination not found');
          return;
        }
        if (exam.teacher_id !== req.auth!.sub) {
          sendErr(res, 403, 'Cannot schedule another teacher exam');
          return;
        }

        const clsRes = await pool.query<{ teacher_id: string }>(
          'SELECT teacher_id FROM classrooms WHERE id = $1',
          [parsed.classroomId]
        );
        if (!clsRes.rows[0]) {
          sendErr(res, 404, 'Classroom not found');
          return;
        }
        if (clsRes.rows[0].teacher_id !== req.auth!.sub) {
          sendErr(res, 403, 'You do not own the selected classroom');
          return;
        }

        const startMs = Date.parse(parsed.windowStartAt);
        const endMs = Date.parse(parsed.windowEndAt);
        if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
          sendErr(res, 400, 'Window end time must be after start time');
          return;
        }

        const qCnt = await pool.query<{ cnt: number | string }>(
          'SELECT COUNT(*) AS cnt FROM exam_questions WHERE examination_id = $1',
          [examId]
        );
        if (Number(qCnt.rows[0]?.cnt ?? 0) === 0) {
          sendErr(res, 400, 'Cannot schedule a window for an exam with 0 questions');
          return;
        }

        const winId = `win-${crypto.randomUUID().slice(0, 8)}`;
        const nowIso = new Date().toISOString();
        await pool.withTransaction(async (tx) => {
          if (!exam.classroom_id) {
            await tx.query('UPDATE examinations SET classroom_id = $1 WHERE id = $2', [
              parsed.classroomId,
              examId,
            ]);
          }
          await tx.query(
            `INSERT INTO exam_windows (id, examination_id, classroom_id, teacher_id, title, window_start_at, window_end_at, release_policy, manual_released_at, created_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NULL,$9)`,
            [
              winId,
              examId,
              parsed.classroomId,
              req.auth!.sub,
              parsed.title.trim(),
              new Date(startMs).toISOString(),
              new Date(endMs).toISOString(),
              parsed.releasePolicy,
              nowIso,
            ]
          );
        });

        res.status(201).json({
          window: {
            id: winId,
            examinationId: examId,
            classroomId: parsed.classroomId,
            title: parsed.title.trim(),
            releasePolicy: parsed.releasePolicy,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
