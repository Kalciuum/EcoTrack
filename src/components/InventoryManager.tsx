import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  Building2,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { analyzeInventoryWithAi } from '../api/ecotrackApi';
import {
  ComplianceStatus,
  InventoryAuditResult,
  InventoryItem,
  ProductCategory,
  UserRole,
  Vendor,
} from '../types';
import { computeVendorMetrics } from '../utils/ecoPoints';
import { StatusBadge } from './StatusBadge';

interface InventoryManagerProps {
  role: UserRole;
  vendors: Vendor[];
  inventory: InventoryItem[];
  onAddVendor: (vendor: Omit<Vendor, 'id' | 'bonusEcoPoints'>) => void;
  onAddProduct: (item: Omit<InventoryItem, 'id'>) => void;
  onUpdateProduct: (item: InventoryItem) => void;
  onDeleteProduct: (itemId: string) => void;
  onInspectItemForAlternatives: (itemId: string) => void;
  onSendVendorAlert: (vendorId: string, itemName: string, sku: string) => void;
}

const CATEGORIES: ProductCategory[] = [
  'Beverage Cups',
  'Food Containers',
  'Cutlery & Straws',
  'Bags & Wrap',
  'Condiments & Lids',
];

const STATUSES: ComplianceStatus[] = ['Compliant', 'Transitioning', 'Non-Compliant'];

export function InventoryManager({
  role,
  vendors,
  inventory,
  onAddVendor,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onInspectItemForAlternatives,
  onSendVendorAlert,
}: InventoryManagerProps) {
  const [selectedVendorId, setSelectedVendorId] = useState<string>(
    role === 'vendor' && vendors.length > 0 ? vendors[0].id : 'all'
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditResult, setAuditResult] = useState<InventoryAuditResult | null>(null);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [productForm, setProductForm] = useState({
    vendorId: vendors[0]?.id || '',
    sku: '',
    name: '',
    category: 'Beverage Cups' as ProductCategory,
    material: '',
    resinCode: '',
    isSingleUsePlastic: true,
    monthlyUnits: '5000',
    unitWeightGrams: '12',
    unitCostUsd: '0.09',
    complianceStatus: 'Non-Compliant' as ComplianceStatus,
    auditNotes: '',
  });
  const [productFormErrors, setProductFormErrors] = useState<Record<string, string>>(
    {}
  );

  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [vendorForm, setVendorForm] = useState({
    name: '',
    location: '',
    department: 'Student Life & Union',
    category: 'Coffee & Bakery',
    contactName: '',
    contactEmail: '',
    targetDate: '2027-01-15',
  });
  const [vendorFormErrors, setVendorFormErrors] = useState<Record<string, string>>(
    {}
  );

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const vendorMetrics = computeVendorMetrics(vendors, inventory);

  const filteredItems = inventory.filter((item) => {
    if (selectedVendorId !== 'all' && item.vendorId !== selectedVendorId) return false;
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (statusFilter !== 'all' && item.complianceStatus !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const vendor = vendors.find((v) => v.id === item.vendorId);
      const matches =
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.material.toLowerCase().includes(q) ||
        item.resinCode.toLowerCase().includes(q) ||
        (vendor?.name.toLowerCase().includes(q) ?? false);
      if (!matches) return false;
    }
    return true;
  });

  const activeVendor =
    selectedVendorId === 'all'
      ? null
      : vendors.find((v) => v.id === selectedVendorId) || null;

  const openNewProductModal = () => {
    setEditingItem(null);
    setProductForm({
      vendorId: selectedVendorId !== 'all' ? selectedVendorId : vendors[0]?.id || '',
      sku: '',
      name: '',
      category: 'Beverage Cups',
      material: '',
      resinCode: '',
      isSingleUsePlastic: true,
      monthlyUnits: '5000',
      unitWeightGrams: '12',
      unitCostUsd: '0.08',
      complianceStatus: 'Non-Compliant',
      auditNotes: '',
    });
    setProductFormErrors({});
    setProductModalOpen(true);
  };

  const openEditProductModal = (item: InventoryItem) => {
    setEditingItem(item);
    setProductForm({
      vendorId: item.vendorId,
      sku: item.sku,
      name: item.name,
      category: item.category,
      material: item.material,
      resinCode: item.resinCode,
      isSingleUsePlastic: item.isSingleUsePlastic,
      monthlyUnits: String(item.monthlyUnits),
      unitWeightGrams: String(item.unitWeightGrams),
      unitCostUsd: String(item.unitCostUsd),
      complianceStatus: item.complianceStatus,
      auditNotes: item.auditNotes,
    });
    setProductFormErrors({});
    setProductModalOpen(true);
  };

  const handleSaveProduct = (e: FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!productForm.vendorId) errors.vendorId = 'Select a campus vendor.';
    if (productForm.sku.trim().length < 2)
      errors.sku = 'Enter a valid SKU (min 2 characters).';
    if (productForm.name.trim().length < 3)
      errors.name = 'Product name must be at least 3 characters.';
    if (productForm.material.trim().length < 2)
      errors.material = 'Specify the packaging material.';
    if (productForm.resinCode.trim().length < 2)
      errors.resinCode = 'Enter resin code or certification.';

    const monthlyUnits = Number(productForm.monthlyUnits);
    if (!Number.isFinite(monthlyUnits) || monthlyUnits <= 0) {
      errors.monthlyUnits = 'Monthly units must be greater than 0.';
    }

    const unitWeightGrams = Number(productForm.unitWeightGrams);
    if (!Number.isFinite(unitWeightGrams) || unitWeightGrams <= 0) {
      errors.unitWeightGrams = 'Unit weight must be greater than 0 grams.';
    }

    const unitCostUsd = Number(productForm.unitCostUsd);
    if (!Number.isFinite(unitCostUsd) || unitCostUsd < 0) {
      errors.unitCostUsd = 'Unit cost cannot be negative.';
    }

    if (Object.keys(errors).length > 0) {
      setProductFormErrors(errors);
      return;
    }

    const today = new Date().toISOString().slice(0, 10);

    if (editingItem) {
      onUpdateProduct({
        ...editingItem,
        vendorId: productForm.vendorId,
        sku: productForm.sku.trim().toUpperCase(),
        name: productForm.name.trim(),
        category: productForm.category,
        material: productForm.material.trim(),
        resinCode: productForm.resinCode.trim(),
        isSingleUsePlastic: productForm.isSingleUsePlastic,
        monthlyUnits: Math.round(monthlyUnits),
        unitWeightGrams: Number(unitWeightGrams.toFixed(2)),
        unitCostUsd: Number(unitCostUsd.toFixed(3)),
        complianceStatus: productForm.complianceStatus,
        auditNotes: productForm.auditNotes.trim() || 'Updated via inventory manager.',
        lastChecked: today,
      });
    } else {
      onAddProduct({
        vendorId: productForm.vendorId,
        sku: productForm.sku.trim().toUpperCase(),
        name: productForm.name.trim(),
        category: productForm.category,
        material: productForm.material.trim(),
        resinCode: productForm.resinCode.trim(),
        isSingleUsePlastic: productForm.isSingleUsePlastic,
        monthlyUnits: Math.round(monthlyUnits),
        unitWeightGrams: Number(unitWeightGrams.toFixed(2)),
        unitCostUsd: Number(unitCostUsd.toFixed(3)),
        complianceStatus: productForm.complianceStatus,
        auditNotes: productForm.auditNotes.trim() || 'Logged to campus inventory.',
        lastChecked: today,
      });
    }

    setProductModalOpen(false);
  };

  const handleSaveVendor = (e: FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (vendorForm.name.trim().length < 3)
      errors.name = 'Vendor name must be at least 3 characters.';
    if (vendorForm.location.trim().length < 3)
      errors.location = 'Campus location is required.';
    if (vendorForm.contactName.trim().length < 2)
      errors.contactName = 'Manager contact name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vendorForm.contactEmail.trim()))
      errors.contactEmail = 'Enter a valid contact email address.';
    if (!vendorForm.targetDate) errors.targetDate = 'Select a target date.';

    if (Object.keys(errors).length > 0) {
      setVendorFormErrors(errors);
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    onAddVendor({
      name: vendorForm.name.trim(),
      location: vendorForm.location.trim(),
      department: vendorForm.department.trim(),
      category: vendorForm.category.trim(),
      contactName: vendorForm.contactName.trim(),
      contactEmail: vendorForm.contactEmail.trim(),
      targetDate: vendorForm.targetDate,
      lastAuditDate: today,
    });
    setVendorModalOpen(false);
    setVendorForm({
      name: '',
      location: '',
      department: 'Student Life & Union',
      category: 'Coffee & Bakery',
      contactName: '',
      contactEmail: '',
      targetDate: '2027-01-15',
    });
  };

  const handleRunAiAudit = async () => {
    if (filteredItems.length === 0) {
      setAuditError('No inventory items match the current filter to audit.');
      return;
    }
    setAuditLoading(true);
    setAuditError(null);
    try {
      const scopeLabel = activeVendor ? activeVendor.name : 'Filtered Campus Inventory';
      const result = await analyzeInventoryWithAi({
        scopeLabel,
        items: filteredItems,
      });
      setAuditResult(result);
    } catch (err) {
      setAuditError(
        err instanceof Error ? err.message : 'Unable to complete AI inventory audit.'
      );
    } finally {
      setAuditLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Vendor & Packaging Inventory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage campus foodservice SKUs, notify vendors on violations, and audit
            inventories with Gemini AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {role !== 'vendor' && role !== 'student' && (
            <button
              type="button"
              onClick={() => {
                setVendorFormErrors({});
                setVendorModalOpen(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Building2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>Add Vendor</span>
            </button>
          )}
          <button
            type="button"
            onClick={openNewProductModal}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Add Product</span>
          </button>
          <button
            type="button"
            onClick={handleRunAiAudit}
            disabled={auditLoading || filteredItems.length === 0}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {auditLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{auditLoading ? 'Auditing...' : 'Analyze with AI'}</span>
          </button>
        </div>
      </div>

      {/* Vendor Selector Strip */}
      <div className="flex gap-2.5 overflow-x-auto pb-1 snap-x sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-3 xl:grid-cols-6">
        <button
          type="button"
          onClick={() => setSelectedVendorId('all')}
          className={`min-w-[155px] shrink-0 snap-start rounded-xl border p-3.5 text-left transition-colors sm:min-w-0 ${
            selectedVendorId === 'all'
              ? 'border-emerald-700 bg-emerald-50/70'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">All Campus</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">
            {vendors.length} Vendors
          </p>
          <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
            {inventory.length} SKUs total
          </p>
        </button>

        {vendorMetrics.map((vm) => {
          const isSelected = selectedVendorId === vm.vendor.id;
          return (
            <button
              key={vm.vendor.id}
              type="button"
              onClick={() => setSelectedVendorId(vm.vendor.id)}
              className={`min-w-[175px] shrink-0 snap-start rounded-xl border p-3.5 text-left transition-colors sm:min-w-0 ${
                isSelected
                  ? 'border-emerald-700 bg-emerald-50/70'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <p className="truncate text-xs text-slate-500">{vm.vendor.location}</p>
              <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">
                {vm.vendor.name}
              </p>
              <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
                {vm.totalEcoPoints} pts ·{' '}
                <span
                  className={
                    vm.nonCompliantCount > 0
                      ? 'font-medium text-red-700'
                      : 'text-emerald-700'
                  }
                >
                  {vm.nonCompliantCount} flagged
                </span>
              </p>
            </button>
          );
        })}
      </div>

      {auditError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <div>
              <p className="font-medium">AI Inventory Audit Failed</p>
              <p className="mt-0.5 text-xs text-red-700">{auditError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAuditError(null)}
            className="rounded p-1 text-red-700 hover:bg-red-100"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {auditResult && (
        <div className="rounded-xl border border-emerald-200 bg-white p-6">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-700">
                Gemini AI Inventory Assessment
              </p>
              <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                {activeVendor ? activeVendor.name : 'Campus-Wide'} Plastic Elimination Audit
              </h2>
              <p className="mt-1 max-w-3xl text-sm text-slate-600">
                {auditResult.overallSummary}
              </p>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <div className="text-right">
                <p className="text-xs text-slate-500">Projected Monthly Diversion</p>
                <p className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                  {auditResult.projectedMonthlyPlasticReductionKg.toFixed(1)} kg/mo
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuditResult(null)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
                aria-label="Close AI audit panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Priority Plastic Risks
              </h3>
              <div className="mt-2.5 divide-y divide-slate-100 border-t border-b border-slate-100">
                {auditResult.priorityRisks.map((risk, idx) => (
                  <div key={idx} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900">
                        {risk.itemName}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${
                          risk.severity === 'High'
                            ? 'border border-red-200 bg-red-50 text-red-800'
                            : risk.severity === 'Medium'
                              ? 'border border-amber-200 bg-amber-50 text-amber-800'
                              : 'border border-slate-200 bg-slate-100 text-slate-700'
                        }`}
                      >
                        {risk.severity} Risk
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{risk.issue}</p>
                    <p className="mt-1 text-xs font-medium text-emerald-800">
                      Action: {risk.recommendedAction}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Immediate Operational Quick Wins
                </h3>
                <ul className="mt-2.5 space-y-2 text-sm text-slate-700">
                  {auditResult.quickWins.map((win, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-700" />
                      <span>{win}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-medium text-slate-500">Budget Impact Note</p>
                <p className="mt-1 text-xs text-slate-700">
                  {auditResult.projectedAnnualCostNote}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar + Inventory Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search SKU, product, resin code, or vendor..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none sm:w-auto"
            >
              <option value="all">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by compliance status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none sm:w-auto"
            >
              <option value="all">All Statuses</option>
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No inventory items match your filters.
            </p>
            <button
              type="button"
              onClick={openNewProductModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Product</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-slate-100 md:hidden">
              {filteredItems.map((item) => {
                const vendor = vendors.find((v) => v.id === item.vendorId);
                const totalKg = (item.monthlyUnits * item.unitWeightGrams) / 1000;
                return (
                  <div key={item.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{item.name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {vendor?.name || 'Unknown'} ·{' '}
                          <span className="font-mono">{item.sku}</span>
                        </p>
                      </div>
                      <StatusBadge status={item.complianceStatus} />
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                      <div>
                        <span className="block text-[11px] text-slate-500">
                          Material
                        </span>
                        <span className="font-medium text-slate-800">
                          {item.material}
                        </span>
                        <span className="block font-mono text-[11px] text-slate-500">
                          {item.resinCode}
                        </span>
                      </div>
                      <div className="text-right tabular-nums">
                        <span className="block text-[11px] text-slate-500">
                          Monthly Volume
                        </span>
                        <span className="font-mono font-medium text-slate-900">
                          {item.monthlyUnits.toLocaleString()} units
                        </span>
                        <span className="block font-mono text-[11px] text-slate-500">
                          {totalKg.toFixed(1)} kg/mo
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {item.complianceStatus !== 'Compliant' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onInspectItemForAlternatives(item.id)}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                          >
                            Eco Swap
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSendVendorAlert(item.vendorId, item.name, item.sku)
                            }
                            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-amber-800 hover:bg-amber-100"
                            aria-label={`Alert vendor about ${item.name}`}
                          >
                            <BellRing className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditProductModal(item)}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 px-2.5 text-slate-600 hover:bg-slate-100"
                        aria-label={`Edit ${item.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(item.id)}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 px-2.5 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="px-5 py-3">SKU & Product</th>
                    <th className="px-4 py-3">Vendor & Category</th>
                    <th className="px-4 py-3">Material & Resin</th>
                    <th className="px-4 py-3 text-right">Units/Mo</th>
                    <th className="px-4 py-3 text-right">Mass/Mo</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((item) => {
                    const vendor = vendors.find((v) => v.id === item.vendorId);
                    const totalKg = (item.monthlyUnits * item.unitWeightGrams) / 1000;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <div className="font-medium text-slate-900">{item.name}</div>
                          <div className="font-mono text-xs text-slate-500">{item.sku}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-900">{vendor?.name || 'Unknown'}</div>
                          <div className="text-xs text-slate-500">{item.category}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-700">{item.material}</div>
                          <div className="font-mono text-xs text-slate-500">
                            {item.resinCode}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-900 tabular-nums">
                          {item.monthlyUnits.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-900 tabular-nums">
                          {totalKg.toFixed(1)} kg
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={item.complianceStatus} />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {item.complianceStatus !== 'Compliant' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onInspectItemForAlternatives(item.id)}
                                  className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap shrink-0"
                                >
                                  Eco Swap
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSendVendorAlert(item.vendorId, item.name, item.sku)
                                  }
                                  title="Send compliance alert to vendor"
                                  className="rounded-md border border-amber-200 bg-amber-50 p-1.5 text-amber-800 hover:bg-amber-100"
                                  aria-label={`Alert vendor about ${item.name}`}
                                >
                                  <BellRing className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditProductModal(item)}
                              className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                              aria-label={`Edit ${item.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(item.id)}
                              className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                              aria-label={`Delete ${item.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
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

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 pb-safe shadow-xl sm:rounded-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="product-modal-title" className="text-lg font-semibold text-slate-900">
                {editingItem ? 'Edit Packaging SKU' : 'Add Packaging SKU'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Campus Vendor *
                  </label>
                  <select
                    value={productForm.vendorId}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, vendorId: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  >
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                  {productFormErrors.vendorId && (
                    <p className="mt-1 text-xs text-red-600">{productFormErrors.vendorId}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    SKU Code *
                  </label>
                  <input
                    type="text"
                    value={productForm.sku}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, sku: e.target.value }))
                    }
                    placeholder="e.g. BLC-PET-20"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  {productFormErrors.sku && (
                    <p className="mt-1 text-xs text-red-600">{productFormErrors.sku}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Product Name *
                </label>
                <input
                  type="text"
                  value={productForm.name}
                  onChange={(e) =>
                    setProductForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g. 20oz Clear Cold Drink Cup"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
                {productFormErrors.name && (
                  <p className="mt-1 text-xs text-red-600">{productFormErrors.name}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Category
                  </label>
                  <select
                    value={productForm.category}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        category: e.target.value as ProductCategory,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Compliance Status
                  </label>
                  <select
                    value={productForm.complianceStatus}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        complianceStatus: e.target.value as ComplianceStatus,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Material Specification *
                  </label>
                  <input
                    type="text"
                    value={productForm.material}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, material: e.target.value }))
                    }
                    placeholder="e.g. Virgin PET Plastic"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  {productFormErrors.material && (
                    <p className="mt-1 text-xs text-red-600">{productFormErrors.material}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Resin Code / Certification *
                  </label>
                  <input
                    type="text"
                    value={productForm.resinCode}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, resinCode: e.target.value }))
                    }
                    placeholder="e.g. PET #1 or BPI Compostable"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  {productFormErrors.resinCode && (
                    <p className="mt-1 text-xs text-red-600">{productFormErrors.resinCode}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Monthly Units *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={productForm.monthlyUnits}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, monthlyUnits: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  {productFormErrors.monthlyUnits && (
                    <p className="mt-1 text-xs text-red-600">
                      {productFormErrors.monthlyUnits}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Unit Weight (g) *
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={productForm.unitWeightGrams}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        unitWeightGrams: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  {productFormErrors.unitWeightGrams && (
                    <p className="mt-1 text-xs text-red-600">
                      {productFormErrors.unitWeightGrams}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Unit Cost (USD) *
                  </label>
                  <input
                    type="number"
                    step="0.005"
                    min="0"
                    value={productForm.unitCostUsd}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, unitCostUsd: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  {productFormErrors.unitCostUsd && (
                    <p className="mt-1 text-xs text-red-600">
                      {productFormErrors.unitCostUsd}
                    </p>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={productForm.isSingleUsePlastic}
                  onChange={(e) =>
                    setProductForm((prev) => ({
                      ...prev,
                      isSingleUsePlastic: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                />
                <span>Contains single-use plastic or petroleum polymer lining</span>
              </label>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Audit Notes
                </label>
                <textarea
                  rows={2}
                  value={productForm.auditNotes}
                  onChange={(e) =>
                    setProductForm((prev) => ({ ...prev, auditNotes: e.target.value }))
                  }
                  placeholder="Optional inspection notes..."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  {editingItem ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Vendor Modal */}
      {vendorModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vendor-modal-title"
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 pb-safe shadow-xl sm:rounded-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="vendor-modal-title" className="text-lg font-semibold text-slate-900">
                Register Campus Vendor
              </h2>
              <button
                type="button"
                onClick={() => setVendorModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVendor} className="mt-4 space-y-4" noValidate>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Vendor Name *
                </label>
                <input
                  type="text"
                  value={vendorForm.name}
                  onChange={(e) =>
                    setVendorForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g. West Hall Smoothie Bar"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
                {vendorFormErrors.name && (
                  <p className="mt-1 text-xs text-red-600">{vendorFormErrors.name}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Campus Location *
                  </label>
                  <input
                    type="text"
                    value={vendorForm.location}
                    onChange={(e) =>
                      setVendorForm((prev) => ({ ...prev, location: e.target.value }))
                    }
                    placeholder="e.g. Athletics Center"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  {vendorFormErrors.location && (
                    <p className="mt-1 text-xs text-red-600">{vendorFormErrors.location}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Campus Department
                  </label>
                  <select
                    value={vendorForm.department}
                    onChange={(e) =>
                      setVendorForm((prev) => ({ ...prev, department: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="Student Life & Union">Student Life & Union</option>
                    <option value="Residential Dining">Residential Dining</option>
                    <option value="Engineering & Sciences Quad">
                      Engineering & Sciences Quad
                    </option>
                    <option value="Library & Academic Commons">
                      Library & Academic Commons
                    </option>
                    <option value="Athletics & Recreation">Athletics & Recreation</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Manager Name *
                  </label>
                  <input
                    type="text"
                    value={vendorForm.contactName}
                    onChange={(e) =>
                      setVendorForm((prev) => ({ ...prev, contactName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  {vendorFormErrors.contactName && (
                    <p className="mt-1 text-xs text-red-600">
                      {vendorFormErrors.contactName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Contact Email *
                  </label>
                  <input
                    type="email"
                    value={vendorForm.contactEmail}
                    onChange={(e) =>
                      setVendorForm((prev) => ({ ...prev, contactEmail: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  {vendorFormErrors.contactEmail && (
                    <p className="mt-1 text-xs text-red-600">
                      {vendorFormErrors.contactEmail}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Service Type
                  </label>
                  <input
                    type="text"
                    value={vendorForm.category}
                    onChange={(e) =>
                      setVendorForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Target Plastic-Free Date *
                  </label>
                  <input
                    type="date"
                    value={vendorForm.targetDate}
                    onChange={(e) =>
                      setVendorForm((prev) => ({ ...prev, targetDate: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  {vendorFormErrors.targetDate && (
                    <p className="mt-1 text-xs text-red-600">
                      {vendorFormErrors.targetDate}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setVendorModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  Register Vendor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="w-full max-w-sm rounded-t-2xl border border-slate-200 bg-white p-5 pb-safe shadow-xl sm:rounded-xl sm:p-6">
            <h2 id="delete-modal-title" className="text-base font-semibold text-slate-900">
              Remove Packaging SKU?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              This will permanently remove the selected product from the vendor inventory
              and waste telemetry calculations.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProduct(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Remove Item
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
