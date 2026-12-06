import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { ComplianceStatus } from '../types';

export const STATUS_DISPLAY_LABELS: Record<ComplianceStatus, string> = {
  Compliant: 'Eligible · Plastic-Free',
  Transitioning: 'Switching Soon',
  'Non-Compliant': 'Not Eligible',
};

export function getStatusDisplayLabel(status: ComplianceStatus): string {
  return STATUS_DISPLAY_LABELS[status] ?? status;
}

interface StatusBadgeProps {
  status: ComplianceStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  if (status === 'Compliant') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300 whitespace-nowrap shrink-0">
        <CheckCircle2
          className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
          aria-hidden="true"
        />
        <span>Eligible</span>
      </span>
    );
  }

  if (status === 'Transitioning') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300 whitespace-nowrap shrink-0">
        <Clock
          className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400"
          aria-hidden="true"
        />
        <span>Switching Soon</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-900 dark:border-red-800/70 dark:bg-red-950/60 dark:text-red-300 whitespace-nowrap shrink-0">
      <AlertTriangle
        className="h-3.5 w-3.5 text-red-700 dark:text-red-400"
        aria-hidden="true"
      />
      <span>Not Eligible</span>
    </span>
  );
}
