import {
  Activity,
  AlertTriangle,
  Bot,
  Filter,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  isAnalyticsPayloadPiiFree,
  SEED_AGENT_RECOMMENDATIONS,
  SEED_ANOMALY_ALERTS,
  SEED_FUNNEL_STAGES,
  SEED_QUESTION_FRICTION,
  type AdrTrack,
  type AgentAdrRecommendation,
  type RecommendationStatus,
} from '../core-engine/index.ts';

export function AnalyticsView() {
  const [recommendations, setRecommendations] = useState<AgentAdrRecommendation[]>(
    SEED_AGENT_RECOMMENDATIONS
  );
  const [trackFilter, setTrackFilter] = useState<'ALL' | AdrTrack>('ALL');

  const piiFreeVerified = useMemo(
    () =>
      isAnalyticsPayloadPiiFree({
        funnel: SEED_FUNNEL_STAGES,
        friction: SEED_QUESTION_FRICTION,
        anomalies: SEED_ANOMALY_ALERTS,
        recommendations,
      }),
    [recommendations]
  );

  const cycleStatus = (id: string) => {
    const order: RecommendationStatus[] = ['OPEN', 'SCHEDULED', 'SHIPPED'];
    setRecommendations((prev) =>
      prev.map((rec) => {
        if (rec.id !== id) return rec;
        const nextIdx = (order.indexOf(rec.status) + 1) % order.length;
        return { ...rec, status: order[nextIdx] };
      })
    );
  };

  const visibleRecs = recommendations.filter((r) =>
    trackFilter === 'ALL' ? true : r.track === trackFilter
  );

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Masthead + Zero-PII Badge */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[4px_4px_0px_#14181F] lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#0B6E4F] px-2.5 py-1 font-code text-xs font-bold uppercase text-[#FFFDF8]">
              Analytics View
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#0B6E4F]/30 bg-[#0B6E4F]/10 px-2.5 py-1 font-code text-xs font-bold text-[#0B6E4F]">
              <Lock className="h-3.5 w-3.5" />
              DB Role: mtihani_analytics_ro •{' '}
              {piiFreeVerified ? 'Zero-PII Verified' : 'PII Violation!'}
            </span>
          </div>
          <h1 className="mt-2 font-editorial text-3xl font-bold text-[#14181F]">
            Interaction Patterns &amp; Autonomous Analytics Agent
          </h1>
          <p className="mt-1 text-sm text-[#434B56]">
            Tracks pseudonymized student/teacher journeys, option-flip hesitation,
            anomaly triggers, and weekly Additive / Deductive / Reinforcement actions.
          </p>
        </div>

        <div className="rounded-xl border border-[#14181F]/15 bg-[#F7F4EC] px-4 py-3 text-xs">
          <p className="flex items-center gap-1.5 font-code font-bold text-[#14181F]">
            <ShieldCheck className="h-4 w-4 text-[#0B6E4F]" />
            Kenya DPA Guardrail Active
          </p>
          <p className="mt-1 text-[#525C6A]">
            Names, emails, phones &amp; AdmNos are stripped before query access.
          </p>
        </div>
      </div>

      {/* Funnel Conversion */}
      <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
        <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
          <Activity className="h-5 w-5 text-[#0B6E4F]" />
          Pseudonymous Student &amp; Viral Challenge Funnel (Last 7 Days)
        </h2>
        <div className="mt-4 space-y-2.5">
          {SEED_FUNNEL_STAGES.map((stage) => (
            <div key={stage.stage} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#14181F]">
                  {stage.label}{' '}
                  <span className="font-code text-[#525C6A]">
                    ({stage.stage})
                  </span>
                </span>
                <span className="font-code font-bold text-[#14181F]">
                  {stage.actorCount.toLocaleString()} actors •{' '}
                  <span className="text-[#0B6E4F]">{stage.conversionPct}%</span>
                  {stage.dropOffPct > 0 && (
                    <span className="text-[#B91C1C]">
                      {' '}
                      (-{stage.dropOffPct}% step drop)
                    </span>
                  )}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F7F4EC]">
                <div
                  className="h-full rounded-full bg-[#0B6E4F]"
                  style={{ width: `${Math.min(100, stage.conversionPct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cognitive Friction Table + Active Anomalies */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
          <h2 className="font-editorial text-xl font-bold text-[#14181F]">
            Question Dwell Time &amp; Option-Flip Hesitation
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#14181F]/15 font-code uppercase text-[#525C6A]">
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Fail %</th>
                  <th className="py-2 pr-3">Median Dwell</th>
                  <th className="py-2 pr-3">Flipped Ans</th>
                  <th className="py-2">Right→Wrong</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#14181F]/10">
                {SEED_QUESTION_FRICTION.map((row) => (
                  <tr key={row.questionNumber}>
                    <td className="py-2.5 pr-3">
                      <span className="font-code font-bold text-[#14181F]">
                        Q{row.questionNumber}
                      </span>{' '}
                      <span className="text-[#434B56]">{row.topic}</span>
                    </td>
                    <td className="py-2.5 pr-3 font-code font-bold text-[#B91C1C]">
                      {row.failRatePct}%
                    </td>
                    <td className="py-2.5 pr-3 font-code">
                      {row.medianDwellSec}s
                    </td>
                    <td className="py-2.5 pr-3 font-code">
                      {row.optionChangeRatePct}%
                    </td>
                    <td className="py-2.5 font-code font-bold text-[#92620A]">
                      {row.rightToWrongFlipPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
            <AlertTriangle className="h-5 w-5 text-[#C58B1E]" />
            Triggered Anomaly Alerts
          </h2>
          <div className="mt-4 space-y-3">
            {SEED_ANOMALY_ALERTS.map((anom) => (
              <div
                key={anom.id}
                className="rounded-xl border border-[#14181F]/15 bg-[#F7F4EC]/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-code text-xs font-bold text-[#14181F]">
                    {anom.id}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-code text-[10px] font-bold ${
                      anom.severity === 'HIGH'
                        ? 'bg-[#B91C1C]/15 text-[#B91C1C]'
                        : anom.severity === 'MEDIUM'
                          ? 'bg-[#C58B1E]/20 text-[#92620A]'
                          : 'bg-[#0B6E4F]/15 text-[#0B6E4F]'
                    }`}
                  >
                    {anom.severity}
                  </span>
                </div>
                <p className="mt-1 text-xs font-bold text-[#14181F]">
                  {anom.title}
                </p>
                <p className="mt-1 text-[11px] text-[#434B56]">
                  {anom.metricSummary}
                </p>
                <p className="mt-1.5 font-code text-[11px] text-[#0B6E4F]">
                  Action: {anom.recommendedAction}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Autonomous Analytics Agent Weekly ADR Report */}
      <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-[#14181F]">
            <Bot className="h-5 w-5 text-[#0B6E4F]" />
            Autonomous Agent Weekly ADR Briefing (`mtihani-analytics-reporter`)
          </h2>
          <div className="inline-flex items-center gap-1 rounded-lg border border-[#14181F]/20 bg-[#F7F4EC] p-0.5 font-code text-xs">
            <Filter className="ml-2 h-3.5 w-3.5 text-[#525C6A]" />
            {(['ALL', 'ADDITIVE', 'DEDUCTIVE', 'REINFORCEMENT'] as const).map(
              (t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTrackFilter(t)}
                  className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                    trackFilter === t
                      ? 'bg-[#14181F] text-[#FFFDF8]'
                      : 'text-[#525C6A]'
                  }`}
                >
                  {t}
                </button>
              )
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {visibleRecs.map((rec) => (
            <article
              key={rec.id}
              className="flex flex-col justify-between rounded-xl border border-[#14181F]/15 bg-[#F7F4EC]/70 p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-[#14181F] px-2 py-0.5 font-code text-[10px] font-bold text-[#FFFDF8]">
                    {rec.track}
                  </span>
                  <button
                    type="button"
                    onClick={() => cycleStatus(rec.id)}
                    className={`rounded px-2 py-0.5 font-code text-[10px] font-bold cursor-pointer ${
                      rec.status === 'SHIPPED'
                        ? 'bg-[#0B6E4F]/15 text-[#0B6E4F]'
                        : rec.status === 'SCHEDULED'
                          ? 'bg-[#C58B1E]/20 text-[#92620A]'
                          : 'border border-[#14181F]/25 bg-[#FFFDF8] text-[#14181F]'
                    }`}
                    title="Click to cycle tracking status"
                  >
                    {rec.status}
                  </button>
                </div>
                <h3 className="mt-2.5 font-editorial text-lg font-bold text-[#14181F]">
                  {rec.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#434B56]">
                  <strong>Observed Evidence:</strong> {rec.evidence}
                </p>
              </div>
              <p className="mt-3 border-t border-[#14181F]/10 pt-2 font-code text-[11px] font-semibold text-[#0B6E4F]">
                Expected Impact: {rec.expectedImpact}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
