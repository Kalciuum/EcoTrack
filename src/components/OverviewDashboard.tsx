import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Coffee,
  Flag,
  Gift,
  Leaf,
  Plus,
  ScanLine,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import {
  InventoryItem,
  LocationProposal,
  MonthlyChallenge,
  NavView,
  ProductCategory,
  StudentIncentivesState,
  StudentPerk,
  UserRole,
  Vendor,
  WasteReport,
} from '../types';
import { computeVendorMetrics } from '../utils/ecoPoints';
import { LocationProposalModal } from './LocationProposalModal';

interface OverviewDashboardProps {
  role: UserRole;
  userName?: string;
  userEmail?: string;
  vendors: Vendor[];
  inventory: InventoryItem[];
  challenges: MonthlyChallenge[];
  wasteReports: WasteReport[];
  locationProposals: LocationProposal[];
  studentIncentives: StudentIncentivesState;
  perksCatalog: StudentPerk[];
  onStudentReusableCheckIn: () => void;
  onNavigate: (view: NavView) => void;
  onNavigateToProposals: () => void;
  onSubmitLocationProposal: (
    proposal: Omit<LocationProposal, 'id' | 'submittedAt' | 'status'>
  ) => void;
  onReviewLocationProposal: (
    proposalId: string,
    decision: 'Approved' | 'Declined',
    reviewNotes?: string
  ) => void;
  onInspectItemForAlternatives: (itemId: string) => void;
}

const HERO_IMAGE_URL = '/src/assets/images/hero_eco_campus_1795965263151.jpg';

const CATEGORIES: ProductCategory[] = [
  'Beverage Cups',
  'Food Containers',
  'Cutlery & Straws',
  'Bags & Wrap',
  'Condiments & Lids',
];

export function OverviewDashboard({
  role,
  userName,
  userEmail,
  vendors,
  inventory,
  challenges,
  wasteReports,
  locationProposals,
  studentIncentives,
  perksCatalog,
  onStudentReusableCheckIn,
  onNavigate,
  onNavigateToProposals,
  onSubmitLocationProposal,
  onReviewLocationProposal,
}: OverviewDashboardProps) {
  const [heroBroken, setHeroBroken] = useState(false);
  const [chartMode, setChartMode] = useState<'shop' | 'category' | 'reports'>('shop');
  const [userSelectedChartMode, setUserSelectedChartMode] = useState(false);
  const [focusedBarId, setFocusedBarId] = useState<string | null>(null);
  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [proposalFilter, setProposalFilter] = useState<'pending' | 'all'>('pending');
  const [reviewNotesById, setReviewNotesById] = useState<Record<string, string>>({});

  const vendorMetrics = computeVendorMetrics(vendors, inventory);

  // Actual unit & status counts computed live from inventory
  const totalMonthlyUnits = inventory.reduce((sum, i) => sum + i.monthlyUnits, 0);
  const compliantItems = inventory.filter((i) => i.complianceStatus === 'Compliant');
  const transitioningItems = inventory.filter(
    (i) => i.complianceStatus === 'Transitioning'
  );
  const nonCompliantItems = inventory.filter(
    (i) => i.complianceStatus === 'Non-Compliant'
  );

  const compliantUnits = compliantItems.reduce((sum, i) => sum + i.monthlyUnits, 0);
  const plasticFreeShare =
    totalMonthlyUnits > 0
      ? Math.round((compliantUnits / totalMonthlyUnits) * 100)
      : 0;

  // Actual monthly weight (kg) computed live from inventory
  const plasticFreeKg = compliantItems.reduce(
    (sum, i) => sum + (i.monthlyUnits * i.unitWeightGrams) / 1000,
    0
  );
  const remainingPlasticKg = inventory
    .filter((i) => i.complianceStatus !== 'Compliant')
    .reduce((sum, i) => sum + (i.monthlyUnits * i.unitWeightGrams) / 1000, 0);
  const totalWeightKg = plasticFreeKg + remainingPlasticKg;
  const plasticFreeWeightPct =
    totalWeightKg > 0 ? Math.round((plasticFreeKg / totalWeightKg) * 100) : 0;

  // Actual reports, challenges, and shop proposals counts
  const openReportsCount = wasteReports.filter((r) => r.status !== 'Resolved').length;
  const resolvedReportsCount = wasteReports.filter((r) => r.status === 'Resolved').length;
  const activeChallengesCount = challenges.filter((c) => c.status === 'Active').length;
  const pendingProposals = locationProposals.filter((p) => p.status === 'Pending');
  const leadingCafesCount = vendorMetrics.filter(
    (vm) => vm.complianceRate >= 50
  ).length;

  const hasAnyInputs = inventory.length > 0 || wasteReports.length > 0;
  const effectiveChartMode =
    !userSelectedChartMode && inventory.length === 0 && wasteReports.length > 0
      ? 'reports'
      : chartMode;

  // Circular progress ring math
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (plasticFreeShare / 100) * ringCircumference;

  // Actual breakdown rows for chart (By Shop, By Item Type, or Student Waste Reports)
  const shopBars = [...vendorMetrics]
    .filter((vm) => vm.itemCount > 0)
    .sort((a, b) => b.divertedKg + b.plasticKg - (a.divertedKg + a.plasticKg))
    .map((vm) => ({
      id: vm.vendor.id,
      label: vm.vendor.name,
      greenValue: vm.divertedKg,
      redValue: vm.plasticKg,
      rate: vm.complianceRate,
    }));

  const categoryBars = CATEGORIES.map((cat) => {
    const itemsInCat = inventory.filter((i) => i.category === cat);
    const catFreeKg = itemsInCat
      .filter((i) => i.complianceStatus === 'Compliant')
      .reduce((s, i) => s + (i.monthlyUnits * i.unitWeightGrams) / 1000, 0);
    const catPlasticKg = itemsInCat
      .filter((i) => i.complianceStatus !== 'Compliant')
      .reduce((s, i) => s + (i.monthlyUnits * i.unitWeightGrams) / 1000, 0);
    const catUnits = itemsInCat.reduce((s, i) => s + i.monthlyUnits, 0);
    const catFreeUnits = itemsInCat
      .filter((i) => i.complianceStatus === 'Compliant')
      .reduce((s, i) => s + i.monthlyUnits, 0);
    const rate = catUnits > 0 ? Math.round((catFreeUnits / catUnits) * 100) : 0;
    return {
      id: cat,
      label: cat,
      greenValue: catFreeKg,
      redValue: catPlasticKg,
      rate,
    };
  }).filter((row) => row.greenValue + row.redValue > 0);

  const reportBars = CATEGORIES.map((cat) => {
    const reportsInCat = wasteReports.filter((r) => r.category === cat);
    const resolved = reportsInCat.filter((r) => r.status === 'Resolved').length;
    const open = reportsInCat.length - resolved;
    const rate =
      reportsInCat.length > 0 ? Math.round((resolved / reportsInCat.length) * 100) : 0;
    return {
      id: `rep-${cat}`,
      label: cat,
      greenValue: resolved,
      redValue: open,
      rate,
    };
  }).filter((row) => row.greenValue + row.redValue > 0);

  const activeBars =
    effectiveChartMode === 'shop'
      ? shopBars
      : effectiveChartMode === 'category'
        ? categoryBars
        : reportBars;
  const maxBarTotal = Math.max(
    ...activeBars.map((b) => b.greenValue + b.redValue),
    effectiveChartMode === 'reports' ? 1 : 10
  );
  const focusedBar = activeBars.find((b) => b.id === focusedBarId) || null;

  const topCafes = [...vendorMetrics]
    .sort((a, b) => b.complianceRate - a.complianceRate)
    .slice(0, 5);

  const displayedProposals =
    proposalFilter === 'pending'
      ? locationProposals.filter((p) => p.status === 'Pending')
      : locationProposals;

  const welcomeGreeting =
    role === 'student'
      ? 'Keep campus plastic-free'
      : role === 'vendor'
        ? 'Check your shop item eligibility'
        : role === 'admin'
          ? 'Review shop proposals'
          : role === 'superadmin'
            ? 'Manage accounts & campus progress'
            : 'Lead campus sustainability';

  const scrollToProposals = () => {
    const el = document.getElementById('location-proposals-panel');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onNavigateToProposals();
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial 2-Column Hero Card */}
      <section className="grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-12">
        <div className="flex flex-col justify-center p-5 sm:p-8 lg:col-span-7 lg:p-10">
          <h1
            className="max-w-xl text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            {welcomeGreeting}
          </h1>
          <p className="mt-2 max-w-lg text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            {vendors.length === 0 && !hasAnyInputs
              ? 'Waiting for shop eligibility checks or student waste reports.'
              : `${vendors.length} ${vendors.length === 1 ? 'shop' : 'shops'} · ${totalMonthlyUnits.toLocaleString()} items/mo · ${wasteReports.length} ${wasteReports.length === 1 ? 'report' : 'reports'}`}
          </p>

          <div className="mt-5 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            {role === 'superadmin' ? (
              <button
                type="button"
                onClick={() => onNavigate('account-approvals')}
                className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 sm:w-auto"
              >
                <Store className="h-4 w-4" aria-hidden="true" />
                <span>Account Approvals</span>
              </button>
            ) : role === 'vendor' ? (
              <button
                type="button"
                onClick={() => setProposalModalOpen(true)}
                className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 sm:w-auto"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Apply as Shop</span>
              </button>
            ) : role === 'admin' && pendingProposals.length > 0 ? (
              <button
                type="button"
                onClick={scrollToProposals}
                className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 sm:w-auto"
              >
                <Store className="h-4 w-4" aria-hidden="true" />
                <span>Review Proposals ({pendingProposals.length})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 sm:w-auto"
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                <span>Scan Item</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('waste-reports')}
              className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:w-auto"
            >
              <span>Report Waste</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative min-h-[220px] bg-emerald-50 dark:bg-emerald-950/40 lg:col-span-5">
          {!heroBroken ? (
            <img
              src={HERO_IMAGE_URL}
              alt="Reusable stainless steel cups on a sunlit campus cafe table"
              referrerPolicy="no-referrer"
              onError={() => setHeroBroken(true)}
              className="h-full w-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-emerald-100 p-6 text-center dark:from-emerald-950 dark:via-slate-900 dark:to-emerald-900">
              <Leaf className="h-10 w-10 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-emerald-900 dark:text-emerald-200">
                Zero Single-Use Campus
              </p>
            </div>
          )}
        </div>
      </section>

      {role === 'student' && (() => {
        const sortedPerks = [...perksCatalog].sort(
          (a, b) => a.costPoints - b.costPoints
        );
        const nextPerk =
          sortedPerks.find((p) => p.costPoints > studentIncentives.points) ||
          sortedPerks[sortedPerks.length - 1];
        const unlockedCount = sortedPerks.filter(
          (p) => studentIncentives.points >= p.costPoints
        ).length;
        const pctToNext = nextPerk
          ? Math.min(
              100,
              Math.round((studentIncentives.points / Math.max(1, nextPerk.costPoints)) * 100)
            )
          : 100;

        return (
          <section
            aria-label="Student rewards summary"
            className="flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-white p-4 dark:border-emerald-900 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-5"
          >
            <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">
                <Gift className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Student Rewards
                  </h2>
                  <span className="font-mono text-sm font-bold text-emerald-800 dark:text-emerald-400 tabular-nums">
                    {studentIncentives.points.toLocaleString()} pts
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  {unlockedCount > 0
                    ? `${unlockedCount} campus ${
                        unlockedCount === 1 ? 'perk' : 'perks'
                      } ready to redeem`
                    : nextPerk
                      ? `${nextPerk.costPoints - studentIncentives.points} pts to ${nextPerk.title}`
                      : 'Earn points from scans, reports, and reusable cups'}
                </p>
                {nextPerk && (
                  <div className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-700 dark:bg-emerald-500 transition-all"
                      style={{ width: `${pctToNext}%` }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center shrink-0">
              <button
                type="button"
                onClick={onStudentReusableCheckIn}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reusable Cup (+20 pts)</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('challenges')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                <span>View Perks</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>
        );
      })()}

      {/* 3 Actual Live Statistics Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
        {/* Card 1: Actual Plastic-Free Share */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:gap-5 sm:p-6">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                className="stroke-slate-200 dark:stroke-slate-700"
                strokeWidth="7"
              />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="#15803D"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span className="absolute font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {plasticFreeShare}%
            </span>
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Eligible Supply Rate
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              {inventory.length === 0
                ? 'No checks saved yet'
                : `${compliantUnits.toLocaleString()} / ${totalMonthlyUnits.toLocaleString()} items`}
            </p>
          </div>
        </div>

        {/* Card 2: Actual Monthly Weight */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:gap-5 sm:p-6">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">
            <Leaf className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Plastic-Free / Month
            </p>
            <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {plasticFreeKg.toLocaleString(undefined, { maximumFractionDigits: 1 })} kg
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              {!hasAnyInputs
                ? 'No inputs yet'
                : `${remainingPlasticKg.toLocaleString(undefined, {
                    maximumFractionDigits: 1,
                  })} kg plastic · ${openReportsCount} open`}
            </p>
          </div>
        </div>

        {/* Card 3: Approved Campus Locations & Shop Proposals */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:gap-5 sm:p-6">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">
            <Store className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Campus Shops
            </p>
            <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {vendors.length}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              {pendingProposals.length} pending · {leadingCafesCount} eco-ready
            </p>
            <button
              type="button"
              onClick={() =>
                role === 'vendor' ? setProposalModalOpen(true) : scrollToProposals()
              }
              className="mt-1 inline-flex min-h-[44px] items-center gap-1 text-xs font-medium text-emerald-800 hover:underline dark:text-emerald-400 sm:min-h-[36px]"
            >
              <span>
                {role === 'vendor'
                  ? 'Apply to add shop'
                  : role === 'admin'
                    ? 'Review proposals'
                    : 'View applications'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Actual Live Statistics Chart + Campus Champions */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Actual Campus Input Breakdown */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-7">
          <div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Campus Breakdown
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {!hasAnyInputs
                    ? 'Empty until shop eligibility checks or reports are added'
                    : effectiveChartMode === 'reports'
                      ? 'Resolved vs open reports'
                      : 'Eligible vs non-eligible items'}
                </p>
              </div>

              {hasAnyInputs && (
                <div
                  role="tablist"
                  aria-label="Breakdown grouping"
                  className="flex max-w-full items-center gap-1 self-start overflow-x-auto rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveChartMode === 'shop'}
                    onClick={() => {
                      setUserSelectedChartMode(true);
                      setChartMode('shop');
                      setFocusedBarId(null);
                    }}
                    className={`min-h-[44px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap sm:min-h-[36px] ${
                      effectiveChartMode === 'shop'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    By Shop
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveChartMode === 'category'}
                    onClick={() => {
                      setUserSelectedChartMode(true);
                      setChartMode('category');
                      setFocusedBarId(null);
                    }}
                    className={`min-h-[44px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap sm:min-h-[36px] ${
                      effectiveChartMode === 'category'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    By Item Type
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveChartMode === 'reports'}
                    onClick={() => {
                      setUserSelectedChartMode(true);
                      setChartMode('reports');
                      setFocusedBarId(null);
                    }}
                    className={`min-h-[44px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap sm:min-h-[36px] ${
                      effectiveChartMode === 'reports'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    Student Reports
                  </button>
                </div>
              )}
            </div>

            {!hasAnyInputs ? (
              <div className="my-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center dark:border-slate-700 dark:bg-slate-800/40">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No data yet
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Fill out a shop eligibility checklist or submit a waste report to see results.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  {role === 'student' ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('scanner')}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                    >
                      <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Scan Item</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (role === 'vendor' && vendors.length === 0) {
                          setProposalModalOpen(true);
                        } else {
                          onNavigate('inventory');
                        }
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {role === 'vendor' && vendors.length === 0
                          ? 'Apply as Shop'
                          : 'Fill Checklist'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate('waste-reports')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <Flag className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" aria-hidden="true" />
                    <span>Report Waste</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div
                  aria-live="polite"
                  className="mt-3 min-h-[20px] text-xs font-medium text-emerald-800 dark:text-emerald-400"
                >
                  {focusedBar
                    ? effectiveChartMode === 'reports'
                      ? `${focusedBar.label}: ${focusedBar.greenValue} resolved · ${focusedBar.redValue} open (${focusedBar.rate}% resolved)`
                      : `${focusedBar.label}: ${focusedBar.greenValue.toFixed(1)} kg/mo plastic-free · ${focusedBar.redValue.toFixed(1)} kg/mo plastic (${focusedBar.rate}% plastic-free)`
                    : effectiveChartMode === 'reports'
                      ? `Total student reports: ${wasteReports.length} (${resolvedReportsCount} resolved · ${openReportsCount} open)`
                      : `Total tracked: ${totalWeightKg.toFixed(1)} kg/mo across ${inventory.length} items and ${activeChallengesCount} active challenges`}
                </div>

                {activeBars.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-600 dark:text-slate-400">
                    {effectiveChartMode === 'reports'
                      ? 'No student waste reports submitted yet.'
                      : 'No shop eligibility checks saved yet. Switch to Student Reports or fill out a checklist.'}
                  </div>
                ) : (
                  <div className="mt-3 space-y-3">
                    {activeBars.map((row) => {
                      const totalRow = row.greenValue + row.redValue;
                      const freeWidthPct =
                        totalRow > 0 ? Math.round((row.greenValue / maxBarTotal) * 100) : 0;
                      const plasticWidthPct =
                        totalRow > 0 ? Math.round((row.redValue / maxBarTotal) * 100) : 0;

                      return (
                        <div
                          key={row.id}
                          tabIndex={0}
                          role="button"
                          aria-label={
                            effectiveChartMode === 'reports'
                              ? `${row.label}: ${row.greenValue} resolved and ${row.redValue} open reports`
                              : `${row.label}: ${row.greenValue.toFixed(1)} kg plastic-free and ${row.redValue.toFixed(1)} kg plastic per month`
                          }
                          onMouseEnter={() => setFocusedBarId(row.id)}
                          onMouseLeave={() => setFocusedBarId(null)}
                          onFocus={() => setFocusedBarId(row.id)}
                          onBlur={() => setFocusedBarId(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setFocusedBarId((cur) => (cur === row.id ? null : row.id));
                            }
                          }}
                          className="cursor-pointer rounded-lg p-1.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                              {row.label}
                            </span>
                            <span className="shrink-0 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {effectiveChartMode === 'reports' ? (
                                <>
                                  <span className="text-emerald-800 dark:text-emerald-400">
                                    {row.greenValue} resolved
                                  </span>
                                  {' · '}
                                  <span className="text-red-700 dark:text-red-400">
                                    {row.redValue} open
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="text-emerald-800 dark:text-emerald-400">
                                    {row.greenValue.toFixed(1)} kg free
                                  </span>
                                  {' · '}
                                  <span className="text-red-700 dark:text-red-400">
                                    {row.redValue.toFixed(1)} kg plastic
                                  </span>
                                </>
                              )}
                            </span>
                          </div>
                          <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            {freeWidthPct > 0 && (
                              <div
                                className="h-full bg-emerald-700 dark:bg-emerald-500 transition-all"
                                style={{ width: `${freeWidthPct}%` }}
                              />
                            )}
                            {plasticWidthPct > 0 && (
                              <div
                                className="h-full bg-red-500 transition-all"
                                style={{ width: `${plasticWidthPct}%` }}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          {hasAnyInputs && (
            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                {inventory.length > 0 ? (
                  <>
                    <span>
                      <strong className="font-semibold text-emerald-800 dark:text-emerald-400">
                        {compliantItems.length}
                      </strong>{' '}
                      Eligible ·{' '}
                      <strong className="font-semibold text-amber-800 dark:text-amber-400">
                        {transitioningItems.length}
                      </strong>{' '}
                      Switching Soon ·{' '}
                      <strong className="font-semibold text-red-700 dark:text-red-400">
                        {nonCompliantItems.length}
                      </strong>{' '}
                      Not Eligible
                    </span>
                    <span className="font-medium text-emerald-800 dark:text-emerald-400">
                      {plasticFreeWeightPct}% of total weight is eligible
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      <strong className="font-semibold text-red-700 dark:text-red-400">
                        {openReportsCount}
                      </strong>{' '}
                      Open Student Reports ·{' '}
                      <strong className="font-semibold text-emerald-800 dark:text-emerald-400">
                        {resolvedReportsCount}
                      </strong>{' '}
                      Resolved
                    </span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Waiting for shop eligibility checks
                    </span>
                  </>
                )}
              </div>
              {inventory.length > 0 && (
                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                  role="progressbar"
                  aria-valuenow={plasticFreeWeightPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Campus plastic-free weight share"
                >
                  <div
                    className="h-full rounded-full bg-emerald-700 dark:bg-emerald-500 transition-all"
                    style={{ width: `${plasticFreeWeightPct}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Actual Shop Plastic-Free Share */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Shop Champions
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Eligibility score by shop
            </p>

            {topCafes.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-8 text-center dark:border-slate-700 dark:bg-slate-800/40">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  No shops yet
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Approved shops appear here once their item checklist is filled out.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {topCafes.map((vm) => (
                  <div key={vm.vendor.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {vm.vendor.name}
                      </span>
                      <span className="shrink-0 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {vm.complianceRate}% ({vm.itemCount})
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${
                          vm.complianceRate >= 75
                            ? 'bg-emerald-700 dark:bg-emerald-500'
                            : vm.complianceRate >= 45
                              ? 'bg-emerald-500'
                              : 'bg-amber-400'
                        }`}
                        style={{
                          width:
                            vm.itemCount === 0 ? '0%' : `${Math.max(8, vm.complianceRate)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            <span className="text-xs text-slate-600 dark:text-slate-400">Live shop data</span>
            <button
              type="button"
              onClick={() => onNavigate('challenges')}
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap text-xs font-medium text-emerald-800 hover:text-emerald-900 dark:text-emerald-400 dark:hover:text-emerald-300 sm:min-h-[40px]"
            >
              Leaderboard →
            </button>
          </div>
        </div>
      </section>

      {/* Shop Location Applications & Campus Manager Approval */}
      <section
        id="location-proposals-panel"
        className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
      >
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 dark:border-slate-800 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Shop Applications
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Reviewed by Campus Managers
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="tablist"
              aria-label="Filter shop proposals"
              className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={proposalFilter === 'pending'}
                onClick={() => setProposalFilter('pending')}
                className={`min-h-[44px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap sm:min-h-[36px] ${
                  proposalFilter === 'pending'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Pending ({pendingProposals.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={proposalFilter === 'all'}
                onClick={() => setProposalFilter('all')}
                className={`min-h-[44px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap sm:min-h-[36px] ${
                  proposalFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                All ({locationProposals.length})
              </button>
            </div>

            {role === 'vendor' && (
              <button
                type="button"
                onClick={() => setProposalModalOpen(true)}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 sm:min-h-[40px]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Apply for New Location</span>
              </button>
            )}
          </div>
        </div>

        {displayedProposals.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-600 dark:text-slate-400">
            {proposalFilter === 'pending'
              ? 'No shop proposals waiting for review right now.'
              : 'No shop location proposals submitted yet.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {displayedProposals.map((prop) => {
              const statusBadgeClass =
                prop.status === 'Approved'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : prop.status === 'Declined'
                    ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300'
                    : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300';

              const statusText =
                prop.status === 'Approved'
                  ? 'Accepted'
                  : prop.status === 'Declined'
                    ? 'Declined'
                    : 'Pending Review';

              return (
                <div
                  key={prop.id}
                  className="flex flex-col gap-4 py-4 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {prop.shopName}
                      </h3>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusBadgeClass}`}
                      >
                        {statusText}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {prop.location} · {prop.department} · {prop.category} ·{' '}
                      <span className="font-mono tabular-nums">
                        ~{prop.estimatedMonthlyItems.toLocaleString()} items/mo
                      </span>
                    </p>
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        Plastic-free plan:
                      </span>{' '}
                      {prop.plasticFreePlan}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Applied by <span className="font-medium">{prop.applicantName}</span>{' '}
                      ({prop.applicantEmail}) · Target date {prop.targetDate}
                    </p>
                    {prop.reviewedBy && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Reviewed by <span className="font-medium">{prop.reviewedBy}</span>{' '}
                        on {prop.reviewedAt}
                        {prop.reviewNotes ? ` — "${prop.reviewNotes}"` : ''}
                      </p>
                    )}
                  </div>

                  {prop.status === 'Pending' && (
                    <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center lg:flex-col lg:items-end">
                      {role === 'admin' ? (
                        <>
                          <input
                            type="text"
                            aria-label={`Review note for ${prop.shopName}`}
                            value={reviewNotesById[prop.id] || ''}
                            onChange={(e) =>
                              setReviewNotesById((prev) => ({
                                ...prev,
                                [prop.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional note for applicant..."
                            className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:w-56"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onReviewLocationProposal(
                                  prop.id,
                                  'Approved',
                                  reviewNotesById[prop.id]
                                )
                              }
                              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap sm:min-h-[40px]"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Accept Shop</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onReviewLocationProposal(
                                  prop.id,
                                  'Declined',
                                  reviewNotesById[prop.id]
                                )
                              }
                              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-800 hover:bg-red-50 dark:border-red-900 dark:bg-slate-900 dark:text-red-300 dark:hover:bg-red-950/60 whitespace-nowrap sm:min-h-[40px]"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Decline</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                          Awaiting Campus Manager decision
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Action Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('scanner')}
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-700"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Scan Item</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">Photo or QR check</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-700 dark:text-slate-500 dark:group-hover:text-emerald-400" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('waste-reports')}
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-700"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">
              <Flag className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Report Waste</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">Flag plastic on campus</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-700 dark:text-slate-500 dark:group-hover:text-emerald-400" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('alternatives')}
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-700"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Green Swaps</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">Plastic-free options</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-700 dark:text-slate-500 dark:group-hover:text-emerald-400" aria-hidden="true" />
        </button>
      </section>

      {role === 'vendor' && (
        <LocationProposalModal
          isOpen={proposalModalOpen}
          onClose={() => setProposalModalOpen(false)}
          onSubmit={onSubmitLocationProposal}
          defaultApplicantName={userName}
          defaultApplicantEmail={userEmail}
        />
      )}
    </div>
  );
}
