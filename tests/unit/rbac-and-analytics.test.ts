import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canInstitutionManageLecturer,
  canReleaseScheme,
  canTeacherAccessClassroom,
  computeSimamaItemAnalytics,
  isAnalyticsPayloadPiiFree,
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
});
