import { FormEvent, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Flame,
  Plus,
  Store,
  Trophy,
  X,
} from 'lucide-react';
import {
  InventoryItem,
  MonthlyChallenge,
  UserRole,
  Vendor,
} from '../types';
import {
  computeDepartmentMetrics,
  computeVendorMetrics,
} from '../utils/ecoPoints';

interface ChallengesAndLeaderboardProps {
  role: UserRole;
  vendors: Vendor[];
  inventory: InventoryItem[];
  challenges: MonthlyChallenge[];
  onAwardEcoPoints: (vendorId: string, points: number, reason: string) => void;
  onCreateChallenge: (
    challenge: Omit<MonthlyChallenge, 'id' | 'currentReductionKg' | 'status'>
  ) => void;
  onLogChallengeProgress: (challengeId: string, addedKg: number) => void;
}

export function ChallengesAndLeaderboard({
  role,
  vendors,
  inventory,
  challenges,
  onAwardEcoPoints,
  onCreateChallenge,
  onLogChallengeProgress,
}: ChallengesAndLeaderboardProps) {
  const [boardTab, setBoardTab] = useState<'vendors' | 'departments'>('vendors');

  // Award EcoPoints Modal
  const [awardModalOpen, setAwardModalOpen] = useState(false);
  const [awardVendorId, setAwardVendorId] = useState(vendors[0]?.id || '');
  const [awardPoints, setAwardPoints] = useState('50');
  const [awardReason, setAwardReason] = useState('');
  const [awardError, setAwardError] = useState<string | null>(null);

  // New Challenge Modal
  const [challengeModalOpen, setChallengeModalOpen] = useState(false);
  const [challengeForm, setChallengeForm] = useState({
    title: '',
    description: '',
    month: 'Dec 2026',
    targetReductionKg: '250',
    ecoPointsReward: '300',
    participantVendors: vendors.slice(0, 2).map((v) => v.id),
  });
  const [challengeError, setChallengeError] = useState<string | null>(null);

  const vendorMetrics = computeVendorMetrics(vendors, inventory).sort(
    (a, b) => b.totalEcoPoints - a.totalEcoPoints
  );
  const departmentMetrics = computeDepartmentMetrics(vendorMetrics);

  const totalEcoPoints = vendorMetrics.reduce((s, v) => s + v.totalEcoPoints, 0);

  const handleAwardSubmit = (e: FormEvent) => {
    e.preventDefault();
    const pts = Number(awardPoints);
    if (!awardVendorId) {
      setAwardError('Select a vendor.');
      return;
    }
    if (!Number.isFinite(pts) || pts <= 0) {
      setAwardError('Enter a positive EcoPoints amount.');
      return;
    }
    if (awardReason.trim().length < 3) {
      setAwardError('Provide a brief reason for awarding EcoPoints.');
      return;
    }
    onAwardEcoPoints(awardVendorId, Math.round(pts), awardReason.trim());
    setAwardModalOpen(false);
    setAwardReason('');
    setAwardError(null);
  };

  const handleCreateChallengeSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetKg = Number(challengeForm.targetReductionKg);
    const rewardPts = Number(challengeForm.ecoPointsReward);

    if (challengeForm.title.trim().length < 4) {
      setChallengeError('Challenge title must be at least 4 characters.');
      return;
    }
    if (challengeForm.description.trim().length < 8) {
      setChallengeError('Add a short challenge description.');
      return;
    }
    if (!Number.isFinite(targetKg) || targetKg <= 0) {
      setChallengeError('Target plastic reduction (kg) must be greater than 0.');
      return;
    }
    if (!Number.isFinite(rewardPts) || rewardPts <= 0) {
      setChallengeError('EcoPoints reward must be greater than 0.');
      return;
    }

    onCreateChallenge({
      title: challengeForm.title.trim(),
      description: challengeForm.description.trim(),
      month: challengeForm.month.trim() || 'Dec 2026',
      targetReductionKg: Math.round(targetKg),
      ecoPointsReward: Math.round(rewardPts),
      participantVendors:
        challengeForm.participantVendors.length > 0
          ? challengeForm.participantVendors
          : [vendors[0]?.id || 'v-1'],
    });

    setChallengeModalOpen(false);
    setChallengeError(null);
    setChallengeForm({
      title: '',
      description: '',
      month: 'Dec 2026',
      targetReductionKg: '250',
      ecoPointsReward: '300',
      participantVendors: vendors.slice(0, 2).map((v) => v.id),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            EcoPoints, Leaderboard & Monthly Challenges
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Reward sustainable packaging transitions, compare vendor and department
            rankings, and launch campus-wide plastic reduction sprints.
          </p>
        </div>

        {role !== 'student' && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAwardError(null);
                setAwardModalOpen(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Award className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Award EcoPoints</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setChallengeError(null);
                setChallengeModalOpen(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Challenge</span>
            </button>
          </div>
        )}
      </div>

      {/* EcoPoints Summary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Total Campus EcoPoints
            </span>
            <Award className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totalEcoPoints.toLocaleString()} pts
          </p>
          <p className="mt-1 text-xs text-slate-500">
            +100 pts per compliant SKU · +0.5 pts/kg diverted
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Top Ranked Vendor
            </span>
            <Trophy className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 truncate text-lg font-bold text-slate-900">
            {vendorMetrics[0]?.vendor.name || '—'}
          </p>
          <p className="mt-1 font-mono text-xs text-emerald-700 tabular-nums">
            {vendorMetrics[0]?.totalEcoPoints || 0} pts ·{' '}
            {vendorMetrics[0]?.complianceRate || 0}% compliant
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Active Monthly Challenges
            </span>
            <Flame className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {challenges.filter((c) => c.status === 'Active').length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {challenges.filter((c) => c.status === 'Completed').length} completed this
            semester
          </p>
        </div>
      </div>

      {/* Leaderboard Section */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Sustainability Performance Leaderboard
            </h2>
            <p className="text-xs text-slate-500">
              Live rankings calculated from EcoPoints, plastic-free share, and diverted kg
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setBoardTab('vendors')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                boardTab === 'vendors'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vendors</span>
            </button>
            <button
              type="button"
              onClick={() => setBoardTab('departments')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                boardTab === 'departments'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Departments</span>
            </button>
          </div>
        </div>

        {/* Mobile Leaderboard Cards */}
        <div className="divide-y divide-slate-100 md:hidden">
          {boardTab === 'vendors'
            ? vendorMetrics.map((vm, idx) => (
                <div
                  key={vm.vendor.id}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-slate-900 tabular-nums">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {vm.vendor.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {vm.complianceRate}% compliant · {vm.divertedKg.toFixed(0)} kg/mo
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                      {vm.totalEcoPoints.toLocaleString()}
                    </p>
                    <p className="text-[11px] text-slate-500">pts</p>
                  </div>
                </div>
              ))
            : departmentMetrics.map((dm, idx) => (
                <div
                  key={dm.department}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-slate-900 tabular-nums">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {dm.department}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {dm.vendorCount} vendors · {dm.complianceRate}% avg
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                      {dm.totalEcoPoints.toLocaleString()}
                    </p>
                    <p className="text-[11px] text-slate-500">pts</p>
                  </div>
                </div>
              ))}
        </div>

        {/* Desktop Leaderboard Tables */}
        <div className="hidden overflow-x-auto md:block">
          {boardTab === 'vendors' ? (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3 sm:px-6">Rank</th>
                  <th className="px-4 py-3">Vendor & Department</th>
                  <th className="px-4 py-3 text-right">Compliance</th>
                  <th className="px-4 py-3 text-right">Plastic-Free Diverted</th>
                  <th className="px-5 py-3 text-right sm:px-6">EcoPoints</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendorMetrics.map((vm, idx) => (
                  <tr key={vm.vendor.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-sm font-bold text-slate-900 sm:px-6 tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">{vm.vendor.name}</div>
                      <div className="text-xs text-slate-500">
                        {vm.vendor.department} · {vm.compliantCount}/{vm.itemCount}{' '}
                        compliant SKUs
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                      {vm.complianceRate}%
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-emerald-700 tabular-nums">
                      {vm.divertedKg.toFixed(0)} kg/mo
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-700 sm:px-6 tabular-nums">
                      {vm.totalEcoPoints.toLocaleString()} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3 sm:px-6">Rank</th>
                  <th className="px-4 py-3">Campus Department</th>
                  <th className="px-4 py-3 text-right">Vendors</th>
                  <th className="px-4 py-3 text-right">Avg Compliance</th>
                  <th className="px-4 py-3 text-right">Diverted Mass</th>
                  <th className="px-5 py-3 text-right sm:px-6">Total EcoPoints</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departmentMetrics.map((dm, idx) => (
                  <tr key={dm.department} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-sm font-bold text-slate-900 sm:px-6 tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      {dm.department}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                      {dm.vendorCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                      {dm.complianceRate}%
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-emerald-700 tabular-nums">
                      {dm.divertedKg.toFixed(0)} kg/mo
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-700 sm:px-6 tabular-nums">
                      {dm.totalEcoPoints.toLocaleString()} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Monthly Challenges Grid */}
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Campus Monthly Plastic Reduction Challenges
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {challenges.map((ch) => {
            const pct = Math.min(
              100,
              Math.round((ch.currentReductionKg / Math.max(ch.targetReductionKg, 1)) * 100)
            );
            const participantNames = ch.participantVendors
              .map((vid) => vendors.find((v) => v.id === vid)?.name)
              .filter(Boolean);

            return (
              <div
                key={ch.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-slate-500">{ch.month}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
                        ch.status === 'Completed'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {ch.status === 'Completed' && (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      <span>{ch.status}</span>
                    </span>
                  </div>

                  <h3 className="mt-2 text-base font-semibold text-slate-900">
                    {ch.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {ch.description}
                  </p>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-600">
                        {ch.currentReductionKg} / {ch.targetReductionKg} kg reduced
                      </span>
                      <span className="font-mono font-semibold text-emerald-700">
                        {pct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-700 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-slate-500">
                    Reward:{' '}
                    <strong className="font-mono text-emerald-700">
                      +{ch.ecoPointsReward} EcoPoints
                    </strong>{' '}
                    · {participantNames.join(', ') || 'All Campus Vendors'}
                  </p>
                </div>

                {ch.status === 'Active' && role !== 'student' && (
                  <button
                    type="button"
                    onClick={() => onLogChallengeProgress(ch.id, 35)}
                    className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100"
                  >
                    + Log 35 kg Progress
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Award EcoPoints Modal */}
      {awardModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="award-modal-title"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 pb-safe shadow-xl sm:rounded-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="award-modal-title" className="text-base font-semibold text-slate-900">
                Award Bonus EcoPoints
              </h2>
              <button
                type="button"
                onClick={() => setAwardModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAwardSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Vendor
                </label>
                <select
                  value={awardVendorId}
                  onChange={(e) => setAwardVendorId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                >
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  EcoPoints Amount
                </label>
                <input
                  type="number"
                  min="1"
                  value={awardPoints}
                  onChange={(e) => setAwardPoints(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Reason
                </label>
                <input
                  type="text"
                  value={awardReason}
                  onChange={(e) => setAwardReason(e.target.value)}
                  placeholder="e.g. Eliminated plastic stirrers ahead of deadline"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              {awardError && <p className="text-xs text-red-600">{awardError}</p>}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAwardModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  Award Points
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Monthly Challenge Modal */}
      {challengeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="challenge-modal-title"
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 pb-safe shadow-xl sm:rounded-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2
                id="challenge-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Create Monthly Plastic Reduction Challenge
              </h2>
              <button
                type="button"
                onClick={() => setChallengeModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateChallengeSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Challenge Title *
                </label>
                <input
                  type="text"
                  value={challengeForm.title}
                  onChange={(e) =>
                    setChallengeForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="e.g. December Plastic-Free Finals Week"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Description *
                </label>
                <textarea
                  rows={2}
                  value={challengeForm.description}
                  onChange={(e) =>
                    setChallengeForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Target packaging items and participation rules..."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Month
                  </label>
                  <input
                    type="text"
                    value={challengeForm.month}
                    onChange={(e) =>
                      setChallengeForm((p) => ({ ...p, month: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Target Reduction (kg)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={challengeForm.targetReductionKg}
                    onChange={(e) =>
                      setChallengeForm((p) => ({
                        ...p,
                        targetReductionKg: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    EcoPoints Reward
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={challengeForm.ecoPointsReward}
                    onChange={(e) =>
                      setChallengeForm((p) => ({
                        ...p,
                        ecoPointsReward: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>

              {challengeError && (
                <p className="text-xs text-red-600">{challengeError}</p>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setChallengeModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  Launch Challenge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
