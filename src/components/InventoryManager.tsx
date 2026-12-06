import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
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
  ELIGIBILITY_CHECKLIST_ITEMS,
  MATERIAL_ELIGIBILITY_OPTIONS,
} from '../data/sampleData';
import {
  ComplianceStatus,
  InventoryAuditResult,
  InventoryItem,
  LocationProposal,
  ProductCategory,
  UserRole,
  Vendor,
} from '../types';
import { computeVendorMetrics } from '../utils/ecoPoints';
import { LocationProposalModal } from './LocationProposalModal';
import { StatusBadge, getStatusDisplayLabel } from './StatusBadge';

interface InventoryManagerProps {
  role: UserRole;
  userName?: string;
  userEmail?: string;
  vendors: Vendor[];
  inventory: InventoryItem[];
  locationProposals: LocationProposal[];
  initialSection?: 'supplies' | 'proposals';
  onSectionHandled?: () => void;
  onSubmitLocationProposal: (
    proposal: Omit<LocationProposal, 'id' | 'submittedAt' | 'status'>
  ) => void;
  onReviewLocationProposal: (
    proposalId: string,
    decision: 'Approved' | 'Declined',
    reviewNotes?: string
  ) => void;
  onAddProduct: (item: Omit<InventoryItem, 'id'>) => void;
  onUpdateProduct: (item: InventoryItem) => void;
  onDeleteProduct: (itemId: string) => void;
  onRemoveVendor: (vendorId: string) => void;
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

interface ChecklistDraftRow {
  materialId: string;
  monthlyUnits: string;
  unitCostPhp: string;
}

export function InventoryManager({
  role,
  userName,
  userEmail,
  vendors,
  inventory,
  locationProposals,
  initialSection = 'supplies',
  onSectionHandled,
  onSubmitLocationProposal,
  onReviewLocationProposal,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onRemoveVendor,
  onInspectItemForAlternatives,
  onSendVendorAlert,
}: InventoryManagerProps) {
  const [sectionTab, setSectionTab] = useState<'supplies' | 'proposals'>(
    initialSection
  );
  const [proposalFilter, setProposalFilter] = useState<'pending' | 'all'>('pending');
  const [reviewNotesById, setReviewNotesById] = useState<Record<string, string>>({});
  const [proposalModalOpen, setProposalModalOpen] = useState(false);

  const [selectedVendorId, setSelectedVendorId] = useState<string>(
    role === 'vendor' && vendors.length > 0 ? vendors[0].id : 'all'
  );
  const [checklistVendorId, setChecklistVendorId] = useState<string>(
    vendors[0]?.id || ''
  );
  const [checklistDrafts, setChecklistDrafts] = useState<
    Record<string, ChecklistDraftRow>
  >({});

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
    monthlyUnits: '3000',
    unitWeightGrams: '12',
    unitCostUsd: '4.50',
    complianceStatus: 'Non-Compliant' as ComplianceStatus,
    auditNotes: '',
  });
  const [productFormErrors, setProductFormErrors] = useState<Record<string, string>>(
    {}
  );

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [removeShopConfirmId, setRemoveShopConfirmId] = useState<string | null>(null);

  useEffect(() => {
    if (
      selectedVendorId !== 'all' &&
      !vendors.some((v) => v.id === selectedVendorId)
    ) {
      setSelectedVendorId('all');
    }
    if (selectedVendorId !== 'all') {
      setChecklistVendorId(selectedVendorId);
    } else if (!vendors.some((v) => v.id === checklistVendorId)) {
      setChecklistVendorId(vendors[0]?.id || '');
    }
  }, [vendors, selectedVendorId, checklistVendorId]);

  useEffect(() => {
    if (initialSection === 'proposals') {
      setSectionTab('proposals');
      onSectionHandled?.();
    }
  }, [initialSection, onSectionHandled]);

  useEffect(() => {
    if (!productModalOpen && !deleteConfirmId && !removeShopConfirmId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (removeShopConfirmId) {
          setRemoveShopConfirmId(null);
        } else if (deleteConfirmId) {
          setDeleteConfirmId(null);
        } else if (productModalOpen) {
          setProductModalOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [productModalOpen, deleteConfirmId, removeShopConfirmId]);

  const pendingProposals = locationProposals.filter((p) => p.status === 'Pending');
  const displayedProposals =
    proposalFilter === 'pending' ? pendingProposals : locationProposals;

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

  const targetChecklistVendor =
    vendors.find((v) => v.id === checklistVendorId) || vendors[0] || null;

  const getDraftForTemplate = (templateId: string): ChecklistDraftRow => {
    const existingDraft = checklistDrafts[templateId];
    if (existingDraft) return existingDraft;

    const template = ELIGIBILITY_CHECKLIST_ITEMS.find((t) => t.id === templateId);
    const savedItem = targetChecklistVendor
      ? inventory.find(
          (item) =>
            item.vendorId === targetChecklistVendor.id &&
            item.name.toLowerCase() === template?.itemName.toLowerCase()
        )
      : undefined;

    if (savedItem) {
      const matchedMat = MATERIAL_ELIGIBILITY_OPTIONS.find(
        (m) =>
          m.label.toLowerCase() === savedItem.material.toLowerCase() ||
          m.resinCode.toLowerCase() === savedItem.resinCode.toLowerCase()
      );
      return {
        materialId: matchedMat?.id || '',
        monthlyUnits: String(savedItem.monthlyUnits),
        unitCostPhp: String(savedItem.unitCostUsd),
      };
    }

    return {
      materialId: '',
      monthlyUnits: String(template?.defaultMonthlyUnits || 2000),
      unitCostPhp: String(template?.defaultCostPhp || 4.5),
    };
  };

  const handleChecklistDraftChange = (
    templateId: string,
    patch: Partial<ChecklistDraftRow>
  ) => {
    const current = getDraftForTemplate(templateId);
    setChecklistDrafts((prev) => ({
      ...prev,
      [templateId]: { ...current, ...patch },
    }));
  };

  const handleSaveChecklistItem = (templateId: string) => {
    if (!targetChecklistVendor) return;
    const template = ELIGIBILITY_CHECKLIST_ITEMS.find((t) => t.id === templateId);
    if (!template) return;
    const draft = getDraftForTemplate(templateId);
    const materialOpt = MATERIAL_ELIGIBILITY_OPTIONS.find(
      (m) => m.id === draft.materialId
    );
    if (!materialOpt) return;

    const units = Math.max(
      1,
      Math.round(Number(draft.monthlyUnits) || template.defaultMonthlyUnits)
    );
    const costPhp = Math.max(
      0,
      Number(Number(draft.unitCostPhp || template.defaultCostPhp).toFixed(2))
    );
    const today = new Date().toISOString().slice(0, 10);

    const existingItem = inventory.find(
      (item) =>
        item.vendorId === targetChecklistVendor.id &&
        item.name.toLowerCase() === template.itemName.toLowerCase()
    );

    if (existingItem) {
      onUpdateProduct({
        ...existingItem,
        category: template.category,
        material: materialOpt.label,
        resinCode: materialOpt.resinCode,
        isSingleUsePlastic: materialOpt.isSingleUsePlastic,
        monthlyUnits: units,
        unitCostUsd: costPhp,
        complianceStatus: materialOpt.complianceStatus,
        auditNotes: materialOpt.ruleNote,
        lastChecked: today,
      });
    } else {
      const prefix = targetChecklistVendor.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 3) || 'SHP';
      onAddProduct({
        vendorId: targetChecklistVendor.id,
        sku: `${prefix}-${template.skuPrefix}`,
        name: template.itemName,
        category: template.category,
        material: materialOpt.label,
        resinCode: materialOpt.resinCode,
        isSingleUsePlastic: materialOpt.isSingleUsePlastic,
        monthlyUnits: units,
        unitWeightGrams: template.defaultWeightGrams,
        unitCostUsd: costPhp,
        complianceStatus: materialOpt.complianceStatus,
        auditNotes: materialOpt.ruleNote,
        lastChecked: today,
      });
    }
  };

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
      monthlyUnits: '3000',
      unitWeightGrams: '12',
      unitCostUsd: '4.50',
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

    if (!productForm.vendorId) errors.vendorId = 'Choose a campus shop.';
    if (productForm.sku.trim().length < 2)
      errors.sku = 'Enter an item code (at least 2 characters).';
    if (productForm.name.trim().length < 3)
      errors.name = 'Item name must be at least 3 characters.';
    if (productForm.material.trim().length < 2)
      errors.material = 'Tell us what the item is made of (for example, Styrofoam or paper).';
    if (productForm.resinCode.trim().length < 2)
      errors.resinCode = 'Enter the stamp or eco label (for example, Foam #6 or Compostable).';

    const monthlyUnits = Number(productForm.monthlyUnits);
    if (!Number.isFinite(monthlyUnits) || monthlyUnits <= 0) {
      errors.monthlyUnits = 'Monthly amount must be greater than 0.';
    }

    const unitWeightGrams = Number(productForm.unitWeightGrams);
    if (!Number.isFinite(unitWeightGrams) || unitWeightGrams <= 0) {
      errors.unitWeightGrams = 'Weight each must be greater than 0 grams.';
    }

    const unitCostUsd = Number(productForm.unitCostUsd);
    if (!Number.isFinite(unitCostUsd) || unitCostUsd < 0) {
      errors.unitCostUsd = 'Cost each cannot be negative.';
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
        unitCostUsd: Number(unitCostUsd.toFixed(2)),
        complianceStatus: productForm.complianceStatus,
        auditNotes: productForm.auditNotes.trim() || 'Updated in shop eligibility checklist.',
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
        unitCostUsd: Number(unitCostUsd.toFixed(2)),
        complianceStatus: productForm.complianceStatus,
        auditNotes: productForm.auditNotes.trim() || 'Added to shop eligibility checklist.',
        lastChecked: today,
      });
    }

    setProductModalOpen(false);
  };

  const handleRunAiAudit = async () => {
    if (filteredItems.length === 0) {
      setAuditError('No checked items match your current filter to review.');
      return;
    }
    setAuditLoading(true);
    setAuditError(null);
    try {
      const scopeLabel = activeVendor ? activeVendor.name : 'Selected Shop Checklist';
      const result = await analyzeInventoryWithAi({
        scopeLabel,
        items: filteredItems,
      });
      setAuditResult(result);
    } catch (err) {
      setAuditError(
        err instanceof Error ? err.message : 'Unable to finish the AI eligibility review.'
      );
    } finally {
      setAuditLoading(false);
    }
  };

  return (
    <div className="min-w-0 max-w-full space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Shop Supply Eligibility
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Shop owners fill out the item list below to check if their cups, boxes, and
            utensils are eligible for campus use.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {role === 'vendor' ? (
            <button
              type="button"
              onClick={() => setProposalModalOpen(true)}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60 sm:min-h-[40px]"
            >
              <Building2
                className="h-4 w-4 text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>Apply as New Shop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSectionTab('proposals')}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:min-h-[40px]"
            >
              <Building2
                className="h-4 w-4 text-slate-600 dark:text-slate-400"
                aria-hidden="true"
              />
              <span>
                Proposals{pendingProposals.length > 0 ? ` (${pendingProposals.length})` : ''}
              </span>
            </button>
          )}
          {role !== 'student' && (
            <>
              <button
                type="button"
                onClick={openNewProductModal}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:min-h-[40px]"
              >
                <Plus
                  className="h-4 w-4 text-slate-600 dark:text-slate-400"
                  aria-hidden="true"
                />
                <span>Custom Item</span>
              </button>
              <button
                type="button"
                onClick={handleRunAiAudit}
                disabled={auditLoading || filteredItems.length === 0}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[40px]"
              >
                {auditLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{auditLoading ? 'Checking...' : 'Review with AI'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Section Switcher: Eligibility Checklist vs New Shop Proposals */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Shop eligibility and proposals sections"
          className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sectionTab === 'supplies'}
            onClick={() => setSectionTab('supplies')}
            className={`min-h-[44px] rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap sm:min-h-[40px] ${
              sectionTab === 'supplies'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Eligibility Checklist ({inventory.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sectionTab === 'proposals'}
            onClick={() => setSectionTab('proposals')}
            className={`min-h-[44px] rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap sm:min-h-[40px] ${
              sectionTab === 'proposals'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            New Shop Proposals
            {pendingProposals.length > 0 ? ` (${pendingProposals.length} pending)` : ''}
          </button>
        </div>
      </div>

      {sectionTab === 'proposals' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Shop Location Applications
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Shop Managers apply to join campus. Only a Campus Manager can accept or
                decline applications.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="tablist"
                aria-label="Proposal status filter"
                className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={proposalFilter === 'pending'}
                  onClick={() => setProposalFilter('pending')}
                  className={`min-h-[44px] rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap sm:min-h-[36px] ${
                    proposalFilter === 'pending'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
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
                  className={`min-h-[44px] rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap sm:min-h-[36px] ${
                    proposalFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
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
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap sm:min-h-[40px]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Submit New Application</span>
                </button>
              )}
            </div>
          </div>

          {displayedProposals.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-600 dark:text-slate-400">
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
                      ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300'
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
                        Applied by{' '}
                        <span className="font-medium">{prop.applicantName}</span> (
                        {prop.applicantEmail}) · Target date {prop.targetDate}
                      </p>
                      {prop.reviewedBy && (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Reviewed by{' '}
                          <span className="font-medium">{prop.reviewedBy}</span> on{' '}
                          {prop.reviewedAt}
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
                                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-800 hover:bg-red-50 dark:border-red-800 dark:bg-slate-800 dark:text-red-300 dark:hover:bg-red-950/40 whitespace-nowrap sm:min-h-[40px]"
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
        </div>
      )}

      {sectionTab === 'supplies' && (
        <>
          {/* Shop Selector Strip */}
          <div
            role="region"
            aria-label="Filter by campus shop"
            className="flex w-full min-w-0 max-w-full snap-x gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-3 xl:grid-cols-6"
          >
            <button
              type="button"
              onClick={() => setSelectedVendorId('all')}
              aria-pressed={selectedVendorId === 'all'}
              className={`min-h-[44px] min-w-[155px] shrink-0 snap-start rounded-xl border p-3.5 text-left transition-colors sm:min-w-0 ${
                selectedVendorId === 'all'
                  ? 'border-emerald-700 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/40'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
              }`}
            >
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                All Shops
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {vendors.length} Shops
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                {inventory.length} checked
              </p>
            </button>

            {vendorMetrics.map((vm) => {
              const isSelected = selectedVendorId === vm.vendor.id;
              return (
                <div
                  key={vm.vendor.id}
                  className={`relative min-w-[185px] shrink-0 snap-start rounded-xl border transition-colors sm:min-w-0 ${
                    isSelected
                      ? 'border-emerald-700 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/40'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedVendorId(vm.vendor.id)}
                    aria-pressed={isSelected}
                    className={`min-h-[44px] w-full p-3.5 text-left ${
                      role !== 'student' ? 'pr-11' : ''
                    }`}
                  >
                    <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                      {vm.vendor.location}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {vm.vendor.name}
                    </p>
                    <p className="mt-1 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {vm.totalEcoPoints} pts ·{' '}
                      <span
                        className={
                          vm.nonCompliantCount > 0
                            ? 'font-semibold text-red-700 dark:text-red-400'
                            : 'font-medium text-emerald-800 dark:text-emerald-400'
                        }
                      >
                        {vm.nonCompliantCount} ineligible
                      </span>
                    </p>
                  </button>

                  {role !== 'student' && (
                    <button
                      type="button"
                      onClick={() => setRemoveShopConfirmId(vm.vendor.id)}
                      className="absolute right-1 top-1 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700 dark:text-slate-500 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      aria-label={`Remove shop ${vm.vendor.name}`}
                      title={`Remove ${vm.vendor.name}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {activeVendor && (
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {activeVendor.name}
                </p>
                <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                  {activeVendor.location} · {activeVendor.department} · Manager:{' '}
                  {activeVendor.contactName}
                </p>
              </div>
              {role !== 'student' && (
                <button
                  type="button"
                  onClick={() => setRemoveShopConfirmId(activeVendor.id)}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-slate-800 dark:text-red-300 dark:hover:bg-red-950/40 whitespace-nowrap sm:min-h-[38px]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove Shop</span>
                </button>
              )}
            </div>
          )}

          {/* Shop Owner Supply Eligibility Checklist */}
          {role !== 'student' && vendors.length > 0 && targetChecklistVendor && (
            <section
              aria-labelledby="eligibility-checklist-title"
              className="rounded-xl border border-emerald-200 bg-white dark:border-emerald-900/70 dark:bg-slate-900"
            >
              <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex items-start gap-2.5">
                  <ClipboardCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <div>
                    <h2
                      id="eligibility-checklist-title"
                      className="text-base font-semibold text-slate-900 dark:text-slate-100"
                    >
                      Supply Eligibility Checklist Form
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Pick what each item is made of to instantly check if it is eligible for
                      campus use, then save to your shop.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label
                    htmlFor="checklist-shop-select"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap"
                  >
                    Shop:
                  </label>
                  <select
                    id="checklist-shop-select"
                    value={targetChecklistVendor.id}
                    onChange={(e) => setChecklistVendorId(e.target.value)}
                    className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.location})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {ELIGIBILITY_CHECKLIST_ITEMS.map((tmpl) => {
                  const draft = getDraftForTemplate(tmpl.id);
                  const selectedOpt =
                    MATERIAL_ELIGIBILITY_OPTIONS.find(
                      (m) => m.id === draft.materialId
                    ) || null;
                  const savedRecord = inventory.find(
                    (it) =>
                      it.vendorId === targetChecklistVendor.id &&
                      it.name.toLowerCase() === tmpl.itemName.toLowerCase()
                  );

                  return (
                    <div
                      key={tmpl.id}
                      className="grid grid-cols-1 gap-3 p-4 lg:grid-cols-12 lg:items-center lg:px-6"
                    >
                      <div className="lg:col-span-3 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {tmpl.itemName}
                          </p>
                          {savedRecord && (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Saved
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          {tmpl.helperText}
                        </p>
                      </div>

                      <div className="lg:col-span-4">
                        <label
                          htmlFor={`mat-${tmpl.id}`}
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 lg:sr-only"
                        >
                          Material for {tmpl.itemName}
                        </label>
                        <select
                          id={`mat-${tmpl.id}`}
                          value={draft.materialId}
                          onChange={(e) =>
                            handleChecklistDraftChange(tmpl.id, {
                              materialId: e.target.value,
                            })
                          }
                          className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          <option value="">Select what this item is made of...</option>
                          {MATERIAL_ELIGIBILITY_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {selectedOpt && (
                          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                            {selectedOpt.ruleNote}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 lg:col-span-2">
                        <div>
                          <label
                            htmlFor={`qty-${tmpl.id}`}
                            className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                          >
                            Qty/mo
                          </label>
                          <input
                            id={`qty-${tmpl.id}`}
                            type="number"
                            min="1"
                            value={draft.monthlyUnits}
                            onChange={(e) =>
                              handleChecklistDraftChange(tmpl.id, {
                                monthlyUnits: e.target.value,
                              })
                            }
                            className="mt-0.5 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`cost-${tmpl.id}`}
                            className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                          >
                            Cost (₱)
                          </label>
                          <input
                            id={`cost-${tmpl.id}`}
                            type="number"
                            min="0"
                            step="0.25"
                            value={draft.unitCostPhp}
                            onChange={(e) =>
                              handleChecklistDraftChange(tmpl.id, {
                                unitCostPhp: e.target.value,
                              })
                            }
                            className="mt-0.5 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 lg:col-span-3 lg:justify-end">
                        {selectedOpt ? (
                          <StatusBadge status={selectedOpt.complianceStatus} />
                        ) : (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Not selected
                          </span>
                        )}

                        <button
                          type="button"
                          disabled={!selectedOpt}
                          onClick={() => handleSaveChecklistItem(tmpl.id)}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{savedRecord ? 'Update' : 'Save Check'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {auditError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium">Could Not Review Checklist</p>
                  <p className="mt-0.5 text-xs text-red-800 dark:text-red-300">
                    {auditError}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuditError(null)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-900/50 sm:min-h-[32px] sm:min-w-[32px]"
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {auditResult && (
            <div
              aria-live="polite"
              className="rounded-xl border border-emerald-200 bg-white p-5 dark:border-emerald-900 dark:bg-slate-900 sm:p-6"
            >
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                    AI Eligibility Review
                  </p>
                  <h2 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-slate-100">
                    {activeVendor ? activeVendor.name : 'Campus-Wide'} Supply Eligibility
                    Summary
                  </h2>
                  <p className="mt-1 max-w-3xl text-sm text-slate-700 dark:text-slate-300">
                    {auditResult.overallSummary}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <div className="text-right">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Plastic Saved Monthly
                    </p>
                    <p className="font-mono text-lg font-bold tabular-nums text-emerald-800 dark:text-emerald-400">
                      {Number(
                        auditResult.projectedMonthlyPlasticReductionKg || 0
                      ).toFixed(1)}{' '}
                      kg/mo
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuditResult(null)}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 sm:min-h-[36px] sm:min-w-[36px]"
                    aria-label="Close AI supply review"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Ineligible Items to Replace
                  </h3>
                  <div className="mt-2.5 divide-y divide-slate-100 border-b border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                    {(auditResult.priorityRisks ?? []).map((risk, idx) => (
                      <div key={idx} className="py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {risk.itemName}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-medium ${
                              risk.severity === 'High'
                                ? 'border border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300'
                                : risk.severity === 'Medium'
                                  ? 'border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'border border-slate-200 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {risk.severity} Priority
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          {risk.issue}
                        </p>
                        <p className="mt-1 text-xs font-medium text-emerald-800 dark:text-emerald-400">
                          Next step: {risk.recommendedAction}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4 lg:col-span-5">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                      Quick, Easy Changes
                    </h3>
                    <ul className="mt-2.5 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {(auditResult.quickWins ?? []).map((win, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span
                            className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-700 dark:bg-emerald-400"
                            aria-hidden="true"
                          />
                          <span>{win}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Cost Note
                    </p>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                      {auditResult.projectedAnnualCostNote}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Search & Filter Toolbar + Checked Items */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative max-w-md flex-1">
                <label htmlFor="inventory-search" className="sr-only">
                  Search checked shop items
                </label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="inventory-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search checked item, material, or shop..."
                  className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:min-h-[40px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
                <label htmlFor="filter-category" className="sr-only">
                  Filter by item type
                </label>
                <select
                  id="filter-category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 sm:min-h-[40px] sm:w-auto"
                >
                  <option value="all">All Item Types</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <label htmlFor="filter-status" className="sr-only">
                  Filter by eligibility status
                </label>
                <select
                  id="filter-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 sm:min-h-[40px] sm:w-auto"
                >
                  <option value="all">All Statuses</option>
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {getStatusDisplayLabel(st)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="p-10 text-center">
                {vendors.length === 0 ? (
                  <>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      No approved campus shops yet.
                    </p>
                    <p className="mx-auto mt-1 max-w-md text-xs text-slate-600 dark:text-slate-400">
                      {role === 'student'
                        ? 'Only Shop Managers can apply for a new campus location. Approved shops and their eligibility checks will appear here.'
                        : 'A Shop Manager needs to apply for a campus location and have a Campus Manager accept it before filling out the supply eligibility checklist.'}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      {role === 'vendor' && (
                        <button
                          type="button"
                          onClick={() => setProposalModalOpen(true)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                        >
                          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Apply as New Shop</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSectionTab('proposals')}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <span>View Proposals</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {inventory.length === 0
                        ? 'No items checked yet. Use the checklist above to verify shop supplies.'
                        : 'No checked items match your filters.'}
                    </p>
                    {role !== 'student' && (
                      <button
                        type="button"
                        onClick={openNewProductModal}
                        className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Custom Item</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
                  {filteredItems.map((item) => {
                    const vendor = vendors.find((v) => v.id === item.vendorId);
                    const totalKg = (item.monthlyUnits * item.unitWeightGrams) / 1000;
                    return (
                      <div key={item.id} className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {item.name}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                              {vendor?.name || 'Unknown shop'} ·{' '}
                              <span className="font-mono">{item.sku}</span>
                            </p>
                          </div>
                          <StatusBadge status={item.complianceStatus} />
                        </div>

                        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/70">
                          <div>
                            <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                              Made Of
                            </span>
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {item.material}
                            </span>
                            <span className="block font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              {item.resinCode}
                            </span>
                          </div>
                          <div className="text-right tabular-nums">
                            <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                              Monthly Use &amp; Cost
                            </span>
                            <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                              {item.monthlyUnits.toLocaleString()} · ₱
                              {item.unitCostUsd.toFixed(2)}
                            </span>
                            <span className="block font-mono text-[11px] text-slate-600 dark:text-slate-400">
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
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              >
                                Find Swaps
                              </button>
                              {role !== 'student' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSendVendorAlert(item.vendorId, item.name, item.sku)
                                  }
                                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                  aria-label={`Notify shop about ${item.name}`}
                                >
                                  <BellRing className="h-4 w-4" aria-hidden="true" />
                                </button>
                              )}
                            </>
                          )}
                          {role !== 'student' && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditProductModal(item)}
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 px-2.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                aria-label={`Edit ${item.name}`}
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(item.id)}
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 px-2.5 text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-red-800 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                                aria-label={`Remove ${item.name}`}
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                        <th scope="col" className="px-5 py-3">
                          Checked Item
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Shop &amp; Type
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Made Of &amp; Label
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Qty / Cost Each
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Weight/Mo
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Eligibility
                        </th>
                        <th scope="col" className="px-5 py-3 text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredItems.map((item) => {
                        const vendor = vendors.find((v) => v.id === item.vendorId);
                        const totalKg = (item.monthlyUnits * item.unitWeightGrams) / 1000;
                        return (
                          <tr
                            key={item.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          >
                            <td className="px-5 py-3">
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {item.name}
                              </div>
                              <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                                {item.sku}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-slate-900 dark:text-slate-100">
                                {vendor?.name || 'Unknown'}
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-400">
                                {item.category}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-slate-800 dark:text-slate-200">
                                {item.material}
                              </div>
                              <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                                {item.resinCode}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                              <div>{item.monthlyUnits.toLocaleString()}</div>
                              <div className="text-xs text-slate-600 dark:text-slate-400">
                                ₱{item.unitCostUsd.toFixed(2)} ea
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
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
                                      className="shrink-0 whitespace-nowrap rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    >
                                      Find Swaps
                                    </button>
                                    {role !== 'student' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onSendVendorAlert(
                                            item.vendorId,
                                            item.name,
                                            item.sku
                                          )
                                        }
                                        title="Send reminder to shop"
                                        className="rounded-md border border-amber-200 bg-amber-50 p-1.5 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                        aria-label={`Notify shop about ${item.name}`}
                                      >
                                        <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                    )}
                                  </>
                                )}
                                {role !== 'student' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openEditProductModal(item)}
                                      className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                      aria-label={`Edit ${item.name}`}
                                    >
                                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteConfirmId(item.id)}
                                      className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-red-800 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                                      aria-label={`Remove ${item.name}`}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </>
                                )}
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
        </>
      )}

      {/* Add / Edit Custom Item Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProductModalOpen(false);
          }}
        >
          <div className="pb-safe max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2
                id="product-modal-title"
                className="text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                {editingItem ? 'Edit Checked Item' : 'Add Custom Item Check'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 sm:min-h-[36px] sm:min-w-[36px]"
                aria-label="Close dialog"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="prod-vendor"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Campus Shop *
                  </label>
                  <select
                    id="prod-vendor"
                    value={productForm.vendorId}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, vendorId: e.target.value }))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {vendors.length === 0 ? (
                      <option value="">
                        No approved shops yet (approve a shop first)
                      </option>
                    ) : (
                      vendors.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))
                    )}
                  </select>
                  {productFormErrors.vendorId && (
                    <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {productFormErrors.vendorId}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="prod-sku"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Item Code *
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    value={productForm.sku}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, sku: e.target.value }))
                    }
                    placeholder="e.g. CUP-STYRO-12"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  {productFormErrors.sku && (
                    <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {productFormErrors.sku}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="prod-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Item Name *
                </label>
                <input
                  id="prod-name"
                  type="text"
                  value={productForm.name}
                  onChange={(e) =>
                    setProductForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g. 12oz White Styro Cup"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {productFormErrors.name && (
                  <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                    {productFormErrors.name}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="prod-category"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Item Type
                  </label>
                  <select
                    id="prod-category"
                    value={productForm.category}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        category: e.target.value as ProductCategory,
                      }))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="prod-status"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Eligibility Status
                  </label>
                  <select
                    id="prod-status"
                    value={productForm.complianceStatus}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        complianceStatus: e.target.value as ComplianceStatus,
                      }))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {getStatusDisplayLabel(st)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="prod-material"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Made Of *
                  </label>
                  <input
                    id="prod-material"
                    type="text"
                    value={productForm.material}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, material: e.target.value }))
                    }
                    placeholder="e.g. Styrofoam (white foam)"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  {productFormErrors.material && (
                    <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {productFormErrors.material}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="prod-stamp"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Stamp or Eco Label *
                  </label>
                  <input
                    id="prod-stamp"
                    type="text"
                    value={productForm.resinCode}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, resinCode: e.target.value }))
                    }
                    placeholder="e.g. Foam (#6) or Compostable"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  {productFormErrors.resinCode && (
                    <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {productFormErrors.resinCode}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="prod-units"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Used per Month *
                  </label>
                  <input
                    id="prod-units"
                    type="number"
                    min="1"
                    value={productForm.monthlyUnits}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        monthlyUnits: e.target.value,
                      }))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  {productFormErrors.monthlyUnits && (
                    <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {productFormErrors.monthlyUnits}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="prod-weight"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Weight Each (g) *
                  </label>
                  <input
                    id="prod-weight"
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
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  {productFormErrors.unitWeightGrams && (
                    <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {productFormErrors.unitWeightGrams}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="prod-cost"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Cost Each (₱) *
                  </label>
                  <input
                    id="prod-cost"
                    type="number"
                    step="0.25"
                    min="0"
                    value={productForm.unitCostUsd}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        unitCostUsd: e.target.value,
                      }))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  {productFormErrors.unitCostUsd && (
                    <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {productFormErrors.unitCostUsd}
                    </p>
                  )}
                </div>
              </div>

              <label
                htmlFor="prod-plastic"
                className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200"
              >
                <input
                  id="prod-plastic"
                  type="checkbox"
                  checked={productForm.isSingleUsePlastic}
                  onChange={(e) =>
                    setProductForm((prev) => ({
                      ...prev,
                      isSingleUsePlastic: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                <span>Made with throwaway plastic or foam</span>
              </label>

              <div>
                <label
                  htmlFor="prod-notes"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Check Notes
                </label>
                <textarea
                  id="prod-notes"
                  rows={2}
                  value={productForm.auditNotes}
                  onChange={(e) =>
                    setProductForm((prev) => ({ ...prev, auditNotes: e.target.value }))
                  }
                  placeholder="Optional notes from a quick check..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="min-h-[44px] rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  {editingItem ? 'Save Changes' : 'Save Item Check'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {role === 'vendor' && (
        <LocationProposalModal
          isOpen={proposalModalOpen}
          onClose={() => setProposalModalOpen(false)}
          onSubmit={onSubmitLocationProposal}
          defaultApplicantName={userName}
          defaultApplicantEmail={userEmail}
        />
      )}

      {/* Remove Shop Confirmation Modal */}
      {removeShopConfirmId &&
        (() => {
          const targetVendor = vendors.find((v) => v.id === removeShopConfirmId);
          const affectedItems = inventory.filter(
            (i) => i.vendorId === removeShopConfirmId
          ).length;
          return (
            <div
              className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="remove-shop-modal-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setRemoveShopConfirmId(null);
              }}
            >
              <div className="pb-safe w-full max-w-sm rounded-t-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl sm:p-6">
                <h2
                  id="remove-shop-modal-title"
                  className="text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Remove {targetVendor?.name || 'This Shop'}?
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  This will remove{' '}
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {targetVendor?.name || 'this shop'}
                  </span>{' '}
                  from active campus shops
                  {affectedItems > 0
                    ? ` along with its ${affectedItems} checked ${
                        affectedItems === 1 ? 'item' : 'items'
                      }`
                    : ''}
                  .
                </p>
                <div className="mt-5 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setRemoveShopConfirmId(null)}
                    className="min-h-[44px] rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveVendor(removeShopConfirmId);
                      setRemoveShopConfirmId(null);
                    }}
                    className="min-h-[44px] rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                  >
                    Remove Shop
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteConfirmId(null);
          }}
        >
          <div className="pb-safe w-full max-w-sm rounded-t-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl sm:p-6">
            <h2
              id="delete-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Remove This Item Check?
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              This will permanently remove the selected item from this shop&apos;s
              eligibility list and waste tracker.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="min-h-[44px] rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProduct(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="min-h-[44px] rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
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
