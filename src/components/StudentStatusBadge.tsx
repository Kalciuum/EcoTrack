import { Award, CheckCircle2, Clock, PauseCircle } from 'lucide-react';
import { StudentStatus } from '../types';

interface StudentStatusBadgeProps {
  status: StudentStatus;
}

export function StudentStatusBadge({ status }: StudentStatusBadgeProps) {
  if (status === 'Active') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 whitespace-nowrap shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
        <span>Active</span>
      </span>
    );
  }

  if (status === 'On Leave') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 whitespace-nowrap shrink-0">
        <Clock className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
        <span>On Leave</span>
      </span>
    );
  }

  if (status === 'Graduated') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800 whitespace-nowrap shrink-0">
        <Award className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
        <span>Graduated</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
      <PauseCircle className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
      <span>Inactive</span>
    </span>
  );
}
