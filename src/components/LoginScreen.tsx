import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  GraduationCap,
  Leaf,
  Loader2,
  Lock,
  ShieldCheck,
  Store,
  UserCheck,
} from 'lucide-react';
import {
  bootstrapAdminAccount,
  fetchAuthStatus,
  loginAccount,
  registerAccount,
} from '../api/ecotrackApi';
import { AuthSession, AuthStatusInfo, ManagedAccount, UserRole } from '../types';

interface LoginScreenProps {
  onLogin: (session: AuthSession) => void;
  approvedShopsCount: number;
  pendingShopProposalsCount: number;
}

const HERO_IMAGE_URL = '/src/assets/images/hero_eco_campus_1795965263151.jpg';

const SIGNIN_ROLE_OPTIONS: Array<{
  role: UserRole;
  label: string;
  note: string;
  icon: typeof GraduationCap;
}> = [
  {
    role: 'student',
    label: 'Student / Staff',
    note: 'Campus member',
    icon: GraduationCap,
  },
  {
    role: 'vendor',
    label: 'Shop Manager',
    note: 'Shop & supplies',
    icon: Store,
  },
  {
    role: 'admin',
    label: 'Campus Manager',
    note: 'Shop proposals',
    icon: Building2,
  },
  {
    role: 'officer',
    label: 'GreenTeam Leader',
    note: 'Rules & reports',
    icon: UserCheck,
  },
  {
    role: 'superadmin',
    label: 'Website Admin',
    note: 'Locked · ADMIN',
    icon: ShieldCheck,
  },
];

const APPLY_ROLE_OPTIONS: Array<{
  role: Exclude<UserRole, 'superadmin'>;
  label: string;
  tag: string;
  orgLabel: string;
  orgPlaceholder: string;
  icon: typeof GraduationCap;
}> = [
  {
    role: 'student',
    label: 'Student / Staff',
    tag: 'Instant',
    orgLabel: 'Department (optional)',
    orgPlaceholder: 'e.g. Biology or Staff',
    icon: GraduationCap,
  },
  {
    role: 'vendor',
    label: 'Shop Manager',
    tag: 'Needs approval',
    orgLabel: 'Shop Name',
    orgPlaceholder: 'e.g. Commons Cafe',
    icon: Store,
  },
  {
    role: 'admin',
    label: 'Campus Manager',
    tag: 'Needs approval',
    orgLabel: 'Department',
    orgPlaceholder: 'e.g. Campus Dining',
    icon: Building2,
  },
  {
    role: 'officer',
    label: 'GreenTeam Leader',
    tag: 'Needs approval',
    orgLabel: 'Team Name',
    orgPlaceholder: 'e.g. GreenTeam',
    icon: UserCheck,
  },
];

function toSession(token: string, user: ManagedAccount): AuthSession {
  return {
    id: user.id,
    role: user.role,
    roleLabel: user.roleLabel,
    fullName: user.fullName,
    email: user.email,
    organization: user.organization,
    token,
    loggedInAt: new Date().toISOString(),
  };
}

export function LoginScreen({
  onLogin,
  approvedShopsCount,
  pendingShopProposalsCount,
}: LoginScreenProps) {
  const [mode, setMode] = useState<'signin' | 'apply' | 'admin-setup'>('signin');
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [selectedLoginRole, setSelectedLoginRole] = useState<UserRole>('student');
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [applyRole, setApplyRole] =
    useState<Exclude<UserRole, 'superadmin'>>('student');
  const [applyName, setApplyName] = useState('');
  const [applyEmail, setApplyEmail] = useState('');
  const [applyOrg, setApplyOrg] = useState('');
  const [applyPassword, setApplyPassword] = useState('');
  const [applyConfirm, setApplyConfirm] = useState('');
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);

  const [adminName, setAdminName] = useState('ADMIN');
  const [adminEmail, setAdminEmail] = useState('admin@ecotrack.edu');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirm, setAdminConfirm] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heroBroken, setHeroBroken] = useState(false);

  const loadStatus = async () => {
    setStatusLoading(true);
    try {
      const info = await fetchAuthStatus();
      setAuthStatus(info);
    } catch {
      setAuthStatus({
        adminConfigured: false,
        envPasscodeActive: false,
        roleLabels: {
          superadmin: 'Website Admin',
          admin: 'Campus Manager',
          officer: 'GreenTeam Leader',
          vendor: 'Shop Manager',
          student: 'Student / Staff',
        },
      });
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const selectedLoginMeta =
    SIGNIN_ROLE_OPTIONS.find((r) => r.role === selectedLoginRole) ||
    SIGNIN_ROLE_OPTIONS[0];

  const selectedApplyMeta =
    APPLY_ROLE_OPTIONS.find((r) => r.role === applyRole) || APPLY_ROLE_OPTIONS[0];

  const handleSelectLoginRole = (nextRole: UserRole) => {
    setSelectedLoginRole(nextRole);
    setError(null);
    setPendingNotice(null);
    setLoginPassword('');
    if (nextRole === 'superadmin') {
      setIdentifier('ADMIN');
    } else if (identifier.trim().toLowerCase() === 'admin') {
      setIdentifier('');
    }
  };

  const handleSignInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setPendingNotice(null);

    const effectiveIdentifier =
      selectedLoginRole === 'superadmin' ? 'ADMIN' : identifier.trim();

    if (!effectiveIdentifier) {
      setError('Enter your name or email.');
      return;
    }
    if (!loginPassword) {
      setError('Enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginAccount({
        identifier: effectiveIdentifier,
        password: loginPassword,
        expectedRole: selectedLoginRole,
        loginAsAdmin: selectedLoginRole === 'superadmin',
      });
      onLogin(toSession(res.token, res.user));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setPendingNotice(null);

    if (applyName.trim().length < 2) {
      setError('Enter your name (min 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applyEmail.trim())) {
      setError('Enter a valid email.');
      return;
    }
    if (applyRole !== 'student' && applyOrg.trim().length < 2) {
      setError(`Enter your ${selectedApplyMeta.orgLabel.toLowerCase()}.`);
      return;
    }
    if (applyPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (applyPassword !== applyConfirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerAccount({
        fullName: applyName.trim(),
        email: applyEmail.trim(),
        password: applyPassword,
        role: applyRole,
        organization: applyOrg.trim(),
        applicationReason: '',
      });

      if (res.status === 'Approved' && res.token && res.user) {
        onLogin(toSession(res.token, res.user));
        return;
      }

      setPendingNotice(res.message);
      setApplyPassword('');
      setApplyConfirm('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (adminName.trim().length < 2) {
      setError('Enter an admin name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim())) {
      setError('Enter a valid email.');
      return;
    }
    if (adminPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (adminPassword !== adminConfirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await bootstrapAdminAccount({
        fullName: adminName.trim(),
        email: adminEmail.trim(),
        password: adminPassword,
      });
      onLogin(toSession(res.token, res.user));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to set up admin.');
      await loadStatus();
    } finally {
      setSubmitting(false);
    }
  };

  const showFirstRunSetup = !statusLoading && authStatus && !authStatus.adminConfigured;

  return (
    <div className="min-h-dvh w-full bg-[#F8FAF9] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto flex min-h-dvh max-w-5xl items-center justify-center px-3 py-4 sm:px-6 sm:py-8">
        <div className="grid w-full grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-12">
          {/* Left: Clean Brand & Campus Photo (no role list at the top) */}
          <div className="flex flex-col justify-between bg-emerald-950 text-white lg:col-span-5">
            <div className="p-5 sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
                    <Leaf className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <span className="font-display text-lg font-bold tracking-tight text-white">
                    EcoTrack
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-200">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Protected
                </span>
              </div>

              <h1 className="mt-6 text-2xl font-bold tracking-tight text-white">
                Campus Plastic-Free Hub
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-emerald-100/85">
                Track cups, check rules, and swap out single-use plastics.
              </p>

              <div className="mt-5 flex items-center gap-5 border-t border-emerald-800/70 pt-4 text-xs text-emerald-200/90 tabular-nums">
                <span>{approvedShopsCount} shops</span>
                <span>{pendingShopProposalsCount} pending proposals</span>
              </div>
            </div>

            <div className="relative min-h-[160px] w-full overflow-hidden bg-emerald-900 lg:min-h-[240px]">
              {!heroBroken ? (
                <img
                  src={HERO_IMAGE_URL}
                  alt="Reusable campus cups"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroBroken(true)}
                  className="h-full w-full object-cover opacity-90 lg:absolute lg:inset-0"
                />
              ) : (
                <div className="flex h-full min-h-[160px] items-center justify-center">
                  <Leaf className="h-7 w-7 text-emerald-300" aria-hidden="true" />
                </div>
              )}
            </div>
          </div>

          {/* Right: Clickable Login Options + Forms */}
          <div className="p-5 sm:p-8 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setPendingNotice(null);
                }}
                className={`min-h-[44px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:min-h-[40px] ${
                  mode === 'signin'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('apply');
                  setError(null);
                  setPendingNotice(null);
                }}
                className={`min-h-[44px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:min-h-[40px] ${
                  mode === 'apply'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Apply / Register
              </button>
              {showFirstRunSetup && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('admin-setup');
                    setError(null);
                    setPendingNotice(null);
                  }}
                  className={`min-h-[44px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:min-h-[40px] ${
                    mode === 'admin-setup'
                      ? 'bg-amber-700 text-white'
                      : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/60'
                  }`}
                >
                  Admin Setup
                </button>
              )}
            </div>

            {mode === 'signin' && (
              <form onSubmit={handleSignInSubmit} className="mt-5 space-y-4" noValidate>
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Choose how to sign in
                  </span>
                  <div
                    className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2"
                    role="radiogroup"
                    aria-label="Sign in method"
                  >
                    {SIGNIN_ROLE_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const isSelected = selectedLoginRole === opt.role;
                      const isAdminOpt = opt.role === 'superadmin';
                      return (
                        <button
                          key={opt.role}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => handleSelectLoginRole(opt.role)}
                          className={`flex min-h-[54px] items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${
                            isAdminOpt ? 'sm:col-span-2' : ''
                          } ${
                            isSelected
                              ? isAdminOpt
                                ? 'border-slate-900 bg-slate-900 text-white dark:border-emerald-500 dark:bg-slate-950'
                                : 'border-emerald-700 bg-emerald-50/80 text-slate-900 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-slate-100'
                              : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:border-slate-600'
                          }`}
                        >
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              isSelected
                                ? isAdminOpt
                                  ? 'bg-slate-800 text-emerald-300'
                                  : 'bg-emerald-700 text-white'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold">{opt.label}</p>
                            <p
                              className={`text-[11px] ${
                                isSelected && isAdminOpt
                                  ? 'text-slate-300'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {opt.note}
                            </p>
                          </div>
                          {isAdminOpt && (
                            <Lock
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isSelected ? 'text-emerald-300' : 'text-slate-400 dark:text-slate-500'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {pendingNotice && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>{pendingNotice}</span>
                  </div>
                )}

                {selectedLoginRole === 'superadmin' ? (
                  <div>
                    <label
                      htmlFor="signin-admin-locked"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Admin Account
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="signin-admin-locked"
                        type="text"
                        value="ADMIN"
                        readOnly
                        aria-readonly="true"
                        className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 pr-9 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <Lock
                        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="signin-identifier"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Name or Email
                    </label>
                    <input
                      id="signin-identifier"
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        setError(null);
                      }}
                      placeholder="name@campus.edu"
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="signin-password"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Password
                  </label>
                  <input
                    id="signin-password"
                    type="password"
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder={
                      selectedLoginRole === 'superadmin'
                        ? 'Enter admin password'
                        : 'Password'
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Sign In as {selectedLoginMeta.label}</span>
                </button>

                {selectedLoginRole !== 'superadmin' && (
                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setApplyRole(selectedLoginRole);
                        setMode('apply');
                        setError(null);
                      }}
                      className="text-xs font-medium text-emerald-800 hover:underline dark:text-emerald-400"
                    >
                      Need an account? Apply as {selectedLoginMeta.label}
                    </button>
                  </div>
                )}
              </form>
            )}

            {mode === 'apply' && (
              <form onSubmit={handleApplySubmit} className="mt-5 space-y-4" noValidate>
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Apply for Account
                </h2>

                {pendingNotice && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <span>{pendingNotice}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLoginRole(applyRole);
                        setMode('signin');
                        setIdentifier(applyEmail.trim());
                        setError(null);
                      }}
                      className="min-h-[44px] shrink-0 rounded-lg bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800 sm:min-h-[36px]"
                    >
                      Sign In
                    </button>
                  </div>
                )}

                <div
                  className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                  role="radiogroup"
                  aria-label="Account role"
                >
                  {APPLY_ROLE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const isSelected = applyRole === opt.role;
                    return (
                      <button
                        key={opt.role}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setApplyRole(opt.role);
                          setError(null);
                        }}
                        className={`flex min-h-[54px] items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${
                          isSelected
                            ? 'border-emerald-700 bg-emerald-50/80 dark:border-emerald-500 dark:bg-emerald-950/50'
                            : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-slate-600'
                        }`}
                      >
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            isSelected
                              ? 'bg-emerald-700 text-white'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {opt.label}
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">{opt.tag}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="apply-name"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Name
                    </label>
                    <input
                      id="apply-name"
                      type="text"
                      value={applyName}
                      onChange={(e) => {
                        setApplyName(e.target.value);
                        setError(null);
                      }}
                      placeholder="Full name"
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="apply-email"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Email
                    </label>
                    <input
                      id="apply-email"
                      type="email"
                      value={applyEmail}
                      onChange={(e) => {
                        setApplyEmail(e.target.value);
                        setError(null);
                      }}
                      placeholder="name@campus.edu"
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>

                {applyRole !== 'student' && (
                  <div>
                    <label
                      htmlFor="apply-org"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      {selectedApplyMeta.orgLabel}
                    </label>
                    <input
                      id="apply-org"
                      type="text"
                      value={applyOrg}
                      onChange={(e) => {
                        setApplyOrg(e.target.value);
                        setError(null);
                      }}
                      placeholder={selectedApplyMeta.orgPlaceholder}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="apply-password"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Password
                    </label>
                    <input
                      id="apply-password"
                      type="password"
                      autoComplete="new-password"
                      value={applyPassword}
                      onChange={(e) => {
                        setApplyPassword(e.target.value);
                        setError(null);
                      }}
                      placeholder="Min 8 characters"
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="apply-confirm"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="apply-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={applyConfirm}
                      onChange={(e) => {
                        setApplyConfirm(e.target.value);
                        setError(null);
                      }}
                      placeholder="Confirm password"
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {applyRole === 'student' ? 'Create Account' : 'Submit Application'}
                  </span>
                </button>
              </form>
            )}

            {mode === 'admin-setup' && showFirstRunSetup && (
              <form
                onSubmit={handleClaimAdminSubmit}
                className="mt-5 space-y-4"
                noValidate
              >
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Set Up Website Admin
                </h2>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="claim-admin-name"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Name
                    </label>
                    <input
                      id="claim-admin-name"
                      type="text"
                      value={adminName}
                      onChange={(e) => {
                        setAdminName(e.target.value);
                        setError(null);
                      }}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="claim-admin-email"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Email
                    </label>
                    <input
                      id="claim-admin-email"
                      type="email"
                      value={adminEmail}
                      onChange={(e) => {
                        setAdminEmail(e.target.value);
                        setError(null);
                      }}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="claim-admin-password"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Password
                    </label>
                    <input
                      id="claim-admin-password"
                      type="password"
                      autoComplete="new-password"
                      value={adminPassword}
                      onChange={(e) => {
                        setAdminPassword(e.target.value);
                        setError(null);
                      }}
                      placeholder="Min 8 characters"
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="claim-admin-confirm"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="claim-admin-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={adminConfirm}
                      onChange={(e) => {
                        setAdminConfirm(e.target.value);
                        setError(null);
                      }}
                      placeholder="Confirm password"
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Claim Admin Account</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
