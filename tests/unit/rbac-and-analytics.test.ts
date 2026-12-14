import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canInstitutionManageLecturer,
  canReleaseScheme,
  canTeacherAccessClassroom,
  computeSimamaItemAnalytics,
  gradeQuestionCanonical,
  IntegrityEvaluator,
  isAnalyticsPayloadPiiFree,
  KnecGradeCalculator,
  ResultSanitizer,
  SEED_AGENT_RECOMMENDATIONS,
  SEED_ANOMALY_ALERTS,
  SEED_EXAM_WINDOWS,
  SEED_FUNNEL_STAGES,
  SEED_QUESTION_CATALOG,
  SEED_QUESTION_FRICTION,
  SEED_RESPONSES,
} from '../../modules/core-engine/index.ts';

describe('Multi-View RBAC, Simama Clustering & Zero-PII Analytics', () => {
  it('enforces verified lecturer ownership on classrooms and embargo release', () => {
    assert.equal(canTeacherAccessClassroom('lec-wambui', 'VERIFIED', 'lec-wambui'), true);
    assert.equal(canTeacherAccessClassroom('lec-wambui', 'PENDING_VERIFICATION', 'lec-wambui'), false);
    assert.equal(canTeacherAccessClassroom('lec-other', 'VERIFIED', 'lec-wambui'), false);

    const embargoedWindow = SEED_EXAM_WINDOWS[0];
    assert.equal(canReleaseScheme('lec-wambui', 'VERIFIED', embargoedWindow), true);
    assert.equal(canReleaseScheme('lec-other', 'VERIFIED', embargoedWindow), false);
    assert.equal(canReleaseScheme('lec-wambui', 'VERIFIED', SEED_EXAM_WINDOWS[1]), false);
  });

  it('enforces institution admin tenant boundary vs platform admin override', () => {
    assert.equal(canInstitutionManageLecturer('INSTITUTION_ADMIN', 'inst-rva', 'inst-rva'), true);
    assert.equal(canInstitutionManageLecturer('INSTITUTION_ADMIN', 'inst-rva', 'inst-nsh'), false);
    assert.equal(canInstitutionManageLecturer('INSTITUTION_ADMIN', 'inst-rva', null), false);
    assert.equal(canInstitutionManageLecturer('PLATFORM_ADMIN', null, 'inst-nsh'), true);
  });

  it('computes Simama item fail rates and dominant canonical distractors accurately (excluding remedial)', () => {
    const withRemedial = [
      ...SEED_RESPONSES,
      {
        sessionId: 'rem-1',
        questionId: 'q2',
        questionNumber: 2,
        topic: 'Commercial Arithmetic',
        prompt: SEED_QUESTION_CATALOG[1].prompt,
        chosenOptionId: 'a',
        isCorrect: true,
        isRemedial: true,
      },
    ];
    const insights = computeSimamaItemAnalytics(SEED_QUESTION_CATALOG, withRemedial);
    const q2 = insights.find((q) => q.questionId === 'q2');
    assert.ok(q2);
    assert.equal(q2.totalAttempts, 38);
    assert.equal(q2.failCount, 27);
    assert.equal(q2.failRatePct, 71.1);
    assert.equal(q2.simamaTriggered, true);
    assert.equal(q2.dominantTrapOptionId, 'c');
    assert.equal(q2.dominantTrapPct, 52.6);
  });

  it('guarantees Analytics View seed payloads contain zero raw PII', () => {
    assert.equal(
      isAnalyticsPayloadPiiFree({
        funnel: SEED_FUNNEL_STAGES,
        friction: SEED_QUESTION_FRICTION,
        anomalies: SEED_ANOMALY_ALERTS,
        recommendations: SEED_AGENT_RECOMMENDATIONS,
      }),
      true
    );

    assert.equal(
      isAnalyticsPayloadPiiFree({
        sample: 'leak',
        studentEmail: 'amina@school.ke',
      }),
      false
    );
    assert.equal(
      isAnalyticsPayloadPiiFree({
        phone: '+254712345678',
      }),
      false
    );
  });

  it('computes KNEC grades accurately across key thresholds', () => {
    assert.deepEqual(KnecGradeCalculator.calculate(80), { grade: 'A', points: 12 });
    assert.deepEqual(KnecGradeCalculator.calculate(75), { grade: 'A-', points: 11 });
    assert.deepEqual(KnecGradeCalculator.calculate(50), { grade: 'C', points: 6 });
    assert.deepEqual(KnecGradeCalculator.calculate(30), { grade: 'D-', points: 2 });
    assert.deepEqual(KnecGradeCalculator.calculate(29.9), { grade: 'E', points: 1 });
  });

  it('grades canonical MCQ option IDs accurately regardless of display shuffle and returns distractor rationale', () => {
    const q = {
      id: 'q-frac',
      number: 1,
      type: 'mcq' as const,
      topic: 'Fractions',
      prompt: 'Evaluate 3/4 * 2/5',
      marks: 2,
      correctOptionId: 'opt-c',
      explanation: '3/4 * 2/5 = 6/20 = 3/10.',
      options: [
        { optionId: 'opt-a', text: '1/2', isCorrect: false, rationale: 'Inverted divisor instead of multiplying.' },
        { optionId: 'opt-c', text: '3/10', isCorrect: true },
        { optionId: 'opt-b', text: '5/8', isCorrect: false, rationale: 'Added numerators and denominators.' },
      ],
    };

    // Shuffled display order: opt-c appears at slot A (index 0)
    const correctRes = gradeQuestionCanonical(q, 'opt-c', ['opt-c', 'opt-a', 'opt-b']);
    assert.equal(correctRes.isCorrect, true);
    assert.equal(correctRes.awardedMarks, 2);
    assert.equal(correctRes.userAnswerDisplay, 'A. 3/10');
    assert.equal(correctRes.correctAnswerDisplay, 'A. 3/10');
    assert.equal(correctRes.wrongOptionRationale, undefined);

    const wrongRes = gradeQuestionCanonical(q, 'opt-a', ['opt-c', 'opt-a', 'opt-b']);
    assert.equal(wrongRes.isCorrect, false);
    assert.equal(wrongRes.awardedMarks, 0);
    assert.equal(wrongRes.userAnswerDisplay, 'B. 1/2');
    assert.equal(wrongRes.wrongOptionRationale, 'Inverted divisor instead of multiplying.');
  });

  it('evaluates IntegrityEvaluator statuses (CLEAN_RUN vs WINDOWED_RUN vs FLAGGED + 15s overtime grace)', () => {
    const clean = IntegrityEvaluator.evaluate([], 300, 600, 'fullscreen');
    assert.equal(clean.status, 'CLEAN_RUN');
    assert.equal(clean.totalFlags, 0);
    assert.equal(clean.overtimeSeconds, 0);

    const windowed = IntegrityEvaluator.evaluate([], 300, 600, 'windowed');
    assert.equal(windowed.status, 'WINDOWED_RUN');
    assert.equal(windowed.windowMode, 'windowed');
    assert.equal(windowed.totalFlags, 0);

    // Within 15s grace (615s on 600s paper) -> not overtime breach
    const withinGrace = IntegrityEvaluator.evaluate([], 615, 600, 'fullscreen');
    assert.equal(withinGrace.status, 'CLEAN_RUN');
    assert.equal(withinGrace.overtimeSeconds, 0);

    // Past 15s grace (625s on 600s paper) -> FLAGGED with 10s overtime
    const pastGrace = IntegrityEvaluator.evaluate([], 625, 600, 'fullscreen');
    assert.equal(pastGrace.status, 'FLAGGED');
    assert.equal(pastGrace.overtimeSeconds, 10);
    assert.equal(pastGrace.breachCount, 1);

    const preventedAndSplit = IntegrityEvaluator.evaluate(
      [
        { type: 'copy_attempt', timestamp: '2026-12-14T08:01:00Z' },
        { type: 'split_screen', timestamp: '2026-12-14T08:02:00Z' },
      ],
      300,
      600,
      'fullscreen'
    );
    assert.equal(preventedAndSplit.status, 'FLAGGED');
    assert.equal(preventedAndSplit.preventedCount, 1);
    assert.equal(preventedAndSplit.breachCount, 1);
    assert.equal(preventedAndSplit.splitScreens, 1);
    assert.equal(preventedAndSplit.totalFlags, 2);
  });

  it('enforces ResultSanitizer embargo policies across manual_teacher, after_window, score_only, and effort gates', () => {
    const baseFull = {
      sessionId: 'sess-1',
      paperId: 'exam-1',
      paperTitle: 'KCPE Test',
      paperCode: 'KCPE-1',
      studentName: 'Amina',
      score: 4,
      maxScore: 8,
      percentage: 50,
      grade: 'C',
      gradePoints: 6,
      timeTakenSeconds: 300,
      durationSeconds: 600,
      submittedAt: '2026-12-14T08:30:00Z',
      integrity: IntegrityEvaluator.evaluate([], 300, 600, 'fullscreen'),
      questions: [
        {
          questionId: 'q1',
          number: 1,
          topic: 'Fractions',
          prompt: 'Q1',
          type: 'mcq' as const,
          maxMarks: 2,
          awardedMarks: 0,
          userAnswer: 'a',
          userAnswerDisplay: 'A. wrong',
          isCorrect: false,
          isPartial: false,
          isBlank: false,
          correctAnswerDisplay: 'B. right',
          wrongOptionRationale: 'Why A is wrong',
          explanation: 'Full worked solution',
        },
      ],
    };

    const manualHeld = ResultSanitizer.projectStudentResult(baseFull, {
      releasePolicy: 'manual_teacher',
      manualReleasedAt: null,
      answeredCount: 4,
      totalQuestions: 4,
    });
    assert.equal(manualHeld.schemeUnlocked, false);
    assert.equal(manualHeld.embargoReason, 'MANUAL_TEACHER_HOLD');
    assert.equal(manualHeld.questions[0].correctAnswerDisplay, undefined);
    assert.equal(manualHeld.questions[0].explanation, undefined);
    assert.equal(manualHeld.questions[0].wrongOptionRationale, undefined);

    const manualReleased = ResultSanitizer.projectStudentResult(baseFull, {
      releasePolicy: 'manual_teacher',
      manualReleasedAt: '2026-12-14T09:05:00Z',
      answeredCount: 4,
      totalQuestions: 4,
    });
    assert.equal(manualReleased.schemeUnlocked, true);
    assert.equal(manualReleased.questions[0].correctAnswerDisplay, 'B. right');
    assert.equal(manualReleased.questions[0].explanation, 'Full worked solution');
    assert.equal(manualReleased.questions[0].wrongOptionRationale, 'Why A is wrong');

    const now = Date.parse('2026-12-14T08:30:00Z');
    const afterWindowBefore = ResultSanitizer.projectStudentResult(baseFull, {
      releasePolicy: 'after_window',
      windowEndAt: '2026-12-14T09:00:00Z',
      answeredCount: 4,
      totalQuestions: 4,
      nowMs: now,
    });
    assert.equal(afterWindowBefore.schemeUnlocked, false);
    assert.equal(afterWindowBefore.embargoReason, 'COLLECTIVE_WINDOW_OPEN');

    const afterWindowExpired = ResultSanitizer.projectStudentResult(baseFull, {
      releasePolicy: 'after_window',
      windowEndAt: '2026-12-14T08:15:00Z',
      answeredCount: 4,
      totalQuestions: 4,
      nowMs: now,
    });
    assert.equal(afterWindowExpired.schemeUnlocked, true);

    const scoreOnly = ResultSanitizer.projectStudentResult(baseFull, {
      releasePolicy: 'score_only',
      answeredCount: 4,
      totalQuestions: 4,
    });
    assert.equal(scoreOnly.schemeUnlocked, false);
    assert.equal(scoreOnly.embargoReason, 'SCORE_ONLY_POLICY');

    // immediate_effort_gated: <70% answered -> locked
    const lowAnswered = ResultSanitizer.projectStudentResult(baseFull, {
      releasePolicy: 'immediate_effort_gated',
      answeredCount: 2,
      totalQuestions: 4,
    });
    assert.equal(lowAnswered.schemeUnlocked, false);
    assert.equal(lowAnswered.embargoReason, 'EFFORT_GATE_NOT_MET');

    // immediate_effort_gated: <20% duration (30s / 600s) -> locked
    const tooFast = ResultSanitizer.projectStudentResult(
      { ...baseFull, timeTakenSeconds: 30 },
      {
        releasePolicy: 'immediate_effort_gated',
        answeredCount: 4,
        totalQuestions: 4,
      }
    );
    assert.equal(tooFast.schemeUnlocked, false);
    assert.equal(tooFast.embargoReason, 'EFFORT_GATE_NOT_MET');

    // immediate_effort_gated: full timeout (>= durationSeconds) unlocks even if <70% answered
    const fullTimeout = ResultSanitizer.projectStudentResult(
      { ...baseFull, timeTakenSeconds: 600 },
      {
        releasePolicy: 'immediate_effort_gated',
        answeredCount: 1,
        totalQuestions: 4,
      }
    );
    assert.equal(fullTimeout.schemeUnlocked, true);
  });
});
