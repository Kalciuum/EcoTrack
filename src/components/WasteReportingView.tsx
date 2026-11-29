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
  reports,
  onSubmitReport,
  onUpdateReportStatus,
}: WasteReportingViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | WasteReportStatus>('all');
  const [formOpen, setFormOpen] = useState(false);

  const [form, setForm] = useState({
    title: '',
    location: '',
    department: 'Student Life & Union',
    category: 'Food Containers' as ProductCategory,
    severity: 'Medium' as WasteReportSeverity,
    description: '',
    reportedBy: role === 'student' ? 'Campus Student' : 'Campus Staff',
    reporterRole: role === 'student' ? 'Student' : 'Staff / Officer',
    photoDataUrl: '' as string,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        photo: 'Select a valid image under 5 MB.',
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
      nextErrors.title = 'Enter a descriptive title (min 5 characters).';
    }
    if (form.location.trim().length < 3) {
      nextErrors.location = 'Specify the campus building or area.';
    }
    if (form.description.trim().length < 10) {
      nextErrors.description = 'Describe the plastic waste issue (min 10 characters).';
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
      reportedBy: role === 'student' ? 'Campus Student' : 'Campus Staff',
      reporterRole: role === 'student' ? 'Student' : 'Staff / Officer',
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
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Campus Plastic Waste Reporting
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Students and staff can flag excessive single-use plastic use or overflowing
            bins around campus for rapid remediation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFormOpen((o) => !o)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
        >
          {formOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          <span>{formOpen ? 'Close Form' : 'Submit Waste Report'}</span>
        </button>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
          <span className="block truncate text-[11px] font-medium text-slate-500 sm:text-xs">
            Open
          </span>
          <p className="mt-1 font-mono text-xl font-semibold text-red-700 tabular-nums sm:text-2xl">
            {openCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
          <span className="block truncate text-[11px] font-medium text-slate-500 sm:text-xs">
            In Review
          </span>
          <p className="mt-1 font-mono text-xl font-semibold text-amber-700 tabular-nums sm:text-2xl">
            {reviewCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
          <span className="block truncate text-[11px] font-medium text-slate-500 sm:text-xs">
            Resolved
          </span>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums sm:text-2xl">
            {resolvedCount}
          </p>
        </div>
      </div>

      {/* New Report Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-emerald-200 bg-white p-5 sm:p-6 space-y-4"
          noValidate
        >
          <h2 className="text-base font-semibold text-slate-900">
            Report Excessive Plastic Use on Campus
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Incident Summary *
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Plastic cutlery stocked in Science Quad Cafe"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
              {errors.title && (
                <p className="mt-1 text-xs text-red-600">{errors.title}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Exact Campus Location *
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="e.g. Engineering Atrium, Floor 2"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
              {errors.location && (
                <p className="mt-1 text-xs text-red-600">{errors.location}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Campus Zone / Department
              </label>
              <select
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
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
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Plastic Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value as ProductCategory }))
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Severity
              </label>
              <select
                value={form.severity}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    severity: e.target.value as WasteReportSeverity,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Observation Details *
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe the type and volume of single-use plastic observed..."
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600">{errors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Your Name *
              </label>
              <input
                type="text"
                value={form.reportedBy}
                onChange={(e) => setForm((p) => ({ ...p, reportedBy: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
              {errors.reportedBy && (
                <p className="mt-1 text-xs text-red-600">{errors.reportedBy}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Campus Role
              </label>
              <select
                value={form.reporterRole}
                onChange={(e) =>
                  setForm((p) => ({ ...p, reporterRole: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              >
                <option value="Student">Student</option>
                <option value="Faculty Staff">Faculty Staff</option>
                <option value="Facilities Crew">Facilities Crew</option>
                <option value="Sustainability Officer">Sustainability Officer</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Optional Photo Evidence
              </label>
              <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
                <Camera className="h-4 w-4 text-slate-500" />
                <span>
                  {form.photoDataUrl ? 'Photo attached' : 'Attach photo'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
              {errors.photo && (
                <p className="mt-1 text-xs text-red-600">{errors.photo}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Submit Report
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar & Reports List */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6">
          <h2 className="text-base font-semibold text-slate-900">
            Submitted Campus Reports ({filteredReports.length})
          </h2>
          <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
            {(['all', 'Open', 'Under Review', 'Resolved'] as const).map((st) => (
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
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100">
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
                        ? 'border-red-200 bg-red-50 text-red-800'
                        : rep.severity === 'Medium'
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-slate-200 bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Flag className="h-3 w-3" aria-hidden="true" />
                    <span>{rep.severity}</span>
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {rep.title}
                  </h3>
                </div>

                <p className="text-sm text-slate-600">{rep.description}</p>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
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
                      className="h-24 w-36 rounded-lg border border-slate-200 object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    rep.status === 'Resolved'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : rep.status === 'Under Review'
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {rep.status === 'Resolved' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : rep.status === 'Under Review' ? (
                    <Clock className="h-3.5 w-3.5" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5" />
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
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none"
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
      </div>
    </div>
  );
}
