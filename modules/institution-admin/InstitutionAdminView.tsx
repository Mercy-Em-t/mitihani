import {
  Building2,
  CheckCircle2,
  CreditCard,
  KeyRound,
  RefreshCw,
  Send,
  ShieldCheck,
  TrendingDown,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  computeSeatUtilizationPct,
  type InstitutionTenant,
  type LecturerAccount,
  type StreamMasterySummary,
  type StudentEnrollmentRecord,
} from '../core-engine/index.ts';
import {
  fetchInstitutionDashboard,
  rotateInstitutionStaffCode,
  updateInstitutionLecturerStatus,
  verifyStudentMinorConsent,
} from '../../src/lib/api.ts';

interface InstitutionAdminViewProps {
  token: string | null;
}

export function InstitutionAdminView({ token }: InstitutionAdminViewProps) {
  const [tenant, setTenant] = useState<InstitutionTenant | null>(null);
  const [lecturers, setLecturers] = useState<LecturerAccount[]>([]);
  const [enrollments, setEnrollments] = useState<StudentEnrollmentRecord[]>([]);
  const [streams, setStreams] = useState<StreamMasterySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [otpToast, setOtpToast] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchInstitutionDashboard(token);
      setTenant(data.tenant);
      setLecturers(data.lecturers);
      setEnrollments(data.enrollments);
      setStreams(data.streams);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load Institution Admin'
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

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

  if (error || !tenant) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-10">
        <div className="rounded-2xl border-2 border-[#B91C1C] bg-[#FFFDF8] p-6 text-sm text-[#B91C1C]">
          {error || 'Sign in as Institution Admin in the top role switcher.'}
        </div>
      </section>
    );
  }

  const seatPct = computeSeatUtilizationPct(tenant);

  const handleRotateStaffCode = async () => {
    if (!token) return;
    await rotateInstitutionStaffCode(token);
    await refresh();
  };

  const handleLecturerAction = async (
    lecturerId: string,
    nextStatus: 'VERIFIED' | 'SUSPENDED'
  ) => {
    if (!token) return;
    await updateInstitutionLecturerStatus(token, lecturerId, nextStatus);
    await refresh();
  };

  const handleVerifyGuardian = async (stuId: string, name: string) => {
    if (!token) return;
    await verifyStudentMinorConsent(token, stuId);
    setOtpToast(`Guardian consent verified for ${name} (Kenya DPA 2019).`);
    await refresh();
    window.setTimeout(() => setOtpToast(null), 3500);
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[4px_4px_0px_#14181F] lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#14181F] px-2.5 py-1 font-code text-xs font-bold uppercase text-[#FFFDF8]">
              Institution Admin View
            </span>
            <span className="rounded-md border border-[#0B6E4F]/30 bg-[#0B6E4F]/10 px-2.5 py-1 font-code text-xs font-bold text-[#0B6E4F]">
              {tenant.tier}
            </span>
          </div>
          <h1 className="mt-2 font-editorial text-3xl font-bold text-[#14181F]">
            {tenant.name}
          </h1>
          <p className="mt-1 text-sm text-[#434B56]">
            Live DB tenant isolation: staff verification codes, cross-stream
            Simama gaps, seat quotas, and Kenya DPA minor consent.
          </p>
        </div>

        <div className="rounded-xl border-2 border-[#14181F]/20 bg-[#F7F4EC] p-4 min-w-[260px]">
          <div className="flex items-center justify-between text-xs font-bold text-[#14181F]">
            <span className="font-code uppercase">Staff Verification Code</span>
            <KeyRound className="h-4 w-4 text-[#0B6E4F]" />
          </div>
          <p className="mt-1 font-code text-lg font-bold text-[#0B6E4F]">
            {tenant.staffVerificationCode}
          </p>
          <button
            type="button"
            onClick={() => void handleRotateStaffCode()}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#434B56] hover:text-[#14181F] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Rotate School Staff Code
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
              <Users className="h-5 w-5 text-[#0B6E4F]" />
              Active Student Seat Quota
            </h2>
            <span className="font-code text-sm font-bold text-[#0B6E4F]">
              {tenant.activeSeats} / {tenant.seatCap} ({seatPct}%)
            </span>
          </div>
          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#F7F4EC] border border-[#14181F]/15">
            <div className="h-full rounded-full bg-[#0B6E4F]" style={{ width: `${seatPct}%` }} />
          </div>
        </div>

        <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
              <CreditCard className="h-5 w-5 text-[#0B6E4F]" />
              M-Pesa Institutional Billing
            </h2>
            <span className="rounded-md bg-[#0B6E4F]/15 px-2.5 py-0.5 font-code text-xs font-bold text-[#0B6E4F]">
              PAID
            </span>
          </div>
          <p className="mt-2 font-code text-sm font-bold text-[#14181F]">
            KES {tenant.monthlyKes.toLocaleString()} / month • Receipt {tenant.lastMpesaReceipt}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
            <Building2 className="h-5 w-5 text-[#0B6E4F]" />
            Faculty Lecturers ({lecturers.length})
          </h2>
          <div className="mt-4 space-y-3">
            {lecturers.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#14181F]/15 bg-[#F7F4EC]/60 p-3.5"
              >
                <div>
                  <p className="text-sm font-bold text-[#14181F]">{l.name}</p>
                  <p className="font-code text-xs text-[#525C6A]">
                    {l.subjectFocus} • {l.tscNumber}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 font-code text-[10px] font-bold uppercase ${
                      l.kycStatus === 'VERIFIED'
                        ? 'bg-[#0B6E4F]/15 text-[#0B6E4F]'
                        : 'bg-[#C58B1E]/20 text-[#92620A]'
                    }`}
                  >
                    {l.kycStatus}
                  </span>
                  {l.kycStatus !== 'VERIFIED' ? (
                    <button
                      type="button"
                      onClick={() => void handleLecturerAction(l.id, 'VERIFIED')}
                      className="rounded-lg bg-[#0B6E4F] px-3 py-1 text-xs font-bold text-[#FFFDF8] cursor-pointer"
                    >
                      Approve
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleLecturerAction(l.id, 'SUSPENDED')}
                      className="rounded-lg border border-[#B91C1C]/30 px-2.5 py-1 text-xs font-semibold text-[#B91C1C] cursor-pointer"
                    >
                      Suspend
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
            <TrendingDown className="h-5 w-5 text-[#B91C1C]" />
            Cross-Stream Simama &amp; Weakest Topics
          </h2>
          <div className="mt-4 space-y-3">
            {streams.map((s) => (
              <div
                key={s.classroomId}
                className="rounded-xl border border-[#14181F]/15 bg-[#F7F4EC]/60 p-3.5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-[#14181F]">
                    {s.streamName}{' '}
                    <span className="font-normal text-[#525C6A]">
                      • {s.teacherName}
                    </span>
                  </p>
                  <span className="font-code text-xs font-bold text-[#0B6E4F]">
                    Mean {s.meanPct}% • Clean {s.cleanRunPct}%
                  </span>
                </div>
                <p className="mt-1 font-code text-xs text-[#B91C1C]">
                  Top Fail Hotspot: {s.weakestTopic} ({s.weakestTopicPct}% mastery)
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
            <ShieldCheck className="h-5 w-5 text-[#0B6E4F]" />
            Kenya DPA 2019 — Under-18 Guardian Consent Registry
          </h2>
          {otpToast && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B6E4F]/15 px-3 py-1 text-xs font-bold text-[#0B6E4F]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {otpToast}
            </span>
          )}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {enrollments.map((stu) => (
            <div
              key={stu.id}
              className="flex items-center justify-between rounded-xl border border-[#14181F]/15 bg-[#F7F4EC]/60 p-3"
            >
              <div>
                <p className="text-sm font-bold text-[#14181F]">
                  {stu.studentName}{' '}
                  <span className="font-code text-xs font-normal text-[#525C6A]">
                    ({stu.admissionNumber})
                  </span>
                </p>
                <p className="font-code text-[11px] text-[#525C6A]">
                  Guardian: {stu.guardianPhoneMasked}
                </p>
              </div>
              {stu.minorConsent === 'VERIFIED' ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#0B6E4F]/15 px-2.5 py-1 font-code text-[10px] font-bold text-[#0B6E4F]">
                  <CheckCircle2 className="h-3 w-3" />
                  CONSENT VERIFIED
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleVerifyGuardian(stu.studentId, stu.studentName)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#C58B1E] px-2.5 py-1.5 font-code text-[11px] font-bold text-[#FFFDF8] cursor-pointer"
                >
                  <Send className="h-3 w-3" />
                  Verify Guardian OTP
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
