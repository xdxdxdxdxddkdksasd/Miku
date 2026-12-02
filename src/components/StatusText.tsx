import { CheckCircle2, Clock, Eye, XCircle } from 'lucide-react';
import { STATUS_LABELS, type TicketStatus } from '../types';

export function StatusText({ status }: { status: TicketStatus }) {
  if (status === 'accepted') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E837B] dark:text-[#6EE0D8] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{STATUS_LABELS[status]}</span>
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C63D7D] dark:text-[#F29BC3] whitespace-nowrap shrink-0">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{STATUS_LABELS[status]}</span>
      </span>
    );
  }
  if (status === 'in_review') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#237A97] dark:text-[#7CC8E0] whitespace-nowrap shrink-0">
        <Eye className="w-3.5 h-3.5 shrink-0" />
        <span>{STATUS_LABELS[status]}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#607A7E] dark:text-[#98B4B7] whitespace-nowrap shrink-0">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
}

export function formatTimestamp(ts: { toDate: () => Date } | null | undefined): string {
  if (!ts) return 'только что';
  try {
    const d = ts.toDate();
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '—';
  }
}
