import { FormEvent, useEffect, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Coffee,
  Flag,
  Flame,
  Gift,
  Plus,
  ScanLine,
  Store,
  Ticket,
  Trophy,
  X,
} from 'lucide-react';
import {
  InventoryItem,
  MonthlyChallenge,
  NavView,
  StudentIncentivesState,
  StudentPerk,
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
  studentIncentives: StudentIncentivesState;
  perksCatalog: StudentPerk[];
  onStudentReusableCheckIn: () => void;
  onRedeemStudentPerk: (perkId: string) => void;
  onNavigate: (view: NavView) => void;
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
  studentIncentives,
  perksCatalog,
  onStudentReusableCheckIn,
  onRedeemStudentPerk,
  onNavigate,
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

  useEffect(() => {
    if (!awardModalOpen && !challengeModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAwardModalOpen(false);
        setChallengeModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [awardModalOpen, challengeModalOpen]);

  const handleAwardSubmit = (e: FormEvent) => {
    e.preventDefault();
    const pts = Number(awardPoints);
    if (!awardVendorId) {
      setAwardError('Select a campus shop.');
      return;
    }
    if (!Number.isFinite(pts) || pts <= 0) {
      setAwardError('Enter a positive number of EcoPoints.');
      return;
    }
    if (awardReason.trim().length < 3) {
      setAwardError('Add a short reason for giving EcoPoints.');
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
      setChallengeError('Plastic reduction goal (kg) must be greater than 0.');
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
          : vendors[0]
            ? [vendors[0].id]
            : [],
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
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Rewards, EcoPoints &amp; Challenges
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Earn Student EcoPoints for green habits, redeem campus perks in pesos, and track shop rankings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onStudentReusableCheckIn}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <Coffee className="h-4 w-4" aria-hidden="true" />
            <span>Used Reusable Cup (+20 pts)</span>
          </button>
          {role !== 'student' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setAwardError(null);
                  setAwardModalOpen(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                <Award className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span>Give Shop Points</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setChallengeError(null);
                  setChallengeModalOpen(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>New Challenge</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Student Incentives & Campus Perks */}
      <section
        aria-labelledby="student-rewards-heading"
        className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-4 dark:border-emerald-900 dark:bg-slate-900 sm:p-6"
      >
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">
              <Gift className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="student-rewards-heading"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Student Rewards &amp; Campus Perks
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                {studentIncentives.reusableCheckIns} reusable check-ins ·{' '}
                {studentIncentives.scansCount} scans · {studentIncentives.reportsCount} reports
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 dark:border-emerald-800 dark:bg-emerald-950/50 sm:justify-end">
            <span className="text-xs font-medium text-emerald-900 dark:text-emerald-300">Your Balance</span>
            <span className="font-mono text-xl font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
              {studentIncentives.points.toLocaleString()} pts
            </span>
          </div>
        </div>

        {/* Ways to Earn */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={onStudentReusableCheckIn}
            className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAF9] px-3.5 py-2.5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/50 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/40"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Coffee className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Bring Reusable Cup
                </p>
                <p className="truncate text-[11px] text-slate-600 dark:text-slate-400">Tap to check in</p>
              </div>
            </div>
            <span className="ml-2 shrink-0 font-mono text-xs font-bold text-emerald-800 dark:text-emerald-400 tabular-nums">
              +20 pts
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAF9] px-3.5 py-2.5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/50 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/40"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ScanLine className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Scan Cup or QR
                </p>
                <p className="truncate text-[11px] text-slate-600 dark:text-slate-400">Check materials</p>
              </div>
            </div>
            <span className="ml-2 shrink-0 font-mono text-xs font-bold text-emerald-800 dark:text-emerald-400 tabular-nums">
              +15 pts
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('waste-reports')}
            className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAF9] px-3.5 py-2.5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/50 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/40"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Flag className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Report Plastic Waste
                </p>
                <p className="truncate text-[11px] text-slate-600 dark:text-slate-400">Flag campus bins</p>
              </div>
            </div>
            <span className="ml-2 shrink-0 font-mono text-xs font-bold text-emerald-800 dark:text-emerald-400 tabular-nums">
              +25 pts
            </span>
          </button>
        </div>

        {/* Redeemable Perks */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {perksCatalog.map((perk) => {
            const canRedeem = studentIncentives.points >= perk.costPoints;
            const remaining = Math.max(0, perk.costPoints - studentIncentives.points);
            return (
              <div
                key={perk.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-emerald-800 dark:text-emerald-400 tabular-nums">
                      {perk.costPoints} pts
                    </span>
                    <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {perk.locationNote}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {perk.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {perk.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canRedeem}
                  onClick={() => onRedeemStudentPerk(perk.id)}
                  className={`mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    canRedeem
                      ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                      : 'border border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed dark:border-slate-800 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {canRedeem ? 'Redeem Reward' : `Need ${remaining} more pts`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* My Redeemed Vouchers */}
        {studentIncentives.redeemedRewards.length > 0 && (
          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              My Redeemed Vouchers ({studentIncentives.redeemedRewards.length})
            </h3>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {studentIncentives.redeemedRewards.slice(0, 6).map((rew) => (
                <div
                  key={rew.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 px-3.5 py-2.5 dark:border-emerald-800 dark:bg-emerald-950/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {rew.title}
                    </p>
                    <p className="truncate text-[11px] text-slate-600 dark:text-slate-400">
                      {rew.redeemedAt} · {rew.costPoints} pts
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-emerald-300 bg-white px-2.5 py-1 font-mono text-xs font-bold text-emerald-900 dark:border-emerald-700 dark:bg-slate-900 dark:text-emerald-300 tabular-nums">
                    {rew.code}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* EcoPoints Summary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Total Campus EcoPoints
            </span>
            <Award className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {totalEcoPoints.toLocaleString()} pts
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            +100 pts per eligible item · +0.5 pts/kg saved
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Top Campus Shop
            </span>
            <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>
          <p className="mt-2 truncate text-lg font-bold text-slate-900 dark:text-slate-100">
            {vendorMetrics[0]?.vendor.name || '—'}
          </p>
          <p className="mt-1 font-mono text-xs text-emerald-800 dark:text-emerald-400 tabular-nums">
            {vendorMetrics[0]?.totalEcoPoints || 0} pts ·{' '}
            {vendorMetrics[0]?.complianceRate || 0}% eligible
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Active Monthly Challenges
            </span>
            <Flame className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {challenges.filter((c) => c.status === 'Active').length}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {challenges.filter((c) => c.status === 'Completed').length} completed this
            semester
          </p>
        </div>
      </div>

      {/* Leaderboard Section */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Campus Sustainability Leaderboard
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Rankings based on EcoPoints, eligible items, and plastic weight saved
            </p>
          </div>
          <div
            className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 self-start dark:bg-slate-800 sm:self-auto"
            role="tablist"
            aria-label="Leaderboard view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={boardTab === 'vendors'}
              onClick={() => setBoardTab('vendors')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:min-h-[40px] ${
                boardTab === 'vendors'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Campus Shops</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={boardTab === 'departments'}
              onClick={() => setBoardTab('departments')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:min-h-[40px] ${
                boardTab === 'departments'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Campus Areas</span>
            </button>
          </div>
        </div>

        {vendorMetrics.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-600 dark:text-slate-400">
            No approved campus shops yet. Rankings appear once shops apply, get accepted,
            and complete their item checklist.
          </div>
        ) : (
          <>
            {/* Mobile Leaderboard Cards */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {boardTab === 'vendors'
                ? vendorMetrics.map((vm, idx) => (
                    <div
                      key={vm.vendor.id}
                      className="flex items-center justify-between gap-3 p-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-slate-900 dark:bg-slate-800 dark:text-slate-100 tabular-nums">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {vm.vendor.name}
                          </p>
                          <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                            {vm.complianceRate}% eligible · {vm.divertedKg.toFixed(0)} kg/mo saved
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-bold text-emerald-800 dark:text-emerald-400 tabular-nums">
                          {vm.totalEcoPoints.toLocaleString()}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">pts</p>
                      </div>
                    </div>
                  ))
                : departmentMetrics.map((dm, idx) => (
                    <div
                      key={dm.department}
                      className="flex items-center justify-between gap-3 p-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-slate-900 dark:bg-slate-800 dark:text-slate-100 tabular-nums">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {dm.department}
                          </p>
                          <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                            {dm.vendorCount} shops · {dm.complianceRate}% eligible
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-bold text-emerald-800 dark:text-emerald-400 tabular-nums">
                          {dm.totalEcoPoints.toLocaleString()}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">pts</p>
                      </div>
                    </div>
                  ))}
            </div>

            {/* Desktop Leaderboard Tables */}
            <div className="hidden overflow-x-auto md:block">
              {boardTab === 'vendors' ? (
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                      <th scope="col" className="px-5 py-3 sm:px-6">Rank</th>
                      <th scope="col" className="px-4 py-3">Shop & Campus Area</th>
                      <th scope="col" className="px-4 py-3 text-right">Eligible Share</th>
                      <th scope="col" className="px-4 py-3 text-right">Plastic Saved</th>
                      <th scope="col" className="px-5 py-3 text-right sm:px-6">EcoPoints</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {vendorMetrics.map((vm, idx) => (
                      <tr key={vm.vendor.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3.5 font-mono text-sm font-bold text-slate-900 dark:text-slate-100 sm:px-6 tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{vm.vendor.name}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            {vm.vendor.department} · {vm.compliantCount}/{vm.itemCount}{' '}
                            eligible items
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {vm.complianceRate}%
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-emerald-800 dark:text-emerald-400 tabular-nums">
                          {vm.divertedKg.toFixed(0)} kg/mo
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-800 dark:text-emerald-400 sm:px-6 tabular-nums">
                          {vm.totalEcoPoints.toLocaleString()} pts
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                      <th scope="col" className="px-5 py-3 sm:px-6">Rank</th>
                      <th scope="col" className="px-4 py-3">Campus Area</th>
                      <th scope="col" className="px-4 py-3 text-right">Shops</th>
                      <th scope="col" className="px-4 py-3 text-right">Avg Eligible</th>
                      <th scope="col" className="px-4 py-3 text-right">Plastic Saved</th>
                      <th scope="col" className="px-5 py-3 text-right sm:px-6">Total EcoPoints</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {departmentMetrics.map((dm, idx) => (
                      <tr key={dm.department} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3.5 font-mono text-sm font-bold text-slate-900 dark:text-slate-100 sm:px-6 tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                          {dm.department}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                          {dm.vendorCount}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {dm.complianceRate}%
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-emerald-800 dark:text-emerald-400 tabular-nums">
                          {dm.divertedKg.toFixed(0)} kg/mo
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-800 dark:text-emerald-400 sm:px-6 tabular-nums">
                          {dm.totalEcoPoints.toLocaleString()} pts
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>

      {/* Monthly Challenges Grid */}
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Campus Monthly Plastic Reduction Challenges
        </h2>

        {challenges.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No monthly challenges started yet.
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Shop Managers and Campus Managers can create a monthly challenge to track
              plastic-free goals together.
            </p>
            {role !== 'student' && (
              <button
                type="button"
                onClick={() => {
                  setChallengeError(null);
                  setChallengeModalOpen(true);
                }}
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Start First Challenge</span>
              </button>
            )}
          </div>
        ) : (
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
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{ch.month}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
                          ch.status === 'Completed'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {ch.status === 'Completed' && (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        <span>{ch.status}</span>
                      </span>
                    </div>

                    <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                      {ch.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {ch.description}
                    </p>

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-slate-600 dark:text-slate-400">
                          {ch.currentReductionKg} / {ch.targetReductionKg} kg reduced
                        </span>
                        <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          {pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-700 dark:bg-emerald-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                      Reward:{' '}
                      <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                        +{ch.ecoPointsReward} EcoPoints
                      </strong>{' '}
                      · {participantNames.join(', ') || 'All Campus Shops'}
                    </p>
                  </div>

                  {ch.status === 'Active' && role !== 'student' && (
                    <button
                      type="button"
                      onClick={() => onLogChallengeProgress(ch.id, 35)}
                      className="mt-4 min-h-[44px] rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                    >
                      + Log 35 kg Progress
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Award EcoPoints Modal */}
      {awardModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="award-modal-title"
          onClick={() => setAwardModalOpen(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 pb-safe shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 id="award-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Award Bonus EcoPoints
              </h2>
              <button
                type="button"
                onClick={() => setAwardModalOpen(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAwardSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="award-vendor-select"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Campus Shop
                </label>
                <select
                  id="award-vendor-select"
                  value={awardVendorId}
                  onChange={(e) => setAwardVendorId(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {vendors.length === 0 ? (
                    <option value="">No approved campus shops yet</option>
                  ) : (
                    vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label
                  htmlFor="award-points-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  EcoPoints Amount
                </label>
                <input
                  id="award-points-input"
                  type="number"
                  min="1"
                  value={awardPoints}
                  onChange={(e) => setAwardPoints(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="award-reason-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Reason
                </label>
                <input
                  id="award-reason-input"
                  type="text"
                  value={awardReason}
                  onChange={(e) => setAwardReason(e.target.value)}
                  placeholder="e.g. Switched away from plastic straws early"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              {awardError && <p className="text-xs text-red-700 dark:text-red-400">{awardError}</p>}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAwardModalOpen(false)}
                  className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  Give Points
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Monthly Challenge Modal */}
      {challengeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="challenge-modal-title"
          onClick={() => setChallengeModalOpen(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 pb-safe shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2
                id="challenge-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Start a Monthly Plastic-Free Challenge
              </h2>
              <button
                type="button"
                onClick={() => setChallengeModalOpen(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateChallengeSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="challenge-title-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Challenge Title *
                </label>
                <input
                  id="challenge-title-input"
                  type="text"
                  value={challengeForm.title}
                  onChange={(e) =>
                    setChallengeForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="e.g. December Plastic-Free Finals Week"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="challenge-desc-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  What is the Goal? *
                </label>
                <textarea
                  id="challenge-desc-input"
                  rows={2}
                  value={challengeForm.description}
                  onChange={(e) =>
                    setChallengeForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Describe which cups, bags, or bowls shops are swapping..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="challenge-month-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Month
                  </label>
                  <input
                    id="challenge-month-input"
                    type="text"
                    value={challengeForm.month}
                    onChange={(e) =>
                      setChallengeForm((p) => ({ ...p, month: e.target.value }))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="challenge-target-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Plastic Goal (kg)
                  </label>
                  <input
                    id="challenge-target-input"
                    type="number"
                    min="1"
                    value={challengeForm.targetReductionKg}
                    onChange={(e) =>
                      setChallengeForm((p) => ({
                        ...p,
                        targetReductionKg: e.target.value,
                      }))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="challenge-reward-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    EcoPoints Reward
                  </label>
                  <input
                    id="challenge-reward-input"
                    type="number"
                    min="1"
                    value={challengeForm.ecoPointsReward}
                    onChange={(e) =>
                      setChallengeForm((p) => ({
                        ...p,
                        ecoPointsReward: e.target.value,
                      }))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              {challengeError && (
                <p className="text-xs text-red-700 dark:text-red-400">{challengeError}</p>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setChallengeModalOpen(false)}
                  className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  Start Challenge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
