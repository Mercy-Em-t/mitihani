import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  EyeOff,
  FileCheck2,
  Flag,
  KeyRound,
  Lock,
  Maximize2,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { StudentResultProjection } from '../core-engine/index.ts';
import { MathContent } from '../core-engine/index.ts';
import {
  claimStudentInvite,
  fetchStudentHall,
  fetchStudentSessionResult,
  lookupStudyTopic,
  sendAnalyticsEvents,
  sendSessionTelemetry,
  startStudentSession,
  submitStudentSession,
  type ActiveSittingPayload,
  type AuthUserInfo,
  type StudentHallExamItem,
  type StudyTopicItem,
} from '../../src/lib/api.ts';

interface StudentViewProps {
  token: string | null;
  user: AuthUserInfo | null;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

function formatClock(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function formatDurationHuman(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export function StudentView({ token, user }: StudentViewProps) {
  const [publicExams, setPublicExams] = useState<StudentHallExamItem[]>([]);
  const [classroomExams, setClassroomExams] = useState<StudentHallExamItem[]>([]);
  const [loadingHall, setLoadingHall] = useState(true);
  const [hallError, setHallError] = useState<string | null>(null);

  const [inviteCode, setInviteCode] = useState('');
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [practiceFullscreen, setPracticeFullscreen] = useState(true);

  const [sitting, setSitting] = useState<ActiveSittingPayload | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmIncomplete, setConfirmIncomplete] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitCooldown, setSubmitCooldown] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [splitScreenWarning, setSplitScreenWarning] = useState(false);
  const [focusCurtainOpen, setFocusCurtainOpen] = useState(false);

  const [result, setResult] = useState<StudentResultProjection | null>(null);
  const [activeResultTab, setActiveResultTab] = useState<'slip' | 'review'>('slip');
  const [checkingUnlock, setCheckingUnlock] = useState(false);

  const [activeTopic, setActiveTopic] = useState<StudyTopicItem | null>(null);
  const [topicError, setTopicError] = useState<string | null>(null);
  const [loadingTopic, setLoadingTopic] = useState(false);

  const handleOpenStudyTopic = async (topicName: string) => {
    setLoadingTopic(true);
    setTopicError(null);
    try {
      const res = await lookupStudyTopic(topicName);
      setActiveTopic(res.topic);
    } catch (err) {
      setActiveTopic(null);
      setTopicError(
        err instanceof Error ? err.message : `No study notes found for "${topicName}"`
      );
    } finally {
      setLoadingTopic(false);
    }
  };
  const [showStrikeDetails, setShowStrikeDetails] = useState(false);

  const autoSubmittedRef = useRef(false);
  const qStartAtRef = useRef<number>(Date.now());
  const blurGraceRef = useRef<number | null>(null);
  const isSubmittingRef = useRef(false);

  const loadHall = useCallback(async () => {
    setLoadingHall(true);
    setHallError(null);
    try {
      const data = await fetchStudentHall(token);
      setPublicExams(data.publicExams);
      setClassroomExams(data.classroomExams);
      sendAnalyticsEvents(token, [{ eventName: 'hall_viewed', deviceClass: 'desktop' }]);
    } catch (err) {
      setHallError(err instanceof Error ? err.message : 'Failed to load exam hall');
    } finally {
      setLoadingHall(false);
    }
  }, [token]);

  useEffect(() => {
    if (!sitting && !result) {
      void loadHall();
    }
  }, [loadHall, sitting, result]);

  useEffect(() => {
    setSubmitError(null);
    setConfirmIncomplete(false);
  }, [answers]);

  useEffect(() => {
    if (submitCooldown <= 0) return;
    const t = window.setTimeout(() => setSubmitCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [submitCooldown]);

  const handleFinalizeSubmit = useCallback(
    async (allowIncomplete = false, isTimeout = false) => {
      if (!sitting || submitting) return;
      if (!isTimeout && submitCooldown > 0) return;
      isSubmittingRef.current = true;
      setSubmitting(true);
      setSubmitError(null);
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => undefined);
        }
        const resp = await submitStudentSession(
          sitting.sessionId,
          sitting.ownerToken,
          answers,
          allowIncomplete
        );
        sendAnalyticsEvents(token, [
          {
            eventName: 'session_submitted',
            sessionId: sitting.sessionId,
            examinationId: sitting.paper.id,
            props: {
              trigger: isTimeout ? 'timeout_auto' : 'manual',
              schemeUnlocked: resp.result.schemeUnlocked,
            },
          },
        ]);
        setResult(resp.result);
        setSitting(null);
        setShowConfirm(false);
        setActiveResultTab('slip');
      } catch (err) {
        isSubmittingRef.current = false;
        setSubmitting(false);
        setSubmitCooldown(3);
        setSubmitError(err instanceof Error ? err.message : 'Submit failed');
      }
    },
    [answers, sitting, submitCooldown, submitting, token]
  );

  // Countdown + Auto-submit
  useEffect(() => {
    if (!sitting) return;
    const interval = window.setInterval(() => {
      const secs = Math.max(
        0,
        Math.ceil((Date.parse(sitting.expiresAt) - Date.now()) / 1000)
      );
      setRemainingSeconds(secs);
      if (secs <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void handleFinalizeSubmit(true, true);
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [handleFinalizeSubmit, sitting]);

  // Real Split-Screen & Focus Guard while sitting
  useEffect(() => {
    if (!sitting) return;
    isSubmittingRef.current = false;

    const checkSplitScreen = () => {
      if (isSubmittingRef.current) return;
      const availW = window.screen?.availWidth || window.innerWidth;
      if (availW >= 900 && window.innerWidth / availW < 0.85) {
        setSplitScreenWarning(true);
        void sendSessionTelemetry(sitting.sessionId, sitting.ownerToken, {
          type: 'split_screen',
          outcome: 'BREACHED',
          detail: `Viewport ${window.innerWidth}px < 85% of ${availW}px screen`,
        });
      } else {
        setSplitScreenWarning(false);
      }
    };

    const onVisibility = () => {
      if (isSubmittingRef.current || !document.hidden) return;
      setFocusCurtainOpen(true);
      void sendSessionTelemetry(sitting.sessionId, sitting.ownerToken, {
        type: 'tab_switch',
        outcome: 'BREACHED',
        detail: 'Tab hidden during active sitting',
      });
    };

    const blurMs = sitting.attemptKind === 'collective' ? 300 : 2000;
    const onBlur = () => {
      if (isSubmittingRef.current || document.hidden) return;
      setFocusCurtainOpen(true);
      if (blurGraceRef.current !== null) window.clearTimeout(blurGraceRef.current);
      blurGraceRef.current = window.setTimeout(() => {
        if (!document.hasFocus() && !isSubmittingRef.current) {
          void sendSessionTelemetry(sitting.sessionId, sitting.ownerToken, {
            type: 'window_blur',
            outcome: 'BREACHED',
            detail: `Window unfocused > ${blurMs}ms`,
          });
        }
      }, blurMs);
    };

    const onFocus = () => {
      if (blurGraceRef.current !== null) {
        window.clearTimeout(blurGraceRef.current);
        blurGraceRef.current = null;
      }
      setFocusCurtainOpen(false);
    };

    checkSplitScreen();
    window.addEventListener('resize', checkSplitScreen);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('resize', checkSplitScreen);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      if (blurGraceRef.current !== null) window.clearTimeout(blurGraceRef.current);
    };
  }, [sitting]);

  const handleStartExam = async (item: StudentHallExamItem, isCollective: boolean) => {
    setHallError(null);
    const useFullscreen = isCollective ? true : practiceFullscreen;
    const windowMode: 'fullscreen' | 'windowed' = useFullscreen ? 'fullscreen' : 'windowed';
    try {
      if (useFullscreen && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen().catch(() => undefined);
      }
      const data = await startStudentSession(token, {
        paperId: item.id,
        studentName: user?.name || 'Guest Candidate',
        windowMode,
      });
      autoSubmittedRef.current = false;
      setAnswers({});
      setFlaggedIds({});
      setCurrentIndex(0);
      setRemainingSeconds(data.durationSeconds);
      setResult(null);
      setSitting(data);
      qStartAtRef.current = Date.now();
      sendAnalyticsEvents(token, [
        {
          eventName: 'session_started',
          sessionId: data.sessionId,
          examinationId: data.paper.id,
        },
      ]);
    } catch (err) {
      setHallError(err instanceof Error ? err.message : 'Unable to start exam');
    }
  };

  const handleClaimInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !inviteCode.trim()) return;
    setInviteStatus(null);
    try {
      const resp = await claimStudentInvite(token, inviteCode.trim());
      setInviteStatus(`Joined classroom ${resp.classroomId} (${resp.status})!`);
      setInviteCode('');
      void loadHall();
    } catch (err) {
      setInviteStatus(err instanceof Error ? err.message : 'Could not claim invite');
    }
  };

  const handleCheckUnlock = async () => {
    if (!result) return;
    setCheckingUnlock(true);
    try {
      const ownerToken = sitting?.ownerToken ?? '';
      // Use stored owner token if available
      const storedToken =
        window.sessionStorage.getItem(`mtihani_v2_owner_${result.sessionId}`) ||
        ownerToken;
      if (!storedToken) return;
      const refreshed = await fetchStudentSessionResult(result.sessionId, storedToken);
      setResult(refreshed.result);
      if (refreshed.result.schemeUnlocked) {
        setActiveResultTab('review');
      }
    } finally {
      setCheckingUnlock(false);
    }
  };

  useEffect(() => {
    if (sitting) {
      window.sessionStorage.setItem(
        `mtihani_v2_owner_${sitting.sessionId}`,
        sitting.ownerToken
      );
    }
  }, [sitting]);

  // 1. RESULT VIEW (EMBARGO-AWARE)
  if (result) {
    const isClean = result.integrity.status === 'CLEAN_RUN';
    const isWindowed = result.integrity.status === 'WINDOWED_RUN';
    return (
      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setResult(null);
              void loadHall();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#14181F]/25 bg-[#FFFDF8] px-3.5 py-2 text-sm font-semibold hover:bg-[#F7F4EC] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Student Hall
          </button>

          <div className="inline-flex rounded-xl border-2 border-[#14181F] bg-[#FFFDF8] p-1">
            <button
              type="button"
              onClick={() => setActiveResultTab('slip')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold cursor-pointer ${
                activeResultTab === 'slip'
                  ? 'bg-[#14181F] text-[#FFFDF8]'
                  : 'text-[#434B56]'
              }`}
            >
              <Award className="h-4 w-4" />
              Result Slip
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveResultTab('review');
                if (result.schemeUnlocked) {
                  sendAnalyticsEvents(token, [
                    {
                      eventName: 'marking_scheme_viewed',
                      sessionId: result.sessionId,
                      examinationId: result.paperId,
                    },
                  ]);
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold cursor-pointer ${
                activeResultTab === 'review'
                  ? 'bg-[#0B6E4F] text-[#FFFDF8]'
                  : 'text-[#434B56]'
              }`}
            >
              {result.schemeUnlocked ? (
                <FileCheck2 className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4 text-[#C58B1E]" />
              )}
              Marking Scheme {result.schemeUnlocked ? 'Review' : '(Embargoed)'}
            </button>
          </div>
        </div>

        {activeResultTab === 'slip' ? (
          <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[6px_6px_0px_#14181F] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#14181F]/15 pb-3">
              <div>
                <p className="font-code text-xs font-bold uppercase text-[#0B6E4F]">
                  MTIHANI v2 • OFFICIAL CANDIDATE RESULT SLIP
                </p>
                <h2 className="mt-1 font-editorial text-2xl font-bold text-[#14181F]">
                  {result.paperTitle}
                </h2>
                <p className="font-code text-xs text-[#525C6A]">
                  {result.studentName}{' '}
                  {result.admissionNumber ? `(${result.admissionNumber})` : ''}
                </p>
              </div>
              <span
                className={`rounded-md px-3 py-1 font-code text-xs font-bold ${
                  result.schemeUnlocked
                    ? 'bg-[#0B6E4F]/15 text-[#0B6E4F]'
                    : 'bg-[#C58B1E]/20 text-[#92620A]'
                }`}
              >
                {result.schemeUnlocked ? 'SCHEME UNLOCKED' : 'SCHEME EMBARGOED'}
              </span>
            </div>

            <div className="flex flex-col items-center justify-between gap-6 rounded-2xl border border-[#14181F]/15 bg-[#F7F4EC] p-6 sm:flex-row">
              <div className="flex items-center gap-5">
                <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[#0B6E4F] text-[#FFFDF8]">
                  <span className="font-code text-[10px] uppercase">Grade</span>
                  <span className="font-editorial text-4xl font-bold leading-none">
                    {result.grade}
                  </span>
                  <span className="font-code text-[10px]">
                    {result.gradePoints} PTS
                  </span>
                </div>
                <div>
                  <p className="font-code text-xs font-bold uppercase text-[#525C6A]">
                    Marks Scored
                  </p>
                  <p className="font-code text-3xl font-bold text-[#14181F]">
                    {result.score} / {result.maxScore}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#0B6E4F]">
                    {result.percentage}%
                  </p>
                  <p className="mt-0.5 font-code text-xs text-[#525C6A]">
                    Time taken: {formatDurationHuman(result.timeTakenSeconds)}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center gap-2">
                <div
                  className={`rounded-xl border-2 px-4 py-3 text-center ${
                    isClean
                      ? 'border-[#0B6E4F] bg-[#0B6E4F]/10 text-[#0B6E4F]'
                      : isWindowed
                        ? 'border-[#14181F]/40 bg-[#FFFDF8] text-[#14181F]'
                        : 'border-[#B45309] bg-[#B45309]/10 text-[#92620A]'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5 font-code text-xs font-bold uppercase">
                    {isClean ? (
                      <ShieldCheck className="h-4 w-4" />
                    ) : (
                      <ShieldAlert className="h-4 w-4" />
                    )}
                    {isClean
                      ? 'Verified Clean Run'
                      : isWindowed
                        ? 'Windowed Practice Run'
                        : 'Honor Flag'}
                  </div>
                  <p className="mt-1 font-code text-[11px]">
                    {result.integrity.preventedCount} blocked •{' '}
                    {result.integrity.breachCount} strike(s)
                  </p>
                </div>
                {(!isClean || result.integrity.events.length > 0) && (
                  <button
                    type="button"
                    onClick={() => setShowStrikeDetails((p) => !p)}
                    className="inline-flex items-center gap-1 font-code text-[11px] font-semibold text-[#92620A] underline cursor-pointer"
                  >
                    {showStrikeDetails
                      ? 'Hide strike explanation'
                      : 'Why was this flagged?'}
                    {showStrikeDetails ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {showStrikeDetails && (
              <div className="rounded-xl border border-[#B45309]/35 bg-[#B45309]/8 p-4 text-xs">
                <p className="font-code font-bold uppercase text-[#92620A]">
                  Recorded Honor Strikes &amp; Blocked Attempts
                </p>
                <ul className="mt-2 space-y-1 font-code text-[11px]">
                  {result.integrity.events.map((ev, i) => (
                    <li key={i}>
                      • [{ev.outcome}] {ev.type}
                      {ev.detail ? ` — ${ev.detail}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!result.schemeUnlocked && (
              <div className="flex flex-col justify-between gap-4 rounded-xl border-2 border-[#C58B1E] bg-[#C58B1E]/10 p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="flex items-center gap-1.5 font-code text-xs font-bold uppercase text-[#92620A]">
                    <Lock className="h-4 w-4" />
                    Marking Scheme Protected ({result.embargoReason})
                  </p>
                  <p className="mt-1 text-xs text-[#434B56]">
                    {result.schemeReleaseLabel}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={checkingUnlock}
                  onClick={() => void handleCheckUnlock()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#14181F] px-4 py-2 text-xs font-bold text-[#FFFDF8] hover:bg-[#0B6E4F] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {checkingUnlock ? 'Checking...' : 'Check If Released'}
                </button>
              </div>
            )}
          </div>
        ) : !result.schemeUnlocked ? (
          <div className="rounded-2xl border-2 border-[#C58B1E] bg-[#FFFDF8] p-8 text-center">
            <Lock className="mx-auto h-10 w-10 text-[#C58B1E]" />
            <h3 className="mt-3 font-editorial text-2xl font-bold text-[#14181F]">
              Marking Scheme Currently Embargoed
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[#434B56]">
              {result.schemeReleaseLabel}
            </p>
            <button
              type="button"
              onClick={() => void handleCheckUnlock()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0B6E4F] px-5 py-2.5 text-sm font-bold text-[#FFFDF8] cursor-pointer"
            >
              <Unlock className="h-4 w-4" />
              Refresh Scheme Status
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {result.questions.map((q) => (
              <article
                key={q.questionId}
                className="rounded-2xl border-2 border-[#14181F]/20 bg-[#FFFDF8] p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-code text-xs font-bold text-[#14181F]">
                    Q{q.number} • {q.topic}
                  </span>
                  <span className="inline-flex items-center gap-1 font-code text-xs font-bold">
                    {q.isCorrect ? (
                      <CheckCircle2 className="h-4 w-4 text-[#0B6E4F]" />
                    ) : (
                      <XCircle className="h-4 w-4 text-[#B91C1C]" />
                    )}
                    {q.awardedMarks}/{q.maxMarks}
                  </span>
                </div>
                <div className="mt-2 font-editorial text-lg font-medium text-[#14181F]">
                  <MathContent text={q.prompt} />
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#14181F]/15 bg-[#F7F4EC] p-3 text-xs">
                    <p className="font-code font-bold uppercase text-[#525C6A]">
                      Your Answer
                    </p>
                    <div className="mt-1 text-sm text-[#14181F]">
                      <MathContent text={q.userAnswerDisplay} />
                    </div>
                    {!q.isCorrect && q.wrongOptionRationale && (
                      <div className="mt-2 rounded-lg border border-[#B91C1C]/20 bg-[#B91C1C]/5 p-2 text-[#7F1D1D]">
                        <p className="font-code text-[10px] font-bold uppercase text-[#B91C1C]">
                          Why this option is wrong
                        </p>
                        <MathContent text={q.wrongOptionRationale} />
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl border border-[#0B6E4F]/30 bg-[#0B6E4F]/5 p-3 text-xs">
                    <p className="font-code font-bold uppercase text-[#0B6E4F]">
                      Correct Answer
                    </p>
                    <div className="mt-1 text-sm font-medium text-[#14181F]">
                      <MathContent text={q.correctAnswerDisplay || ''} />
                    </div>
                  </div>
                </div>
                {q.explanation && (
                  <div className="mt-3 text-xs text-[#434B56]">
                    <strong>Explanation:</strong>{' '}
                    <MathContent text={q.explanation} />
                  </div>
                )}
                <div className="mt-3 border-t border-[#14181F]/10 pt-2.5">
                  <button
                    type="button"
                    onClick={() => void handleOpenStudyTopic(q.topic)}
                    disabled={loadingTopic}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B6E4F]/40 bg-[#0B6E4F]/10 px-3 py-1.5 text-xs font-bold text-[#0B6E4F] hover:bg-[#0B6E4F]/20 cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Read Study Notes: {q.topic}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {(activeTopic || topicError) && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#14181F]/65 p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[6px_6px_0px_#14181F]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-code text-xs font-bold uppercase text-[#0B6E4F]">
                    In-App Study Library
                  </p>
                  <h3 className="mt-1 font-editorial text-2xl font-bold text-[#14181F]">
                    {activeTopic ? activeTopic.title : 'Study Topic Notes'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTopic(null);
                    setTopicError(null);
                  }}
                  className="rounded-lg p-1 hover:bg-[#F7F4EC] cursor-pointer"
                  aria-label="Close study notes"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {topicError && (
                <p className="mt-3 rounded-xl border border-[#B91C1C]/30 bg-[#B91C1C]/10 p-3 text-xs text-[#B91C1C]">
                  {topicError}
                </p>
              )}
              {activeTopic && (
                <div className="mt-4 space-y-4 text-sm text-[#14181F]">
                  <div className="rounded-xl border border-[#14181F]/15 bg-[#F7F4EC] p-3">
                    <MathContent text={activeTopic.summary} />
                  </div>
                  <div>
                    <p className="font-code text-xs font-bold uppercase text-[#0B6E4F]">
                      Key Revision Points
                    </p>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-[#434B56]">
                      {activeTopic.keyPoints.map((kp, i) => (
                        <li key={i}>
                          <MathContent text={kp} />
                        </li>
                      ))}
                    </ul>
                  </div>
                  {activeTopic.examTraps.length > 0 && (
                    <div className="rounded-xl border border-[#C58B1E]/40 bg-[#C58B1E]/10 p-3">
                      <p className="font-code text-xs font-bold uppercase text-[#92620A]">
                        Common KNEC Exam Traps
                      </p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-[#7C2D12]">
                        {activeTopic.examTraps.map((tr, i) => (
                          <li key={i}>
                            <MathContent text={tr} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    );
  }

  // 2. ACTIVE EXAM SITTING VIEW
  if (sitting) {
    const activeQ = sitting.questions[currentIndex];
    const unansweredIndices = sitting.questions
      .map((q, idx) => ((answers[q.id] || '').trim().length === 0 ? idx : -1))
      .filter((i) => i >= 0);
    const answeredCount = sitting.questions.length - unansweredIndices.length;
    const answeredRatio = answeredCount / Math.max(1, sitting.questions.length);

    const switchQuestion = (nextIdx: number) => {
      const dwellMs = Date.now() - qStartAtRef.current;
      sendAnalyticsEvents(token, [
        {
          eventName: 'question_viewed',
          sessionId: sitting.sessionId,
          examinationId: sitting.paper.id,
          props: { questionNumber: activeQ.number, dwellMs },
        },
      ]);
      qStartAtRef.current = Date.now();
      setCurrentIndex(nextIdx);
    };

    const pickOption = (optId: string) => {
      const prev = answers[activeQ.id];
      if (prev && prev !== optId) {
        sendAnalyticsEvents(token, [
          {
            eventName: 'option_changed',
            sessionId: sitting.sessionId,
            examinationId: sitting.paper.id,
            props: {
              questionNumber: activeQ.number,
              fromOptionId: prev,
              toOptionId: optId,
            },
          },
        ]);
      }
      setAnswers((cur) => ({ ...cur, [activeQ.id]: optId }));
    };

    return (
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-4">
          <div>
            <span className="rounded bg-[#14181F] px-2 py-0.5 font-code text-xs font-bold text-[#FFFDF8]">
              {sitting.paper.code} • {sitting.attemptKind.toUpperCase()}
            </span>
            <h2 className="mt-1 font-editorial text-xl font-bold text-[#14181F]">
              {sitting.paper.title}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#14181F]/20 bg-[#F7F4EC] px-3 py-1.5 font-code text-sm font-bold">
              <Clock className="h-4 w-4 text-[#0B6E4F]" />
              {formatClock(remainingSeconds)}
            </span>
            <button
              type="button"
              onClick={() => {
                setSubmitError(null);
                setConfirmIncomplete(false);
                setShowConfirm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B6E4F] px-4 py-2 text-sm font-bold text-[#FFFDF8] hover:bg-[#08583E] cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Submit
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
          <main className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[4px_4px_0px_#14181F]">
            <div className="mb-4 flex items-center justify-between border-b border-[#14181F]/12 pb-3">
              <span className="font-code text-xs font-bold uppercase text-[#0B6E4F]">
                Question {currentIndex + 1} of {sitting.questions.length} •{' '}
                {activeQ.topic}
              </span>
              <button
                type="button"
                onClick={() =>
                  setFlaggedIds((p) => ({
                    ...p,
                    [activeQ.id]: !p[activeQ.id],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#14181F]/20 px-2.5 py-1 text-xs font-semibold cursor-pointer"
              >
                <Flag className="h-3.5 w-3.5 text-[#C58B1E]" />
                {flaggedIds[activeQ.id] ? 'Flagged' : 'Flag'}
              </button>
            </div>

            <div className="select-none font-editorial text-xl font-medium text-[#14181F]">
              <MathContent text={activeQ.prompt} />
            </div>

            <div className="mt-5 space-y-2.5">
              {activeQ.options.map((opt, idx) => {
                const chosen = answers[activeQ.id] === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => pickOption(opt.id)}
                    className={`flex w-full items-center gap-3 rounded-xl border-2 p-3.5 text-left transition cursor-pointer ${
                      chosen
                        ? 'border-[#0B6E4F] bg-[#0B6E4F]/10'
                        : 'border-[#14181F]/15 bg-[#FFFDF8] hover:border-[#14181F]'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-code text-xs font-bold ${
                        chosen
                          ? 'bg-[#0B6E4F] text-[#FFFDF8]'
                          : 'border border-[#14181F]/20 bg-[#F7F4EC]'
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="text-base font-medium text-[#14181F]">
                      <MathContent text={opt.text} />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-[#14181F]/12 pt-4">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => switchQuestion(Math.max(0, currentIndex - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-[#14181F]/25 px-4 py-2 text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              {currentIndex < sitting.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    switchQuestion(
                      Math.min(sitting.questions.length - 1, currentIndex + 1)
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-[#14181F] px-4 py-2 text-sm font-semibold text-[#FFFDF8] cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirm(true)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0B6E4F] px-4 py-2 text-sm font-bold text-[#FFFDF8] cursor-pointer"
                >
                  Finish &amp; Mark
                </button>
              )}
            </div>
          </main>

          {/* Layered Answer Sheet Sidebar */}
          <aside className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-4 h-fit">
            <p className="font-code text-xs font-bold uppercase text-[#14181F]">
              Answer Sheet ({answeredCount}/{sitting.questions.length})
            </p>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {sitting.questions.map((q, idx) => {
                const isCurr = idx === currentIndex;
                const isAns = (answers[q.id] || '').trim().length > 0;
                const isFlg = Boolean(flaggedIds[q.id]);
                const fill = isAns
                  ? 'border-[#0B6E4F] bg-[#0B6E4F]/15 text-[#0B6E4F] font-bold'
                  : 'border-dashed border-[#14181F]/35 bg-[#FFFDF8] text-[#525C6A]';
                const ring = isCurr
                  ? 'ring-2 ring-[#14181F] ring-offset-2 ring-offset-[#FFFDF8] border-solid border-[#14181F]'
                  : '';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => switchQuestion(idx)}
                    className={`relative flex h-10 items-center justify-center rounded-lg border font-code text-xs cursor-pointer ${fill} ${ring}`}
                  >
                    {idx + 1}
                    {isAns && (
                      <span className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full bg-[#0B6E4F]" />
                    )}
                    {isFlg && (
                      <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[#C58B1E]" />
                    )}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>

        {/* Split-Screen Guard Overlay */}
        {splitScreenWarning && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14181F]/85 p-4 backdrop-blur-md">
            <div className="max-w-md rounded-2xl border-2 border-[#B91C1C] bg-[#FFFDF8] p-6 text-center">
              <Maximize2 className="mx-auto h-10 w-10 text-[#B91C1C]" />
              <h3 className="mt-3 font-editorial text-2xl font-bold text-[#14181F]">
                Split-Screen Window Detected
              </h3>
              <p className="mt-2 text-xs text-[#434B56]">
                Expand this browser window to at least 85% of your screen width
                to continue your sitting (recorded as a split-screen check).
              </p>
            </div>
          </div>
        )}

        {/* Focus Shield Overlay */}
        {focusCurtainOpen && !splitScreenWarning && !showConfirm && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#14181F]/80 p-4 backdrop-blur-md">
            <div className="max-w-md rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 text-center">
              <EyeOff className="mx-auto h-10 w-10 text-[#14181F]" />
              <h3 className="mt-3 font-editorial text-2xl font-bold">
                Exam Screen Shielded
              </h3>
              <button
                type="button"
                onClick={() => setFocusCurtainOpen(false)}
                className="mt-4 rounded-xl bg-[#0B6E4F] px-5 py-2 text-sm font-bold text-[#FFFDF8] cursor-pointer"
              >
                Resume Exam
              </button>
            </div>
          </div>
        )}

        {/* Submit Confirmation Modal */}
        {showConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14181F]/65 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[6px_6px_0px_#14181F]">
              <h3 className="font-editorial text-2xl font-bold text-[#14181F]">
                Submit examination paper?
              </h3>
              <p className="mt-2 text-sm text-[#434B56]">
                Answered <strong>{answeredCount}</strong> of{' '}
                <strong>{sitting.questions.length}</strong> with{' '}
                <strong className="font-code">{formatClock(remainingSeconds)}</strong>{' '}
                left.
              </p>
              {unansweredIndices.length > 0 && remainingSeconds > 0 && (
                <div className="mt-3 rounded-xl border border-[#C58B1E]/40 bg-[#C58B1E]/10 p-3 text-xs">
                  {answeredRatio < 0.5 ? (
                    <p className="font-semibold text-[#B91C1C]">
                      Early submit locked until at least 50% (
                      {Math.ceil(sitting.questions.length * 0.5)}/
                      {sitting.questions.length}) are answered.
                    </p>
                  ) : (
                    <label className="flex cursor-pointer items-start gap-2 font-medium text-[#14181F]">
                      <input
                        type="checkbox"
                        checked={confirmIncomplete}
                        onChange={(e) => setConfirmIncomplete(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#0B6E4F]"
                      />
                      <span>
                        Confirm early submit ({unansweredIndices.length} blank
                        question(s) will score 0).
                      </span>
                    </label>
                  )}
                </div>
              )}
              {submitError && (
                <p className="mt-2 text-xs font-semibold text-[#B91C1C]">
                  {submitError}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowConfirm(false);
                    setSubmitError(null);
                  }}
                  className="rounded-xl border border-[#14181F]/25 px-4 py-2 text-sm font-semibold cursor-pointer"
                >
                  Keep Working
                </button>
                {(unansweredIndices.length === 0 ||
                  remainingSeconds === 0 ||
                  answeredRatio >= 0.5) && (
                  <button
                    type="button"
                    disabled={
                      submitting ||
                      submitCooldown > 0 ||
                      (unansweredIndices.length > 0 &&
                        remainingSeconds > 0 &&
                        !confirmIncomplete)
                    }
                    onClick={() =>
                      void handleFinalizeSubmit(unansweredIndices.length > 0)
                    }
                    className="rounded-xl bg-[#0B6E4F] px-5 py-2 text-sm font-bold text-[#FFFDF8] disabled:opacity-45 cursor-pointer"
                  >
                    {submitting
                      ? 'Marking...'
                      : submitCooldown > 0
                        ? `Retry in ${submitCooldown}s`
                        : 'Submit & Get Marks'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  // 3. STUDENT HALL (CLAIM INVITES + ENROLLED EXAMS + PUBLIC PRACTICE)
  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[4px_4px_0px_#14181F] lg:flex-row lg:items-center">
        <div>
          <span className="rounded-md bg-[#0B6E4F] px-2.5 py-1 font-code text-xs font-bold uppercase text-[#FFFDF8]">
            Separated Student View
          </span>
          <h1 className="mt-2 font-editorial text-3xl font-bold text-[#14181F]">
            {user?.role === 'STUDENT'
              ? `Welcome, ${user.name} (${user.admissionNumber})`
              : 'Public Nostalgia Hall (Guest Preview)'}
          </h1>
          <p className="mt-1 text-sm text-[#434B56]">
            Enrolled collective classroom tests enforce mandatory fullscreen,
            single-attempt lock, and server-side Marking Scheme embargoes.
          </p>
        </div>

        <form onSubmit={handleClaimInvite} className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B6E4F]" />
            <input
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Bound Invite (e.g. INV-2043-9F3K)"
              className="w-60 rounded-xl border border-[#14181F]/25 bg-[#F7F4EC] py-2 pl-9 pr-3 font-code text-xs uppercase focus:border-[#0B6E4F] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!token || user?.role !== 'STUDENT'}
            className="rounded-xl bg-[#14181F] px-4 py-2 text-xs font-bold text-[#FFFDF8] disabled:opacity-45 cursor-pointer"
          >
            Claim Class Invite
          </button>
        </form>
      </div>

      {inviteStatus && (
        <div className="rounded-xl border border-[#0B6E4F]/40 bg-[#0B6E4F]/10 px-4 py-2.5 text-xs font-bold text-[#0B6E4F]">
          {inviteStatus}
        </div>
      )}

      {hallError && (
        <div className="flex items-center gap-2 rounded-xl border border-[#B91C1C]/40 bg-[#B91C1C]/10 px-4 py-3 text-xs font-semibold text-[#B91C1C]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {hallError}
        </div>
      )}

      {/* Enrolled Classroom Exams */}
      <div className="space-y-3">
        <h2 className="font-editorial text-2xl font-bold text-[#14181F]">
          Your Enrolled Classroom Examinations ({classroomExams.length})
        </h2>
        {loadingHall ? (
          <div className="h-32 animate-pulse rounded-2xl bg-[#FFFDF8]" />
        ) : classroomExams.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#14181F]/25 bg-[#FFFDF8] p-6 text-sm text-[#525C6A]">
            {user?.role === 'STUDENT'
              ? 'No active classroom exams found. Claim a teacher-issued Bound Invite above to unlock your class papers.'
              : 'Switch the top role bar to Student (Amina • ADM-2041) to view enrolled 8:00 a.m. classroom exams.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {classroomExams.map((ex) => (
              <div
                key={ex.id}
                className="flex flex-col justify-between rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#14181F] px-2 py-0.5 font-code text-xs font-bold text-[#FFFDF8]">
                      {ex.code}
                    </span>
                    <span className="rounded bg-[#C58B1E]/20 px-2 py-0.5 font-code text-[11px] font-bold text-[#92620A]">
                      {ex.embargoed ? 'EMBARGOED COLLECTIVE WINDOW' : 'SCHEME RELEASED'}
                    </span>
                  </div>
                  <h3 className="mt-2 font-editorial text-xl font-bold text-[#14181F]">
                    {ex.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#434B56]">
                    Class: <strong>{ex.classroomName}</strong> • {ex.questionCount} Qs •{' '}
                    {ex.durationMinutes} min
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(ex.alreadySatSessionId)}
                  onClick={() => void handleStartExam(ex, true)}
                  className="mt-4 w-full rounded-xl bg-[#0B6E4F] px-4 py-2.5 text-sm font-bold text-[#FFFDF8] disabled:opacity-45 cursor-pointer"
                >
                  {ex.alreadySatSessionId
                    ? 'Already Sat (1-Attempt Lock)'
                    : 'Start Collective Exam (Mandatory Fullscreen)'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Public Practice / Nostalgia */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-editorial text-2xl font-bold text-[#14181F]">
            Public Nostalgia Practice ({publicExams.length})
          </h2>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#434B56]">
            <input
              type="checkbox"
              checked={practiceFullscreen}
              onChange={(e) => setPracticeFullscreen(e.target.checked)}
              className="accent-[#0B6E4F]"
            />
            Fullscreen for Verified Clean Run (unchecked logs Windowed Practice Run)
          </label>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {publicExams.map((ex) => (
            <div
              key={ex.id}
              className="flex flex-col justify-between rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5"
            >
              <div>
                <span className="rounded bg-[#0B6E4F] px-2 py-0.5 font-code text-xs font-bold text-[#FFFDF8]">
                  {ex.code} • Effort-Gated
                </span>
                <h3 className="mt-2 font-editorial text-xl font-bold text-[#14181F]">
                  {ex.title}
                </h3>
                <p className="mt-1 text-xs text-[#434B56]">{ex.description}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleStartExam(ex, false)}
                className="mt-4 w-full rounded-xl bg-[#14181F] px-4 py-2.5 text-sm font-bold text-[#FFFDF8] hover:bg-[#0B6E4F] cursor-pointer"
              >
                Sit Public Practice ({ex.questionCount} Qs • {ex.durationMinutes} min)
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
