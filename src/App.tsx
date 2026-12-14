import {
  Activity,
  BookOpen,
  Building2,
  GraduationCap,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AnalyticsView } from '../modules/analytics-module/AnalyticsView.tsx';
import { InstitutionAdminView } from '../modules/institution-admin/InstitutionAdminView.tsx';
import {
  MarketingPages,
  type MarketingRoute,
} from '../modules/marketing-module/MarketingPages.tsx';
import { PlatformAdminView } from '../modules/platform-admin/PlatformAdminView.tsx';
import { StudentView } from '../modules/student-module/StudentView.tsx';
import { TeacherView } from '../modules/teacher-module/TeacherView.tsx';
import { loginRoleAccount, type AuthUserInfo } from './lib/api.ts';

type PortalRoute =
  | 'student'
  | 'teacher'
  | 'institution'
  | 'admin'
  | 'analytics'
  | MarketingRoute;

const ROLE_EMAILS: Record<
  'student' | 'teacher' | 'institution' | 'admin' | 'analytics',
  string
> = {
  student: 'amina@rva.ac.ke',
  teacher: 'grace.wambui@rva.ac.ke',
  institution: 'principal@rva.ac.ke',
  admin: 'ops@mtihani.ke',
  analytics: 'analytics@mtihani.ke',
};

function parseRoute(pathname: string): PortalRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/student':
      return 'student';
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

export function App() {
  const [route, setRoute] = useState<PortalRoute>(() =>
    parseRoute(window.location.pathname)
  );
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUserInfo | null>(null);

  const ensureAuthForView = useCallback(async (target: PortalRoute) => {
    if (
      target === 'for-teachers' ||
      target === 'for-institutions' ||
      target === 'trust'
    ) {
      return;
    }
    const email = ROLE_EMAILS[target];
    try {
      const resp = await loginRoleAccount(email, 'Mtihani2026!');
      setToken(resp.token);
      setUser(resp.user);
    } catch {
      // ignore initial auth error
    }
  }, []);

  useEffect(() => {
    void ensureAuthForView(route);
  }, [ensureAuthForView, route]);

  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (next: PortalRoute) => {
    window.history.pushState(null, '', `/${next}`);
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen pb-14">
      <nav className="sticky top-0 z-40 border-b-2 border-[#14181F] bg-[#FFFDF8]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg bg-[#14181F] px-2.5 py-1 font-code text-xs font-bold text-[#FFFDF8]">
              MTIHANI v2
            </span>
            <span className="hidden font-editorial text-lg font-bold text-[#14181F] sm:inline">
              Gate 4 Production Suite
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'student', label: 'Student View', icon: BookOpen },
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
          </div>
        </div>
      </nav>

      {route === 'student' && <StudentView token={token} user={user} />}
      {route === 'teacher' && <TeacherView token={token} />}
      {route === 'institution' && <InstitutionAdminView token={token} />}
      {route === 'admin' && <PlatformAdminView token={token} />}
      {route === 'analytics' && <AnalyticsView token={token} />}
      {(route === 'for-teachers' ||
        route === 'for-institutions' ||
        route === 'trust') && (
        <MarketingPages page={route} onNavigatePortal={navigate} />
      )}
    </div>
  );
}
