import {
  Activity,
  Building2,
  ExternalLink,
  GraduationCap,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AnalyticsView } from '../modules/analytics-module/AnalyticsView.tsx';
import { InstitutionAdminView } from '../modules/institution-admin/InstitutionAdminView.tsx';
import {
  MarketingPages,
  type MarketingRoute,
} from '../modules/marketing-module/MarketingPages.tsx';
import { PlatformAdminView } from '../modules/platform-admin/PlatformAdminView.tsx';
import { TeacherView } from '../modules/teacher-module/TeacherView.tsx';

type PortalRoute =
  | 'teacher'
  | 'institution'
  | 'admin'
  | 'analytics'
  | MarketingRoute;

function parseRoute(pathname: string): PortalRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/institution':
      return 'institution';
    case '/admin':
      return 'admin';
    case '/analytics':
      return 'analytics';
    case '/for-teachers':
      return 'for-teachers';
    case '/for-institutions':
      return 'for-institutions';
    case '/trust':
      return 'trust';
    case '/teacher':
    default:
      return 'teacher';
  }
}

function routeToPath(r: PortalRoute): string {
  return `/${r}`;
}

export function App() {
  const [route, setRoute] = useState<PortalRoute>(() =>
    parseRoute(window.location.pathname)
  );

  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (next: PortalRoute) => {
    window.history.pushState(null, '', routeToPath(next));
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen pb-14">
      {/* Top Separated-Module Switcher Bar */}
      <nav className="sticky top-0 z-40 border-b-2 border-[#14181F] bg-[#FFFDF8]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg bg-[#14181F] px-2.5 py-1 font-code text-xs font-bold text-[#FFFDF8]">
              MTIHANI v2
            </span>
            <span className="hidden font-editorial text-lg font-bold text-[#14181F] sm:inline">
              Modular Portals &amp; Marketing Suite
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'teacher', label: 'Teacher View', icon: GraduationCap },
                { id: 'institution', label: 'Institution Admin', icon: Building2 },
                { id: 'admin', label: 'Platform Admin', icon: ShieldAlert },
                { id: 'analytics', label: 'Analytics View', icon: Activity },
              ] as const
            ).map((p) => {
              const Icon = p.icon;
              const active = route === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => navigate(p.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'border-[#0B6E4F] bg-[#0B6E4F] text-[#FFFDF8]'
                      : 'border-[#14181F]/20 bg-[#F7F4EC] text-[#14181F] hover:border-[#14181F]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {p.label}
                </button>
              );
            })}

            <span className="mx-1 hidden h-5 w-px bg-[#14181F]/20 sm:inline-block" />

            {(
              [
                { id: 'for-teachers', label: '/for-teachers', icon: Sparkles },
                { id: 'for-institutions', label: '/for-institutions', icon: Building2 },
                { id: 'trust', label: '/trust', icon: ShieldCheck },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = route === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => navigate(m.id)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-code text-[11px] font-bold transition cursor-pointer ${
                    active
                      ? 'border-[#14181F] bg-[#14181F] text-[#FFFDF8]'
                      : 'border-[#14181F]/15 bg-[#FFFDF8] text-[#434B56] hover:border-[#14181F]'
                  }`}
                >
                  <Icon className="h-3 w-3 text-[#C58B1E]" />
                  {m.label}
                </button>
              );
            })}

            <a
              href="http://localhost:4000/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[#0B6E4F]/40 bg-[#0B6E4F]/10 px-2.5 py-1.5 font-code text-[11px] font-bold text-[#0B6E4F] hover:bg-[#0B6E4F] hover:text-[#FFFDF8]"
              title="Open untouched v1 Student Prototype on port 4000"
            >
              Student Hall v1
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </nav>

      {/* Strictly Decoupled Portal Views & Marketing Pages */}
      {route === 'teacher' && <TeacherView />}
      {route === 'institution' && <InstitutionAdminView />}
      {route === 'admin' && <PlatformAdminView />}
      {route === 'analytics' && <AnalyticsView />}
      {(route === 'for-teachers' ||
        route === 'for-institutions' ||
        route === 'trust') && (
        <MarketingPages page={route} onNavigatePortal={navigate} />
      )}
    </div>
  );
}
