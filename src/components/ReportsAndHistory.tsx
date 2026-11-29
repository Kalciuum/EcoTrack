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
  const [timeframe, setTimeframe] = useState('Nov 2026 Monthly Audit');
  const [focusArea, setFocusArea] = useState(
    'Single-Use Plastic Elimination & Vendor Readiness'
  );
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brief, setBrief] = useState<SustainabilityBrief | null>(null);

  const [activityFilter, setActivityFilter] = useState<'all' | ActivityType>('all');

  const vendorMetrics = computeVendorMetrics(vendors, inventory);

  // Material / Resin Breakdown (kg/month)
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
        SKU: item.sku,
        Product: item.name,
        Vendor: vendor?.name || '',
        Department: vendor?.department || '',
        Category: item.category,
        Material: item.material,
        ResinCode: item.resinCode,
        SingleUsePlastic: item.isSingleUsePlastic ? 'Yes' : 'No',
        MonthlyUnits: item.monthlyUnits,
        MonthlyMassKg: Number(
          ((item.monthlyUnits * item.unitWeightGrams) / 1000).toFixed(2)
        ),
        UnitCostUsd: item.unitCostUsd,
        ComplianceStatus: item.complianceStatus,
        LastChecked: item.lastChecked,
      };
    });

    const leaderboardRows = vendorMetrics.map((vm) => ({
      Vendor: vm.vendor.name,
      Department: vm.vendor.department,
      Location: vm.vendor.location,
      ComplianceRatePct: vm.complianceRate,
      CompliantSKUs: vm.compliantCount,
      FlaggedSKUs: vm.nonCompliantCount,
      MonthlyDivertedKg: Number(vm.divertedKg.toFixed(1)),
      TotalEcoPoints: vm.totalEcoPoints,
    }));

    const reportRows = wasteReports.map((wr) => ({
      Title: wr.title,
      Location: wr.location,
      Department: wr.department,
      Category: wr.category,
      Severity: wr.severity,
      Status: wr.status,
      ReportedBy: wr.reportedBy,
      Timestamp: wr.reportedAt,
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(inventoryRows),
      'Inventory Compliance'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(leaderboardRows),
      'Vendor EcoPoints'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(reportRows),
      'Waste Reports'
    );

    const filename = `ecotrack-compliance-report-${new Date()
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
    doc.text('EcoTrack Campus Plastic Compliance Report', 40, y);

    y += 20;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Generated: ${new Date().toISOString().slice(0, 10)}   |   Period: ${timeframe}`,
      40,
      y
    );

    y += 28;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Campus Summary Metrics', 40, y);

    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Total Vendors Monitored: ${vendors.length}`, 40, y);
    doc.text(`Total Packaging SKUs: ${inventory.length}`, 260, y);
    y += 16;
    doc.text(
      `Remaining Plastic Mass: ${totalMonthlyPlasticKg.toFixed(1)} kg/mo`,
      40,
      y
    );
    doc.text(
      `Plastic-Free Diverted: ${totalMonthlyDivertedKg.toFixed(1)} kg/mo`,
      260,
      y
    );

    y += 28;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Vendor Compliance & EcoPoints Standings', 40, y);

    y += 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Vendor', 40, y);
    doc.text('Department', 200, y);
    doc.text('Compliance', 360, y);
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
    doc.text('Flagged Non-Compliant SKUs', 40, y);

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
      doc.text('AI Executive Sustainability Brief', 40, y);
      y += 16;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      const lines = doc.splitTextToSize(brief.executiveSummary, 500);
      doc.text(lines, 40, y);
    }

    doc.save(
      `ecotrack-compliance-report-${new Date().toISOString().slice(0, 10)}.pdf`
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
          totalSkus: inventory.length,
          totalMonthlyPlasticKg: Number(totalMonthlyPlasticKg.toFixed(1)),
          totalMonthlyDivertedKg: Number(totalMonthlyDivertedKg.toFixed(1)),
          trendLast6Months: trendData,
          vendorSummary: vendorMetrics.map((vm) => ({
            vendor: vm.vendor.name,
            complianceRate: vm.complianceRate,
            ecoPoints: vm.totalEcoPoints,
            nonCompliantSkus: vm.nonCompliantCount,
          })),
        },
      });
      setBrief(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to generate AI sustainability brief.'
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
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Exportable Reports & Activity History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Download compliance reports as Excel (.xlsx) or PDF, generate AI executive
            briefs, and inspect the complete campus audit trail.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 no-print shrink-0">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>Export Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Material Breakdown + AI Executive Brief */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">
            Packaging Mass by Material / Resin
          </h2>
          <p className="text-xs text-slate-500">
            Red bars denote petroleum plastics; green bars denote fiber/reuse
          </p>

          <div className="mt-5 space-y-3.5">
            {resinBreakdown.map((row) => {
              const widthPct = Math.max(4, Math.round((row.kg / maxResinKg) * 100));
              return (
                <div key={row.resin}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-medium text-slate-800">
                      {row.resin}
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {row.kg.toFixed(1)} kg/mo
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        row.isPlastic ? 'bg-red-500' : 'bg-emerald-700'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-7">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                AI Executive Sustainability Brief
              </h2>
              <p className="text-xs text-slate-500">
                Include an AI-synthesized summary inside your exported PDF brief
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center no-print">
              <select
                aria-label="Reporting period"
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none sm:min-h-0 sm:w-auto"
              >
                <option value="Nov 2026 Monthly Audit">Nov 2026 Audit</option>
                <option value="Q4 2026 Sustainability Review">Q4 2026 Review</option>
              </select>
              <select
                aria-label="Focus area"
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none sm:min-h-0 sm:w-auto"
              >
                <option value="Single-Use Plastic Elimination & Vendor Readiness">
                  Plastic Elimination
                </option>
                <option value="Procurement Budget & Cost Optimization">
                  Cost Optimization
                </option>
              </select>
              <button
                type="button"
                onClick={handleGenerateBrief}
                disabled={generating}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap sm:min-h-0 sm:w-auto"
              >
                {generating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>{generating ? 'Generating...' : 'Generate Brief'}</span>
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <span>{error}</span>
            </div>
          )}

          {!brief && !generating && (
            <div className="py-12 text-center text-sm text-slate-500">
              Click <strong className="font-medium text-slate-800">Generate Brief</strong>{' '}
              to synthesize live campus inventory, EcoPoints, and waste metrics.
            </div>
          )}

          {generating && (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-7 w-7 animate-spin text-emerald-700" />
              <p className="mt-2 text-xs text-slate-500">
                Drafting executive sustainability brief...
              </p>
            </div>
          )}

          {brief && !generating && (
            <div className="mt-4 space-y-4">
              <p className="text-sm leading-relaxed text-slate-700">
                {brief.executiveSummary}
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-[#F8FAF9] p-3.5">
                  <h3 className="text-xs font-semibold text-emerald-800">
                    Key Achievements
                  </h3>
                  <ul className="mt-2 space-y-1 text-xs text-slate-700">
                    {brief.keyAchievements.map((a, idx) => (
                      <li key={idx}>• {a}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-slate-200 bg-[#F8FAF9] p-3.5">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Next Quarter Targets
                  </h3>
                  <ul className="mt-2 space-y-1 text-xs text-slate-700">
                    {brief.nextQuarterTargets.map((t, idx) => (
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
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Activity History
              </h2>
              <p className="text-xs text-slate-500">
                Live audit trail of inventory changes, AI/QR scans, compliance updates,
                and EcoPoints
              </p>
            </div>
          </div>

          <select
            aria-label="Filter activity history"
            value={activityFilter}
            onChange={(e) =>
              setActivityFilter(e.target.value as 'all' | ActivityType)
            }
            className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none sm:min-h-0 sm:w-auto"
          >
            <option value="all">All Events</option>
            <option value="Inventory">Inventory</option>
            <option value="AI Scan">AI Scans</option>
            <option value="QR Scan">QR Scans</option>
            <option value="Compliance">Compliance</option>
            <option value="Waste Report">Waste Reports</option>
            <option value="EcoPoints">EcoPoints</option>
            <option value="Challenge">Challenges</option>
          </select>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredActivity.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                    {entry.type}
                  </span>
                  <span className="text-sm font-medium text-slate-900">
                    {entry.action}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{entry.details}</p>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <p className="text-xs font-medium text-slate-700">{entry.actor}</p>
                <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {entry.timestamp}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
