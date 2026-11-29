import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { ComplianceStatus } from '../types';

interface StatusBadgeProps {
  status: ComplianceStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  if (status === 'Compliant') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 whitespace-nowrap shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
        <span>Compliant</span>
      </span>
    );
  }

  if (status === 'Transitioning') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 whitespace-nowrap shrink-0">
        <Clock className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
        <span>Transitioning</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 whitespace-nowrap shrink-0">
      <AlertTriangle className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
      <span>Non-Compliant</span>
    </span>
  );
}
