import { useState } from 'react';
import {
  ArrowRight,
  Flag,
  Leaf,
  ScanLine,
  Sparkles,
  Store,
} from 'lucide-react';
import {
  InventoryItem,
  MonthlyTrendPoint,
  NavView,
  UserRole,
  Vendor,
  WasteReport,
} from '../types';
import { computeVendorMetrics } from '../utils/ecoPoints';

interface OverviewDashboardProps {
  role: UserRole;
  vendors: Vendor[];
  inventory: InventoryItem[];
  trendData: MonthlyTrendPoint[];
  wasteReports: WasteReport[];
  onNavigate: (view: NavView) => void;
  onInspectItemForAlternatives: (itemId: string) => void;
}

const HERO_IMAGE_URL = '/src/assets/images/hero_eco_campus_1795965263151.jpg';

export function OverviewDashboard({
  role,
  vendors,
  inventory,
  trendData,
  onNavigate,
}: OverviewDashboardProps) {
  const [heroBroken, setHeroBroken] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const vendorMetrics = computeVendorMetrics(vendors, inventory);

  const totalMonthlyUnits = inventory.reduce((sum, i) => sum + i.monthlyUnits, 0);
  const compliantUnits = inventory
    .filter((i) => i.complianceStatus === 'Compliant')
    .reduce((sum, i) => sum + i.monthlyUnits, 0);

  const plasticFreeShare =
    totalMonthlyUnits > 0
      ? Math.round((compliantUnits / totalMonthlyUnits) * 100)
      : 0;

  const latestTrend = trendData[trendData.length - 1];
  const totalSavedKg = latestTrend?.cumulativeReducedKg || 8260;
  const totalSavedTons = (totalSavedKg / 1000).toFixed(1);
  const annualGoalKg = 10000;
  const goalPct = Math.min(100, Math.round((totalSavedKg / annualGoalKg) * 100));

  const leadingCafesCount = vendorMetrics.filter(
    (vm) => vm.complianceRate >= 50
  ).length;

  // Circular progress ring math
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (plasticFreeShare / 100) * ringCircumference;

  // Smooth SVG Area Curve Geometry
  const chartW = 540;
  const chartH = 180;
  const padX = 24;
  const padTop = 24;
  const padBottom = 32;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padTop - padBottom;
  const maxVal = Math.max(...trendData.map((d) => d.cumulativeReducedKg), 9500);

  const points = trendData.map((d, idx) => ({
    x: padX + (idx / Math.max(trendData.length - 1, 1)) * plotW,
    y: padTop + plotH - (d.cumulativeReducedKg / maxVal) * plotH,
    data: d,
  }));

  // Smooth cubic curve path
  const smoothPath = points.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath =
    points.length > 0
      ? `${smoothPath} L ${points[points.length - 1].x} ${
          padTop + plotH
        } L ${points[0].x} ${padTop + plotH} Z`
      : '';

  const topCafes = [...vendorMetrics]
    .sort((a, b) => b.complianceRate - a.complianceRate)
    .slice(0, 4);

  const getFriendlyProgressLabel = (rate: number) => {
    if (rate >= 75) return 'Leading the way';
    if (rate >= 45) return 'Making steady progress';
    return 'Transition starting';
  };

  const welcomeGreeting =
    role === 'student'
      ? 'Help keep our campus green and plastic-free'
      : role === 'vendor'
        ? 'Your campus sustainability hub'
        : 'Making campus plastic-free, one swap at a time';

  return (
    <div className="space-y-6">
      {/* Editorial 2-Column Hero Card */}
      <section className="grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-12">
        <div className="flex flex-col justify-center p-5 sm:p-8 lg:col-span-7 lg:p-10">
          <p className="text-xs font-medium text-emerald-700">
            Campus Sustainability Hub
          </p>
          <h1
            className="mt-2 max-w-xl text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            {welcomeGreeting}
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-600">
            Track how campus cafés and dining halls are moving away from single-use
            plastics, check packaging in seconds, and celebrate green progress across
            campus.
          </p>

          <div className="mt-5 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap sm:w-auto shrink-0"
            >
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              <span>Scan an Item</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('waste-reports')}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap sm:w-auto shrink-0"
            >
              <span>Report Plastic Waste</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative min-h-[220px] bg-emerald-50 lg:col-span-5">
          {!heroBroken ? (
            <img
              src={HERO_IMAGE_URL}
              alt="Reusable stainless steel cups on a sunlit campus cafe table"
              referrerPolicy="no-referrer"
              onError={() => setHeroBroken(true)}
              className="h-full w-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-emerald-100 p-6 text-center">
              <Leaf className="h-10 w-10 text-emerald-700" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-emerald-900">
                Zero Single-Use Campus
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 3 Clean Visual Highlight Cards */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* Card 1: Visual Progress Ring */}
        <div className="flex items-center gap-5 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="#E2E8F0"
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
            <span className="absolute font-mono text-base font-bold text-slate-900 tabular-nums">
              {plasticFreeShare}%
            </span>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Plastic-Free Packaging
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              of everyday campus cups, bowls, and bags are now compostable or reusable.
            </p>
          </div>
        </div>

        {/* Card 2: Total Waste Saved */}
        <div className="flex items-center gap-5 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Leaf className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Plastic Kept Out</p>
            <p className="mt-0.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {totalSavedTons} tons
            </p>
            <p className="mt-1 text-xs text-slate-500">
              saved from campus waste bins since June
            </p>
          </div>
        </div>

        {/* Card 3: Participating Cafes */}
        <div className="flex items-center gap-5 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Store className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Campus Dining</p>
            <p className="mt-0.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {vendors.length} Locations
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {leadingCafesCount} already well on their way
            </p>
          </div>
        </div>
      </section>

      {/* Spacious Visual Journey + Campus Champions */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Clean Smooth Progress Curve */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Our Campus Progress
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Steady growth in single-use plastic avoided this semester
                </p>
              </div>
              <span className="text-xs font-medium text-emerald-700">
                {hoveredIdx !== null
                  ? `${points[hoveredIdx].data.month}: ${points[
                      hoveredIdx
                    ].data.divertedWasteKg.toLocaleString()} kg saved`
                  : `${goalPct}% of annual goal reached`}
              </span>
            </div>

            <div className="mt-4">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-48 w-full overflow-visible"
                role="img"
                aria-label="Smooth visual trend of campus plastic reduction"
              >
                <defs>
                  <linearGradient id="ecoAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#16A34A" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#16A34A" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {areaPath && <path d={areaPath} fill="url(#ecoAreaGrad)" />}
                {smoothPath && (
                  <path
                    d={smoothPath}
                    fill="none"
                    stroke="#15803D"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                )}

                {points.map((pt, idx) => {
                  const isHovered = hoveredIdx === idx;
                  return (
                    <g
                      key={pt.data.month}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onClick={() =>
                        setHoveredIdx((cur) => (cur === idx ? null : idx))
                      }
                      className="cursor-pointer"
                    >
                      <rect
                        x={pt.x - 28}
                        y={0}
                        width={56}
                        height={chartH}
                        fill="transparent"
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 6 : 4}
                        fill="#15803D"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y={chartH - 8}
                        textAnchor="middle"
                        className="fill-slate-500 text-[11px]"
                      >
                        {pt.data.month.replace(' 2026', '')}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <div className="mt-3 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">Annual Campus Goal</span>
              <span className="font-medium text-emerald-700 tabular-nums">
                {goalPct}% complete
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-700 transition-all"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Friendly Campus Champions */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Campus Eco Champions
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Dining spots leading the shift to sustainable packaging
            </p>

            <div className="mt-5 space-y-4">
              {topCafes.map((vm) => (
                <div key={vm.vendor.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-slate-900">
                      {vm.vendor.name}
                    </span>
                    <span className="text-xs text-slate-500 shrink-0">
                      {getFriendlyProgressLabel(vm.complianceRate)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        vm.complianceRate >= 75
                          ? 'bg-emerald-700'
                          : vm.complianceRate >= 45
                            ? 'bg-emerald-500'
                            : 'bg-amber-400'
                      }`}
                      style={{ width: `${Math.max(12, vm.complianceRate)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Updated from campus dining checks
            </span>
            <button
              type="button"
              onClick={() => onNavigate('challenges')}
              className="inline-flex min-h-[40px] items-center text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0"
            >
              See leaderboard →
            </button>
          </div>
        </div>
      </section>

      {/* Simple "How You Can Help" Action Cards */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('scanner')}
          className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-left transition-colors hover:border-emerald-300"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">
              Check a Cup or Box
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Snap a photo or scan a QR code to instantly find out if packaging is
              compostable or single-use plastic.
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 group-hover:underline">
            <span>Open Scanner</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('waste-reports')}
          className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-left transition-colors hover:border-emerald-300"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Flag className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">
              Spot Plastic Waste?
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Report overflowing bins or plastic use around campus so our sustainability
              team can step in quickly.
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 group-hover:underline">
            <span>Submit a Report</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('alternatives')}
          className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-left transition-colors hover:border-emerald-300"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">
              Explore Greener Swaps
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Browse verified compostable containers, wooden cutlery, and reusable cup
              programs for campus shops.
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 group-hover:underline">
            <span>View Alternatives</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </button>
      </section>
    </div>
  );
}
