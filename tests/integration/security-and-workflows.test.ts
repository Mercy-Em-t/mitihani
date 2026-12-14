import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createMtihaniPlatformApp } from '../../server/app.ts';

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
    ctx = await createMtihaniPlatformApp({ sqlitePath: ':memory:', submitRateLimitMax: 500, authSecret: 'test-secret-gate4' });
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
  });
});
