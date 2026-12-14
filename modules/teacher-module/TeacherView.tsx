import {
  BarChart3,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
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
import { useMemo, useState } from 'react';
import {
  canReleaseScheme,
  canTeacherAccessClassroom,
  computeSimamaItemAnalytics,
  SEED_CLASSROOMS,
  SEED_ENROLLMENTS,
  SEED_EXAM_WINDOWS,
  SEED_LECTURERS,
  SEED_QUESTION_CATALOG,
  SEED_RESPONSES,
  type ClassroomCohort,
  type CollectiveExamWindow,
  type StudentEnrollmentRecord,
} from '../core-engine/index.ts';

export function TeacherView() {
  const activeLecturer = SEED_LECTURERS[0];
  const [tab, setTab] = useState<'simama' | 'classrooms' | 'embargo'>('simama');

  const [classrooms, setClassrooms] =
    useState<ClassroomCohort[]>(SEED_CLASSROOMS);
  const [selectedClassId, setSelectedClassId] = useState<string>(
    SEED_CLASSROOMS[0].id
  );
  const [enrollments, setEnrollments] =
    useState<StudentEnrollmentRecord[]>(SEED_ENROLLMENTS);
  const [inviteName, setInviteName] = useState('');
  const [inviteAdmNo, setInviteAdmNo] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [windows, setWindows] =
    useState<CollectiveExamWindow[]>(SEED_EXAM_WINDOWS);
  const [remedialCreated, setRemedialCreated] = useState<string | null>(null);

  const selectedClassroom =
    classrooms.find((c) => c.id === selectedClassId) ?? classrooms[0];

  const isAuthorized = canTeacherAccessClassroom(
    activeLecturer.id,
    activeLecturer.kycStatus,
    selectedClassroom.teacherId
  );

  const classRoster = enrollments.filter(
    (e) => e.classroomId === selectedClassroom.id
  );

  const simamaInsights = useMemo(
    () => computeSimamaItemAnalytics(SEED_QUESTION_CATALOG, SEED_RESPONSES),
    []
  );

  const failedTopics = useMemo(
    () => simamaInsights.filter((q) => q.simamaTriggered).map((q) => q.topic),
    [simamaInsights]
  );

  const handleIssueInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = inviteName.trim();
    const cleanAdm = inviteAdmNo.trim().toUpperCase();
    if (!cleanName || !cleanAdm) return;

    const code = `INV-${cleanAdm.replace(/[^A-Z0-9]/g, '')}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    setEnrollments((prev) => [
      {
        id: `enr-${Date.now().toString(36)}`,
        classroomId: selectedClassroom.id,
        studentId: `stu-${Date.now().toString(36)}`,
        studentName: cleanName,
        admissionNumber: cleanAdm,
        status: 'INVITED',
        inviteCode: code,
        minorConsent: 'PENDING_GUARDIAN_OTP',
        guardianPhoneMasked: invitePhone.trim() || '+254 7** *** 000',
        latestScorePct: 0,
      },
      ...prev,
    ]);
    setInviteName('');
    setInviteAdmNo('');
    setInvitePhone('');
  };

  const handleToggleRevoke = (enrollmentId: string) => {
    setEnrollments((prev) =>
      prev.map((row) =>
        row.id === enrollmentId
          ? {
              ...row,
              status: row.status === 'REVOKED' ? 'ACTIVE' : 'REVOKED',
            }
          : row
      )
    );
  };

  const handleRotatePin = () => {
    const newPin = String(Math.floor(100000 + Math.random() * 899999));
    setClassrooms((prev) =>
      prev.map((c) =>
        c.id === selectedClassroom.id ? { ...c, classroomPin: newPin } : c
      )
    );
  };

  const handleReleaseScheme = (winId: string) => {
    setWindows((prev) =>
      prev.map((w) => {
        if (
          w.id === winId &&
          canReleaseScheme(activeLecturer.id, activeLecturer.kycStatus, w)
        ) {
          return { ...w, embargoStatus: 'UNLOCKED' };
        }
        return w;
      })
    );
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard restrictions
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
              {activeLecturer.kycStatus} • {activeLecturer.tscNumber}
            </span>
          </div>
          <h1 className="mt-2 font-editorial text-3xl font-bold text-[#14181F]">
            {activeLecturer.name}
          </h1>
          <p className="mt-1 text-sm text-[#434B56]">
            {activeLecturer.institutionName} • Strict Teacher-Initiated Roster
            Isolation ({isAuthorized ? 'Owner Verified' : 'Forbidden'})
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
              {activeLecturer.booksPublished}
            </p>
          </div>
          <div className="rounded-xl border border-[#14181F]/15 bg-[#F7F4EC] px-4 py-2.5">
            <p className="font-code text-[10px] font-bold uppercase text-[#525C6A]">
              80% M-Pesa Due
            </p>
            <p className="font-code text-lg font-bold text-[#14181F]">
              KES {activeLecturer.pendingPayoutKes.toLocaleString()}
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

      {/* TAB 1: SIMAMA DISTRACTOR ANALYTICS */}
      {tab === 'simama' && (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#C58B1E] bg-[#C58B1E]/10 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="font-code text-xs font-bold uppercase text-[#92620A]">
                Instant Pedagogy • Shuffle-Invariant Canonical Clustering
              </p>
              <h2 className="mt-1 font-editorial text-2xl font-bold text-[#14181F]">
                &ldquo;Kama umefail Number 2, simama!&rdquo; — Cohort Heatmap
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#434B56]">
                Every student saw shuffled A/B/C/D letters, but the Core Engine
                maps answers back to canonical option IDs so you see the exact
                trap before walking into class.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setRemedialCreated(
                  `REMEDIAL-${Date.now().toString(36).toUpperCase().slice(-4)} (${failedTopics.join(', ')})`
                )
              }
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
                Remedial Micro-Quiz created &amp; scoped strictly to{' '}
                {selectedClassroom.name}:{' '}
                <strong className="font-code">{remedialCreated}</strong>
              </span>
              <span className="font-code text-xs">Assigned to struggling learners</span>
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

                <p className="mt-2 font-editorial text-lg font-medium text-[#14181F]">
                  {q.prompt}
                </p>

                {/* Option Distribution Bars */}
                <div className="mt-4 space-y-2">
                  {q.options.map((opt) => (
                    <div key={opt.optionId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`font-medium ${
                            opt.isCorrect ? 'font-bold text-[#0B6E4F]' : 'text-[#14181F]'
                          }`}
                        >
                          [{opt.optionId.toUpperCase()}] {opt.text}{' '}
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
                        <p className="pl-2 text-[11px] text-[#7F1D1D]">
                          Misconception: {opt.rationale}
                        </p>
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
                    Submitted: {w.submittedCount}/{w.enrolledCount} enrolled •{' '}
                    {w.flaggedRuns} honor flags •{' '}
                    {isLocked
                      ? 'Students currently see Score Slip ONLY (zero marking scheme leakage)'
                      : 'Worked Marking Scheme & Distractor Rationales unlocked for cohort'}
                  </p>
                </div>

                {isLocked ? (
                  <button
                    type="button"
                    onClick={() => handleReleaseScheme(w.id)}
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

      {/* TAB 3: TEACHER-INITIATED CLASSROOMS & BOUND INVITES */}
      {tab === 'classrooms' && (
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
                        : 'border-[#14181F]/15 bg-[#F7F4EC]/50 hover:border-[#14181F]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-[#14181F]">
                        {cls.name}
                      </p>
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
                onClick={handleRotatePin}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#14181F]/25 px-3 py-1.5 text-xs font-semibold text-[#14181F] hover:bg-[#F7F4EC] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Rotate Classroom PIN
              </button>
            </div>

            <form
              onSubmit={handleIssueInvite}
              className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5 space-y-3"
            >
              <div className="flex items-center gap-2 font-code text-xs font-bold uppercase text-[#0B6E4F]">
                <UserPlus className="h-4 w-4" />
                Teacher-Initiated Student Invite
              </div>
              <p className="text-xs text-[#525C6A]">
                Invites are single-use and bound strictly to the Admission No.
                outsiders cannot claim forwarded links.
              </p>
              <input
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Student Full Name (e.g. Samuel Mwangi)"
                className="w-full rounded-xl border border-[#14181F]/20 bg-[#F7F4EC]/60 px-3 py-2 text-sm focus:border-[#0B6E4F] focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={inviteAdmNo}
                  onChange={(e) => setInviteAdmNo(e.target.value)}
                  placeholder="Admission No. *"
                  className="rounded-xl border border-[#14181F]/20 bg-[#F7F4EC]/60 px-3 py-2 font-code text-xs focus:border-[#0B6E4F] focus:outline-none"
                />
                <input
                  value={invitePhone}
                  onChange={(e) => setInvitePhone(e.target.value)}
                  placeholder="Guardian Phone"
                  className="rounded-xl border border-[#14181F]/20 bg-[#F7F4EC]/60 px-3 py-2 font-code text-xs focus:border-[#0B6E4F] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B6E4F] px-4 py-2.5 text-sm font-bold text-[#FFFDF8] hover:bg-[#08583E] cursor-pointer"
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
                      DPA Consent: {stu.minorConsent} •{' '}
                      {stu.inviteCode ? `Code: ${stu.inviteCode}` : `Latest Score: ${stu.latestScorePct}%`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {stu.inviteCode && (
                      <button
                        type="button"
                        onClick={() => void handleCopy(stu.inviteCode!, stu.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#14181F]/20 bg-[#FFFDF8] px-2.5 py-1 font-code text-xs font-semibold hover:bg-[#EFE9DA] cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedId === stu.id ? 'Copied' : 'Copy Code'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggleRevoke(stu.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#B91C1C]/30 bg-[#FFFDF8] px-2.5 py-1 text-xs font-semibold text-[#B91C1C] hover:bg-[#B91C1C]/10 cursor-pointer"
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
