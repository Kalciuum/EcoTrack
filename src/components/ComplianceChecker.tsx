import { FormEvent, useRef, useState } from 'react';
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
import { getStatusDisplayLabel, StatusBadge } from './StatusBadge';

interface ComplianceCheckerProps {
  policies: PolicyRule[];
  vendors: Vendor[];
  inventory: InventoryItem[];
  onUpdateStatus: (
    itemId: string,
    status: ComplianceStatus,
    auditNotes?: string
  ) => void;
  onRuleChecked?: () => void;
}

export function ComplianceChecker({
  policies,
  vendors,
  inventory,
  onUpdateStatus,
  onRuleChecked,
}: ComplianceCheckerProps) {
  const verdictRef = useRef<HTMLDivElement | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string>(
    inventory.find((i) => i.complianceStatus !== 'Compliant')?.id ||
      inventory[0]?.id ||
      ''
  );
  const [mode, setMode] = useState<'inventory' | 'custom'>(
    inventory.length > 0 ? 'inventory' : 'custom'
  );

  const [customForm, setCustomForm] = useState({
    itemName: '',
    material: '',
    resinCode: '',
    category: 'Food Containers' as ProductCategory,
    vendorName: vendors[0]?.name || 'Campus Shop',
    usageContext: '',
  });

  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkResult, setCheckResult] = useState<ComplianceCheckResult | null>(null);
  const [verdictApplied, setVerdictApplied] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | ComplianceStatus>('all');

  const selectedItem =
    inventory.find((i) => i.id === selectedItemId) || inventory[0] || null;
  const effectiveSelectedId = selectedItem?.id || '';

  const handleRunCheck = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setVerdictApplied(false);

    let payload;
    if (mode === 'inventory') {
      if (!selectedItem) {
        setError('Add or select an item first.');
        return;
      }
      const vendor = vendors.find((v) => v.id === selectedItem.vendorId);
      payload = {
        itemName: selectedItem.name,
        material: selectedItem.material,
        resinCode: selectedItem.resinCode,
        category: selectedItem.category,
        vendorName: vendor?.name || 'Campus Shop',
        usageContext: `${selectedItem.monthlyUnits.toLocaleString()} used per month (Current status: ${getStatusDisplayLabel(selectedItem.complianceStatus)}${selectedItem.auditNotes ? `; Notes: ${selectedItem.auditNotes}` : ''})`,
      };
    } else {
      if (customForm.itemName.trim().length < 2 || customForm.material.trim().length < 2) {
        setError('Enter both an item name and what it is made of.');
        return;
      }
      payload = {
        itemName: customForm.itemName.trim(),
        material: customForm.material.trim(),
        resinCode: customForm.resinCode.trim() || 'Not marked',
        category: customForm.category,
        vendorName: customForm.vendorName,
        usageContext: customForm.usageContext.trim(),
      };
    }

    setChecking(true);
    try {
      const res = await checkComplianceWithAi(payload);
      setCheckResult(res);
      onRuleChecked?.();
      window.setTimeout(() => {
        verdictRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to check campus rules right now.'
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
      `Rule Check: ${checkResult.deadlineGuidance}`
    );
    setVerdictApplied(true);
  };

  const filteredChecklist = inventory.filter((item) =>
    statusFilter === 'all' ? true : item.complianceStatus === statusFilter
  );

  return (
    <div className="min-w-0 max-w-full space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Campus Plastic Rule Checker
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Check any cup, bowl, bag, or straw against the 5 simple campus plastic rules
          and keep shop item eligibility up to date.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: AI Rule Verifier */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Quick Rule Check
            </h2>
            <div className="inline-flex max-w-full overflow-x-auto rounded-lg bg-slate-100 p-1 dark:bg-slate-800" role="tablist" aria-label="Rule check input mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'inventory'}
                onClick={() => {
                  setMode('inventory');
                  setError(null);
                  setVerdictApplied(false);
                }}
                className={`min-h-[40px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'inventory'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                From Shop Checklist
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'custom'}
                onClick={() => {
                  setMode('custom');
                  setError(null);
                  setVerdictApplied(false);
                }}
                className={`min-h-[40px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'custom'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Type Any Item
              </button>
            </div>
          </div>

          <form onSubmit={handleRunCheck} className="mt-4 space-y-4" noValidate>
            {mode === 'inventory' ? (
              <div>
                <label
                  htmlFor="compliance-item-select"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Pick a Campus Item
                </label>
                <select
                  id="compliance-item-select"
                  value={effectiveSelectedId}
                  onChange={(e) => {
                    setSelectedItemId(e.target.value);
                    setCheckResult(null);
                    setError(null);
                    setVerdictApplied(false);
                  }}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {inventory.length === 0 ? (
                    <option value="">
                      No shop items logged yet — switch to &quot;Type Any Item&quot;
                    </option>
                  ) : (
                    inventory.map((item) => {
                      const vendor = vendors.find((v) => v.id === item.vendorId);
                      return (
                        <option key={item.id} value={item.id}>
                          {item.name} — {item.resinCode} ({vendor?.name || 'Shop'})
                        </option>
                      );
                    })
                  )}
                </select>
                {selectedItem && (
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                    Made of: {selectedItem.material} · Status:{' '}
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {getStatusDisplayLabel(selectedItem.complianceStatus)}
                    </span>
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="custom-item-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Item Name *
                  </label>
                  <input
                    id="custom-item-name"
                    type="text"
                    value={customForm.itemName}
                    onChange={(e) =>
                      setCustomForm((p) => ({ ...p, itemName: e.target.value }))
                    }
                    placeholder="e.g. White styro soup cup or clear iced cup"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="custom-item-material"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      What is it made of? *
                    </label>
                    <input
                      id="custom-item-material"
                      type="text"
                      value={customForm.material}
                      onChange={(e) =>
                        setCustomForm((p) => ({ ...p, material: e.target.value }))
                      }
                      placeholder="e.g. Styrofoam, Clear plastic, Paper"
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="custom-item-stamp"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Stamp or Label (optional)
                    </label>
                    <input
                      id="custom-item-stamp"
                      type="text"
                      value={customForm.resinCode}
                      onChange={(e) =>
                        setCustomForm((p) => ({ ...p, resinCode: e.target.value }))
                      }
                      placeholder="e.g. #6 Foam, #1 Plastic, Compostable"
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="custom-item-context"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    How is it used? (optional)
                  </label>
                  <input
                    id="custom-item-context"
                    type="text"
                    value={customForm.usageContext}
                    onChange={(e) =>
                      setCustomForm((p) => ({ ...p, usageContext: e.target.value }))
                    }
                    placeholder="e.g. Hot soup takeout, iced coffee, carryout bags"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={checking}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {checking ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {checking ? 'Checking Campus Rules...' : 'Check Campus Rules'}
              </span>
            </button>
          </form>

          {checkResult && (
            <div
              ref={verdictRef}
              aria-live="polite"
              className="mt-5 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Rule Check Result
                </span>
                <StatusBadge status={checkResult.status} />
              </div>

              {(checkResult.violatedPolicies ?? []).length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-red-800 dark:text-red-400">
                    Rules Not Met
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs text-red-800 dark:text-red-300">
                    {(checkResult.violatedPolicies ?? []).map((p, idx) => (
                      <li key={idx}>• {p}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(checkResult.passedPolicies ?? []).length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                    Rules Passed
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs text-emerald-800 dark:text-emerald-400">
                    {(checkResult.passedPolicies ?? []).map((p, idx) => (
                      <li key={idx}>• {p}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Steps to Fix
                </p>
                <ol className="mt-1.5 list-inside list-decimal space-y-1 text-xs text-slate-700 dark:text-slate-300">
                  {(checkResult.remediationSteps ?? []).map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-700 dark:text-slate-300">{checkResult.deadlineGuidance}</p>
                {mode === 'inventory' && selectedItem && (
                  <button
                    type="button"
                    onClick={applyAiVerdictToItem}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300 dark:hover:bg-emerald-950/60 whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{verdictApplied ? 'Status Saved' : 'Save Status to Item'}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Active Campus Rules */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                The 5 Campus Plastic Rules
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Simple packaging guidelines for every campus café and food shop
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          </div>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {policies.map((pol) => (
              <div key={pol.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <span className="text-emerald-800 dark:text-emerald-400">{pol.code}</span> · {pol.title}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-medium ${
                      pol.severity === 'Mandatory Ban'
                        ? 'border border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300'
                        : 'border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {pol.severity === 'Mandatory Ban' ? 'Banned Now' : 'Swapping Out'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {pol.description}
                </p>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                  Starts {pol.effectiveDate} · Covers:{' '}
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {pol.prohibitedMaterials.join(', ')}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Checklist Table / Mobile Cards */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Campus Item Eligibility Checklist
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Update an item&apos;s eligibility status directly after a shop check
            </p>
          </div>
          <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 self-start dark:bg-slate-800 sm:self-auto" role="group" aria-label="Filter items by status">
            {(['all', 'Non-Compliant', 'Transitioning', 'Compliant'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={statusFilter === st}
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[40px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {st === 'all' ? 'All' : getStatusDisplayLabel(st)}
                </button>
              )
            )}
          </div>
        </div>

        {filteredChecklist.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600 dark:text-slate-400">
            {inventory.length === 0
              ? 'No shop eligibility items saved yet. Items filled out by Shop Managers will appear here.'
              : 'No items match this status filter.'}
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {filteredChecklist.map((item) => {
                const vendor = vendors.find((v) => v.id === item.vendorId);
                return (
                  <div key={item.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{item.name}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {vendor?.name || 'Shop'} ·{' '}
                          <span className="font-mono">{item.sku}</span>
                        </p>
                      </div>
                      <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
                        {item.lastChecked}
                      </span>
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-200">
                      <span className="font-medium">{item.resinCode}</span> · {item.material}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{item.auditNotes}</p>
                    <select
                      aria-label={`Status for ${item.name}`}
                      value={item.complianceStatus}
                      onChange={(e) =>
                        onUpdateStatus(item.id, e.target.value as ComplianceStatus)
                      }
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="Compliant">Eligible</option>
                      <option value="Transitioning">Switching Soon</option>
                      <option value="Non-Compliant">Not Eligible</option>
                    </select>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                    <th scope="col" className="px-6 py-3">Item & Shop</th>
                    <th scope="col" className="px-4 py-3">Made Of & Label</th>
                    <th scope="col" className="px-4 py-3">Check Notes</th>
                    <th scope="col" className="px-4 py-3">Last Checked</th>
                    <th scope="col" className="px-6 py-3 text-right">Change Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredChecklist.map((item) => {
                    const vendor = vendors.find((v) => v.id === item.vendorId);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-6 py-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{item.name}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            {vendor?.name || 'Shop'} · {item.sku}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                            {item.resinCode}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">{item.material}</div>
                        </td>
                        <td className="max-w-xs px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                          {item.auditNotes}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {item.lastChecked}
                        </td>
                        <td className="px-6 py-3 text-right">
                          <select
                            aria-label={`Status for ${item.name}`}
                            value={item.complianceStatus}
                            onChange={(e) =>
                              onUpdateStatus(item.id, e.target.value as ComplianceStatus)
                            }
                            className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          >
                            <option value="Compliant">Eligible</option>
                            <option value="Transitioning">Switching Soon</option>
                            <option value="Non-Compliant">Not Eligible</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
