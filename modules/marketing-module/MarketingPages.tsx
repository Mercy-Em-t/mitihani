import {
  ArrowRight,
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';

export type MarketingRoute = 'for-teachers' | 'for-institutions' | 'trust';

interface MarketingPagesProps {
  page: MarketingRoute;
  onNavigatePortal: (
    target: 'teacher' | 'institution' | 'for-teachers' | 'for-institutions' | 'trust'
  ) => void;
}

export function MarketingPages({ page, onNavigatePortal }: MarketingPagesProps) {
  if (page === 'for-teachers') {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
        {/* Hero */}
        <header className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-8 shadow-[6px_6px_0px_#14181F]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0B6E4F]/30 bg-[#0B6E4F]/10 px-3 py-1 font-code text-xs font-bold uppercase text-[#0B6E4F]">
            <Sparkles className="h-3.5 w-3.5" />
            Mtihani For Teachers &amp; Private Tutors
          </span>
          <h1 className="mt-4 font-editorial text-4xl font-bold tracking-tight text-[#14181F] sm:text-5xl">
            &ldquo;Kama umefail Number 2, simama!&rdquo; — Now see which exact
            distractor fooled your class before the bell rings.
          </h1>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[#434B56]">
            Stop spending Friday evenings hand-marking stacked foolscaps. Run
            timed KCPE, KCSE, KPSEA &amp; KJSEA drills, lock marking schemes until
            everyone submits, see per-question trap clustering, and earn{' '}
            <strong>80% via M-Pesa</strong> when learners buy your Digital
            Revision Books.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigatePortal('teacher')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0B6E4F] px-5 py-3 text-sm font-bold text-[#FFFDF8] shadow-[3px_3px_0px_#14181F] transition hover:bg-[#08583E] cursor-pointer"
            >
              Launch Teacher View Demo
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('for-institutions')}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-[#14181F] bg-[#F7F4EC] px-5 py-3 text-sm font-bold text-[#14181F] hover:bg-[#EFE9DA] cursor-pointer"
            >
              Running a School or Tuition Center?
            </button>
          </div>
        </header>

        {/* 3 Value Pillars */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6">
            <BarChart3 className="h-6 w-6 text-[#B91C1C]" />
            <h2 className="mt-3 font-editorial text-2xl font-bold text-[#14181F]">
              Distractor Magnet Heatmaps
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#434B56]">
              Mtihani unshuffles every student&apos;s options back to canonical
              IDs so you immediately know:{' '}
              <em>&ldquo;52% of my class picked Trap C on Q2&rdquo;</em>—and
              generates a 1-click remedial quiz in 10 seconds.
            </p>
          </div>
          <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6">
            <Users className="h-6 w-6 text-[#0B6E4F]" />
            <h2 className="mt-3 font-editorial text-2xl font-bold text-[#14181F]">
              Teacher-Initiated Classrooms
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#434B56]">
              Only students you invite via Admission-bound codes or your
              6-digit PIN enter your class. Outsiders and rival tutors can never
              peek into your roster or scripts.
            </p>
          </div>
          <div className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6">
            <Award className="h-6 w-6 text-[#C58B1E]" />
            <h2 className="mt-3 font-editorial text-2xl font-bold text-[#14181F]">
              Sell Digital Jesma Books (80% Split)
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#434B56]">
              Publish topical KCSE/CBC books with worked step-by-step schemes
              and per-option rationales. Parents pay via M-Pesa STK Push; we
              settle 80% directly to your phone.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (page === 'for-institutions') {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
        <header className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-8 shadow-[6px_6px_0px_#14181F]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#14181F]/30 bg-[#14181F] px-3 py-1 font-code text-xs font-bold uppercase text-[#FFFDF8]">
            <Building2 className="h-3.5 w-3.5 text-[#C58B1E]" />
            Mtihani For Schools &amp; Tuition Chains
          </span>
          <h1 className="mt-4 font-editorial text-4xl font-bold tracking-tight text-[#14181F] sm:text-5xl">
            Zero Student Poaching. Zero 8:00 a.m. Marking-Scheme Leaks.
          </h1>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[#434B56]">
            Give your Principal and Heads of Department live stream mastery
            analytics, institution staff verification codes, hard tenant
            isolation, and built-in Kenya DPA 2019 minor guardian consent.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigatePortal('institution')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#14181F] px-5 py-3 text-sm font-bold text-[#FFFDF8] shadow-[3px_3px_0px_#0B6E4F] transition hover:bg-[#272E3A] cursor-pointer"
            >
              Open Institution Admin View
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigatePortal('trust')}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-[#14181F] bg-[#F7F4EC] px-5 py-3 text-sm font-bold text-[#14181F] hover:bg-[#EFE9DA] cursor-pointer"
            >
              Inspect Security &amp; DPA Architecture
            </button>
          </div>
        </header>

        {/* Transparent B2B Pricing */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              tier: 'Starter 60',
              price: 'KES 4,500 / mo',
              desc: 'Built for independent weekend tuition hubs & subject clinics.',
              bullets: [
                'Up to 60 active student seats',
                '3 verified teacher accounts',
                '8:00 a.m. collective embargo windows',
                'Simama distractor heatmaps + CSV',
              ],
            },
            {
              tier: 'Academy 300',
              price: 'KES 15,000 / mo',
              desc: 'Our flagship plan for secondary schools & multi-stream tuition centers.',
              bullets: [
                'Up to 300 active student seats',
                'Cross-stream Principal oversight',
                'Rotating Staff Verification Codes',
                'Kenya DPA 2019 guardian OTP registry',
              ],
              featured: true,
            },
            {
              tier: 'Enterprise Network',
              price: 'Custom Annual',
              desc: 'Multi-campus school networks & county assessment mocks.',
              bullets: [
                'Unlimited campus branches & streams',
                'Dedicated PgBouncer Postgres pool',
                'Dynamic Form A/B question variants',
                'Priority SLA + M-Pesa consolidated billing',
              ],
            },
          ].map((plan) => (
            <div
              key={plan.tier}
              className={`flex flex-col justify-between rounded-2xl border-2 p-6 ${
                plan.featured
                  ? 'border-[#0B6E4F] bg-[#FFFDF8] shadow-[5px_5px_0px_#0B6E4F]'
                  : 'border-[#14181F] bg-[#FFFDF8]'
              }`}
            >
              <div>
                <span className="font-code text-xs font-bold uppercase text-[#0B6E4F]">
                  {plan.tier}
                </span>
                <p className="mt-2 font-editorial text-3xl font-bold text-[#14181F]">
                  {plan.price}
                </p>
                <p className="mt-2 text-xs text-[#434B56]">{plan.desc}</p>
                <ul className="mt-4 space-y-2 text-xs text-[#14181F]">
                  {plan.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0B6E4F]" />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onNavigatePortal('institution')}
                className="mt-6 w-full rounded-xl bg-[#14181F] px-4 py-2.5 text-xs font-bold text-[#FFFDF8] hover:bg-[#0B6E4F] cursor-pointer"
              >
                Preview {plan.tier} Console
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <header className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-8 shadow-[6px_6px_0px_#14181F]">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0B6E4F]/30 bg-[#0B6E4F]/10 px-3 py-1 font-code text-xs font-bold uppercase text-[#0B6E4F]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Public Trust, Exam Integrity &amp; Data Protection
        </span>
        <h1 className="mt-4 font-editorial text-4xl font-bold text-[#14181F]">
          How Mtihani Protects Question Banks, Teachers &amp; Minors
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#434B56]">
          Platform Administration and Internal Interaction Analytics stay strictly
          internal—never exposed publicly. This page documents our verifiable
          safeguards for principals, parents, and EdTech diligence reviewers.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {[
          {
            icon: Lock,
            title: 'Server-Only Keys & 8:00 a.m. Embargoes',
            body: 'Pre-sit endpoints strip all answers, explanations, and distractors. Collective school tests return only the score receipt until the window closes or the teacher clicks Release.',
          },
          {
            icon: Users,
            title: 'Teacher-Initiated Isolation & Verified Lecturers',
            body: 'No open roster browsing. Students join strictly via teacher-issued bound Admission invites or rotating 6-digit PINs, while all lecturers pass TSC/institution verification.',
          },
          {
            icon: ShieldCheck,
            title: '80/20 Soft Honor Guard (No Heavy Webcam Spying)',
            body: 'Prevents copy, paste, print, DevTools, and accidental exit navigation while logging focus leaves, fullscreen breaks, and split-screen checks transparently.',
          },
          {
            icon: BarChart3,
            title: 'Kenya DPA 2019 & Zero-PII Analytics Boundary',
            body: 'Under-18 learners require guardian OTP consent before classroom activation. Product analytics run strictly on HMAC-hashed IDs with zero names, emails, or phone numbers.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6"
            >
              <Icon className="h-6 w-6 text-[#0B6E4F]" />
              <h2 className="mt-3 font-editorial text-2xl font-bold text-[#14181F]">
                {card.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#434B56]">
                {card.body}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
