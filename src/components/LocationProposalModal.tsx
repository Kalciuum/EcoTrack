import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { LocationProposal } from '../types';

interface LocationProposalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (proposal: Omit<LocationProposal, 'id' | 'submittedAt' | 'status'>) => void;
  defaultApplicantName?: string;
  defaultApplicantEmail?: string;
}

const DEPARTMENTS = [
  'Student Life & Union',
  'Residential Dining',
  'Engineering & Sciences Quad',
  'Library & Academic Commons',
  'Athletics & Recreation',
];

export function LocationProposalModal({
  isOpen,
  onClose,
  onSubmit,
  defaultApplicantName = 'Hannah Park',
  defaultApplicantEmail = 'h.park@beanleafcampus.edu',
}: LocationProposalModalProps) {
  const [form, setForm] = useState({
    shopName: '',
    location: '',
    department: 'Student Life & Union',
    category: 'Coffee & Bakery',
    applicantName: defaultApplicantName,
    applicantEmail: defaultApplicantEmail,
    estimatedMonthlyItems: '4500',
    targetDate: '2027-01-15',
    plasticFreePlan: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (form.shopName.trim().length < 3) {
      nextErrors.shopName = 'Shop name must be at least 3 characters.';
    }
    if (form.location.trim().length < 3) {
      nextErrors.location = 'Building or campus spot is required.';
    }
    if (form.applicantName.trim().length < 2) {
      nextErrors.applicantName = 'Shop manager name is required.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.applicantEmail.trim())) {
      nextErrors.applicantEmail = 'Enter a valid email address.';
    }
    const monthly = Number(form.estimatedMonthlyItems);
    if (!Number.isFinite(monthly) || monthly <= 0) {
      nextErrors.estimatedMonthlyItems = 'Enter estimated monthly items greater than 0.';
    }
    if (!form.targetDate) {
      nextErrors.targetDate = 'Select a target opening or plastic-free date.';
    }
    if (form.plasticFreePlan.trim().length < 10) {
      nextErrors.plasticFreePlan =
        'Describe how your shop will avoid styrofoam, plastic straws, and plastic bags (min 10 characters).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSubmit({
      shopName: form.shopName.trim(),
      location: form.location.trim(),
      department: form.department,
      category: form.category.trim() || 'Food & Drink',
      applicantName: form.applicantName.trim(),
      applicantEmail: form.applicantEmail.trim(),
      estimatedMonthlyItems: Math.round(monthly),
      targetDate: form.targetDate,
      plasticFreePlan: form.plasticFreePlan.trim(),
    });

    setForm({
      shopName: '',
      location: '',
      department: 'Student Life & Union',
      category: 'Coffee & Bakery',
      applicantName: defaultApplicantName,
      applicantEmail: defaultApplicantEmail,
      estimatedMonthlyItems: '4500',
      targetDate: '2027-01-15',
      plasticFreePlan: '',
    });
    setErrors({});
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="proposal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pb-safe max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h2 id="proposal-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Apply for a New Campus Shop Location
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Sent to the Campus Manager for review before going live on campus.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:min-h-[36px] sm:min-w-[36px]"
            aria-label="Close application form"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prop-shop-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Shop Name *
              </label>
              <input
                id="prop-shop-name"
                type="text"
                value={form.shopName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, shopName: e.target.value }))
                }
                placeholder="e.g. South Quad Tea House"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              {errors.shopName && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">{errors.shopName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="prop-location"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Building / Campus Spot *
              </label>
              <input
                id="prop-location"
                type="text"
                value={form.location}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, location: e.target.value }))
                }
                placeholder="e.g. Arts Hall Courtyard"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              {errors.location && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">{errors.location}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prop-dept"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Campus Area
              </label>
              <select
                id="prop-dept"
                value={form.department}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, department: e.target.value }))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="prop-category"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Food or Drink Type
              </label>
              <input
                id="prop-category"
                type="text"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value }))
                }
                placeholder="e.g. Coffee & Bakery"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prop-applicant"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Shop Manager Name *
              </label>
              <input
                id="prop-applicant"
                type="text"
                value={form.applicantName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, applicantName: e.target.value }))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {errors.applicantName && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">{errors.applicantName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="prop-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Contact Email *
              </label>
              <input
                id="prop-email"
                type="email"
                value={form.applicantEmail}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, applicantEmail: e.target.value }))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {errors.applicantEmail && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">{errors.applicantEmail}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prop-volume"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Estimated Monthly Cups / Boxes *
              </label>
              <input
                id="prop-volume"
                type="number"
                min="1"
                value={form.estimatedMonthlyItems}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    estimatedMonthlyItems: e.target.value,
                  }))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {errors.estimatedMonthlyItems && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                  {errors.estimatedMonthlyItems}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="prop-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Target Plastic-Free Date *
              </label>
              <input
                id="prop-date"
                type="date"
                value={form.targetDate}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, targetDate: e.target.value }))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {errors.targetDate && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">{errors.targetDate}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="prop-plan"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Plastic-Free Supply Plan *
            </label>
            <textarea
              id="prop-plan"
              rows={3}
              value={form.plasticFreePlan}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, plasticFreePlan: e.target.value }))
              }
              placeholder="Explain what cups, takeout boxes, straws, and bags your shop will use instead of styrofoam or throwaway plastic..."
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {errors.plasticFreePlan && (
              <p className="mt-1 text-xs text-red-700 dark:text-red-400">{errors.plasticFreePlan}</p>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Submit Shop Proposal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
