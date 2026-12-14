import type {
  CanonicalOptionSpec,
  CanonicalResponseRow,
  CollectiveExamWindow,
  DistractorClusterMetric,
  InstitutionTenant,
  LecturerAccount,
  RoleType,
  SimamaQuestionInsight,
} from './contracts.ts';

/** Enforces strict classroom ownership and verified lecturer standing (`MV-UC-01`). */
export function canTeacherAccessClassroom(
  callerTeacherId: string,
  callerStatus: LecturerAccount['kycStatus'],
  classroomTeacherId: string
): boolean {
  return callerStatus === 'VERIFIED' && callerTeacherId === classroomTeacherId;
}

/** Enforces strict institution tenant isolation (`MV-UC-02`). */
export function canInstitutionManageLecturer(
  callerRole: RoleType,
  callerInstitutionId: string | null,
  targetInstitutionId: string | null
): boolean {
  if (callerRole === 'PLATFORM_ADMIN') return true;
  if (callerRole !== 'INSTITUTION_ADMIN') return false;
  return Boolean(callerInstitutionId && targetInstitutionId && callerInstitutionId === targetInstitutionId);
}

/** Enforces owner-verified release of embargoed collective marking schemes (`MV-UC-01`). */
export function canReleaseScheme(
  callerTeacherId: string,
  callerStatus: LecturerAccount['kycStatus'],
  windowRecord: CollectiveExamWindow
): boolean {
  return (
    callerStatus === 'VERIFIED' &&
    callerTeacherId === windowRecord.teacherId &&
    windowRecord.embargoStatus === 'EMBARGOED'
  );
}

/** Issues an updated seat usage ratio safely for Institution Admin dashboards. */
export function computeSeatUtilizationPct(tenant: InstitutionTenant): number {
  if (tenant.seatCap <= 0) return 0;
  return Math.min(100, Math.round((tenant.activeSeats / tenant.seatCap) * 100));
}

/**
 * Shuffle-invariant Simama distractor clustering: groups exclusively by canonical
 * `optionId` regardless of per-student randomized A/B/C/D letter order, excluding remedial rows.
 */
export function computeSimamaItemAnalytics(
  questionCatalog: Array<{
    questionId: string;
    questionNumber: number;
    topic: string;
    prompt: string;
    options: CanonicalOptionSpec[];
  }>,
  responses: CanonicalResponseRow[]
): SimamaQuestionInsight[] {
  const primaryOnly = responses.filter((r) => !r.isRemedial);

  return questionCatalog
    .map((q) => {
      const qResponses = primaryOnly.filter((r) => r.questionId === q.questionId);
      const totalAttempts = qResponses.length;
      const counts = new Map<string, number>();
      let failCount = 0;

      for (const r of qResponses) {
        counts.set(r.chosenOptionId, (counts.get(r.chosenOptionId) ?? 0) + 1);
        if (!r.isCorrect) failCount += 1;
      }

      const failRatePct =
        totalAttempts === 0
          ? 0
          : Math.round((failCount / totalAttempts) * 1000) / 10;

      const options: DistractorClusterMetric[] = q.options.map((opt) => {
        const count = counts.get(opt.optionId) ?? 0;
        const pctOfResponses =
          totalAttempts === 0
            ? 0
            : Math.round((count / totalAttempts) * 1000) / 10;
        return {
          optionId: opt.optionId,
          text: opt.text,
          isCorrect: opt.isCorrect,
          count,
          pctOfResponses,
          rationale: opt.rationale,
        };
      });

      const wrongSorted = options
        .filter((o) => !o.isCorrect)
        .sort((a, b) => b.count - a.count);
      const dominant = wrongSorted[0];

      return {
        questionId: q.questionId,
        questionNumber: q.questionNumber,
        topic: q.topic,
        prompt: q.prompt,
        totalAttempts,
        failCount,
        failRatePct,
        simamaTriggered: failRatePct >= 45,
        dominantTrapOptionId: dominant && dominant.count > 0 ? dominant.optionId : null,
        dominantTrapPct: dominant ? dominant.pctOfResponses : 0,
        dominantTrapRationale:
          dominant?.rationale ?? 'Review foundational steps with the class.',
        options,
      };
    })
    .sort((a, b) => b.failRatePct - a.failRatePct);
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const KENYA_PHONE_RE = /(?:\+?254|0)[17]\d{8}/;

/** Guardrail proving Analytics View payloads contain zero raw PII (`MV-NFR-03`). */
export function isAnalyticsPayloadPiiFree(payload: unknown): boolean {
  const serialized = JSON.stringify(payload);
  if (EMAIL_RE.test(serialized) || KENYA_PHONE_RE.test(serialized)) {
    return false;
  }
  const forbiddenKeys = [
    '"studentName"',
    '"email"',
    '"phone"',
    '"admissionNumber"',
    '"guardianPhone"',
  ];
  return !forbiddenKeys.some((k) => serialized.includes(k));
}
