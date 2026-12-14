import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  FileText,
  ListChecks,
  Search,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MathContent } from '../core-engine/index.ts';
import {
  fetchTeacherScripts,
  fetchTeacherStudentScript,
  type TeacherScriptsReport,
  type TeacherStudentScript,
} from '../../src/lib/api.ts';

type StudentFilter = 'all' | 'failed' | 'flagged' | 'blanks';
type Bucket = 'missed' | 'blank' | 'correct' | 'all';

interface ScriptInspectorProps {
  token: string;
  examId: string;
}

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-bold transition cursor-pointer ${
        active
          ? 'border-[#14181F] bg-[#14181F] text-[#FFFDF8]'
          : 'border-[#14181F]/20 bg-[#FFFDF8] text-[#434B56] hover:border-[#14181F]/50'
      }`}
    >
      {children}
    </button>
  );
}

function statusChip(status: string) {
  if (status === 'CLEAN_RUN')
    return 'bg-[#0B6E4F]/10 text-[#0B6E4F] border-[#0B6E4F]/30';
  if (status === 'WINDOWED_RUN')
    return 'bg-[#C58B1E]/10 text-[#92620A] border-[#C58B1E]/40';
  return 'bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C]/30';
}

function bucketMatches(
  r: { isCorrect: boolean; isBlank: boolean },
  bucket: Bucket
) {
  if (bucket === 'missed') return !r.isCorrect && !r.isBlank;
  if (bucket === 'blank') return r.isBlank;
  if (bucket === 'correct') return r.isCorrect;
  return true;
}

export function ScriptInspector({ token, examId }: ScriptInspectorProps) {
  const [report, setReport] = useState<TeacherScriptsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<'students' | 'questions'>('students');
  const [studentFilter, setStudentFilter] = useState<StudentFilter>('all');
  const [search, setSearch] = useState('');

  const [questionSort, setQuestionSort] = useState<'order' | 'most_failed'>('order');
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [bucket, setBucket] = useState<Bucket>('missed');
  const [expandedCluster, setExpandedCluster] = useState<string | null>(null);
  const [blanksExpanded, setBlanksExpanded] = useState(false);

  const [script, setScript] = useState<TeacherStudentScript | null>(null);
  const [roster, setRoster] = useState<Array<{ sessionId: string; studentName: string }>>([]);
  const [scriptBucket, setScriptBucket] = useState<Bucket>('all');
  const [scriptError, setScriptError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTeacherScripts(token, examId);
      setReport(data);
      setSelectedQuestionId((cur) => cur ?? data.questions[0]?.questionId ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student scripts');
    } finally {
      setLoading(false);
    }
  }, [token, examId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openScript = useCallback(
    async (sessionId: string) => {
      setScriptError(null);
      try {
        const data = await fetchTeacherStudentScript(token, examId, sessionId);
        setScript(data.script);
        setRoster(data.roster);
        setScriptBucket('all');
      } catch (err) {
        setScriptError(err instanceof Error ? err.message : 'Failed to open script');
      }
    },
    [token, examId]
  );

  const filteredStudents = useMemo(() => {
    if (!report) return [];
    const q = search.trim().toLowerCase();
    return report.students.filter((s) => {
      if (studentFilter === 'failed' && s.percentage >= 50) return false;
      if (studentFilter === 'flagged' && s.integrityStatus !== 'FLAGGED') return false;
      if (studentFilter === 'blanks' && s.answeredCount >= s.totalQuestions) return false;
      if (q && !`${s.studentName} ${s.admissionNumber ?? ''}`.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [report, studentFilter, search]);

  const sortedQuestions = useMemo(() => {
    const qs = report?.questions ?? [];
    return questionSort === 'most_failed'
      ? [...qs].sort((a, b) => b.failRatePct - a.failRatePct)
      : [...qs].sort((a, b) => a.number - b.number);
  }, [report, questionSort]);

  const activeQuestion =
    sortedQuestions.find((q) => q.questionId === selectedQuestionId) ?? sortedQuestions[0] ?? null;

  const bucketResponses = useMemo(() => {
    if (!activeQuestion) return [];
    const q = search.trim().toLowerCase();
    return activeQuestion.responses.filter(
      (r) =>
        bucketMatches(r, bucket) &&
        (!q || `${r.studentName} ${r.admissionNumber ?? ''}`.toLowerCase().includes(q))
    );
  }, [activeQuestion, bucket, search]);

  const selectQuestion = (questionId: string) => {
    setSelectedQuestionId(questionId);
    setExpandedCluster(null);
    setBlanksExpanded(false);
    const q = report?.questions.find((x) => x.questionId === questionId);
    if (q) setBucket(q.wrongCount + q.partialCount > 0 ? 'missed' : 'all');
  };

  const rosterIndex = script ? roster.findIndex((r) => r.sessionId === script.sessionId) : -1;

  if (loading) {
    return <div className="h-40 animate-pulse rounded-2xl bg-[#FFFDF8]" />;
  }
  if (error || !report) {
    return (
      <div className="rounded-2xl border-2 border-[#B91C1C] bg-[#FFFDF8] p-5 text-sm text-[#B91C1C]">
        {error ?? 'No report available'}
      </div>
    );
  }

  const counts = {
    failed: report.students.filter((s) => s.percentage < 50).length,
    flagged: report.students.filter((s) => s.integrityStatus === 'FLAGGED').length,
    blanks: report.students.filter((s) => s.answeredCount < s.totalQuestions).length,
  };

  return (
    <div className="space-y-5">
      {/* Header + mode switch */}
      <div className="flex flex-col gap-3 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5 shadow-[4px_4px_0px_#14181F] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-code text-xs font-bold uppercase text-[#0B6E4F]">
            Marked Scripts • {report.code}
          </p>
          <h2 className="mt-1 font-editorial text-2xl font-bold text-[#14181F]">
            {report.title}
          </h2>
          <p className="mt-1 text-xs text-[#525C6A]">
            {report.students.length} submitted scripts • {report.questions.length} questions •
            Teachers always see the full marking scheme.
          </p>
        </div>
        <div className="flex gap-1 rounded-xl border border-[#14181F]/20 bg-[#F7F4EC] p-1">
          <button
            type="button"
            onClick={() => setMode('students')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer ${
              mode === 'students' ? 'bg-[#14181F] text-[#FFFDF8]' : 'text-[#434B56]'
            }`}
          >
            <Users className="h-4 w-4" /> By Student ({report.students.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('questions')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer ${
              mode === 'questions' ? 'bg-[#14181F] text-[#FFFDF8]' : 'text-[#434B56]'
            }`}
          >
            <ListChecks className="h-4 w-4" /> By Question Across Students (
            {report.questions.length})
          </button>
        </div>
      </div>

      {/* Search shared by both modes */}
      <label className="flex items-center gap-2 rounded-xl border border-[#14181F]/20 bg-[#FFFDF8] px-3 py-2">
        <Search className="h-4 w-4 text-[#525C6A]" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search student name or admission number"
          className="w-full bg-transparent text-sm outline-none"
        />
      </label>

      {scriptError && (
        <p className="rounded-lg border border-[#B91C1C]/40 bg-[#B91C1C]/5 px-3 py-2 text-xs text-[#B91C1C]">
          {scriptError}
        </p>
      )}

      {report.students.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#14181F]/30 bg-[#FFFDF8] p-6 text-center text-sm text-[#525C6A]">
          No submitted scripts yet. They appear here as soon as students submit.
        </div>
      )}

      {/* BY STUDENT */}
      {mode === 'students' && report.students.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Pill active={studentFilter === 'all'} onClick={() => setStudentFilter('all')}>
              All ({report.students.length})
            </Pill>
            <Pill active={studentFilter === 'failed'} onClick={() => setStudentFilter('failed')}>
              Below 50% ({counts.failed})
            </Pill>
            <Pill active={studentFilter === 'flagged'} onClick={() => setStudentFilter('flagged')}>
              Flagged ({counts.flagged})
            </Pill>
            <Pill active={studentFilter === 'blanks'} onClick={() => setStudentFilter('blanks')}>
              Has Blanks ({counts.blanks})
            </Pill>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-[#14181F]/20 bg-[#FFFDF8]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F4EC] font-code text-[10px] uppercase text-[#525C6A]">
                <tr>
                  <th className="px-4 py-2.5">Student</th>
                  <th className="px-4 py-2.5">Score</th>
                  <th className="px-4 py-2.5">Answered</th>
                  <th className="px-4 py-2.5">Integrity</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((s) => (
                  <tr key={s.sessionId} className="border-t border-[#14181F]/10">
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-[#14181F]">{s.studentName}</p>
                      <p className="font-code text-[11px] text-[#525C6A]">
                        {s.admissionNumber ?? '—'}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 font-code">
                      {s.score}/{s.maxScore}{' '}
                      <span className={s.percentage < 50 ? 'text-[#B91C1C]' : 'text-[#0B6E4F]'}>
                        ({s.percentage}% • {s.grade})
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-code text-xs">
                      {s.answeredCount}/{s.totalQuestions}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-code text-[10px] font-bold ${statusChip(s.integrityStatus)}`}
                      >
                        {s.integrityStatus}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void openScript(s.sessionId)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#14181F] px-3 py-1.5 text-xs font-bold hover:bg-[#14181F] hover:text-[#FFFDF8] cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" /> Inspect
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-xs text-[#525C6A]">
                      No students match this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BY QUESTION ACROSS STUDENTS */}
      {mode === 'questions' && report.students.length > 0 && activeQuestion && (
        <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
          {/* Question rail */}
          <div className="space-y-2">
            <div className="flex gap-1">
              <Pill active={questionSort === 'order'} onClick={() => setQuestionSort('order')}>
                Paper order
              </Pill>
              <Pill
                active={questionSort === 'most_failed'}
                onClick={() => setQuestionSort('most_failed')}
              >
                Most failed
              </Pill>
            </div>
            <div className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
              {sortedQuestions.map((q) => {
                const active = q.questionId === activeQuestion.questionId;
                return (
                  <button
                    key={q.questionId}
                    type="button"
                    onClick={() => selectQuestion(q.questionId)}
                    className={`min-w-[150px] rounded-xl border px-3 py-2 text-left cursor-pointer ${
                      active
                        ? 'border-[#14181F] bg-[#14181F] text-[#FFFDF8]'
                        : 'border-[#14181F]/20 bg-[#FFFDF8] text-[#14181F]'
                    }`}
                  >
                    <p className="font-code text-xs font-bold">Q{q.number}</p>
                    <p className="truncate text-[11px] opacity-80">{q.topic}</p>
                    <p
                      className={`font-code text-[11px] font-bold ${
                        active ? '' : q.failRatePct >= 50 ? 'text-[#B91C1C]' : 'text-[#0B6E4F]'
                      }`}
                    >
                      {q.failRatePct}% missed
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pinned question + scheme, shown once */}
          <div className="space-y-4">
            <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-code text-xs font-bold uppercase text-[#525C6A]">
                  Q{activeQuestion.number} • {activeQuestion.topic} • {activeQuestion.maxMarks}{' '}
                  mark{activeQuestion.maxMarks === 1 ? '' : 's'}
                </p>
                <div className="flex gap-2 font-code text-[11px] font-bold">
                  <span className="text-[#0B6E4F]">Correct {activeQuestion.correctCount}</span>
                  <span className="text-[#B91C1C]">
                    Missed {activeQuestion.wrongCount + activeQuestion.partialCount}
                  </span>
                  <span className="text-[#525C6A]">Blank {activeQuestion.blankCount}</span>
                </div>
              </div>
              <div className="mt-2 text-base text-[#14181F]">
                <MathContent text={activeQuestion.prompt} />
              </div>
              <div className="mt-3 rounded-xl border border-[#0B6E4F]/30 bg-[#0B6E4F]/5 p-3 text-sm">
                <p className="font-code text-[10px] font-bold uppercase text-[#0B6E4F]">
                  Marking scheme
                </p>
                <div className="mt-1 font-semibold text-[#0B6E4F]">
                  <MathContent text={activeQuestion.correctAnswerDisplay || '—'} />
                </div>
                {activeQuestion.explanation && (
                  <div className="mt-1 text-[#434B56]">
                    <MathContent text={activeQuestion.explanation} />
                  </div>
                )}
              </div>
            </div>

            {/* MCQ option clusters */}
            {activeQuestion.type === 'mcq' && activeQuestion.optionClusters.length > 0 && (
              <div className="rounded-2xl border border-[#14181F]/20 bg-[#FFFDF8] p-4">
                <p className="mb-2 font-code text-[10px] font-bold uppercase text-[#525C6A]">
                  How the class answered (tap an option to see who chose it)
                </p>
                <div className="space-y-2">
                  {activeQuestion.optionClusters.map((c) => {
                    const pct =
                      activeQuestion.attempts === 0
                        ? 0
                        : Math.round((c.count / activeQuestion.attempts) * 100);
                    const open = expandedCluster === c.optionId;
                    const who = activeQuestion.responses.filter(
                      (r) => r.chosenOptionId === c.optionId
                    );
                    return (
                      <div key={c.optionId}>
                        <button
                          type="button"
                          onClick={() => setExpandedCluster(open ? null : c.optionId)}
                          className="w-full text-left cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-sm">
                            <span className={c.isCorrect ? 'font-bold text-[#0B6E4F]' : ''}>
                              <MathContent text={c.label} /> {c.isCorrect && '✓'}
                            </span>
                            <span className="font-code text-xs">
                              {c.count} ({pct}%)
                            </span>
                          </div>
                          <div className="mt-1 h-2 rounded-full bg-[#F7F4EC]">
                            <div
                              className={`h-2 rounded-full ${c.isCorrect ? 'bg-[#0B6E4F]' : 'bg-[#B91C1C]'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                        {open && (
                          <div className="mt-2 rounded-lg bg-[#F7F4EC] p-2 text-xs">
                            {!c.isCorrect && c.rationale && (
                              <p className="mb-1 text-[#92620A]">
                                Likely misconception: <MathContent text={c.rationale} />
                              </p>
                            )}
                            <div className="flex flex-wrap gap-1">
                              {who.length === 0 && <span>No one chose this.</span>}
                              {who.map((r) => (
                                <button
                                  key={r.sessionId}
                                  type="button"
                                  onClick={() => void openScript(r.sessionId)}
                                  className="rounded-full border border-[#14181F]/20 bg-[#FFFDF8] px-2 py-0.5 hover:border-[#14181F] cursor-pointer"
                                >
                                  {r.studentName}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bucketed responses */}
            <div className="flex flex-wrap gap-2">
              <Pill active={bucket === 'missed'} onClick={() => setBucket('missed')}>
                Missed &amp; Partial ({activeQuestion.wrongCount + activeQuestion.partialCount})
              </Pill>
              <Pill active={bucket === 'blank'} onClick={() => setBucket('blank')}>
                Blank ({activeQuestion.blankCount})
              </Pill>
              <Pill active={bucket === 'correct'} onClick={() => setBucket('correct')}>
                Full Marks ({activeQuestion.correctCount})
              </Pill>
              <Pill active={bucket === 'all'} onClick={() => setBucket('all')}>
                All ({activeQuestion.attempts})
              </Pill>
            </div>

            {(() => {
              const answered = bucketResponses.filter((r) => !r.isBlank);
              const blanks = bucketResponses.filter((r) => r.isBlank);
              if (bucketResponses.length === 0) {
                return (
                  <p className="rounded-xl border border-dashed border-[#14181F]/30 p-4 text-center text-xs text-[#525C6A]">
                    No responses in this bucket.
                  </p>
                );
              }
              return (
                <div className="space-y-2">
                  {answered.map((r) => (
                    <div
                      key={r.sessionId}
                      className="rounded-xl border border-[#14181F]/15 bg-[#FFFDF8] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void openScript(r.sessionId)}
                          className="text-sm font-semibold text-[#14181F] underline-offset-2 hover:underline cursor-pointer"
                        >
                          {r.studentName}
                          <span className="ml-1 font-code text-[11px] text-[#525C6A]">
                            {r.admissionNumber ?? ''}
                          </span>
                        </button>
                        <span
                          className={`font-code text-xs font-bold ${
                            r.isCorrect ? 'text-[#0B6E4F]' : r.isPartial ? 'text-[#92620A]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {r.awardedMarks}/{r.maxMarks}
                        </span>
                      </div>
                      <div className="mt-1 text-sm text-[#434B56]">
                        <MathContent text={r.userAnswerDisplay} />
                      </div>
                      {r.wrongOptionRationale && (
                        <p className="mt-1 text-xs text-[#92620A]">
                          Why it's wrong: <MathContent text={r.wrongOptionRationale} />
                        </p>
                      )}
                    </div>
                  ))}
                  {blanks.length > 0 && (
                    <div className="rounded-xl border border-dashed border-[#14181F]/30 bg-[#F7F4EC] p-3">
                      <button
                        type="button"
                        onClick={() => setBlanksExpanded((v) => !v)}
                        className="flex w-full items-center justify-between text-xs font-bold text-[#434B56] cursor-pointer"
                      >
                        <span>{blanks.length} left this question blank</span>
                        {blanksExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                      {blanksExpanded && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {blanks.map((r) => (
                            <button
                              key={r.sessionId}
                              type="button"
                              onClick={() => void openScript(r.sessionId)}
                              className="rounded-full border border-[#14181F]/20 bg-[#FFFDF8] px-2 py-0.5 text-xs hover:border-[#14181F] cursor-pointer"
                            >
                              {r.studentName}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* STUDENT SCRIPT MODAL */}
      {script && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#14181F]/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="my-6 w-full max-w-3xl rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5 shadow-[6px_6px_0px_#14181F]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-code text-xs font-bold uppercase text-[#0B6E4F]">
                  <FileText className="mr-1 inline h-3.5 w-3.5" />
                  Student marked script
                </p>
                <h3 className="mt-1 font-editorial text-2xl font-bold text-[#14181F]">
                  {script.studentName}
                  {script.admissionNumber ? ` (${script.admissionNumber})` : ''}
                </h3>
                <p className="mt-1 font-code text-xs text-[#525C6A]">
                  Score: {script.score}/{script.maxScore} ({script.percentage}% • Grade{' '}
                  {script.grade})
                </p>
                <p className="font-code text-xs text-[#525C6A]">
                  Answered {script.answeredCount}/{script.totalQuestions} •{' '}
                  {Math.floor(script.timeTakenSeconds / 60)}m {script.timeTakenSeconds % 60}s
                </p>
              </div>
              <button
                type="button"
                aria-label="Close script"
                onClick={() => setScript(null)}
                className="rounded-lg p-1.5 hover:bg-[#F7F4EC] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Prev / Next student switcher */}
            <div className="mt-3 flex items-center justify-between rounded-xl border border-[#14181F]/15 bg-[#F7F4EC] px-3 py-2 text-xs">
              <button
                type="button"
                disabled={rosterIndex <= 0}
                onClick={() => void openScript(roster[rosterIndex - 1].sessionId)}
                className="inline-flex items-center gap-1 font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="h-4 w-4" /> Previous student
              </button>
              <span className="font-code">
                {rosterIndex + 1} of {roster.length}
              </span>
              <button
                type="button"
                disabled={rosterIndex < 0 || rosterIndex >= roster.length - 1}
                onClick={() => void openScript(roster[rosterIndex + 1].sessionId)}
                className="inline-flex items-center gap-1 font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                Next student <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Integrity summary */}
            <div className="mt-3 rounded-xl border border-[#14181F]/15 p-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldAlert className="h-4 w-4" />
                <span
                  className={`rounded-md border px-2 py-0.5 font-code text-[10px] font-bold ${statusChip(script.integrityStatus)}`}
                >
                  {script.integrityStatus}
                </span>
                <span>Blocked attempts: {script.preventedCount}</span>
                <span>Breaches: {script.breachCount}</span>
              </div>
              {script.integrityEvents.length > 0 && (
                <ul className="mt-2 space-y-0.5 font-code text-[11px] text-[#434B56]">
                  {script.integrityEvents.map((ev, i) => (
                    <li key={`${ev.timestamp}-${i}`}>
                      <AlertTriangle className="mr-1 inline h-3 w-3" />
                      {new Date(ev.timestamp).toLocaleTimeString('en-KE')} • {ev.type} •{' '}
                      {ev.outcome}
                      {ev.detail ? ` • ${ev.detail}` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Script filters */}
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  ['all', `All (${script.questions.length})`],
                  ['missed', `Missed & Partial (${script.questions.filter((q) => !q.isCorrect && !q.isBlank).length})`],
                  ['blank', `Blank (${script.questions.filter((q) => q.isBlank).length})`],
                  ['correct', `Correct (${script.questions.filter((q) => q.isCorrect).length})`],
                ] as Array<[Bucket, string]>
              ).map(([id, label]) => (
                <Pill key={id} active={scriptBucket === id} onClick={() => setScriptBucket(id)}>
                  {label}
                </Pill>
              ))}
            </div>

            <div className="mt-3 space-y-3">
              {script.questions
                .filter((q) => bucketMatches(q, scriptBucket))
                .map((q) => (
                  <div key={q.questionId} className="rounded-xl border border-[#14181F]/15 p-3">
                    <div className="flex items-center justify-between">
                      <p className="font-code text-xs font-bold text-[#525C6A]">
                        Q{q.number} • {q.topic}
                      </p>
                      <span
                        className={`font-code text-xs font-bold ${
                          q.isCorrect ? 'text-[#0B6E4F]' : q.isPartial ? 'text-[#92620A]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {q.awardedMarks}/{q.maxMarks}
                      </span>
                    </div>
                    <div className="mt-1 text-sm text-[#14181F]">
                      <MathContent text={q.prompt} />
                    </div>
                    <div className="mt-2 text-xs">
                      <span className="font-bold text-[#434B56]">Student wrote: </span>
                      {q.isBlank ? (
                        <span className="italic text-[#B91C1C]">Left blank</span>
                      ) : (
                        <MathContent text={q.userAnswerDisplay} />
                      )}
                    </div>
                    {q.wrongOptionRationale && (
                      <p className="mt-1 text-xs text-[#92620A]">
                        Why it's wrong: <MathContent text={q.wrongOptionRationale} />
                      </p>
                    )}
                    <div className="mt-1 text-xs text-[#0B6E4F]">
                      <span className="font-bold">Scheme answer: </span>
                      <MathContent text={q.correctAnswerDisplay || '—'} />
                    </div>
                    {q.explanation && (
                      <div className="mt-1 text-xs text-[#434B56]">
                        <MathContent text={q.explanation} />
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
