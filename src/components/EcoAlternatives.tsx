import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Leaf,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { recommendAlternativesWithAi } from '../api/ecotrackApi';
import {
  AiAlternativeReport,
  EcoAlternative,
  InventoryItem,
  ProductCategory,
  Vendor,
} from '../types';

interface EcoAlternativesProps {
  catalog: EcoAlternative[];
  vendors: Vendor[];
  inventory: InventoryItem[];
  preselectedItemId: string | null;
  onAdoptAlternative: (
    itemId: string,
    replacement: {
      name: string;
      material: string;
      resinCode: string;
      unitCostUsd: number;
      auditNotes: string;
    }
  ) => void;
}

export function EcoAlternatives({
  catalog,
  vendors,
  inventory,
  preselectedItemId,
  onAdoptAlternative,
}: EcoAlternativesProps) {
  const flaggedItems = inventory.filter((i) => i.complianceStatus !== 'Compliant');

  const [selectedItemId, setSelectedItemId] = useState<string>(
    preselectedItemId || flaggedItems[0]?.id || inventory[0]?.id || ''
  );
  const [budgetPriority, setBudgetPriority] = useState(
    'Balanced unit cost and maximum single-use plastic elimination'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiReport, setAiReport] = useState<AiAlternativeReport | null>(null);
  const [adoptedNotice, setAdoptedNotice] = useState<string | null>(null);

  const [catalogCategory, setCatalogCategory] = useState<'all' | ProductCategory>(
    'all'
  );

  useEffect(() => {
    if (preselectedItemId) {
      setSelectedItemId(preselectedItemId);
      setAiReport(null);
      setAdoptedNotice(null);
    }
  }, [preselectedItemId]);

  const activeItem = inventory.find((i) => i.id === selectedItemId) || null;

  const handleGenerateRecommendations = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeItem) {
      setError('Select an inventory product to generate sustainable replacements.');
      return;
    }
    setLoading(true);
    setError(null);
    setAdoptedNotice(null);

    try {
      const report = await recommendAlternativesWithAi({
        itemName: activeItem.name,
        currentMaterial: `${activeItem.material} (${activeItem.resinCode})`,
        monthlyUnits: activeItem.monthlyUnits,
        currentUnitCost: activeItem.unitCostUsd,
        budgetPriority,
      });
      setAiReport(report);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to generate eco-friendly alternatives.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAdopt = (alt: AiAlternativeReport['alternatives'][number]) => {
    if (!activeItem) return;
    onAdoptAlternative(activeItem.id, {
      name: alt.name,
      material: alt.material,
      resinCode: alt.certification.split('·')[0].trim() || 'Plastic-Free',
      unitCostUsd: Number(alt.estimatedUnitCostUsd.toFixed(3)),
      auditNotes: `Adopted AI eco-alternative (${alt.certification}). Transition: ${alt.transitionTimeline}.`,
    });
    setAdoptedNotice(
      `Updated "${activeItem.name}" to "${alt.name}" and marked Compliant.`
    );
  };

  const filteredCatalog = catalog.filter((c) =>
    catalogCategory === 'all' ? true : c.replacesCategory === catalogCategory
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Eco-Friendly Alternative Recommender
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Model cost deltas, plastic weight diverted, and certified replacements for
          single-use plastic SKUs using Gemini AI and our pre-vetted campus supplier catalog.
        </p>
      </div>

      {/* AI Alternative Advisor */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Gemini AI Replacement Advisor
            </h2>
            <p className="text-xs text-slate-500">
              Select a flagged packaging SKU to calculate 3 tailored plastic-free swaps
            </p>
          </div>
          {activeItem && (
            <div className="text-xs text-slate-600 tabular-nums">
              Current:{' '}
              <span className="font-mono font-semibold text-slate-900">
                ${activeItem.unitCostUsd.toFixed(3)}/unit
              </span>{' '}
              · {activeItem.monthlyUnits.toLocaleString()} units/mo
            </div>
          )}
        </div>

        <form
          onSubmit={handleGenerateRecommendations}
          className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12"
        >
          <div className="lg:col-span-5">
            <label
              htmlFor="alt-sku-select"
              className="block text-xs font-medium text-slate-700"
            >
              Target Packaging SKU
            </label>
            <select
              id="alt-sku-select"
              value={selectedItemId}
              onChange={(e) => {
                setSelectedItemId(e.target.value);
                setAiReport(null);
                setAdoptedNotice(null);
              }}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              {inventory.map((item) => {
                const vendor = vendors.find((v) => v.id === item.vendorId);
                return (
                  <option key={item.id} value={item.id}>
                    [{item.complianceStatus}] {item.name} — {vendor?.name || 'Vendor'}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="lg:col-span-4">
            <label
              htmlFor="alt-priority-select"
              className="block text-xs font-medium text-slate-700"
            >
              Procurement Priority
            </label>
            <select
              id="alt-priority-select"
              value={budgetPriority}
              onChange={(e) => setBudgetPriority(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              <option value="Balanced unit cost and maximum single-use plastic elimination">
                Balanced Cost & Diversion
              </option>
              <option value="Lowest cost impact per unit for high-volume dining">
                Lowest Unit Cost Delta
              </option>
              <option value="Zero disposable waste via reusable returnable systems">
                Reusable / Zero-Waste Priority
              </option>
              <option value="BPI certified commercial compostable fiber only">
                BPI Compostable Fiber Only
              </option>
            </select>
          </div>

          <div className="flex items-end lg:col-span-3">
            <button
              type="submit"
              disabled={loading || !activeItem}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{loading ? 'Modeling Swaps...' : 'Find Alternatives'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <span>{error}</span>
          </div>
        )}

        {adoptedNotice && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{adoptedNotice}</span>
          </div>
        )}

        {aiReport && (
          <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
            <p className="text-sm text-slate-700">{aiReport.analysisSummary}</p>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {aiReport.alternatives.map((alt, idx) => {
                const isSaving = alt.monthlyCostDifferenceUsd <= 0;
                return (
                  <div
                    key={idx}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8FAF9] p-5"
                  >
                    <div>
                      <p className="text-xs font-medium text-emerald-700">
                        {alt.certification}
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-slate-900">
                        {alt.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">{alt.material}</p>

                      <div className="mt-4 grid grid-cols-2 gap-3 border-y border-slate-200/80 py-3">
                        <div>
                          <span className="block text-[11px] text-slate-500">
                            Unit Cost
                          </span>
                          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            ${alt.estimatedUnitCostUsd.toFixed(3)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-slate-500">
                            Monthly Delta
                          </span>
                          <span
                            className={`font-mono text-sm font-semibold tabular-nums ${
                              isSaving ? 'text-emerald-700' : 'text-slate-900'
                            }`}
                          >
                            {alt.monthlyCostDifferenceUsd >= 0 ? '+' : ''}$
                            {alt.monthlyCostDifferenceUsd.toFixed(0)}/mo
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-slate-500">
                            Plastic Eliminated
                          </span>
                          <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                            {alt.monthlyPlasticEliminatedKg.toFixed(1)} kg/mo
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-slate-500">
                            Rollout
                          </span>
                          <span className="text-xs font-medium text-slate-800">
                            {alt.transitionTimeline}
                          </span>
                        </div>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-slate-600">
                        {alt.rationale}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAdopt(alt)}
                      className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-2 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-700 hover:text-white"
                    >
                      <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Adopt Alternative in Inventory</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Approved Campus Catalog */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Verified Campus Sustainable Catalog
            </h2>
            <p className="text-xs text-slate-500">
              Pre-approved plastic-free packaging & reuse systems with campus contract pricing
            </p>
          </div>
          <select
            aria-label="Filter eco catalog by category"
            value={catalogCategory}
            onChange={(e) =>
              setCatalogCategory(e.target.value as 'all' | ProductCategory)
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none"
          >
            <option value="all">All Categories</option>
            <option value="Beverage Cups">Beverage Cups</option>
            <option value="Food Containers">Food Containers</option>
            <option value="Cutlery & Straws">Cutlery & Straws</option>
            <option value="Bags & Wrap">Bags & Wrap</option>
            <option value="Condiments & Lids">Condiments & Lids</option>
          </select>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredCatalog.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="text-xs text-slate-500">
                  {item.replacesCategory} · {item.supplier}
                </div>
                <h3 className="mt-1 text-sm font-semibold text-slate-900">
                  {item.name}
                </h3>
                <p className="mt-1 text-xs text-emerald-800">{item.certification}</p>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                  {item.notes}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs tabular-nums">
                <span className="font-mono font-semibold text-slate-900">
                  ${item.unitCostUsd.toFixed(3)}/unit
                </span>
                <span className="text-slate-500">
                  Saves {item.plasticEliminatedGramsPerUnit}g plastic · {item.leadTimeDays}d lead
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
