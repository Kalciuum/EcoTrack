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
import { getStatusDisplayLabel } from './StatusBadge';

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
    'Good balance of low cost and zero plastic'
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
      setError('Pick an item first to see plastic-free swaps.');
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
          : 'Unable to load greener swaps right now.'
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
      auditNotes: `Switched to green option (${alt.certification}). Rollout: ${alt.transitionTimeline}.`,
    });
    setAdoptedNotice(
      `Switched "${activeItem.name}" to "${alt.name}" and marked Plastic-Free.`
    );
  };

  const filteredCatalog = catalog.filter((c) =>
    catalogCategory === 'all' ? true : c.replacesCategory === catalogCategory
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Green Swaps & Plastic-Free Catalog
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Compare prices in Pesos (₱), see how much plastic each switch saves, and choose
          everyday plastic-free replacements for cups, bowls, bags, and cutlery.
        </p>
      </div>

      {/* AI Swap Helper */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Swap Finder
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Pick a plastic item below to get 3 practical plastic-free options
            </p>
          </div>
          {activeItem && (
            <div className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
              Current cost:{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                ₱{activeItem.unitCostUsd.toFixed(2)} each
              </span>{' '}
              · {activeItem.monthlyUnits.toLocaleString()} used/mo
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
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Item to Replace
            </label>
            <select
              id="alt-sku-select"
              value={selectedItemId}
              onChange={(e) => {
                setSelectedItemId(e.target.value);
                setAiReport(null);
                setAdoptedNotice(null);
              }}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {inventory.length === 0 ? (
                <option value="">No shop items checked yet (browse catalog below)</option>
              ) : (
                inventory.map((item) => {
                  const vendor = vendors.find((v) => v.id === item.vendorId);
                  return (
                    <option key={item.id} value={item.id}>
                      [{getStatusDisplayLabel(item.complianceStatus)}] {item.name} —{' '}
                      {vendor?.name || 'Shop'}
                    </option>
                  );
                })
              )}
            </select>
          </div>

          <div className="lg:col-span-4">
            <label
              htmlFor="alt-priority-select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              What Matters Most?
            </label>
            <select
              id="alt-priority-select"
              value={budgetPriority}
              onChange={(e) => setBudgetPriority(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="Good balance of low cost and zero plastic">
                Balanced Price & Plastic Savings
              </option>
              <option value="Lowest price per item for busy campus dining">
                Lowest Cost Per Item
              </option>
              <option value="Zero throwaway waste using washable reusable cups or bowls">
                Washable & Reusable Only
              </option>
              <option value="Certified compostable plant fiber or paper only">
                Compostable Plant Fiber / Paper Only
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
              <span>{loading ? 'Finding Swaps...' : 'Find Green Swaps'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {adoptedNotice && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{adoptedNotice}</span>
          </div>
        )}

        {aiReport && (
          <div
            className="mt-6 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800"
            aria-live="polite"
          >
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {aiReport.analysisSummary}
            </p>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {(aiReport.alternatives ?? []).map((alt, idx) => {
                const monthlyDiff = Number(alt.monthlyCostDifferenceUsd || 0);
                const isSaving = monthlyDiff <= 0;
                return (
                  <div
                    key={idx}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8FAF9] p-5 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div>
                      <p className="text-xs font-medium text-emerald-800 dark:text-emerald-400">
                        {alt.certification}
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                        {alt.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {alt.material}
                      </p>

                      <div className="mt-4 grid grid-cols-2 gap-3 border-y border-slate-200/80 py-3 dark:border-slate-800">
                        <div>
                          <span className="block text-xs text-slate-600 dark:text-slate-400">
                            Cost Each
                          </span>
                          <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            ₱{Number(alt.estimatedUnitCostUsd || 0).toFixed(2)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-xs text-slate-600 dark:text-slate-400">
                            Monthly Cost Change
                          </span>
                          <span
                            className={`font-mono text-sm font-semibold tabular-nums ${
                              isSaving
                                ? 'text-emerald-800 dark:text-emerald-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {monthlyDiff >= 0 ? '+' : '-'}₱
                            {Math.abs(monthlyDiff).toFixed(0)}/mo
                          </span>
                        </div>
                        <div>
                          <span className="block text-xs text-slate-600 dark:text-slate-400">
                            Plastic Avoided
                          </span>
                          <span className="font-mono text-sm font-semibold text-emerald-800 dark:text-emerald-400 tabular-nums">
                            {Number(alt.monthlyPlasticEliminatedKg || 0).toFixed(1)} kg/mo
                          </span>
                        </div>
                        <div>
                          <span className="block text-xs text-slate-600 dark:text-slate-400">
                            Time to Switch
                          </span>
                          <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                            {alt.transitionTimeline}
                          </span>
                        </div>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {alt.rationale}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAdopt(alt)}
                      className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-2 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-700 hover:text-white dark:border-emerald-600 dark:bg-slate-900 dark:text-emerald-400 dark:hover:bg-emerald-700 dark:hover:text-white"
                    >
                      <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Switch to This Option</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Approved Campus Catalog */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Approved Campus Plastic-Free Catalog
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Pre-approved compostable and reusable items ready for any campus shop
            </p>
          </div>
          <div>
            <label htmlFor="eco-catalog-filter" className="sr-only">
              Filter catalog by item type
            </label>
            <select
              id="eco-catalog-filter"
              value={catalogCategory}
              onChange={(e) =>
                setCatalogCategory(e.target.value as 'all' | ProductCategory)
              }
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="all">All Item Types</option>
              <option value="Beverage Cups">Beverage Cups</option>
              <option value="Food Containers">Food Containers</option>
              <option value="Cutlery & Straws">Cutlery & Straws</option>
              <option value="Bags & Wrap">Bags & Wrap</option>
              <option value="Condiments & Lids">Condiments & Lids</option>
            </select>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredCatalog.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
            >
              <div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  {item.replacesCategory} · {item.supplier}
                </div>
                <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.name}
                </h3>
                <p className="mt-1 text-xs font-medium text-emerald-800 dark:text-emerald-400">
                  {item.certification}
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {item.notes}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs tabular-nums dark:border-slate-800">
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  ₱{item.unitCostUsd.toFixed(2)} each
                </span>
                <span className="text-slate-600 dark:text-slate-400">
                  Saves {item.plasticEliminatedGramsPerUnit}g plastic · {item.leadTimeDays}d delivery
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
