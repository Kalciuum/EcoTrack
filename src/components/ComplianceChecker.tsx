import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { checkComplianceWithAi } from '../api/ecotrackApi';
import {
  ComplianceCheckResult,
  ComplianceStatus,
  InventoryItem,
  PolicyRule,
  ProductCategory,
  Vendor,
} from '../types';
import { StatusBadge } from './StatusBadge';

interface ComplianceCheckerProps {
  policies: PolicyRule[];
  vendors: Vendor[];
  inventory: InventoryItem[];
  onUpdateStatus: (
    itemId: string,
    status: ComplianceStatus,
    auditNotes?: string
  ) => void;
}

export function ComplianceChecker({
  policies,
  vendors,
  inventory,
  onUpdateStatus,
}: ComplianceCheckerProps) {
  const [selectedItemId, setSelectedItemId] = useState<string>(
    inventory.find((i) => i.complianceStatus !== 'Compliant')?.id ||
      inventory[0]?.id ||
      ''
  );
  const [mode, setMode] = useState<'inventory' | 'custom'>('inventory');

  const [customForm, setCustomForm] = useState({
    itemName: '',
    material: '',
    resinCode: '',
    category: 'Food Containers' as ProductCategory,
    vendorName: vendors[0]?.name || 'Campus Vendor',
    usageContext: '',
  });

  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkResult, setCheckResult] = useState<ComplianceCheckResult | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | ComplianceStatus>('all');

  const selectedItem = inventory.find((i) => i.id === selectedItemId) || null;

  const handleRunCheck = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    let payload;
    if (mode === 'inventory') {
      if (!selectedItem) {
        setError('Select an inventory item to verify.');
        return;
      }
      const vendor = vendors.find((v) => v.id === selectedItem.vendorId);
      payload = {
        itemName: selectedItem.name,
        material: selectedItem.material,
        resinCode: selectedItem.resinCode,
        category: selectedItem.category,
        vendorName: vendor?.name || 'Campus Vendor',
        usageContext: `${selectedItem.monthlyUnits.toLocaleString()} units/month`,
      };
    } else {
      if (customForm.itemName.trim().length < 2 || customForm.material.trim().length < 2) {
        setError('Enter both a product name and material specification.');
        return;
      }
      payload = {
        itemName: customForm.itemName.trim(),
        material: customForm.material.trim(),
        resinCode: customForm.resinCode.trim() || 'Unspecified',
        category: customForm.category,
        vendorName: customForm.vendorName,
        usageContext: customForm.usageContext.trim(),
      };
    }

    setChecking(true);
    try {
      const res = await checkComplianceWithAi(payload);
      setCheckResult(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to run compliance verification.'
      );
    } finally {
      setChecking(false);
    }
  };

  const applyAiVerdictToItem = () => {
    if (!selectedItem || !checkResult) return;
    onUpdateStatus(
      selectedItem.id,
      checkResult.status,
      `AI Audit: ${checkResult.deadlineGuidance}`
    );
  };

  const filteredChecklist = inventory.filter((item) =>
    statusFilter === 'all' ? true : item.complianceStatus === statusFilter
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Policy Compliance Checker
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Audit packaging specifications against active Campus Single-Use Plastic
          Directives (P-01 to P-05) and manage item-level remediation statuses.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: AI Compliance Verifier */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              AI Policy Verification
            </h2>
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('inventory');
                  setError(null);
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'inventory'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                From Inventory
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('custom');
                  setError(null);
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'custom'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Custom Spec
              </button>
            </div>
          </div>

          <form onSubmit={handleRunCheck} className="mt-4 space-y-4" noValidate>
            {mode === 'inventory' ? (
              <div>
                <label
                  htmlFor="compliance-item-select"
                  className="block text-xs font-medium text-slate-700"
                >
                  Select Inventory Packaging SKU
                </label>
                <select
                  id="compliance-item-select"
                  value={selectedItemId}
                  onChange={(e) => {
                    setSelectedItemId(e.target.value);
                    setCheckResult(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                >
                  {inventory.map((item) => {
                    const vendor = vendors.find((v) => v.id === item.vendorId);
                    return (
                      <option key={item.id} value={item.id}>
                        {item.name} — {item.resinCode} ({vendor?.name || 'Vendor'})
                      </option>
                    );
                  })}
                </select>
                {selectedItem && (
                  <p className="mt-2 text-xs text-slate-500">
                    Material: {selectedItem.material} · Current:{' '}
                    <span className="font-medium text-slate-800">
                      {selectedItem.complianceStatus}
                    </span>
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    value={customForm.itemName}
                    onChange={(e) =>
                      setCustomForm((p) => ({ ...p, itemName: e.target.value }))
                    }
                    placeholder="e.g. 16oz PLA Bio-Plastic Cold Cup"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Material *
                    </label>
                    <input
                      type="text"
                      value={customForm.material}
                      onChange={(e) =>
                        setCustomForm((p) => ({ ...p, material: e.target.value }))
                      }
                      placeholder="e.g. Polylactic Acid (PLA #7)"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Resin / Cert Code
                    </label>
                    <input
                      type="text"
                      value={customForm.resinCode}
                      onChange={(e) =>
                        setCustomForm((p) => ({ ...p, resinCode: e.target.value }))
                      }
                      placeholder="e.g. PLA #7 / BPI"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Usage Context
                  </label>
                  <input
                    type="text"
                    value={customForm.usageContext}
                    onChange={(e) =>
                      setCustomForm((p) => ({ ...p, usageContext: e.target.value }))
                    }
                    placeholder="e.g. Hot soup takeout, campus compost bin availability"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={checking}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {checking ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {checking
                  ? 'Evaluating Against Directives...'
                  : 'Verify Policy Compliance'}
              </span>
            </button>
          </form>

          {checkResult && (
            <div className="mt-5 space-y-4 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  AI Compliance Verdict
                </span>
                <StatusBadge status={checkResult.status} />
              </div>

              {checkResult.violatedPolicies.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-red-800">
                    Violated / Flagged Directives
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs text-red-700">
                    {checkResult.violatedPolicies.map((p, idx) => (
                      <li key={idx}>• {p}</li>
                    ))}
                  </ul>
                </div>
              )}

              {checkResult.passedPolicies.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    Satisfied Directives
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs text-emerald-700">
                    {checkResult.passedPolicies.map((p, idx) => (
                      <li key={idx}>• {p}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-slate-700">
                  Required Remediation Steps
                </p>
                <ol className="mt-1.5 list-inside list-decimal space-y-1 text-xs text-slate-600">
                  {checkResult.remediationSteps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-600">{checkResult.deadlineGuidance}</p>
                {mode === 'inventory' && selectedItem && (
                  <button
                    type="button"
                    onClick={applyAiVerdictToItem}
                    className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50 whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Apply Verdict to SKU</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Active Campus Policy Directives */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Active Campus Plastic Directives
              </h2>
              <p className="text-xs text-slate-500">
                Enforced policy rules governing campus dining & retail vendors
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {policies.map((pol) => (
              <div key={pol.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    <span className="font-mono text-emerald-700">{pol.code}</span> ·{' '}
                    {pol.title}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                      pol.severity === 'Mandatory Ban'
                        ? 'border border-red-200 bg-red-50 text-red-800'
                        : 'border border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {pol.severity}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {pol.description}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Effective {pol.effectiveDate} · Targets:{' '}
                  <span className="font-mono text-slate-700">
                    {pol.prohibitedMaterials.join(', ')}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Compliance Audit Table / Mobile Cards */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Campus SKU Compliance Ledger
            </h2>
            <p className="text-xs text-slate-500">
              Update compliance classifications directly during physical or digital audits
            </p>
          </div>
          <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
            {(['all', 'Non-Compliant', 'Transitioning', 'Compliant'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[36px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'all' ? 'All' : st}
                </button>
              )
            )}
          </div>
        </div>

        {/* Mobile Ledger Cards */}
        <div className="divide-y divide-slate-100 md:hidden">
          {filteredChecklist.map((item) => {
            const vendor = vendors.find((v) => v.id === item.vendorId);
            return (
              <div key={item.id} className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {vendor?.name || 'Vendor'} ·{' '}
                      <span className="font-mono">{item.sku}</span>
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                    {item.lastChecked}
                  </span>
                </div>
                <p className="text-xs text-slate-700">
                  <span className="font-mono font-medium">{item.resinCode}</span> ·{' '}
                  {item.material}
                </p>
                <p className="text-xs text-slate-600">{item.auditNotes}</p>
                <select
                  aria-label={`Status for ${item.name}`}
                  value={item.complianceStatus}
                  onChange={(e) =>
                    onUpdateStatus(item.id, e.target.value as ComplianceStatus)
                  }
                  className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
                >
                  <option value="Compliant">Compliant</option>
                  <option value="Transitioning">Transitioning</option>
                  <option value="Non-Compliant">Non-Compliant</option>
                </select>
              </div>
            );
          })}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-6 py-3">Item & Vendor</th>
                <th className="px-4 py-3">Resin / Material</th>
                <th className="px-4 py-3">Audit Notes</th>
                <th className="px-4 py-3">Last Checked</th>
                <th className="px-6 py-3 text-right">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredChecklist.map((item) => {
                const vendor = vendors.find((v) => v.id === item.vendorId);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3">
                      <div className="font-medium text-slate-900">{item.name}</div>
                      <div className="text-xs text-slate-500">
                        {vendor?.name || 'Vendor'} · {item.sku}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-medium text-slate-800">
                        {item.resinCode}
                      </div>
                      <div className="text-xs text-slate-500">{item.material}</div>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                      {item.auditNotes}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {item.lastChecked}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <select
                        aria-label={`Status for ${item.name}`}
                        value={item.complianceStatus}
                        onChange={(e) =>
                          onUpdateStatus(item.id, e.target.value as ComplianceStatus)
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
                      >
                        <option value="Compliant">Compliant</option>
                        <option value="Transitioning">Transitioning</option>
                        <option value="Non-Compliant">Non-Compliant</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
