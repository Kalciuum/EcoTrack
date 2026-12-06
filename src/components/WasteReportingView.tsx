import { ChangeEvent, FormEvent, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  Plus,
  X,
} from 'lucide-react';
import {
  ProductCategory,
  UserRole,
  WasteReport,
  WasteReportSeverity,
  WasteReportStatus,
} from '../types';

interface WasteReportingViewProps {
  role: UserRole;
  currentUserName?: string;
  reports: WasteReport[];
  onSubmitReport: (report: Omit<WasteReport, 'id' | 'reportedAt' | 'status'>) => void;
  onUpdateReportStatus: (reportId: string, status: WasteReportStatus) => void;
}

const CATEGORIES: ProductCategory[] = [
  'Beverage Cups',
  'Food Containers',
  'Cutlery & Straws',
  'Bags & Wrap',
  'Condiments & Lids',
];

export function WasteReportingView({
  role,
  currentUserName,
  reports,
  onSubmitReport,
  onUpdateReportStatus,
}: WasteReportingViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | WasteReportStatus>('all');
  const [formOpen, setFormOpen] = useState(false);

  const defaultName =
    currentUserName || (role === 'student' ? 'Campus Student' : 'Campus Staff');

  const [form, setForm] = useState({
    title: '',
    location: '',
    department: 'Student Life & Union',
    category: 'Food Containers' as ProductCategory,
    severity: 'Medium' as WasteReportSeverity,
    description: '',
    reportedBy: defaultName,
    reporterRole: role === 'student' ? 'Student' : 'Campus Staff',
    photoDataUrl: '' as string,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        photo: 'Choose an image file under 5 MB.',
      }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, photoDataUrl: reader.result as string }));
      setErrors((prev) => {
        const next = { ...prev };
        delete next.photo;
        return next;
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (form.title.trim().length < 5) {
      nextErrors.title = 'Enter a short headline (at least 5 characters).';
    }
    if (form.location.trim().length < 3) {
      nextErrors.location = 'Tell us the building or area on campus.';
    }
    if (form.description.trim().length < 10) {
      nextErrors.description = 'Add a brief description (at least 10 characters).';
    }
    if (form.reportedBy.trim().length < 2) {
      nextErrors.reportedBy = 'Enter your name.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSubmitReport({
      title: form.title.trim(),
      location: form.location.trim(),
      department: form.department,
      category: form.category,
      severity: form.severity,
      description: form.description.trim(),
      reportedBy: form.reportedBy.trim(),
      reporterRole: form.reporterRole,
      photoDataUrl: form.photoDataUrl || undefined,
    });

    setForm({
      title: '',
      location: '',
      department: 'Student Life & Union',
      category: 'Food Containers',
      severity: 'Medium',
      description: '',
      reportedBy: defaultName,
      reporterRole: role === 'student' ? 'Student' : 'Campus Staff',
      photoDataUrl: '',
    });
    setErrors({});
    setFormOpen(false);
  };

  const filteredReports = reports.filter((r) =>
    statusFilter === 'all' ? true : r.status === statusFilter
  );

  const openCount = reports.filter((r) => r.status === 'Open').length;
  const reviewCount = reports.filter((r) => r.status === 'Under Review').length;
  const resolvedCount = reports.filter((r) => r.status === 'Resolved').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Report Campus Plastic Waste
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Spot styrofoam bowls, plastic bags, or overflowing trash bins? Let the
            campus Green Team know so it gets fixed quickly.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFormOpen((o) => !o)}
          aria-expanded={formOpen}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap sm:w-auto shrink-0"
        >
          {formOpen ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{formOpen ? 'Close Form' : 'Report Plastic Waste'}</span>
        </button>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-4">
          <span className="block truncate text-xs font-medium text-slate-600 dark:text-slate-400">
            Open
          </span>
          <p className="mt-1 font-mono text-xl font-semibold text-red-700 dark:text-red-400 tabular-nums sm:text-2xl">
            {openCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-4">
          <span className="block truncate text-xs font-medium text-slate-600 dark:text-slate-400">
            In Review
          </span>
          <p className="mt-1 font-mono text-xl font-semibold text-amber-800 dark:text-amber-400 tabular-nums sm:text-2xl">
            {reviewCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-4">
          <span className="block truncate text-xs font-medium text-slate-600 dark:text-slate-400">
            Resolved
          </span>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-800 dark:text-emerald-400 tabular-nums sm:text-2xl">
            {resolvedCount}
          </p>
        </div>
      </div>

      {/* New Report Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-emerald-200 bg-white p-5 dark:border-emerald-900 dark:bg-slate-900 sm:p-6 space-y-4"
          noValidate
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Tell Us What You Spotted
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="waste-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Short Headline *
              </label>
              <input
                id="waste-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Styrofoam cups in Science Quad Cafe"
                aria-invalid={Boolean(errors.title)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {errors.title && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">{errors.title}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="waste-location"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Where on Campus? *
              </label>
              <input
                id="waste-location"
                type="text"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="e.g. Engineering Building, Floor 2"
                aria-invalid={Boolean(errors.location)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {errors.location && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">{errors.location}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="waste-dept"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Campus Area
              </label>
              <select
                id="waste-dept"
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="Student Life & Union">Student Life & Union</option>
                <option value="Residential Dining">Residential Dining</option>
                <option value="Engineering & Sciences Quad">
                  Engineering & Sciences Quad
                </option>
                <option value="Library & Academic Commons">
                  Library & Academic Commons
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="waste-category"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Item Type
              </label>
              <select
                id="waste-category"
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value as ProductCategory }))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="waste-severity"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                How Urgent?
              </label>
              <select
                id="waste-severity"
                value={form.severity}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    severity: e.target.value as WasteReportSeverity,
                  }))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="waste-description"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              What did you see? *
            </label>
            <textarea
              id="waste-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe the plastic waste, styrofoam, or overflowing bin..."
              aria-invalid={Boolean(errors.description)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-700 dark:text-red-400">{errors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="waste-reporter"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Your Name *
              </label>
              <input
                id="waste-reporter"
                type="text"
                value={form.reportedBy}
                onChange={(e) => setForm((p) => ({ ...p, reportedBy: e.target.value }))}
                aria-invalid={Boolean(errors.reportedBy)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {errors.reportedBy && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">{errors.reportedBy}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="waste-role"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Your Role
              </label>
              <select
                id="waste-role"
                value={form.reporterRole}
                onChange={(e) =>
                  setForm((p) => ({ ...p, reporterRole: e.target.value }))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="Student">Student</option>
                <option value="Faculty Staff">Faculty / Instructor</option>
                <option value="Facilities Crew">Campus Staff</option>
                <option value="Green Team Lead">Green Team</option>
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Optional Photo
              </span>
              <label
                htmlFor="waste-photo-input"
                className="mt-1 flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Camera className="h-4 w-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
                <span>
                  {form.photoDataUrl ? 'Photo added' : 'Add photo'}
                </span>
                <input
                  id="waste-photo-input"
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
              {errors.photo && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">{errors.photo}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Send Report
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar & Reports List */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 dark:border-slate-800 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Campus Reports ({filteredReports.length})
          </h2>
          <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 self-start dark:bg-slate-800 sm:self-auto" role="group" aria-label="Filter reports by status">
            {(['all', 'Open', 'Under Review', 'Resolved'] as const).map((st) => (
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
                {st === 'all' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>

        {filteredReports.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {reports.length === 0
                ? 'No plastic waste reports submitted yet.'
                : 'No reports match this status filter.'}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {reports.length === 0
                ? 'Students and staff can submit a report whenever they spot single-use plastic or overflowing bins.'
                : 'Try picking another status tab above.'}
            </p>
            {reports.length === 0 && (
              <button
                type="button"
                onClick={() => setFormOpen(true)}
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Submit First Waste Report</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredReports.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5 sm:px-6"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
                        rep.severity === 'High'
                          ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300'
                          : rep.severity === 'Medium'
                            ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'border-slate-200 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <Flag className="h-3 w-3" aria-hidden="true" />
                      <span>{rep.severity}</span>
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {rep.title}
                    </h3>
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-300">{rep.description}</p>

                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      {rep.location}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{rep.department}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Reported by {rep.reportedBy} ({rep.reporterRole})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{rep.reportedAt}</span>
                  </div>

                  {rep.photoDataUrl && (
                    <div className="pt-2">
                      <img
                        src={rep.photoDataUrl}
                        alt={rep.title}
                        className="h-24 w-36 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                      rep.status === 'Resolved'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : rep.status === 'Under Review'
                          ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300'
                    }`}
                  >
                    {rep.status === 'Resolved' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : rep.status === 'Under Review' ? (
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{rep.status}</span>
                  </span>

                  {role !== 'student' && (
                    <select
                      aria-label={`Update status for ${rep.title}`}
                      value={rep.status}
                      onChange={(e) =>
                        onUpdateReportStatus(rep.id, e.target.value as WasteReportStatus)
                      }
                      className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:min-h-[40px]"
                    >
                      <option value="Open">Open</option>
                      <option value="Under Review">Under Review</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
