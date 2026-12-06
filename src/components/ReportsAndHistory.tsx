import { useState } from 'react';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  Printer,
  Sparkles,
} from 'lucide-react';
import { generateReportWithAi } from '../api/ecotrackApi';
import {
  ActivityEntry,
  ActivityType,
  InventoryItem,
  MonthlyTrendPoint,
  SustainabilityBrief,
  Vendor,
  WasteReport,
} from '../types';
import { computeVendorMetrics } from '../utils/ecoPoints';
import { getStatusDisplayLabel } from './StatusBadge';

interface ReportsAndHistoryProps {
  vendors: Vendor[];
  inventory: InventoryItem[];
  trendData: MonthlyTrendPoint[];
  wasteReports: WasteReport[];
  activityLog: ActivityEntry[];
}

export function ReportsAndHistory({
  vendors,
  inventory,
  trendData,
  wasteReports,
  activityLog,
}: ReportsAndHistoryProps) {
  const [timeframe, setTimeframe] = useState('Nov 2026 Monthly Review');
  const [focusArea, setFocusArea] = useState(
    'Cutting Single-Use Plastics & Shop Readiness'
  );
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brief, setBrief] = useState<SustainabilityBrief | null>(null);

  const [activityFilter, setActivityFilter] = useState<'all' | ActivityType>('all');

  const vendorMetrics = computeVendorMetrics(vendors, inventory);

  // Material Breakdown (kg/month)
  const resinMap = new Map<string, { kg: number; isPlastic: boolean; units: number }>();
  for (const item of inventory) {
    const kg = (item.monthlyUnits * item.unitWeightGrams) / 1000;
    const prev = resinMap.get(item.resinCode) || {
      kg: 0,
      isPlastic: item.isSingleUsePlastic,
      units: 0,
    };
    resinMap.set(item.resinCode, {
      kg: prev.kg + kg,
      isPlastic: prev.isPlastic || item.isSingleUsePlastic,
      units: prev.units + item.monthlyUnits,
    });
  }
  const resinBreakdown = Array.from(resinMap.entries())
    .map(([resin, stats]) => ({ resin, ...stats }))
    .sort((a, b) => b.kg - a.kg);
  const maxResinKg = Math.max(...resinBreakdown.map((r) => r.kg), 100);

  const totalMonthlyPlasticKg = inventory
    .filter((i) => i.isSingleUsePlastic)
    .reduce((s, i) => s + (i.monthlyUnits * i.unitWeightGrams) / 1000, 0);

  const totalMonthlyDivertedKg = inventory
    .filter((i) => i.complianceStatus === 'Compliant')
    .reduce((s, i) => s + (i.monthlyUnits * i.unitWeightGrams) / 1000, 0);

  const handleExportExcel = () => {
    const inventoryRows = inventory.map((item) => {
      const vendor = vendors.find((v) => v.id === item.vendorId);
      return {
        ItemCode: item.sku,
        ItemName: item.name,
        Shop: vendor?.name || '',
        CampusArea: vendor?.department || '',
        Type: item.category,
        MadeOf: item.material,
        Label: item.resinCode,
        ThrowawayPlastic: item.isSingleUsePlastic ? 'Yes' : 'No',
        MonthlyAmount: item.monthlyUnits,
        MonthlyWeightKg: Number(
          ((item.monthlyUnits * item.unitWeightGrams) / 1000).toFixed(2)
        ),
        CostEachPhp: item.unitCostUsd,
        Status: getStatusDisplayLabel(item.complianceStatus),
        LastChecked: item.lastChecked,
      };
    });

    const leaderboardRows = vendorMetrics.map((vm) => ({
      Shop: vm.vendor.name,
      CampusArea: vm.vendor.department,
      Location: vm.vendor.location,
      PlasticFreePct: vm.complianceRate,
      PlasticFreeItems: vm.compliantCount,
      ItemsNeedingSwap: vm.nonCompliantCount,
      MonthlyPlasticSavedKg: Number(vm.divertedKg.toFixed(1)),
      TotalEcoPoints: vm.totalEcoPoints,
    }));

    const reportRows = wasteReports.map((wr) => ({
      Headline: wr.title,
      Location: wr.location,
      CampusArea: wr.department,
      Type: wr.category,
      Urgency: wr.severity,
      Status: wr.status,
      ReportedBy: wr.reportedBy,
      Timestamp: wr.reportedAt,
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(inventoryRows),
      'Shop Eligibility'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(leaderboardRows),
      'Shop EcoPoints'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(reportRows),
      'Waste Reports'
    );

    const filename = `ecotrack-campus-report-${new Date()
      .toISOString()
      .slice(0, 10)}.xlsx`;
    XLSX.writeFile(wb, filename);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    let y = 48;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(21, 128, 61);
    doc.text('EcoTrack Campus Plastic-Free Report', 40, y);

    y += 20;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Created: ${new Date().toISOString().slice(0, 10)}   |   Period: ${timeframe}`,
      40,
      y
    );

    y += 28;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Campus Summary', 40, y);

    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Campus Shops Tracked: ${vendors.length}`, 40, y);
    doc.text(`Total Items Tracked: ${inventory.length}`, 260, y);
    y += 16;
    doc.text(
      `Remaining Plastic Weight: ${totalMonthlyPlasticKg.toFixed(1)} kg/mo`,
      40,
      y
    );
    doc.text(
      `Plastic-Free Weight Saved: ${totalMonthlyDivertedKg.toFixed(1)} kg/mo`,
      260,
      y
    );

    y += 28;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Shop Plastic-Free Standings', 40, y);

    y += 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Shop', 40, y);
    doc.text('Campus Area', 200, y);
    doc.text('Plastic-Free', 360, y);
    doc.text('EcoPoints', 450, y);

    y += 8;
    doc.setDrawColor(226, 232, 240);
    doc.line(40, y, 540, y);

    doc.setFont('helvetica', 'normal');
    for (const vm of vendorMetrics) {
      y += 16;
      if (y > 760) {
        doc.addPage();
        y = 48;
      }
      doc.text(vm.vendor.name.slice(0, 26), 40, y);
      doc.text(vm.vendor.department.slice(0, 24), 200, y);
      doc.text(`${vm.complianceRate}%`, 360, y);
      doc.text(`${vm.totalEcoPoints} pts`, 450, y);
    }

    y += 28;
    if (y > 720) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Items Needing a Plastic-Free Swap', 40, y);

    const flagged = inventory.filter((i) => i.complianceStatus === 'Non-Compliant');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const item of flagged) {
      y += 16;
      if (y > 760) {
        doc.addPage();
        y = 48;
      }
      const vendor = vendors.find((v) => v.id === item.vendorId)?.name || '';
      doc.text(
        `${item.sku} - ${item.name} (${item.resinCode}) | ${vendor}`,
        40,
        y
      );
    }

    if (brief) {
      y += 28;
      if (y > 700) {
        doc.addPage();
        y = 48;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('Campus Sustainability Summary', 40, y);
      y += 16;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      const lines = doc.splitTextToSize(brief.executiveSummary, 500);
      doc.text(lines, 40, y);
    }

    doc.save(
      `ecotrack-campus-report-${new Date().toISOString().slice(0, 10)}.pdf`
    );
  };

  const handleGenerateBrief = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await generateReportWithAi({
        timeframe,
        focusArea,
        metrics: {
          totalVendors: vendors.length,
          totalItems: inventory.length,
          totalMonthlyPlasticKg: Number(totalMonthlyPlasticKg.toFixed(1)),
          totalMonthlyDivertedKg: Number(totalMonthlyDivertedKg.toFixed(1)),
          trendLast6Months: trendData,
          shopSummary: vendorMetrics.map((vm) => ({
            shop: vm.vendor.name,
            plasticFreePct: vm.complianceRate,
            ecoPoints: vm.totalEcoPoints,
            itemsNeedingSwap: vm.nonCompliantCount,
          })),
        },
      });
      setBrief(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to write summary right now.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const filteredActivity = activityLog.filter((a) =>
    activityFilter === 'all' ? true : a.type === activityFilter
  );

  return (
    <div className="space-y-6">
      {/* Header + Export Controls */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Reports & Activity History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Download reports as Excel (.xlsx) or PDF, write a quick AI campus summary,
            and browse recent campus updates.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 no-print shrink-0">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>Download Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Printer
              className="h-4 w-4 text-slate-600 dark:text-slate-400"
              aria-hidden="true"
            />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Material Breakdown + AI Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Monthly Weight by Material
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Red bars are throwaway plastics; green bars are eligible plastic-free materials
          </p>

          {resinBreakdown.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              No checked shop items yet. Breakdown bars appear once Shop Managers fill out
              the eligibility checklist.
            </div>
          ) : (
            <div className="mt-5 space-y-3.5">
              {resinBreakdown.map((row) => {
                const widthPct = Math.max(4, Math.round((row.kg / maxResinKg) * 100));
                return (
                  <div key={row.resin}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {row.resin}
                      </span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                        {row.kg.toFixed(1)} kg/mo
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          row.isPlastic ? 'bg-red-500' : 'bg-emerald-700 dark:bg-emerald-500'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-7">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                AI Campus Summary
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Write a plain-language summary you can include in your PDF download
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center no-print">
              <select
                aria-label="Report time period"
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 sm:min-h-[40px] sm:w-auto"
              >
                <option value="Nov 2026 Monthly Review">Nov 2026 Review</option>
                <option value="Q4 2026 Campus Summary">Q4 2026 Summary</option>
              </select>
              <select
                aria-label="Report topic focus"
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 sm:min-h-[40px] sm:w-auto"
              >
                <option value="Cutting Single-Use Plastics & Shop Readiness">
                  Removing Plastics
                </option>
                <option value="Keeping Costs Low While Switching">
                  Budget & Savings
                </option>
              </select>
              <button
                type="button"
                onClick={handleGenerateBrief}
                disabled={generating}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap sm:min-h-[40px] sm:w-auto"
              >
                {generating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{generating ? 'Writing...' : 'Write Summary'}</span>
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          {!brief && !generating && (
            <div className="py-12 text-center text-sm text-slate-600 dark:text-slate-400">
              Click{' '}
              <strong className="font-medium text-slate-900 dark:text-slate-100">
                Write Summary
              </strong>{' '}
              to create a simple overview of campus progress and next steps.
            </div>
          )}

          {generating && (
            <div className="flex flex-col items-center justify-center py-12" aria-live="polite">
              <Loader2
                className="h-7 w-7 animate-spin text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                Writing your campus summary...
              </p>
            </div>
          )}

          {brief && !generating && (
            <div className="mt-4 space-y-4" aria-live="polite">
              <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {brief.executiveSummary}
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-[#F8FAF9] p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <h3 className="text-xs font-semibold text-emerald-900 dark:text-emerald-400">
                    Big Wins So Far
                  </h3>
                  <ul className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {(brief.keyAchievements ?? []).map((a, idx) => (
                      <li key={idx}>• {a}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-slate-200 bg-[#F8FAF9] p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Next Goals
                  </h3>
                  <ul className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {(brief.nextQuarterTargets ?? []).map((t, idx) => (
                      <li key={idx}>• {t}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Activity History Audit Trail */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2">
            <History
              className="h-4 w-4 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Activity History
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Recent eligibility checks, scans, rule checks, waste reports, and EcoPoints
              </p>
            </div>
          </div>

          <select
            aria-label="Filter activity history"
            value={activityFilter}
            onChange={(e) =>
              setActivityFilter(e.target.value as 'all' | ActivityType)
            }
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 sm:min-h-[40px] sm:w-auto"
          >
            <option value="all">All Updates</option>
            <option value="Location Proposal">Shop Proposals</option>
            <option value="Inventory">Shop Eligibility</option>
            <option value="AI Scan">Photo Checks</option>
            <option value="QR Scan">QR Scans</option>
            <option value="Compliance">Rule Checks</option>
            <option value="Waste Report">Waste Reports</option>
            <option value="EcoPoints">EcoPoints</option>
            <option value="Challenge">Challenges</option>
          </select>
        </div>

        {filteredActivity.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600 dark:text-slate-400">
            {activityLog.length === 0
              ? 'No activity recorded yet. Updates appear as Shop Managers and Students use EcoTrack.'
              : 'No updates match this activity filter.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredActivity.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {entry.type}
                    </span>
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {entry.action}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                    {entry.details}
                  </p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    {entry.actor}
                  </p>
                  <p className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    {entry.timestamp}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
