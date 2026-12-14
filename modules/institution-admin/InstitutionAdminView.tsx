import {
  Building2,
  CheckCircle2,
  CreditCard,
  KeyRound,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import {
  canInstitutionManageLecturer,
  computeSeatUtilizationPct,
  SEED_ENROLLMENTS,
  SEED_INSTITUTIONS,
  SEED_LECTURERS,
  SEED_STREAM_MASTERY,
  type InstitutionTenant,
  type LecturerAccount,
  type StudentEnrollmentRecord,
} from '../core-engine/index.ts';

export function InstitutionAdminView() {
  const [tenant, setTenant] = useState<InstitutionTenant>(SEED_INSTITUTIONS[0]);
  const [lecturers, setLecturers] = useState<LecturerAccount[]>(
    SEED_LECTURERS.filter((l) =>
      canInstitutionManageLecturer('INSTITUTION_ADMIN', SEED_INSTITUTIONS[0].id, l.institutionId)
    )
  );
  const [enrollments, setEnrollments] =
    useState<StudentEnrollmentRecord[]>(SEED_ENROLLMENTS);
  const [otpToast, setOtpToast] = useState<string | null>(null);

  const seatPct = computeSeatUtilizationPct(tenant);

  const handleRotateStaffCode = () => {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    setTenant((prev) => ({
      ...prev,
      staffVerificationCode: `RVA-STAFF-${suffix}`,
    }));
  };

  const handleLecturerAction = (
    lecturerId: string,
    nextStatus: LecturerAccount['kycStatus']
  ) => {
    setLecturers((prev) =>
      prev.map((l) => (l.id === lecturerId ? { ...l, kycStatus: nextStatus } : l))
    );
  };

  const handleResendGuardianOtp = (stuId: string, name: string) => {
    setOtpToast(`Guardian consent OTP SMS queued for ${name} (Kenya DPA 2019).`);
    setEnrollments((prev) =>
      prev.map((s) => (s.id === stuId ? { ...s, minorConsent: 'VERIFIED' } : s))
    );
    window.setTimeout(() => setOtpToast(null), 4000);
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Institution Masthead */}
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
            Tenant-scoped school oversight: faculty staff codes, cross-stream
            Simama gaps, seat quotas, and Kenya DPA 2019 minor consent.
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
            onClick={handleRotateStaffCode}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#434B56] hover:text-[#14181F] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Rotate School Staff Code
          </button>
        </div>
      </div>

      {/* Seat Quota + Billing Row */}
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
            <div
              className="h-full rounded-full bg-[#0B6E4F]"
              style={{ width: `${seatPct}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs text-[#525C6A]">
            {tenant.seatCap - tenant.activeSeats} seats remaining before
            upgrade. Students are isolated strictly to their assigned stream.
          </p>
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
            KES {tenant.monthlyKes.toLocaleString()} / month • Receipt{' '}
            {tenant.lastMpesaReceipt}
          </p>
          <p className="mt-1 text-xs text-[#525C6A]">
            Next billing cycle due {tenant.nextRenewalDate} via Lipa Na M-Pesa
            Paybill / Till.
          </p>
        </div>
      </div>

      {/* Faculty Verification + Cross-Stream Simama Oversight */}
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
                        : l.kycStatus === 'PENDING_VERIFICATION'
                          ? 'bg-[#C58B1E]/20 text-[#92620A]'
                          : 'bg-[#B91C1C]/15 text-[#B91C1C]'
                    }`}
                  >
                    {l.kycStatus}
                  </span>
                  {l.kycStatus !== 'VERIFIED' ? (
                    <button
                      type="button"
                      onClick={() => handleLecturerAction(l.id, 'VERIFIED')}
                      className="rounded-lg bg-[#0B6E4F] px-3 py-1 text-xs font-bold text-[#FFFDF8] hover:bg-[#08583E] cursor-pointer"
                    >
                      Approve
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleLecturerAction(l.id, 'SUSPENDED')}
                      className="rounded-lg border border-[#B91C1C]/30 px-2.5 py-1 text-xs font-semibold text-[#B91C1C] hover:bg-[#B91C1C]/10 cursor-pointer"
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
            {SEED_STREAM_MASTERY.map((s) => (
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

      {/* Kenya DPA 2019 Minor Guardian Consent Table */}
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
                  onClick={() => handleResendGuardianOtp(stu.id, stu.studentName)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#C58B1E] px-2.5 py-1.5 font-code text-[11px] font-bold text-[#FFFDF8] hover:bg-[#A67314] cursor-pointer"
                >
                  <Send className="h-3 w-3" />
                  Verify Guardian OTP
                </button>
              )}
            </div>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-[#525C6A]">
          <ShieldAlert className="h-4 w-4 text-[#C58B1E]" />
          Students awaiting guardian OTP cannot activate unconsented public
          profiles.
        </p>
      </div>
    </section>
  );
}
