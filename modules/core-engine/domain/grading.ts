export interface GradedItemFull {
  questionId: string;
  number: number;
  topic: string;
  prompt: string;
  type: 'mcq' | 'structured';
  maxMarks: number;
  awardedMarks: number;
  userAnswer: string;
  userAnswerDisplay: string;
  isCorrect: boolean;
  isPartial: boolean;
  isBlank: boolean;
  correctAnswerDisplay: string;
  wrongOptionRationale?: string;
  explanation: string;
}

export interface IntegrityEventInput {
  type:
    | 'tab_switch'
    | 'window_blur'
    | 'fullscreen_exit'
    | 'copy_attempt'
    | 'context_menu'
    | 'paste_attempt'
    | 'devtools_shortcut'
    | 'exit_attempt'
    | 'print_attempt'
    | 'split_screen';
  outcome?: 'PREVENTED' | 'BREACHED';
  detail?: string;
  durationMs?: number;
  timestamp: string;
}

export interface IntegrityEvaluation {
  status: 'CLEAN_RUN' | 'WINDOWED_RUN' | 'FLAGGED';
  windowMode: 'fullscreen' | 'windowed';
  preventedCount: number;
  breachCount: number;
  tabSwitches: number;
  copyAttempts: number;
  pasteAttempts: number;
  fullscreenExits: number;
  splitScreens: number;
  exitAttempts: number;
  overtimeSeconds: number;
  totalFlags: number;
  events: IntegrityEventInput[];
}

export interface StudentResultProjection {
  sessionId: string;
  paperId: string;
  paperTitle: string;
  paperCode: string;
  studentName: string;
  admissionNumber?: string;
  score: number;
  maxScore: number;
  percentage: number;
  grade: string;
  gradePoints: number;
  timeTakenSeconds: number;
  durationSeconds: number;
  submittedAt: string;
  schemeUnlocked: boolean;
  embargoReason?:
    | 'COLLECTIVE_WINDOW_OPEN'
    | 'MANUAL_TEACHER_HOLD'
    | 'EFFORT_GATE_NOT_MET'
    | 'SCORE_ONLY_POLICY';
  schemeReleaseLabel?: string;
  integrity: IntegrityEvaluation;
  questions: Array<{
    questionId: string;
    number: number;
    topic: string;
    prompt: string;
    type: 'mcq' | 'structured';
    maxMarks: number;
    awardedMarks: number;
    userAnswer: string;
    userAnswerDisplay: string;
    isCorrect: boolean;
    isPartial: boolean;
    isBlank: boolean;
    correctAnswerDisplay?: string;
    wrongOptionRationale?: string;
    explanation?: string;
  }>;
}

export class KnecGradeCalculator {
  public static calculate(percentage: number): { grade: string; points: number } {
    if (percentage >= 80) return { grade: 'A', points: 12 };
    if (percentage >= 75) return { grade: 'A-', points: 11 };
    if (percentage >= 70) return { grade: 'B+', points: 10 };
    if (percentage >= 65) return { grade: 'B', points: 9 };
    if (percentage >= 60) return { grade: 'B-', points: 8 };
    if (percentage >= 55) return { grade: 'C+', points: 7 };
    if (percentage >= 50) return { grade: 'C', points: 6 };
    if (percentage >= 45) return { grade: 'C-', points: 5 };
    if (percentage >= 40) return { grade: 'D+', points: 4 };
    if (percentage >= 35) return { grade: 'D', points: 3 };
    if (percentage >= 30) return { grade: 'D-', points: 2 };
    return { grade: 'E', points: 1 };
  }
}

export class IntegrityEvaluator {
  public static defaultOutcome(type: IntegrityEventInput['type']): 'PREVENTED' | 'BREACHED' {
    switch (type) {
      case 'copy_attempt':
      case 'context_menu':
      case 'paste_attempt':
      case 'devtools_shortcut':
      case 'print_attempt':
      case 'exit_attempt':
        return 'PREVENTED';
      default:
        return 'BREACHED';
    }
  }

  public static evaluate(
    events: IntegrityEventInput[],
    timeTakenSeconds: number,
    durationSeconds: number,
    windowMode: 'fullscreen' | 'windowed' = 'fullscreen'
  ): IntegrityEvaluation {
    let preventedCount = 0;
    let breachCount = 0;
    let tabSwitches = 0;
    let copyAttempts = 0;
    let pasteAttempts = 0;
    let fullscreenExits = 0;
    let splitScreens = 0;
    let exitAttempts = 0;

    for (const ev of events) {
      const outcome = ev.outcome ?? IntegrityEvaluator.defaultOutcome(ev.type);
      if (outcome === 'PREVENTED') preventedCount += 1;
      else breachCount += 1;

      if (ev.type === 'tab_switch' || ev.type === 'window_blur') tabSwitches += 1;
      else if (ev.type === 'paste_attempt') pasteAttempts += 1;
      else if (ev.type === 'fullscreen_exit') fullscreenExits += 1;
      else if (ev.type === 'split_screen') splitScreens += 1;
      else if (ev.type === 'exit_attempt') exitAttempts += 1;
      else copyAttempts += 1;
    }

    const graceEnd = durationSeconds + 15;
    const overtimeSeconds =
      timeTakenSeconds > graceEnd ? timeTakenSeconds - graceEnd : 0;
    if (overtimeSeconds > 0) breachCount += 1;

    const totalFlags = preventedCount + breachCount;
    const status: IntegrityEvaluation['status'] =
      totalFlags > 0
        ? 'FLAGGED'
        : windowMode === 'windowed'
          ? 'WINDOWED_RUN'
          : 'CLEAN_RUN';

    return {
      status,
      windowMode,
      preventedCount,
      breachCount,
      tabSwitches,
      copyAttempts,
      pasteAttempts,
      fullscreenExits,
      splitScreens,
      exitAttempts,
      overtimeSeconds,
      totalFlags,
      events,
    };
  }
}

export class ResultSanitizer {
  /**
   * Decouples grading from marking scheme release (`QA-UNIT-10`, `QA-UNIT-11`, `QA-SEC-07`):
   * Teachers always receive complete results, whereas students only receive `correctAnswerDisplay`,
   * `wrongOptionRationale`, and `explanation` once embargo & effort rules pass.
   */
  public static projectStudentResult(
    fullResult: Omit<
      StudentResultProjection,
      'schemeUnlocked' | 'embargoReason' | 'schemeReleaseLabel' | 'questions'
    > & { questions: GradedItemFull[] },
    policy: {
      releasePolicy:
        | 'manual_teacher'
        | 'after_window'
        | 'immediate_effort_gated'
        | 'score_only';
      windowEndAt?: string | null;
      manualReleasedAt?: string | null;
      answeredCount: number;
      totalQuestions: number;
      nowMs?: number;
    }
  ): StudentResultProjection {
    const now = policy.nowMs ?? Date.now();
    let schemeUnlocked = true;
    let embargoReason: StudentResultProjection['embargoReason'];
    let schemeReleaseLabel: string | undefined;

    if (policy.releasePolicy === 'score_only') {
      schemeUnlocked = false;
      embargoReason = 'SCORE_ONLY_POLICY';
      schemeReleaseLabel = 'Score-Only Assessment (Teacher reviews worked solutions in class)';
    } else if (policy.releasePolicy === 'manual_teacher') {
      if (!policy.manualReleasedAt) {
        schemeUnlocked = false;
        embargoReason = 'MANUAL_TEACHER_HOLD';
        schemeReleaseLabel =
          'Marking scheme is withheld until your teacher clicks Release Marking Scheme.';
      }
    } else if (policy.releasePolicy === 'after_window') {
      const endMs = policy.windowEndAt ? Date.parse(policy.windowEndAt) : 0;
      if (!policy.manualReleasedAt && endMs > now) {
        schemeUnlocked = false;
        embargoReason = 'COLLECTIVE_WINDOW_OPEN';
        schemeReleaseLabel = `Collective exam window active — scheme unlocks automatically after ${new Date(endMs).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}.`;
      }
    } else if (policy.releasePolicy === 'immediate_effort_gated') {
      const answeredRatio =
        policy.answeredCount / Math.max(1, policy.totalQuestions);
      const isFullTimeout = fullResult.timeTakenSeconds >= fullResult.durationSeconds;
      const minTimeRequired = Math.ceil(fullResult.durationSeconds * 0.2);
      if (
        !isFullTimeout &&
        (answeredRatio < 0.7 || fullResult.timeTakenSeconds < minTimeRequired)
      ) {
        schemeUnlocked = false;
        embargoReason = 'EFFORT_GATE_NOT_MET';
        schemeReleaseLabel =
          'Self-paced protection: answer at least 70% of questions and spend >=20% of paper time to unlock the full worked scheme.';
      }
    }

    const projectedQuestions = fullResult.questions.map((q) => {
      const base = {
        questionId: q.questionId,
        number: q.number,
        topic: q.topic,
        prompt: q.prompt,
        type: q.type,
        maxMarks: q.maxMarks,
        awardedMarks: q.awardedMarks,
        userAnswer: q.userAnswer,
        userAnswerDisplay: q.userAnswerDisplay,
        isCorrect: q.isCorrect,
        isPartial: q.isPartial,
        isBlank: q.isBlank,
      };
      if (!schemeUnlocked) {
        return base;
      }
      return {
        ...base,
        correctAnswerDisplay: q.correctAnswerDisplay,
        ...(q.wrongOptionRationale
          ? { wrongOptionRationale: q.wrongOptionRationale }
          : {}),
        explanation: q.explanation,
      };
    });

    return {
      ...fullResult,
      schemeUnlocked,
      ...(embargoReason ? { embargoReason } : {}),
      ...(schemeReleaseLabel ? { schemeReleaseLabel } : {}),
      questions: projectedQuestions,
    };
  }
}

export function extractNumericValues(rawText: string): number[] {
  const vals: number[] = [];
  const text = rawText.replace(/,/g, '');
  const mixedRe = /(-?\d+)\s+(\d+)\s*\/\s*(\d+)/g;
  let m: RegExpExecArray | null;
  let scrubbed = text;
  while ((m = mixedRe.exec(text)) !== null) {
    const whole = Number(m[1]);
    const num = Number(m[2]);
    const den = Number(m[3]);
    if (den !== 0) {
      const sign = whole < 0 ? -1 : 1;
      vals.push(whole + (sign * num) / den);
    }
    scrubbed = scrubbed.replace(m[0], ' ');
  }
  const fracRe = /(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)/g;
  while ((m = fracRe.exec(scrubbed)) !== null) {
    const den = Number(m[2]);
    if (den !== 0) vals.push(Number(m[1]) / den);
  }
  const pctRe = /(-?\d+(?:\.\d+)?)\s*%/g;
  while ((m = pctRe.exec(scrubbed)) !== null) {
    vals.push(Number(m[1]) / 100);
    vals.push(Number(m[1]));
  }
  const numRe = /-?\d+(?:\.\d+)?/g;
  while ((m = numRe.exec(scrubbed)) !== null) {
    vals.push(Number(m[0]));
  }
  return vals;
}

export interface GradeQuestionInput {
  id: string;
  number: number;
  type: 'mcq' | 'structured';
  topic: string;
  prompt: string;
  marks: number;
  correctOptionId?: string | null;
  modelAnswer?: string | null;
  markingPoints?: Array<{
    id: string;
    description: string;
    marks: number;
    keywordGroups?: string[][];
    numeric?: { value: number; tolerance: number };
  }>;
  explanation: string;
  options: Array<{
    optionId: string;
    text: string;
    isCorrect: boolean;
    rationale?: string | null;
  }>;
}

export function gradeQuestionCanonical(
  q: GradeQuestionInput,
  rawAnswer: string,
  displayedOptionOrder?: string[]
): GradedItemFull {
  const trimmed = (rawAnswer || '').trim();
  const isBlank = trimmed.length === 0;

  if (q.type === 'mcq') {
    const isCorrect = !isBlank && trimmed === q.correctOptionId;
    const awardedMarks = isCorrect ? q.marks : 0;
    const order = displayedOptionOrder ?? q.options.map((o) => o.optionId);
    const letters = ['A', 'B', 'C', 'D', 'E'];

    const selectedOpt = q.options.find((o) => o.optionId === trimmed);
    const selectedIdx = order.indexOf(trimmed);
    const userAnswerDisplay = selectedOpt
      ? `${selectedIdx >= 0 ? `${letters[selectedIdx]}. ` : ''}${selectedOpt.text}`
      : 'No answer selected';

    const correctOpt = q.options.find((o) => o.optionId === q.correctOptionId);
    const correctIdx = q.correctOptionId ? order.indexOf(q.correctOptionId) : -1;
    const correctAnswerDisplay = correctOpt
      ? `${correctIdx >= 0 ? `${letters[correctIdx]}. ` : ''}${correctOpt.text}`
      : q.correctOptionId || '';

    return {
      questionId: q.id,
      number: q.number,
      topic: q.topic,
      prompt: q.prompt,
      type: 'mcq',
      maxMarks: q.marks,
      awardedMarks,
      userAnswer: trimmed,
      userAnswerDisplay,
      isCorrect,
      isPartial: false,
      isBlank,
      correctAnswerDisplay,
      wrongOptionRationale:
        !isCorrect && !isBlank && selectedOpt?.rationale
          ? selectedOpt.rationale
          : undefined,
      explanation: q.explanation,
    };
  }

  // Structured deterministic rubric grading
  if (isBlank) {
    return {
      questionId: q.id,
      number: q.number,
      topic: q.topic,
      prompt: q.prompt,
      type: 'structured',
      maxMarks: q.marks,
      awardedMarks: 0,
      userAnswer: '',
      userAnswerDisplay: 'No response provided',
      isCorrect: false,
      isPartial: false,
      isBlank: true,
      correctAnswerDisplay: q.modelAnswer || '',
      explanation: q.explanation,
    };
  }

  const lower = trimmed.toLowerCase();
  const nums = extractNumericValues(trimmed);
  let rawAwarded = 0;

  for (const mp of q.markingPoints ?? []) {
    let matched = false;
    if (mp.numeric) {
      matched = nums.some(
        (n) => Math.abs(n - mp.numeric!.value) <= mp.numeric!.tolerance
      );
    }
    if (!matched && mp.keywordGroups && mp.keywordGroups.length > 0) {
      matched = mp.keywordGroups.every((group) =>
        group.some((syn) => lower.includes(syn.toLowerCase()))
      );
    }
    if (matched) rawAwarded += mp.marks;
  }

  const awardedMarks = Math.min(q.marks, Math.max(0, rawAwarded));
  const isCorrect = awardedMarks >= q.marks;
  const isPartial = awardedMarks > 0 && awardedMarks < q.marks;

  return {
    questionId: q.id,
    number: q.number,
    topic: q.topic,
    prompt: q.prompt,
    type: 'structured',
    maxMarks: q.marks,
    awardedMarks,
    userAnswer: trimmed,
    userAnswerDisplay: trimmed,
    isCorrect,
    isPartial,
    isBlank: false,
    correctAnswerDisplay: q.modelAnswer || '',
    explanation: q.explanation,
  };
}
