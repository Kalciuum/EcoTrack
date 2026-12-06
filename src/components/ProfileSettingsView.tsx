import {
  Bell,
  Eye,
  Lock,
  LogOut,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Type,
} from 'lucide-react';
import { OFFICER_AVATAR_URL } from '../data/sampleData';
import { DefaultStartView, UserPreferences, UserRole } from '../types';

interface ProfileSettingsViewProps {
  role: UserRole;
  fullName: string;
  roleLabel: string;
  email: string;
  organization: string;
  badgeClass: string;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onResetPreferences: () => void;
  onLogout: () => void;
}

const START_VIEW_OPTIONS: Array<{ value: DefaultStartView; label: string }> = [
  { value: 'dashboard', label: 'Dashboard (Campus Overview)' },
  { value: 'inventory', label: 'Shop Eligibility Checklist' },
  { value: 'scanner', label: 'Photo & QR Scanner' },
  { value: 'challenges', label: 'Rewards & Leaderboard' },
];

export function ProfileSettingsView({
  role,
  fullName,
  roleLabel,
  email,
  organization,
  badgeClass,
  preferences,
  onUpdatePreferences,
  onResetPreferences,
  onLogout,
}: ProfileSettingsViewProps) {
  const isSuperAdmin = role === 'superadmin';
  const displayedName = isSuperAdmin
    ? fullName
    : preferences.displayNameOverride.trim() || fullName;

  const initials = displayedName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <div className="min-w-0 max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Profile &amp; Page Settings
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Switch between Light and Dark mode, adjust text size, and customize your page preferences.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:min-h-[40px]"
        >
          <LogOut className="h-4 w-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
          <span>Log Out</span>
        </button>
      </div>

      {/* Account Profile Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={OFFICER_AVATAR_URL}
              alt={displayedName}
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
              className="h-12 w-12 rounded-full border border-slate-200 object-cover dark:border-slate-700 shrink-0"
            />
            <div className="hidden h-12 w-12 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-sm font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
              {initials || 'EC'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
                  {displayedName}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                >
                  <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>{roleLabel}</span>
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                {email || 'Signed-in campus account'}
                {preferences.departmentNote.trim() || organization
                  ? ` · ${preferences.departmentNote.trim() || organization}`
                  : ''}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-display-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Display Name
            </label>
            <input
              id="settings-display-name"
              type="text"
              disabled={isSuperAdmin}
              value={isSuperAdmin ? fullName : preferences.displayNameOverride}
              onChange={(e) =>
                onUpdatePreferences({ displayNameOverride: e.target.value })
              }
              placeholder={fullName}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-400"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {isSuperAdmin
                ? 'Locked to ADMIN for account security.'
                : 'Leave blank to use your account name.'}
            </p>
          </div>

          <div>
            <label
              htmlFor="settings-dept-note"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Campus Area / Shop Note
            </label>
            <input
              id="settings-dept-note"
              type="text"
              value={preferences.departmentNote}
              onChange={(e) => onUpdatePreferences({ departmentNote: e.target.value })}
              placeholder={organization || 'e.g. Student Union or Science Quad'}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Shown in your profile summary on this device.
            </p>
          </div>
        </div>
      </section>

      {/* Appearance & Theme */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Appearance &amp; Display
        </h2>
        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
          Customize how EcoTrack looks and reads on your phone or computer.
        </p>

        {/* Quick Light / Dark Selector Cards */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onUpdatePreferences({ darkMode: false })}
            aria-pressed={!preferences.darkMode}
            className={`flex min-h-[64px] items-center justify-between rounded-xl border p-4 text-left transition-colors ${
              !preferences.darkMode
                ? 'border-emerald-700 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/40'
                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-amber-600 dark:border-slate-700 dark:bg-slate-800">
                <Sun className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Light Mode
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Clean bright campus canvas
                </p>
              </div>
            </div>
            <span
              className={`h-4 w-4 rounded-full border-2 ${
                !preferences.darkMode
                  ? 'border-emerald-700 bg-emerald-700 dark:border-emerald-400 dark:bg-emerald-400'
                  : 'border-slate-300 dark:border-slate-600'
              }`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onUpdatePreferences({ darkMode: true })}
            aria-pressed={preferences.darkMode}
            className={`flex min-h-[64px] items-center justify-between rounded-xl border p-4 text-left transition-colors ${
              preferences.darkMode
                ? 'border-emerald-700 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/50'
                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-emerald-400">
                <Moon className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Dark Mode
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Easy on eyes in low light
                </p>
              </div>
            </div>
            <span
              className={`h-4 w-4 rounded-full border-2 ${
                preferences.darkMode
                  ? 'border-emerald-700 bg-emerald-700 dark:border-emerald-400 dark:bg-emerald-400'
                  : 'border-slate-300 dark:border-slate-600'
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
          {/* Larger Text Size */}
          <div className="flex items-center justify-between gap-4 py-3.5">
            <div className="flex items-start gap-3 min-w-0">
              <Type
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Larger Text Size
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Slightly increases text size across menus, tables, and checklists.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.largeText}
              aria-label="Toggle larger text size"
              onClick={() =>
                onUpdatePreferences({ largeText: !preferences.largeText })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                preferences.largeText
                  ? 'border-emerald-700 bg-emerald-700 dark:border-emerald-500 dark:bg-emerald-600'
                  : 'border-slate-300 bg-slate-200 dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  preferences.largeText ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Reduce Motion */}
          <div className="flex items-center justify-between gap-4 py-3.5">
            <div className="flex items-start gap-3 min-w-0">
              <Eye
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Reduce Motion
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Turns off page transitions and bar animations for simpler viewing.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.reduceMotion}
              aria-label="Toggle reduce motion"
              onClick={() =>
                onUpdatePreferences({ reduceMotion: !preferences.reduceMotion })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                preferences.reduceMotion
                  ? 'border-emerald-700 bg-emerald-700 dark:border-emerald-500 dark:bg-emerald-600'
                  : 'border-slate-300 bg-slate-200 dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  preferences.reduceMotion ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Navigation & Notifications */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Page &amp; Alert Preferences
        </h2>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {!isSuperAdmin && (
            <div className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <label
                  htmlFor="settings-default-view"
                  className="text-sm font-medium text-slate-900 dark:text-slate-100"
                >
                  Start Page After Sign-In
                </label>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Choose which screen opens first when you log in.
                </p>
              </div>
              <select
                id="settings-default-view"
                value={preferences.defaultView}
                onChange={(e) =>
                  onUpdatePreferences({
                    defaultView: e.target.value as DefaultStartView,
                  })
                }
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:min-h-[40px]"
              >
                {START_VIEW_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div className="flex items-start gap-3 min-w-0">
              <Bell
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Pop-up Point &amp; Action Alerts
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Show confirmation pop-ups when you earn Student EcoPoints or save items.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.showPointsToasts}
              aria-label="Toggle pop-up point and action alerts"
              onClick={() =>
                onUpdatePreferences({
                  showPointsToasts: !preferences.showPointsToasts,
                })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                preferences.showPointsToasts
                  ? 'border-emerald-700 bg-emerald-700 dark:border-emerald-500 dark:bg-emerald-600'
                  : 'border-slate-300 bg-slate-200 dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  preferences.showPointsToasts ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            All page settings save automatically on this device.
          </p>
          <button
            type="button"
            onClick={onResetPreferences}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:min-h-[38px]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset to Defaults</span>
          </button>
        </div>
      </section>
    </div>
  );
}
