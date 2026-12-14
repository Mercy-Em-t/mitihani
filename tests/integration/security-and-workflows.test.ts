import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import {
  hashActorPseudonym,
  RoleTokenService,
} from '../../modules/core-engine/security/auth.ts';
import { createMtihaniPlatformApp } from '../../server/app.ts';
import { PerpetualBridge } from '../../server/services/perpetualBridge.ts';

const PASSWORD = 'Mtihani2026!';

type Ctx = Awaited<ReturnType<typeof createMtihaniPlatformApp>>;
let ctx: Ctx;

async function login(email: string): Promise<string> {
  const res = await request(ctx.app).post('/api/auth/login').send({ email, password: PASSWORD });
  assert.equal(res.status, 200, `login failed for ${email}: ${JSON.stringify(res.body)}`);
  assert.ok(res.body.token);
  return res.body.token as string;
}

function answersFor(questions: Array<{ id: string; type: string; options: Array<{ id: string }> }>) {
  const answers: Record<string, string> = {};
  for (const q of questions) {
    answers[q.id] = q.type === 'mcq' && q.options.length > 0 ? q.options[0].id : 'A worked written response 42';
  }
  return answers;
}

const LEAK_KEYS = ['correctOptionId', 'correct_option_id', 'isCorrect', 'is_correct', 'rationale', 'explanation', 'modelAnswer', 'model_answer'];

describe('Gate 4 Integration: Security Contracts & End-to-End Workflows', () => {
  before(async () => {
    ctx = await createMtihaniPlatformApp({
      sqlitePath: ':memory:',
      submitRateLimitMax: 500,
      authRateLimitMax: 500,
      authSecret: 'test-secret-gate4-strong-key',
    });
  });

  after(async () => {
    await ctx.close();
  });

  it('reports healthy pooled SQLite database', async () => {
    const res = await request(ctx.app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.db.healthy, true);
    assert.equal(res.body.db.engine, 'sqlite');
  });

  it('rejects bad credentials and unauthenticated teacher access', async () => {
    const bad = await request(ctx.app).post('/api/auth/login').send({ email: 'grace.wambui@rva.ac.ke', password: 'wrong' });
    assert.equal(bad.status, 401);
    const anon = await request(ctx.app).get('/api/teacher/dashboard');
    assert.equal(anon.status, 401);
  });

  it('blocks pending lecturer until institution admin approves; admin cannot cross tenants', async () => {
    const kamau = await login('p.kamau@rva.ac.ke');
    const blocked = await request(ctx.app)
      .post('/api/teacher/classrooms')
      .set('Authorization', `Bearer ${kamau}`)
      .send({ name: 'Form 2 West', level: 'KCSE', subject: 'Biology' });
    assert.equal(blocked.status, 403);

    const principal = await login('principal@rva.ac.ke');
    const crossTenant = await request(ctx.app)
      .patch('/api/institution/lecturers/lec-awino/status')
      .set('Authorization', `Bearer ${principal}`)
      .send({ status: 'SUSPENDED' });
    assert.equal(crossTenant.status, 403);

    const approve = await request(ctx.app)
      .patch('/api/institution/lecturers/lec-kamau/status')
      .set('Authorization', `Bearer ${principal}`)
      .send({ status: 'VERIFIED' });
    assert.equal(approve.status, 200);

    const allowed = await request(ctx.app)
      .post('/api/teacher/classrooms')
      .set('Authorization', `Bearer ${kamau}`)
      .send({ name: 'Form 2 West', level: 'KCSE', subject: 'Biology' });
    assert.equal(allowed.status, 201);
    assert.ok(allowed.body.classroom.id);
  });

  it('prevents cross-teacher IDOR on classrooms, Simama analytics and scheme release', async () => {
    const awino = await login('f.achieng@nsh.co.ke');
    const auth = { Authorization: `Bearer ${awino}` };

    const invite = await request(ctx.app)
      .post('/api/teacher/classrooms/cls-std8-east/invites')
      .set(auth)
      .send({ studentName: 'Intruder', admissionNumber: 'ADM-7777' });
    assert.equal(invite.status, 403);

    const pin = await request(ctx.app).post('/api/teacher/classrooms/cls-std8-east/rotate-pin').set(auth);
    assert.equal(pin.status, 403);

    const simama = await request(ctx.app).get('/api/teacher/examinations/exam-kcpe-503/simama').set(auth);
    assert.equal(simama.status, 403);

    const release = await request(ctx.app).post('/api/teacher/windows/win-friday-8am/release-scheme').set(auth);
    assert.equal(release.status, 403);
  });

  it('blocks outsider student from private exam and from claiming a bound invite', async () => {
    const outsider = await login('outsider@school.ke');
    const start = await request(ctx.app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${outsider}`)
      .send({ paperId: 'exam-kcpe-503' });
    assert.equal(start.status, 403);

    const anonStart = await request(ctx.app).post('/api/sessions').send({ paperId: 'exam-kcpe-503' });
    assert.equal(anonStart.status, 403);

    const claim = await request(ctx.app)
      .post('/api/student/invites/INV-2043-9F3K/claim')
      .set('Authorization', `Bearer ${outsider}`);
    assert.equal(claim.status, 403);
    assert.match(String(claim.body.error ?? JSON.stringify(claim.body)), /INVITE_IDENTITY_MISMATCH/);
  });

  it('runs the bound invite lifecycle: claim, replay 409, teacher revoke blocks exam access', async () => {
    const faith = await login('faith@rva.ac.ke');
    const claim = await request(ctx.app)
      .post('/api/student/invites/INV-2043-9F3K/claim')
      .set('Authorization', `Bearer ${faith}`);
    assert.equal(claim.status, 200);
    assert.equal(claim.body.classroomId, 'cls-std8-east');

    const replay = await request(ctx.app)
      .post('/api/student/invites/INV-2043-9F3K/claim')
      .set('Authorization', `Bearer ${faith}`);
    assert.equal(replay.status, 409);

    const enr = await ctx.pool.query<{ id: string }>(
      `SELECT e.id FROM class_enrollments e JOIN students s ON s.id = e.student_id
       WHERE lower(s.email) = $1 AND e.classroom_id = $2`,
      ['faith@rva.ac.ke', 'cls-std8-east']
    );
    assert.ok(enr.rows[0]);

    // Another teacher cannot revoke Grace's roster
    const awino = await login('f.achieng@nsh.co.ke');
    const foreignRevoke = await request(ctx.app)
      .patch(`/api/teacher/enrollments/${enr.rows[0].id}/status`)
      .set('Authorization', `Bearer ${awino}`)
      .send({ status: 'REVOKED' });
    assert.equal(foreignRevoke.status, 403);

    const grace = await login('grace.wambui@rva.ac.ke');
    const revoke = await request(ctx.app)
      .patch(`/api/teacher/enrollments/${enr.rows[0].id}/status`)
      .set('Authorization', `Bearer ${grace}`)
      .send({ status: 'REVOKED' });
    assert.equal(revoke.status, 200);

    const start = await request(ctx.app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${faith}`)
      .send({ paperId: 'exam-kcpe-503' });
    assert.equal(start.status, 403);
  });

  it('enforces the collective 8:00 a.m. embargo end-to-end and updates live Simama analytics', async () => {
    const amina = await login('amina@rva.ac.ke');
    const grace = await login('grace.wambui@rva.ac.ke');

    const before = await request(ctx.app)
      .get('/api/teacher/examinations/exam-kcpe-503/simama')
      .set('Authorization', `Bearer ${grace}`);
    assert.equal(before.status, 200);
    const attemptsBefore = (before.body.questions as Array<{ totalAttempts: number }>).reduce((a, q) => a + q.totalAttempts, 0);

    const start = await request(ctx.app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${amina}`)
      .send({ paperId: 'exam-kcpe-503' });
    assert.equal(start.status, 201, JSON.stringify(start.body));
    assert.equal(start.body.attemptKind, 'collective');

    // Zero answer-key leakage before submission
    const serialized = JSON.stringify(start.body.questions);
    for (const key of LEAK_KEYS) {
      assert.equal(serialized.includes(`"${key}"`), false, `pre-submit payload leaked ${key}`);
    }

    const second = await request(ctx.app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${amina}`)
      .send({ paperId: 'exam-kcpe-503' });
    assert.equal(second.status, 409);

    // Wrong owner token cannot submit
    const forged = await request(ctx.app)
      .post(`/api/sessions/${start.body.sessionId}/submit`)
      .set('x-owner-token', 'forged-token')
      .send({ answers: {} });
    assert.equal(forged.status, 403);

    const submit = await request(ctx.app)
      .post(`/api/sessions/${start.body.sessionId}/submit`)
      .set('x-owner-token', start.body.ownerToken)
      .send({ answers: answersFor(start.body.questions) });
    assert.equal(submit.status, 200, JSON.stringify(submit.body));
    assert.equal(submit.body.result.schemeUnlocked, false);
    for (const q of submit.body.result.questions) {
      assert.equal(q.correctAnswerDisplay, undefined);
      assert.equal(q.explanation, undefined);
      assert.equal(q.wrongOptionRationale, undefined);
    }

    const release = await request(ctx.app)
      .post('/api/teacher/windows/win-friday-8am/release-scheme')
      .set('Authorization', `Bearer ${grace}`);
    assert.equal(release.status, 200);
    assert.equal(release.body.embargoStatus, 'UNLOCKED');

    const poll = await request(ctx.app)
      .get(`/api/sessions/${start.body.sessionId}`)
      .set('x-owner-token', start.body.ownerToken);
    assert.equal(poll.status, 200);
    assert.equal(poll.body.result.schemeUnlocked, true);
    for (const q of poll.body.result.questions) {
      assert.ok(q.correctAnswerDisplay, 'scheme answer visible after release');
      assert.ok(q.explanation, 'explanation visible after release');
    }

    const afterSimama = await request(ctx.app)
      .get('/api/teacher/examinations/exam-kcpe-503/simama')
      .set('Authorization', `Bearer ${grace}`);
    assert.equal(afterSimama.status, 200);
    const attemptsAfter = (afterSimama.body.questions as Array<{ totalAttempts: number }>).reduce((a, q) => a + q.totalAttempts, 0);
    assert.equal(attemptsAfter, attemptsBefore + start.body.questions.length);

    const remedial = await request(ctx.app)
      .post('/api/teacher/examinations/exam-kcpe-503/remedial')
      .set('Authorization', `Bearer ${grace}`);
    assert.equal(remedial.status, 201);
    const persisted = await ctx.pool.query<{ id: string }>(
      'SELECT id FROM examinations WHERE id = $1 AND is_remedial = 1',
      [remedial.body.remedialExam.id]
    );
    assert.equal(persisted.rows.length, 1);
  });

  it('serves the teacher script inspector by student and by question, owner-only', async () => {
    const grace = await login('grace.wambui@rva.ac.ke');
    const report = await request(ctx.app)
      .get('/api/teacher/examinations/exam-kcpe-503/scripts')
      .set('Authorization', `Bearer ${grace}`);
    assert.equal(report.status, 200);
    const students = report.body.students as Array<{ sessionId: string; studentName: string; totalQuestions: number }>;
    const questions = report.body.questions as Array<{
      attempts: number;
      correctCount: number;
      wrongCount: number;
      partialCount: number;
      blankCount: number;
      correctAnswerDisplay: string;
      responses: Array<{ sessionId: string }>;
    }>;
    assert.ok(students.length > 0);
    const amina = students.find((s) => s.studentName.toLowerCase().includes('amina'));
    assert.ok(amina, 'live submission from Amina appears in roster');
    for (const q of questions) {
      assert.equal(q.attempts, q.responses.length);
      assert.equal(q.correctCount + q.wrongCount + q.partialCount + q.blankCount, q.attempts);
      assert.ok(q.correctAnswerDisplay.length > 0, 'teacher always sees scheme answer');
      assert.ok(q.responses.some((r) => r.sessionId === amina!.sessionId));
    }

    const single = await request(ctx.app)
      .get(`/api/teacher/examinations/exam-kcpe-503/scripts/${amina!.sessionId}`)
      .set('Authorization', `Bearer ${grace}`);
    assert.equal(single.status, 200);
    assert.equal(single.body.script.questions.length, amina!.totalQuestions);
    assert.ok(single.body.roster.length === students.length);

    const awino = await login('f.achieng@nsh.co.ke');
    const foreign = await request(ctx.app)
      .get('/api/teacher/examinations/exam-kcpe-503/scripts')
      .set('Authorization', `Bearer ${awino}`);
    assert.equal(foreign.status, 403);
    const foreignSingle = await request(ctx.app)
      .get(`/api/teacher/examinations/exam-kcpe-503/scripts/${amina!.sessionId}`)
      .set('Authorization', `Bearer ${awino}`);
    assert.equal(foreignSingle.status, 403);

    const aminaToken = await login('amina@rva.ac.ke');
    const asStudent = await request(ctx.app)
      .get('/api/teacher/examinations/exam-kcpe-503/scripts')
      .set('Authorization', `Bearer ${aminaToken}`);
    assert.equal(asStudent.status, 403);

    const wrongExam = await request(ctx.app)
      .get(`/api/teacher/examinations/exam-kcpe-503/scripts/not-a-session`)
      .set('Authorization', `Bearer ${grace}`);
    assert.equal(wrongExam.status, 404);
  });

  it('applies the self-paced effort gate on rushed public practice submissions', async () => {
    const start = await request(ctx.app)
      .post('/api/sessions')
      .send({ paperId: 'exam-kcpe-pub', studentName: 'Nostalgic Adult', windowMode: 'windowed' });
    assert.equal(start.status, 201, JSON.stringify(start.body));
    assert.equal(start.body.attemptKind, 'practice');

    const submit = await request(ctx.app)
      .post(`/api/sessions/${start.body.sessionId}/submit`)
      .set('x-owner-token', start.body.ownerToken)
      .send({ answers: answersFor(start.body.questions) });
    assert.equal(submit.status, 200, JSON.stringify(submit.body));
    assert.equal(submit.body.result.schemeUnlocked, false);
    assert.equal(submit.body.result.embargoReason, 'EFFORT_GATE_NOT_MET');
  });

  it('rejects early submission with fewer than 50% answered', async () => {
    const start = await request(ctx.app).post('/api/sessions').send({ paperId: 'exam-kcpe-pub', studentName: 'Rusher' });
    assert.equal(start.status, 201);
    const submit = await request(ctx.app)
      .post(`/api/sessions/${start.body.sessionId}/submit`)
      .set('x-owner-token', start.body.ownerToken)
      .send({ answers: {}, allowIncomplete: true });
    assert.equal(submit.status, 400);
  });

  it('stores zero-PII analytics and restricts the dashboard to analytics roles', async () => {
    const ingest = await request(ctx.app)
      .post('/api/analytics/events')
      .send({ events: [{ eventName: 'hall_viewed', deviceClass: 'mobile', props: { studentEmail: 'leak@x.ke', step: 1 } }] });
    assert.equal(ingest.status, 202);

    const stored = await ctx.pool.query<{ props_json: string; actor_hash: string }>(
      `SELECT props_json, actor_hash FROM interaction_events WHERE event_name = 'hall_viewed' ORDER BY occurred_at DESC LIMIT 1`
    );
    assert.ok(stored.rows[0]);
    assert.equal(stored.rows[0].props_json.includes('leak@x.ke'), false);

    const analyst = await login('analytics@mtihani.ke');
    const dash = await request(ctx.app).get('/api/analytics/dashboard').set('Authorization', `Bearer ${analyst}`);
    assert.equal(dash.status, 200);
    assert.equal(dash.body.piiFree, true);

    const amina = await login('amina@rva.ac.ke');
    const stuDash = await request(ctx.app).get('/api/analytics/dashboard').set('Authorization', `Bearer ${amina}`);
    assert.equal(stuDash.status, 403);

    const grace = await login('grace.wambui@rva.ac.ke');
    const teacherDash = await request(ctx.app).get('/api/analytics/dashboard').set('Authorization', `Bearer ${grace}`);
    assert.equal(teacherDash.status, 403);
    assert.ok(Array.isArray(dash.body.anomalies));
    assert.ok(Array.isArray(dash.body.recommendations));
  });

  it('enforces fail-closed secrets in production and serves /api/ready', async () => {
    const ready = await request(ctx.app).get('/api/ready');
    assert.equal(ready.status, 200);
    assert.equal(ready.body.ready, true);

    const prevEnv = process.env.NODE_ENV;
    const prevAuth = process.env.AUTH_SECRET;
    const prevSalt = process.env.ANALYTICS_SALT;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.AUTH_SECRET;
      delete process.env.ANALYTICS_SALT;
      assert.throws(() => new RoleTokenService(), /AUTH_SECRET/);
      assert.throws(() => hashActorPseudonym('actor-1'), /ANALYTICS_SALT/);
    } finally {
      if (prevEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevEnv;
      if (prevAuth !== undefined) process.env.AUTH_SECRET = prevAuth;
      if (prevSalt !== undefined) process.env.ANALYTICS_SALT = prevSalt;
    }
  });

  it('runs the full CMS workflow: author topics/books/exams, lock after submission, clone draft, and topic lookup', async () => {
    const grace = await login('grace.wambui@rva.ac.ke');
    const awino = await login('f.achieng@nsh.co.ke');

    // 1. Seeded As-Is data fixes: Study topic lookup, Cohort Pupil 2 integrity events, and blank responses
    const topicLookup = await request(ctx.app).get('/api/topics/lookup?topic=Commercial%20Arithmetic');
    assert.equal(topicLookup.status, 200);
    assert.equal(topicLookup.body.topic.slug, 'commercial-arithmetic');

    const scriptsBefore = await request(ctx.app)
      .get('/api/teacher/examinations/exam-kcpe-503/scripts')
      .set('Authorization', `Bearer ${grace}`);
    const pupil2 = (scriptsBefore.body.students as Array<{ sessionId: string; studentName: string; preventedCount: number; breachCount: number }>).find(
      (s) => s.studentName === 'Cohort Pupil 2'
    );
    assert.ok(pupil2);
    assert.equal(pupil2.preventedCount, 1);
    assert.equal(pupil2.breachCount, 2);
    const pupil9 = (scriptsBefore.body.students as Array<{ studentName: string; answeredCount: number; totalQuestions: number }>).find(
      (s) => s.studentName === 'Cohort Pupil 9'
    );
    assert.ok(pupil9 && pupil9.answeredCount < pupil9.totalQuestions, 'Cohort Pupil 9 has seeded blank response');

    // 2. Create Study Topic & Revision Book via CMS
    const newTopic = await request(ctx.app)
      .post('/api/cms/topics')
      .set('Authorization', `Bearer ${grace}`)
      .send({
        slug: 'linear-equations-cms',
        title: 'Linear Equations in One Unknown',
        level: 'KCSE',
        subject: 'Mathematics',
        summary: 'Balance both sides by performing inverse operations cleanly.',
        keyPoints: ['Group like terms on the left', 'Divide by coefficient cleanly'],
        examTraps: ['Forgetting sign flips when crossing the equals sign'],
      });
    assert.equal(newTopic.status, 201);

    const newBook = await request(ctx.app)
      .post('/api/cms/books')
      .set('Authorization', `Bearer ${grace}`)
      .send({
        title: 'Form 2 Mathematics Quick Drills',
        level: 'KCSE',
        subject: 'Mathematics',
        priceKes: 300,
      });
    assert.equal(newBook.status, 201);

    // 3. CMS validation rail: reject MCQ with 2 correct options
    const invalidMcq = await request(ctx.app)
      .post('/api/cms/examinations')
      .set('Authorization', `Bearer ${grace}`)
      .send({
        title: 'Bad MCQ Exam',
        level: 'KCSE',
        subject: 'Mathematics',
        description: 'Should fail validation',
        durationMinutes: 20,
        classroomId: 'cls-std8-east',
        isPublicPractice: false,
        questions: [
          {
            questionType: 'mcq',
            topic: 'Linear Equations',
            prompt: 'Solve $2x = 10$',
            marks: 1,
            explanation: '$x=5$',
            options: [
              { text: '5', isCorrect: true },
              { text: '10', isCorrect: true },
            ],
          },
        ],
      });
    assert.equal(invalidMcq.status, 400);

    // 4. Create valid multi-question CMS exam (1 MCQ + 1 Structured)
    const createdExam = await request(ctx.app)
      .post('/api/cms/examinations')
      .set('Authorization', `Bearer ${grace}`)
      .send({
        title: 'CMS Live Algebra CAT',
        code: 'CMS-ALG-101',
        level: 'KCSE',
        subject: 'Mathematics',
        description: 'Real CMS-authored exam with MCQ + structured rubric.',
        durationMinutes: 20,
        classroomId: 'cls-std8-east',
        bookId: newBook.body.book.id,
        isPublicPractice: false,
        questions: [
          {
            questionType: 'mcq',
            topic: 'Linear Equations',
            prompt: 'Solve $3x + 2 = 14$',
            marks: 1,
            explanation: 'Subtract 2 -> $3x=12$, divide by 3 -> $x=4$.',
            options: [
              { text: '$4$', isCorrect: true },
              { text: '$5.3$', isCorrect: false, rationale: 'Added 2 instead of subtracting.' },
              { text: '$3$', isCorrect: false, rationale: 'Arithmetic slip.' },
            ],
          },
          {
            questionType: 'structured',
            topic: 'Linear Equations',
            prompt: 'Explain the first step to solve $2(x - 1) = 8$.',
            marks: 2,
            modelAnswer: 'Divide both sides by 2 or expand bracket to 2x - 2 = 8.',
            explanation: 'Divide both sides by $2$ to get $x - 1 = 4$, then $x = 5$.',
            markingPoints: [
              { id: 'mp1', description: 'Divide or expand', marks: 2, keywordGroups: [['divide', 'expand']] },
            ],
          },
        ],
      });
    assert.equal(createdExam.status, 201, JSON.stringify(createdExam.body));
    const examId = createdExam.body.examination.id as string;

    // Cross-teacher cannot edit or schedule someone else's CMS exam
    const crossEdit = await request(ctx.app)
      .get(`/api/cms/examinations/${examId}`)
      .set('Authorization', `Bearer ${awino}`);
    assert.equal(crossEdit.status, 403);

    // Schedule window & sit as Student Amina
    const startIso = new Date().toISOString();
    const endIso = new Date(Date.now() + 3600_000).toISOString();
    const winRes = await request(ctx.app)
      .post(`/api/cms/examinations/${examId}/windows`)
      .set('Authorization', `Bearer ${grace}`)
      .send({
        title: 'CMS Live Algebra Sitting',
        classroomId: 'cls-std8-east',
        windowStartAt: startIso,
        windowEndAt: endIso,
        releasePolicy: 'immediate_effort_gated',
      });
    assert.equal(winRes.status, 201);

    const amina = await login('amina@rva.ac.ke');
    const hall = await request(ctx.app)
      .get('/api/student/hall')
      .set('Authorization', `Bearer ${amina}`);
    assert.equal(hall.status, 200);
    assert.ok((hall.body.classroomExams as Array<{ id: string }>).some((e) => e.id === examId));

    const sit = await request(ctx.app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${amina}`)
      .send({ paperId: examId });
    assert.equal(sit.status, 201);

    const sub = await request(ctx.app)
      .post(`/api/sessions/${sit.body.sessionId}/submit`)
      .set('x-owner-token', sit.body.ownerToken)
      .send({ answers: answersFor(sit.body.questions) });
    assert.equal(sub.status, 200);

    // Live SQL streams reflect real submission in Institution Dashboard
    const principal = await login('principal@rva.ac.ke');
    const instDash = await request(ctx.app)
      .get('/api/institution/dashboard')
      .set('Authorization', `Bearer ${principal}`);
    assert.equal(instDash.status, 200);
    assert.ok((instDash.body.streams as Array<{ candidatesSat: number }>).some((s) => s.candidatesSat > 0));

    // Snapshot lock rail blocks editing submitted exam, Clone produces editable draft
    const lockedPut = await request(ctx.app)
      .put(`/api/cms/examinations/${examId}`)
      .set('Authorization', `Bearer ${grace}`)
      .send({
        title: 'Should Be Blocked',
        level: 'KCSE',
        subject: 'Mathematics',
        description: 'Locked',
        durationMinutes: 20,
        isPublicPractice: false,
        questions: [
          {
            questionType: 'structured',
            topic: 'Algebra',
            prompt: 'Test prompt?',
            marks: 1,
            modelAnswer: 'Ans',
            explanation: 'Exp',
          },
        ],
      });
    assert.equal(lockedPut.status, 409);
    assert.match(String(lockedPut.body.error), /EXAM_LOCKED_WITH_SUBMISSIONS/);

    const clone = await request(ctx.app)
      .post(`/api/cms/examinations/${examId}/clone`)
      .set('Authorization', `Bearer ${grace}`);
    assert.equal(clone.status, 201);
    assert.notEqual(clone.body.examination.id, examId);
    assert.equal(clone.body.examination.isLocked, false);
  });

  it('registers self-service students cleanly and enforces duplicate email guard', async () => {
    const reg = await request(ctx.app)
      .post('/api/auth/students/register')
      .send({
        name: 'Wanjiku Kamau',
        email: 'wanjiku.new@school.ke',
        password: 'StrongPass2026!',
        admissionNumber: 'ADM-5510',
        guardianPhone: '+254712000555',
      });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.user.role, 'STUDENT');
    assert.equal(reg.body.user.admissionNumber, 'ADM-5510');

    const dup = await request(ctx.app)
      .post('/api/auth/students/register')
      .send({
        name: 'Dup Wanjiku',
        email: 'wanjiku.new@school.ke',
        password: 'StrongPass2026!',
        admissionNumber: 'ADM-5511',
      });
    assert.equal(dup.status, 409);

    const hall = await request(ctx.app)
      .get('/api/student/hall')
      .set('Authorization', `Bearer ${reg.body.token}`);
    assert.equal(hall.status, 200);
    assert.ok(Array.isArray(hall.body.publicExams));
  });

  it('boots cleanly without demo seed data when seedDemoData is false', async () => {
    const cleanApp = await createMtihaniPlatformApp({
      sqlitePath: ':memory:',
      seedDemoData: false,
      authSecret: 'clean-prod-secret-min-16-chars',
    });
    try {
      const health = await request(cleanApp.app).get('/api/health');
      assert.equal(health.status, 200);
      assert.equal(health.body.db.healthy, true);

      const lecs = await cleanApp.pool.query<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM lecturers');
      const stus = await cleanApp.pool.query<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM students');
      assert.equal(Number(lecs.rows[0].cnt), 0);
      assert.equal(Number(stus.rows[0].cnt), 0);
    } finally {
      await cleanApp.close();
    }
  });

  it('dispatches non-blocking webhooks and health checks to Perpetual Room & WhatsApp endpoints', async () => {
    const received: Array<{ url: string; body: Record<string, unknown> }> = [];
    const mockServer = http.createServer((req, res) => {
      if (req.method === 'GET' && req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok' }));
        return;
      }
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c as Buffer));
      req.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf-8');
        received.push({ url: req.url || '', body: raw ? (JSON.parse(raw) as Record<string, unknown>) : {} });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      });
    });

    await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = mockServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    const bridgedApp = await createMtihaniPlatformApp({
      sqlitePath: ':memory:',
      submitRateLimitMax: 500,
      authRateLimitMax: 500,
      authSecret: 'bridge-test-secret-1234',
      perpetualBridge: new PerpetualBridge({
        roomUrl: baseUrl,
        whatsappUrl: baseUrl,
        timeoutMs: 2000,
      }),
    });

    try {
      const graceLogin = await request(bridgedApp.app)
        .post('/api/auth/login')
        .send({ email: 'grace.wambui@rva.ac.ke', password: PASSWORD });
      const graceToken = graceLogin.body.token as string;

      const invRes = await request(bridgedApp.app)
        .post('/api/teacher/classrooms/cls-std8-east/invites')
        .set('Authorization', `Bearer ${graceToken}`)
        .send({
          studentName: 'Perpetual Tester',
          admissionNumber: 'ADM-8801',
          guardianPhone: '+254711223344',
        });
      assert.equal(invRes.status, 201);

      const adminLogin = await request(bridgedApp.app)
        .post('/api/auth/login')
        .send({ email: 'ops@mtihani.ke', password: PASSWORD });
      const adminToken = adminLogin.body.token as string;

      const settleRes = await request(bridgedApp.app)
        .post('/api/admin/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(settleRes.status, 200);

      const statusRes = await request(bridgedApp.app)
        .get('/api/perpetual/status')
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.body.roomHealthy, true);
      assert.equal(statusRes.body.whatsappHealthy, true);

      // Wait briefly for fire-and-forget async webhook fetches to flush
      await new Promise((r) => setTimeout(r, 150));
      assert.ok(received.some((r) => r.url === '/api/send-message' && r.body.phone === '+254711223344'));
      assert.ok(received.some((r) => r.url === '/api/notify-group' && r.body.tier === 'floor'));
      assert.ok(received.some((r) => r.url === '/api/orders/webhook' && r.body.currency === 'KES'));
      assert.ok(received.some((r) => r.url === '/api/notify-group' && r.body.tier === 'oversight'));
    } finally {
      await bridgedApp.close();
      await new Promise<void>((resolve) => mockServer.close(() => resolve()));
    }
  });
});
