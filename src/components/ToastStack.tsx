import { ArrowRight, Bell, CheckCircle2, MessageSquareText, X } from 'lucide-react';
import type { AppNotification } from '../types';

interface ToastStackProps {
  toasts: AppNotification[];
  onDismiss: (id: string) => void;
  onOpen: (notification: AppNotification) => void;
}

export function ToastStack({ toasts, onDismiss, onOpen }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 w-[calc(100vw-2.5rem)] max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => {
        const isTicket = toast.kind === 'new-ticket';
        const isVerdict = toast.kind === 'status-change';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto miku-card rounded-2xl p-4 shadow-lg flex items-start gap-3 transition-all"
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isVerdict
                  ? 'bg-[#EAF9F8] dark:bg-[#163437] text-[#0E837B] dark:text-[#7DE0D8]'
                  : isTicket
                  ? 'bg-[#FCECF4] dark:bg-[#311C2A] text-[#C63D7D] dark:text-[#F29BC3]'
                  : 'bg-[#EAF9F8] dark:bg-[#163437] text-[#0E837B] dark:text-[#7DE0D8]'
              }`}
            >
              {isVerdict ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : isTicket ? (
                <Bell className="w-4 h-4" />
              ) : (
                <MessageSquareText className="w-4 h-4" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-display text-xs font-bold text-[#1D2F33] dark:text-[#EAF6F6] truncate">
                {toast.title}
              </p>
              <p className="text-xs text-[#4E696D] dark:text-[#A5C3C6] line-clamp-2 break-words">
                {toast.body}
              </p>
              <button
                type="button"
                onClick={() => onOpen(toast)}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#0E837B] dark:text-[#6EE0D8] hover:underline pt-0.5 cursor-pointer"
              >
                <span>Открыть тикет</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Закрыть уведомление"
              className="p-1 text-[#708B8F] hover:text-[#1D2F33] dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
