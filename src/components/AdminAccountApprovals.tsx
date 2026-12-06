import { useState } from 'react';
import {
  Check,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { AccountStatus, ManagedAccount, UserRole } from '../types';

interface AdminAccountApprovalsProps {
  accounts: ManagedAccount[];
  loading: boolean;
  onRefresh: () => void;
  onReviewAccount: (
    accountId: string,
    decision: 'Approved' | 'Declined',
    reviewNotes?: string
  ) => Promise<void>;
  onDeleteAccount: (accountId: string) => Promise<void>;
}

const ROLE_FILTER_OPTIONS: Array<{ value: 'all' | UserRole; label: string }> = [
  { value: 'all', label: 'All Roles' },
  { value: 'admin', label: 'Campus Manager' },
  { value: 'officer', label: 'GreenTeam Leader' },
  { value: 'vendor', label: 'Shop Manager' },
  { value: 'student', label: 'Student / Staff' },
  { value: 'superadmin', label: 'Website Admin' },
];

function statusStyle(status: AccountStatus): string {
  if (status === 'Approved') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
  }
  if (status === 'Pending') {
    return 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
  }
  return 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300';
}

function roleLabelStyle(role: UserRole): string {
  if (role === 'superadmin') {
    return 'border-slate-300 bg-slate-900 text-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100';
  }
  if (role === 'admin') {
    return 'border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300';
  }
  if (role === 'officer') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
  }
  if (role === 'vendor') {
    return 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
  }
  return 'border-slate-200 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200';
}

export function AdminAccountApprovals({
  accounts,
  loading,
  onRefresh,
  onReviewAccount,
  onDeleteAccount,
}: AdminAccountApprovalsProps) {
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingAccounts = accounts.filter((a) => a.status === 'Pending');
  const approvedCount = accounts.filter((a) => a.status === 'Approved').length;
  const declinedCount = accounts.filter((a) => a.status === 'Declined').length;

  const filteredAccounts = accounts.filter((acc) => {
    if (roleFilter !== 'all' && acc.role !== roleFilter) return false;
    if (statusFilter !== 'all' && acc.status !== statusFilter) return false;
    return true;
  });

  const handleDecision = async (
    accountId: string,
    decision: 'Approved' | 'Declined'
  ) => {
    setBusyId(accountId);
    try {
      await onReviewAccount(accountId, decision);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (accountId: string) => {
    setBusyId(accountId);
    try {
      await onDeleteAccount(accountId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Account Approvals
          </h1>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Compact Counters */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-4">
          <p className="text-xs text-slate-600 dark:text-slate-400">Pending</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums text-amber-800 dark:text-amber-400 sm:text-2xl">
            {pendingAccounts.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-4">
          <p className="text-xs text-slate-600 dark:text-slate-400">Active</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums text-emerald-800 dark:text-emerald-400 sm:text-2xl">
            {approvedCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-4">
          <p className="text-xs text-slate-600 dark:text-slate-400">Declined</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums text-slate-800 dark:text-slate-200 sm:text-2xl">
            {declinedCount}
          </p>
        </div>
      </div>

      {/* Pending Applications */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Pending ({pendingAccounts.length})
        </h2>

        {pendingAccounts.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-[#F8FAF9] p-6 text-center dark:border-slate-700 dark:bg-slate-800/40">
            <UserCheck
              className="mx-auto h-5 w-5 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            <p className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              No pending applications
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {pendingAccounts.map((acc) => {
              const isBusy = busyId === acc.id;
              return (
                <div
                  key={acc.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {acc.fullName}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${roleLabelStyle(
                          acc.role
                        )}`}
                      >
                        {acc.roleLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {acc.email}
                      {acc.organization ? ` · ${acc.organization}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDecision(acc.id, 'Approved')}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 sm:min-h-[40px] sm:flex-none"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDecision(acc.id, 'Declined')}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:bg-slate-900 dark:text-red-300 dark:hover:bg-red-950/60 sm:min-h-[40px] sm:flex-none"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* All Accounts */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Accounts ({filteredAccounts.length})
          </h2>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:min-h-[38px] sm:w-auto"
            >
              {ROLE_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | AccountStatus)
              }
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:min-h-[38px] sm:w-auto"
            >
              <option value="all">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Accepted</option>
              <option value="Declined">Declined</option>
            </select>
          </div>
        </div>

        {filteredAccounts.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
            No matching accounts.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {filteredAccounts.map((acc) => {
              const isBusy = busyId === acc.id;
              return (
                <div
                  key={acc.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {acc.fullName}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${roleLabelStyle(
                          acc.role
                        )}`}
                      >
                        {acc.roleLabel}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusStyle(
                          acc.status
                        )}`}
                      >
                        {acc.status === 'Approved' ? 'Accepted' : acc.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {acc.email}
                      {acc.organization ? ` · ${acc.organization}` : ''}
                    </p>
                  </div>

                  {acc.role !== 'superadmin' && (
                    <div className="flex items-center gap-2 shrink-0">
                      {acc.status !== 'Approved' ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDecision(acc.id, 'Approved')}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60 sm:min-h-[36px]"
                        >
                          Accept
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDecision(acc.id, 'Declined')}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:min-h-[36px]"
                        >
                          Revoke
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(acc.id)}
                        aria-label={`Remove ${acc.fullName}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-red-200 bg-white px-2 text-xs text-red-700 hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/60 sm:min-h-[36px] sm:min-w-[36px]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
