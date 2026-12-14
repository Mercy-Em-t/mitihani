import {
  BadgeCheck,
  Banknote,
  Building,
  CheckCircle2,
  Copyright,
  FileWarning,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import {
  SEED_AUDIT_LOGS,
  SEED_INSTITUTIONS,
  SEED_LECTURERS,
  SEED_MODERATION_QUEUE,
  SEED_PAYOUT_BATCH,
  type AuditLogEntry,
  type CopyrightModerationItem,
  type LecturerAccount,
  type PayoutBatchItem,
} from '../core-engine/index.ts';

export function PlatformAdminView() {
  const [lecturers, setLecturers] = useState<LecturerAccount[]>(SEED_LECTURERS);
  const [moderation, setModeration] = useState<CopyrightModerationItem[]>(
    SEED_MODERATION_QUEUE
  );
  const [payouts, setPayouts] = useState<PayoutBatchItem[]>(SEED_PAYOUT_BATCH);
  const [logs, setLogs] = useState<AuditLogEntry[]>(SEED_AUDIT_LOGS);
  const [outcomeFilter, setOutcomeFilter] = useState<
    'ALL' | AuditLogEntry['outcome']
  >('ALL');

  const appendAudit = (action: string, target: string) => {
    setLogs((prev) => [
      {
        id: `aud-${Date.now().toString(36)}`,
        timestamp: 'Just now EAT',
        actorRole: 'PLATFORM_ADMIN (ops-root)',
        action,
        target,
        outcome: 'ALLOWED',
      },
      ...prev,
    ]);
  };

  const handleKyc = (
    id: string,
    name: string,
    status: 'VERIFIED' | 'REJECTED'
  ) => {
    setLecturers((prev) =>
      prev.map((l) => (l.id === id ? { ...l, kycStatus: status } : l))
    );
    appendAudit(`KYC_${status}`, name);
  };

  const handleModeration = (
    id: string,
    title: string,
    status: 'TAKEDOWN' | 'CLEARED'
  ) => {
    setModeration((prev) =>
      prev.map((m) => (m.id === id ? { ...m, status } : m))
    );
    appendAudit(`IP_${status}`, title);
  };

  const handleSettleBatch = () => {
    const pendingCount = payouts.filter((p) => p.status === 'PENDING').length;
    if (pendingCount === 0) return;
    setPayouts((prev) => prev.map((p) => ({ ...p, status: 'SETTLED' })));
    appendAudit('MPESA_B2C_PAYOUT_BATCH', `${pendingCount} creators settled`);
  };

  const filteredLogs = logs.filter((l) =>
    outcomeFilter === 'ALL' ? true : l.outcome === outcomeFilter
  );

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Masthead */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#14181F] bg-[#14181F] p-6 text-[#FFFDF8] shadow-[4px_4px_0px_#0B6E4F] lg:flex-row lg:items-center">
        <div>
          <span className="rounded bg-[#C58B1E] px-2.5 py-1 font-code text-xs font-bold uppercase text-[#14181F]">
            Platform Admin View • Internal Operations Only
          </span>
          <h1 className="mt-2 font-editorial text-3xl font-bold">
            Mtihani Marketplace Governance &amp; Security Ops
          </h1>
          <p className="mt-1 text-sm text-[#FFFDF8]/75">
            Global lecturer KYC queue, multi-institution tenants, Digital Jesma
            IP takedowns, M-Pesa B2C creator disbursements, and immutable audit logs.
          </p>
        </div>
        <div className="rounded-xl border border-[#FFFDF8]/20 bg-[#FFFDF8]/5 px-4 py-3 font-code text-xs">
          <p className="text-[#FFFDF8]/70">No Public Marketing Page</p>
          <p className="mt-0.5 font-bold text-[#FDE68A]">
            Strictly guarded by PLATFORM_ADMIN role
          </p>
        </div>
      </div>

      {/* Lecturer KYC Queue & Institution Tenants */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
            <BadgeCheck className="h-5 w-5 text-[#0B6E4F]" />
            Lecturer KYC Onboarding Queue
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
                    {l.tscNumber} • {l.institutionName}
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
                  {l.kycStatus === 'PENDING_VERIFICATION' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleKyc(l.id, l.name, 'VERIFIED')}
                        className="rounded-lg bg-[#0B6E4F] px-2.5 py-1 text-xs font-bold text-[#FFFDF8] hover:bg-[#08583E] cursor-pointer"
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleKyc(l.id, l.name, 'REJECTED')}
                        className="rounded-lg border border-[#B91C1C]/30 px-2.5 py-1 text-xs font-semibold text-[#B91C1C] hover:bg-[#B91C1C]/10 cursor-pointer"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
            <Building className="h-5 w-5 text-[#0B6E4F]" />
            Active Institution Tenants ({SEED_INSTITUTIONS.length})
          </h2>
          <div className="mt-4 space-y-3">
            {SEED_INSTITUTIONS.map((inst) => (
              <div
                key={inst.id}
                className="flex items-center justify-between rounded-xl border border-[#14181F]/15 bg-[#F7F4EC]/60 p-3.5"
              >
                <div>
                  <p className="text-sm font-bold text-[#14181F]">{inst.name}</p>
                  <p className="font-code text-xs text-[#525C6A]">
                    {inst.tier} • {inst.activeSeats}/{inst.seatCap} seats • KES{' '}
                    {inst.monthlyKes.toLocaleString()}/mo
                  </p>
                </div>
                <span className="rounded bg-[#0B6E4F]/15 px-2.5 py-1 font-code text-[10px] font-bold text-[#0B6E4F]">
                  ACTIVE
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* IP Copyright Moderation & M-Pesa B2C Payout Batch */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
            <Copyright className="h-5 w-5 text-[#B91C1C]" />
            IP &amp; Digital Jesma Copyright Moderation
          </h2>
          <div className="mt-4 space-y-3">
            {moderation.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-[#14181F]/15 bg-[#F7F4EC]/60 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#14181F]">
                      {m.bookTitle}
                    </p>
                    <p className="text-xs text-[#525C6A]">
                      Author: {m.authorName} • Escrow Held: KES{' '}
                      {m.escrowHeldKes.toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 font-code text-[10px] font-bold uppercase ${
                      m.status === 'FLAGGED'
                        ? 'bg-[#C58B1E]/20 text-[#92620A]'
                        : m.status === 'TAKEDOWN'
                          ? 'bg-[#B91C1C]/15 text-[#B91C1C]'
                          : 'bg-[#0B6E4F]/15 text-[#0B6E4F]'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#434B56]">{m.reason}</p>
                {m.status === 'FLAGGED' && (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleModeration(m.id, m.bookTitle, 'TAKEDOWN')
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#B91C1C] px-3 py-1 text-xs font-bold text-[#FFFDF8] hover:bg-[#991B1B] cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Confirm Takedown
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleModeration(m.id, m.bookTitle, 'CLEARED')
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#14181F]/25 bg-[#FFFDF8] px-3 py-1 text-xs font-semibold hover:bg-[#EFE9DA] cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#0B6E4F]" />
                      Clear Flag
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
              <Banknote className="h-5 w-5 text-[#0B6E4F]" />
              M-Pesa B2C Creator Payout Batch (80%)
            </h2>
            <button
              type="button"
              disabled={payouts.every((p) => p.status === 'SETTLED')}
              onClick={handleSettleBatch}
              className="rounded-xl bg-[#0B6E4F] px-3.5 py-2 text-xs font-bold text-[#FFFDF8] transition hover:bg-[#08583E] disabled:opacity-45 cursor-pointer"
            >
              {payouts.every((p) => p.status === 'SETTLED')
                ? 'All Settled'
                : 'Settle Batch Now'}
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {payouts.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-[#14181F]/15 bg-[#F7F4EC]/60 p-3.5"
              >
                <div>
                  <p className="text-sm font-bold text-[#14181F]">
                    {p.teacherName}
                  </p>
                  <p className="font-code text-xs text-[#525C6A]">
                    {p.mpesaPhoneMasked} • Gross KES{' '}
                    {p.grossSalesKes.toLocaleString()} ({p.revSharePct}% split)
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-code text-sm font-bold text-[#14181F]">
                    KES {p.netPayoutKes.toLocaleString()}
                  </p>
                  <span
                    className={`font-code text-[10px] font-bold uppercase ${
                      p.status === 'SETTLED' ? 'text-[#0B6E4F]' : 'text-[#92620A]'
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Immutable Audit Log */}
      <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
            <ShieldAlert className="h-5 w-5 text-[#0B6E4F]" />
            Immutable Security &amp; Governance Audit Log
          </h2>
          <div className="inline-flex rounded-lg border border-[#14181F]/20 bg-[#F7F4EC] p-0.5 font-code text-xs">
            {(['ALL', 'BLOCKED_403', 'THROTTLED_429', 'ALLOWED'] as const).map(
              (f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setOutcomeFilter(f)}
                  className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                    outcomeFilter === f
                      ? 'bg-[#14181F] text-[#FFFDF8]'
                      : 'text-[#525C6A]'
                  }`}
                >
                  {f}
                </button>
              )
            )}
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {filteredLogs.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#14181F]/10 bg-[#F7F4EC]/50 px-3.5 py-2 font-code text-xs"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[#525C6A]">{entry.timestamp}</span>
                <span className="font-bold text-[#14181F]">
                  {entry.actorRole}
                </span>
                <span className="text-[#434B56]">{entry.action}</span>
                <span className="text-[#525C6A]">→ {entry.target}</span>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
                  entry.outcome === 'ALLOWED'
                    ? 'bg-[#0B6E4F]/15 text-[#0B6E4F]'
                    : entry.outcome === 'THROTTLED_429'
                      ? 'bg-[#C58B1E]/20 text-[#92620A]'
                      : 'bg-[#B91C1C]/15 text-[#B91C1C]'
                }`}
              >
                <FileWarning className="h-3 w-3" />
                {entry.outcome}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
