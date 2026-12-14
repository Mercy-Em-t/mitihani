import {
  Activity,
  BookOpen,
  Building2,
  GraduationCap,
  KeyRound,
  LogIn,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { MarketingRoute } from '../modules/marketing-module/MarketingPages.tsx';
import {
  fetchCurrentAuthUser,
  loginRoleAccount,
  registerLecturerAccount,
  registerStudentAccount,
  type AuthUserInfo,
} from './lib/api.ts';

const StudentView = lazy(() =>
  import('../modules/student-module/StudentView.tsx').then((m) => ({
    default: m.StudentView,
  }))
);
const TeacherView = lazy(() =>
  import('../modules/teacher-module/TeacherView.tsx').then((m) => ({
    default: m.TeacherView,
  }))
);
const InstitutionAdminView = lazy(() =>
  import('../modules/institution-admin/InstitutionAdminView.tsx').then((m) => ({
    default: m.InstitutionAdminView,
  }))
);
const PlatformAdminView = lazy(() =>
  import('../modules/platform-admin/PlatformAdminView.tsx').then((m) => ({
    default: m.PlatformAdminView,
  }))
);
const AnalyticsView = lazy(() =>
  import('../modules/analytics-module/AnalyticsView.tsx').then((m) => ({
    default: m.AnalyticsView,
  }))
);
const MarketingPages = lazy(() =>
  import('../modules/marketing-module/MarketingPages.tsx').then((m) => ({
    default: m.MarketingPages,
  }))
);

type PortalRoute =
  | 'student'
  | 'teacher'
  | 'institution'
  | 'admin'
  | 'analytics'
  | MarketingRoute;

const STORAGE_TOKEN_KEY = 'mtihani_auth_token';
const DEMO_SWITCHER_DISABLED = import.meta.env.VITE_DISABLE_DEMO_SWITCHER === 'true';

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

const REQUIRED_ROLE_FOR_PORTAL: Record<
  'student' | 'teacher' | 'institution' | 'admin' | 'analytics',
  string[]
> = {
  student: ['STUDENT'],
  teacher: ['VERIFIED_LECTURER'],
  institution: ['INSTITUTION_ADMIN'],
  admin: ['PLATFORM_ADMIN'],
  analytics: ['ANALYTICS_REPORTER', 'PLATFORM_ADMIN'],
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

function isPortalRoute(
  r: PortalRoute
): r is 'student' | 'teacher' | 'institution' | 'admin' | 'analytics' {
  return (
    r === 'student' ||
    r === 'teacher' ||
    r === 'institution' ||
    r === 'admin' ||
    r === 'analytics'
  );
}

function RouteFallback() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <div className="h-44 animate-pulse rounded-2xl border-2 border-[#14181F]/15 bg-[#FFFDF8]" />
    </section>
  );
}

export function App() {
  const [route, setRoute] = useState<PortalRoute>(() =>
    parseRoute(window.location.pathname)
  );
  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<AuthUserInfo | null>(null);
  const [manualSession, setManualSession] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'student-register' | 'lecturer-register'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [regName, setRegName] = useState('');
  const [regAdmNo, setRegAdmNo] = useState('');
  const [regGuardianPhone, setRegGuardianPhone] = useState('');
  const [regSubject, setRegSubject] = useState('Mathematics');
  const [regTsc, setRegTsc] = useState('');
  const [regStaffCode, setRegStaffCode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const applySession = useCallback(
    (nextToken: string | null, nextUser: AuthUserInfo | null, isManual: boolean) => {
      setToken(nextToken);
      setUser(nextUser);
      setManualSession(isManual);
      try {
        if (nextToken) localStorage.setItem(STORAGE_TOKEN_KEY, nextToken);
        else localStorage.removeItem(STORAGE_TOKEN_KEY);
      } catch {
        // ignore storage restrictions
      }
    },
    []
  );

  // Restore saved session on boot if present
  useEffect(() => {
    let active = true;
    const saved = token;
    if (!saved || user) return;
    void fetchCurrentAuthUser(saved)
      .then((res) => {
        if (!active) return;
        setUser(res.user);
      })
      .catch(() => {
        if (!active) return;
        applySession(null, null, false);
      });
    return () => {
      active = false;
    };
  }, [applySession, token, user]);

  // Smooth demo auto-switcher only when not signed into a manual session
  const ensureDemoForView = useCallback(
    async (target: PortalRoute) => {
      if (DEMO_SWITCHER_DISABLED || manualSession || !isPortalRoute(target)) {
        return;
      }
      const allowed = REQUIRED_ROLE_FOR_PORTAL[target];
      if (user && allowed.includes(user.role)) {
        return;
      }
      const email = ROLE_EMAILS[target];
      try {
        const resp = await loginRoleAccount(email, 'Mtihani2026!');
        applySession(resp.token, resp.user, false);
      } catch {
        // ignore initial auto-auth error
      }
    },
    [applySession, manualSession, user]
  );

  useEffect(() => {
    void ensureDemoForView(route);
  }, [ensureDemoForView, route]);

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

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const resp = await loginRoleAccount(emailInput.trim(), passwordInput);
      applySession(resp.token, resp.user, true);
      setAuthModalOpen(false);
      setPasswordInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegisterStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const resp = await registerStudentAccount({
        name: regName.trim(),
        email: emailInput.trim(),
        password: passwordInput,
        admissionNumber: regAdmNo.trim(),
        guardianPhone: regGuardianPhone.trim() || undefined,
      });
      applySession(resp.token, resp.user, true);
      setAuthModalOpen(false);
      setPasswordInput('');
      navigate('student');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Student registration failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegisterLecturer = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const resp = await registerLecturerAccount({
        name: regName.trim(),
        email: emailInput.trim(),
        password: passwordInput,
        subjectFocus: regSubject.trim(),
        tscNumber: regTsc.trim(),
        staffVerificationCode: regStaffCode.trim() || undefined,
      });
      applySession(resp.token, resp.user, true);
      setAuthModalOpen(false);
      setPasswordInput('');
      navigate('teacher');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDemoQuickSwitch = async (
    target: 'student' | 'teacher' | 'institution' | 'admin' | 'analytics'
  ) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const resp = await loginRoleAccount(ROLE_EMAILS[target], 'Mtihani2026!');
      applySession(resp.token, resp.user, false);
      setAuthModalOpen(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Demo sign-in failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    applySession(null, null, true);
    setAuthModalOpen(true);
  };

  const portalRequiresRole = isPortalRoute(route) ? REQUIRED_ROLE_FOR_PORTAL[route] : null;
  const roleMismatch =
    Boolean(portalRequiresRole) && (!user || !portalRequiresRole!.includes(user.role));

  return (
    <div className="min-h-screen pb-14">
      <nav className="sticky top-0 z-40 border-b-2 border-[#14181F] bg-[#FFFDF8]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg bg-[#14181F] px-2.5 py-1 font-code text-xs font-bold text-[#FFFDF8]">
              MTIHANI v2
            </span>
            <span className="hidden font-editorial text-lg font-bold text-[#14181F] sm:inline">
              CMS &amp; Production Suite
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

            <span className="mx-1 hidden h-5 w-px bg-[#14181F]/20 sm:inline-block" />

            {user ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B6E4F]/30 bg-[#0B6E4F]/10 px-2.5 py-1.5 font-code text-[11px] font-bold text-[#0B6E4F] cursor-pointer"
                  title="Account & Sign In"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {user.name.split(' ')[0]} ({user.role === 'VERIFIED_LECTURER' ? 'LECTURER' : user.role})
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="rounded-lg border border-[#14181F]/20 bg-[#FFFDF8] p-1.5 text-[#434B56] hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#14181F] px-3 py-1.5 text-xs font-bold text-[#FFFDF8] cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Role Access Guard Rail when signed out or mismatched in Manual/Production mode */}
      {roleMismatch && isPortalRoute(route) && (
        <div className="mx-auto mt-6 max-w-4xl px-4">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border-2 border-[#C58B1E] bg-[#FFFDF8] p-5 shadow-[4px_4px_0px_#14181F] sm:flex-row sm:items-center">
            <div>
              <p className="font-code text-xs font-bold uppercase text-[#92620A]">
                Role Rail Active
              </p>
              <p className="mt-1 text-sm font-semibold text-[#14181F]">
                {user
                  ? `Signed in as ${user.name} (${user.role}). This portal requires ${REQUIRED_ROLE_FOR_PORTAL[route].join(' or ')}.`
                  : `Sign in to access the ${route.toUpperCase()} portal.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!DEMO_SWITCHER_DISABLED && (
                <button
                  type="button"
                  onClick={() => void handleDemoQuickSwitch(route)}
                  disabled={authBusy}
                  className="rounded-xl border border-[#14181F] bg-[#F7F4EC] px-3.5 py-2 text-xs font-bold text-[#14181F] cursor-pointer"
                >
                  Demo Mode: Switch Role
                </button>
              )}
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B6E4F] px-4 py-2 text-xs font-bold text-[#FFFDF8] cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Sign In with Email
              </button>
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={<RouteFallback />}>
        {route === 'student' && <StudentView token={token} user={user} />}
        {route === 'teacher' && (!roleMismatch ? <TeacherView token={token} /> : null)}
        {route === 'institution' &&
          (!roleMismatch ? <InstitutionAdminView token={token} /> : null)}
        {route === 'admin' && (!roleMismatch ? <PlatformAdminView token={token} /> : null)}
        {route === 'analytics' && (!roleMismatch ? <AnalyticsView token={token} /> : null)}
        {(route === 'for-teachers' ||
          route === 'for-institutions' ||
          route === 'trust') && (
          <MarketingPages page={route} onNavigatePortal={navigate} />
        )}
      </Suspense>

      {/* REAL AUTHENTICATION & LECTURER REGISTRATION MODAL */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14181F]/65 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-[#14181F] bg-[#FFFDF8] p-6 shadow-[6px_6px_0px_#14181F]">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl font-bold text-[#14181F]">
                Mtihani Account Access
              </h2>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="rounded-lg p-1 hover:bg-[#F7F4EC] cursor-pointer"
                aria-label="Close sign in dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex gap-1.5 rounded-xl border border-[#14181F]/15 bg-[#F7F4EC] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setAuthError(null);
                }}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                  authTab === 'login' ? 'bg-[#14181F] text-[#FFFDF8]' : 'text-[#434B56]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('student-register');
                  setAuthError(null);
                }}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                  authTab === 'student-register' ? 'bg-[#14181F] text-[#FFFDF8]' : 'text-[#434B56]'
                }`}
              >
                Student Sign Up
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('lecturer-register');
                  setAuthError(null);
                }}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                  authTab === 'lecturer-register' ? 'bg-[#14181F] text-[#FFFDF8]' : 'text-[#434B56]'
                }`}
              >
                Lecturer Sign Up
              </button>
            </div>

            {authError && (
              <p className="mt-3 rounded-lg border border-[#B91C1C]/40 bg-[#B91C1C]/10 px-3 py-2 text-xs text-[#B91C1C]">
                {authError}
              </p>
            )}

            {authTab === 'login' ? (
              <form onSubmit={(e) => void handleLoginSubmit(e)} className="mt-4 space-y-3">
                <label className="block">
                  <span className="font-code text-[11px] font-bold uppercase text-[#525C6A]">
                    Email
                  </span>
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="grace.wambui@rva.ac.ke"
                    className="mt-1 w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="font-code text-[11px] font-bold uppercase text-[#525C6A]">
                    Password
                  </span>
                  <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1 w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-xl bg-[#0B6E4F] py-2.5 text-sm font-bold text-[#FFFDF8] cursor-pointer disabled:opacity-50"
                >
                  {authBusy ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            ) : authTab === 'student-register' ? (
              <form onSubmit={(e) => void handleRegisterStudent(e)} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Full Name (e.g. Wanjiku Kamau)"
                  className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Email Address"
                  className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={regAdmNo}
                    onChange={(e) => setRegAdmNo(e.target.value)}
                    placeholder="Admission No. (e.g. ADM-2099)"
                    className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={regGuardianPhone}
                    onChange={(e) => setRegGuardianPhone(e.target.value)}
                    placeholder="Guardian Phone (optional)"
                    className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-xl bg-[#0B6E4F] py-2.5 text-sm font-bold text-[#FFFDF8] cursor-pointer disabled:opacity-50"
                >
                  {authBusy ? 'Creating account...' : 'Create Student Account'}
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleRegisterLecturer(e)} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Full Name (e.g. Mwalimu Peter)"
                  className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Work Email"
                  className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={regSubject}
                    onChange={(e) => setRegSubject(e.target.value)}
                    placeholder="Subject Focus"
                    className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={regTsc}
                    onChange={(e) => setRegTsc(e.target.value)}
                    placeholder="TSC Number"
                    className="rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                  />
                </div>
                <input
                  type="text"
                  value={regStaffCode}
                  onChange={(e) => setRegStaffCode(e.target.value)}
                  placeholder="Institution Staff Code (optional, e.g. RVA-STAFF-2026)"
                  className="w-full rounded-xl border border-[#14181F]/25 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-xl bg-[#0B6E4F] py-2.5 text-sm font-bold text-[#FFFDF8] cursor-pointer disabled:opacity-50"
                >
                  {authBusy ? 'Creating account...' : 'Create Lecturer Account'}
                </button>
              </form>
            )}

            {!DEMO_SWITCHER_DISABLED && (
              <div className="mt-5 border-t border-[#14181F]/15 pt-4">
                <p className="font-code text-[10px] font-bold uppercase text-[#525C6A]">
                  Quick Demo Accounts
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(
                    [
                      ['student', 'Amina (Student)'],
                      ['teacher', 'Mwalimu Grace'],
                      ['institution', 'Principal (RVA)'],
                      ['admin', 'Platform Admin'],
                      ['analytics', 'Analytics'],
                    ] as const
                  ).map(([r, label]) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => void handleDemoQuickSwitch(r)}
                      className="rounded-lg border border-[#14181F]/20 bg-[#F7F4EC] px-2.5 py-1 text-[11px] font-bold hover:border-[#14181F] cursor-pointer"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
