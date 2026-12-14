import {
  BarChart3,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  KeyRound,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Unlock,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  canTeacherAccessClassroom,
  MathContent,
  type ClassroomCohort,
  type CollectiveExamWindow,
  type LecturerAccount,
  type SimamaQuestionInsight,
  type StudentEnrollmentRecord,
} from '../core-engine/index.ts';
import {
  createRemedialQuiz,
  fetchTeacherDashboard,
  fetchTeacherSimama,
  issueBoundInvite,
  releaseWindowScheme,
  rotateClassroomPin,
  updateEnrollmentStatus,
  type TeacherExamOption,
} from '../../src/lib/api.ts';
import { CmsStudio } from './CmsStudio.tsx';
import { ScriptInspector } from './ScriptInspector.tsx';

interface TeacherViewProps {
  token: string | null;
}

export function TeacherView({ token }: TeacherViewProps) {
  const [tab, setTab] = useState<'simama' | 'scripts' | 'cms' | 'embargo' | 'classrooms'>('simama');
  const [lecturer, setLecturer] = useState<LecturerAccount | null>(null);
  const [classrooms, setClassrooms] = useState<ClassroomCohort[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [enrollments, setEnrollments] = useState<StudentEnrollmentRecord[]>([]);
  const [windows, setWindows] = useState<CollectiveExamWindow[]>([]);
  const [examinations, setExaminations] = useState<TeacherExamOption[]>([]);
  const [primaryExamId, setPrimaryExamId] = useState<string>('exam-kcpe-503');
  const [simamaInsights, setSimamaInsights] = useState<SimamaQuestionInsight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteName, setInviteName] = useState('');
  const [inviteAdmNo, setInviteAdmNo] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [remedialCreated, setRemedialCreated] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTeacherDashboard(token);
      setLecturer(data.lecturer);
      setClassrooms(data.classrooms);
      setSelectedClassId((cur) => cur || data.classrooms[0]?.id || '');
      setEnrollments(data.enrollments);
      setWindows(data.windows);
      setExaminations(data.examinations ?? []);
      setPrimaryExamId((cur) => {
        if (cur && (data.examinations ?? []).some((e) => e.id === cur)) {
          return cur;
        }
        return data.primaryExamId;
      });
      setSimamaInsights(data.simamaInsights);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Teacher View');
    } finally {
      setLoading(false);
    }
  }, [token]);

  const handleSelectExam = async (examId: string) => {
    setPrimaryExamId(examId);
    if (!token) return;
    try {
      const sim = await fetchTeacherSimama(token, examId);
      setSimamaInsights(sim.questions);
    } catch {
      // fallback silently
    }
  };

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (loading) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="h-44 animate-pulse rounded-2xl bg-[#FFFDF8]" />
      </section>
    );
  }

  if (error || !lecturer) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-10">
        <div className="rounded-2xl border-2 border-[#B91C1C] bg-[#FFFDF8] p-6 text-sm text-[#B91C1C]">
          {error || 'Sign in as a Verified Lecturer in the top role switcher.'}
        </div>
      </section>
    );
  }

  const selectedClassroom =
    classrooms.find((c) => c.id === selectedClassId) ?? classrooms[0];
  const isAuthorized = selectedClassroom
    ? canTeacherAccessClassroom(
        lecturer.id,
        lecturer.kycStatus,
        selectedClassroom.teacherId
      )
    : lecturer.kycStatus === 'VERIFIED';

  const classRoster = selectedClassroom
    ? enrollments.filter((e) => e.classroomId === selectedClassroom.id)
    : [];

  const failedTopics = simamaInsights
    .filter((q) => q.simamaTriggered)
    .map((q) => q.topic);

  const handleIssueInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedClassroom) return;
    await issueBoundInvite(token, selectedClassroom.id, {
      studentName: inviteName.trim(),
      admissionNumber: inviteAdmNo.trim(),
      guardianPhone: invitePhone.trim() || undefined,
    });
    setInviteName('');
    setInviteAdmNo('');
    setInvitePhone('');
    await refresh();
  };

  const handleToggleRevoke = async (row: StudentEnrollmentRecord) => {
    if (!token || row.status === 'INVITED') return;
    await updateEnrollmentStatus(
      token,
      row.id,
      row.status === 'REVOKED' ? 'ACTIVE' : 'REVOKED'
    );
    await refresh();
  };

  const handleRotatePin = async () => {
    if (!token || !selectedClassroom) return;
    await rotateClassroomPin(token, selectedClassroom.id);
    await refresh();
  };

  const handleReleaseScheme = async (winId: string) => {
    if (!token) return;
    await releaseWindowScheme(token, winId);
    await refresh();
  };

  const handleGenerateRemedial = async () => {
    if (!token) return;
    const res = await createRemedialQuiz(token, primaryExamId);
    setRemedialCreated(
      `${res.remedialExam.examCode} (${res.remedialExam.topics.join(', ')})`
    );
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[4px_4px_0px_#14181F] lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#0B6E4F] px-2.5 py-1 font-code text-xs font-bold uppercase text-[#FFFDF8]">
              Teacher View
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#0B6E4F]/30 bg-[#0B6E4F]/10 px-2.5 py-1 font-code text-xs font-semibold text-[#0B6E4F]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {lecturer.kycStatus} • {lecturer.tscNumber}
            </span>
          </div>
          <h1 className="mt-2 font-editorial text-3xl font-bold text-[#14181F]">
            {lecturer.name}
          </h1>
          <p className="mt-1 text-sm text-[#434B56]">
            {lecturer.institutionName} • Live SQLite/Postgres Isolation (
            {isAuthorized ? 'Owner Verified' : 'Forbidden'})
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-[#14181F]/15 bg-[#F7F4EC] px-4 py-2.5">
            <p className="font-code text-[10px] font-bold uppercase text-[#525C6A]">
              Classes Owned
            </p>
            <p className="font-editorial text-2xl font-bold text-[#14181F]">
              {classrooms.length}
            </p>
          </div>
          <div className="rounded-xl border border-[#14181F]/15 bg-[#F7F4EC] px-4 py-2.5">
            <p className="font-code text-[10px] font-bold uppercase text-[#525C6A]">
              Books Live
            </p>
            <p className="font-editorial text-2xl font-bold text-[#0B6E4F]">
              {lecturer.booksPublished}
            </p>
          </div>
          <div className="rounded-xl border border-[#14181F]/15 bg-[#F7F4EC] px-4 py-2.5">
            <p className="font-code text-[10px] font-bold uppercase text-[#525C6A]">
              80% M-Pesa Due
            </p>
            <p className="font-code text-lg font-bold text-[#14181F]">
              KES {lecturer.pendingPayoutKes.toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 rounded-xl border border-[#14181F]/20 bg-[#FFFDF8] p-1.5">
        {(
          [
            {
              id: 'simama',
              label: '"Kama umefail Number 2, simama!" Analytics',
              icon: BarChart3,
            },
            {
              id: 'scripts',
              label: 'Marked Scripts (By Student / By Question)',
              icon: FileText,
            },
            {
              id: 'cms',
              label: 'Content Studio (CMS)',
              icon: Layers,
            },
            {
              id: 'embargo',
              label: '8:00 a.m. Collective Windows & Embargo',
              icon: Lock,
            },
            {
              id: 'classrooms',
              label: 'Teacher-Initiated Classrooms & Invites',
              icon: Users,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer sm:text-sm ${
                active
                  ? 'bg-[#14181F] text-[#FFFDF8]'
                  : 'text-[#434B56] hover:bg-[#F7F4EC] hover:text-[#14181F]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Active Exam Picker for Simama & Marked Scripts */}
      {(tab === 'simama' || tab === 'scripts') && examinations.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#14181F]/20 bg-[#FFFDF8] px-4 py-2.5">
          <span className="font-code text-xs font-bold uppercase text-[#525C6A]">
            Inspecting Paper:
          </span>
          <select
            value={primaryExamId}
            onChange={(e) => void handleSelectExam(e.target.value)}
            className="rounded-lg border border-[#14181F]/25 bg-[#F7F4EC] px-3 py-1.5 text-xs font-bold text-[#14181F]"
          >
            {examinations.map((ex) => (
              <option key={ex.id} value={ex.id}>
                [{ex.code}] {ex.title} ({ex.questionCount} Qs • {ex.submissionCount} scripts)
              </option>
            ))}
          </select>
        </div>
      )}

      {/* TAB: CONTENT STUDIO (CMS) */}
      {tab === 'cms' && token && (
        <CmsStudio token={token} classrooms={classrooms} onDataChanged={refresh} />
      )}

      {/* TAB: MARKED SCRIPTS INSPECTOR */}
      {tab === 'scripts' && token && (
        <ScriptInspector token={token} examId={primaryExamId} />
      )}

      {/* TAB 1: LIVE SIMAMA DISTRACTOR ANALYTICS */}
      {tab === 'simama' && (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#C58B1E] bg-[#C58B1E]/10 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="font-code text-xs font-bold uppercase text-[#92620A]">
                Live SQL Aggregation • Canonical Option Clustering
              </p>
              <h2 className="mt-1 font-editorial text-2xl font-bold text-[#14181F]">
                &ldquo;Kama umefail Number 2, simama!&rdquo; — Cohort Heatmap
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#434B56]">
                Every student saw randomized A/B/C/D options, but `session_responses`
                clusters answers by canonical `optionId` (excluding remedial drills).
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleGenerateRemedial()}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#0B6E4F] px-4 py-3 text-sm font-bold text-[#FFFDF8] shadow-[2px_2px_0px_#14181F] transition hover:bg-[#08583E] cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Generate 1-Click Remedial Quiz ({failedTopics.length} Topics &lt;60%)
            </button>
          </div>

          {remedialCreated && (
            <div className="flex items-center justify-between rounded-xl border-2 border-[#0B6E4F] bg-[#0B6E4F]/10 px-4 py-3 text-sm font-semibold text-[#0B6E4F]">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                Remedial Micro-Quiz persisted in DB &amp; assigned to{' '}
                {selectedClassroom?.name}:{' '}
                <strong className="font-code">{remedialCreated}</strong>
              </span>
            </div>
          )}

          <div className="space-y-4">
            {simamaInsights.map((q) => (
              <article
                key={q.questionId}
                className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#14181F] px-2.5 py-0.5 font-code text-xs font-bold text-[#FFFDF8]">
                      Q{q.questionNumber}
                    </span>
                    <span className="rounded-md border border-[#14181F]/15 bg-[#F7F4EC] px-2.5 py-0.5 text-xs font-semibold text-[#434B56]">
                      {q.topic}
                    </span>
                    {q.simamaTriggered && (
                      <span className="rounded-md bg-[#B91C1C]/12 px-2.5 py-0.5 font-code text-xs font-bold text-[#B91C1C]">
                        SIMAMA ALERT • {q.failRatePct}% FAILED
                      </span>
                    )}
                  </div>
                  <span className="font-code text-xs font-semibold text-[#525C6A]">
                    {q.failCount}/{q.totalAttempts} missed
                  </span>
                </div>

                <div className="mt-2 font-editorial text-lg font-medium text-[#14181F]">
                  <MathContent text={q.prompt} />
                </div>

                <div className="mt-4 space-y-2">
                  {q.options.map((opt) => (
                    <div key={opt.optionId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`font-medium ${
                            opt.isCorrect ? 'font-bold text-[#0B6E4F]' : 'text-[#14181F]'
                          }`}
                        >
                          [{opt.optionId.toUpperCase()}] <MathContent text={opt.text} />{' '}
                          {opt.isCorrect ? '(Correct)' : ''}
                        </span>
                        <span className="font-code font-bold text-[#434B56]">
                          {opt.pctOfResponses}% ({opt.count})
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F7F4EC]">
                        <div
                          className={`h-full rounded-full ${
                            opt.isCorrect
                              ? 'bg-[#0B6E4F]'
                              : opt.optionId === q.dominantTrapOptionId
                                ? 'bg-[#B91C1C]'
                                : 'bg-[#C58B1E]'
                          }`}
                          style={{ width: `${Math.max(2, opt.pctOfResponses)}%` }}
                        />
                      </div>
                      {!opt.isCorrect && opt.rationale && opt.count > 0 && (
                        <div className="pl-2 text-[11px] text-[#7F1D1D]">
                          Misconception: <MathContent text={opt.rationale} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: COLLECTIVE EXAM EMBARGO */}
      {tab === 'embargo' && (
        <div className="space-y-4">
          {windows.map((w) => {
            const isLocked = w.embargoStatus === 'EMBARGOED';
            return (
              <div
                key={w.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#14181F] px-2 py-0.5 font-code text-xs font-bold text-[#FFFDF8]">
                      {w.paperCode}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-code text-xs font-bold ${
                        isLocked
                          ? 'bg-[#C58B1E]/20 text-[#92620A]'
                          : 'bg-[#0B6E4F]/15 text-[#0B6E4F]'
                      }`}
                    >
                      {isLocked ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <Unlock className="h-3 w-3" />
                      )}
                      {w.embargoStatus}
                    </span>
                    <span className="inline-flex items-center gap-1 font-code text-xs text-[#525C6A]">
                      <Clock className="h-3.5 w-3.5" />
                      {w.windowStartLabel} → {w.windowEndLabel}
                    </span>
                  </div>
                  <h3 className="mt-2 font-editorial text-xl font-bold text-[#14181F]">
                    {w.title}
                  </h3>
                  <p className="mt-1 font-code text-xs text-[#434B56]">
                    Submitted: {w.submittedCount} • Enrolled: {w.enrolledCount} •{' '}
                    {w.flaggedRuns} honor flags
                  </p>
                </div>

                {isLocked ? (
                  <button
                    type="button"
                    onClick={() => void handleReleaseScheme(w.id)}
                    className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#0B6E4F] px-4 py-2.5 text-sm font-bold text-[#FFFDF8] transition hover:bg-[#08583E] cursor-pointer"
                  >
                    <Unlock className="h-4 w-4" />
                    Release Marking Scheme Now
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B6E4F]/30 bg-[#0B6E4F]/10 px-4 py-2 font-code text-xs font-bold text-[#0B6E4F]">
                    <CheckCircle2 className="h-4 w-4" />
                    Scheme Published
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: CLASSROOMS & BOUND INVITES */}
      {tab === 'classrooms' && selectedClassroom && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_1.4fr]">
          <div className="space-y-4">
            <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
              <h2 className="font-editorial text-xl font-bold text-[#14181F]">
                Your Isolated Classrooms
              </h2>
              <div className="mt-3 space-y-2">
                {classrooms.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setSelectedClassId(cls.id)}
                    className={`flex w-full items-center justify-between rounded-xl border-2 p-3 text-left transition cursor-pointer ${
                      cls.id === selectedClassroom.id
                        ? 'border-[#0B6E4F] bg-[#0B6E4F]/8'
                        : 'border-[#14181F]/15 bg-[#F7F4EC]/50'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-[#14181F]">{cls.name}</p>
                      <p className="font-code text-xs text-[#525C6A]">
                        {cls.level} • {cls.subject}
                      </p>
                    </div>
                    <span className="rounded-md border border-[#14181F]/20 bg-[#FFFDF8] px-2.5 py-1 font-code text-xs font-bold text-[#14181F]">
                      PIN: {cls.classroomPin}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleRotatePin()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#14181F]/25 px-3 py-1.5 text-xs font-semibold hover:bg-[#F7F4EC] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Rotate Classroom PIN
              </button>
            </div>

            <form
              onSubmit={(e) => void handleIssueInvite(e)}
              className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5 space-y-3"
            >
              <div className="flex items-center gap-2 font-code text-xs font-bold uppercase text-[#0B6E4F]">
                <UserPlus className="h-4 w-4" />
                Teacher-Initiated Bound Invite
              </div>
              <input
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Student Full Name"
                className="w-full rounded-xl border border-[#14181F]/20 bg-[#F7F4EC]/60 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={inviteAdmNo}
                  onChange={(e) => setInviteAdmNo(e.target.value)}
                  placeholder="Admission No. *"
                  className="rounded-xl border border-[#14181F]/20 bg-[#F7F4EC]/60 px-3 py-2 font-code text-xs"
                />
                <input
                  value={invitePhone}
                  onChange={(e) => setInvitePhone(e.target.value)}
                  placeholder="Guardian Phone"
                  className="rounded-xl border border-[#14181F]/20 bg-[#F7F4EC]/60 px-3 py-2 font-code text-xs"
                />
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B6E4F] px-4 py-2.5 text-sm font-bold text-[#FFFDF8] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Issue Bound Invite Code
              </button>
            </form>
          </div>

          <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
            <h2 className="font-editorial text-xl font-bold text-[#14181F]">
              Enrolled Roster ({classRoster.length})
            </h2>
            <div className="mt-4 space-y-2.5">
              {classRoster.map((stu) => (
                <div
                  key={stu.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#14181F]/15 bg-[#F7F4EC]/60 p-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#14181F]">
                        {stu.studentName}
                      </span>
                      <span className="font-code text-xs text-[#525C6A]">
                        {stu.admissionNumber}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-code text-[10px] font-bold uppercase ${
                          stu.status === 'ACTIVE'
                            ? 'bg-[#0B6E4F]/15 text-[#0B6E4F]'
                            : stu.status === 'INVITED'
                              ? 'bg-[#C58B1E]/20 text-[#92620A]'
                              : 'bg-[#B91C1C]/15 text-[#B91C1C]'
                        }`}
                      >
                        {stu.status}
                      </span>
                    </div>
                    <p className="mt-0.5 font-code text-[11px] text-[#525C6A]">
                      {stu.inviteCode
                        ? `Code: ${stu.inviteCode}`
                        : `Latest Score: ${stu.latestScorePct}%`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {stu.inviteCode && (
                      <button
                        type="button"
                        onClick={() => void handleCopy(stu.inviteCode!, stu.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#14181F]/20 bg-[#FFFDF8] px-2.5 py-1 font-code text-xs font-semibold cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedId === stu.id ? 'Copied' : 'Copy Code'}
                      </button>
                    )}
                    {stu.status !== 'INVITED' && (
                      <button
                        type="button"
                        onClick={() => void handleToggleRevoke(stu)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#B91C1C]/30 bg-[#FFFDF8] px-2.5 py-1 text-xs font-semibold text-[#B91C1C] cursor-pointer"
                      >
                        {stu.status === 'REVOKED' ? (
                          <>
                            <KeyRound className="h-3 w-3" />
                            Restore
                          </>
                        ) : (
                          <>
                            <UserMinus className="h-3 w-3" />
                            Revoke
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
