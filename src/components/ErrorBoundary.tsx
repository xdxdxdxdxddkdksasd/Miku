import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message;
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed && parsed.error) {
        readable = `Ошибка доступа к базе (${parsed.operationType ?? 'операция'}): ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6FBFB] dark:bg-[#0E171A] text-[#1D2F33] dark:text-[#EAF6F6] flex items-center justify-center px-6 py-12">
          <div className="max-w-lg w-full miku-card rounded-2xl p-8">
            <div className="flex items-center gap-3 text-[#C63D7D] dark:text-[#F29BC3] mb-4">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="font-display text-xl font-bold tracking-tight">Сбой соединения с базой</h2>
            </div>
            <p className="text-sm text-[#587478] dark:text-[#9AB8BB] leading-relaxed mb-6 break-words">
              {this.state.message || 'Не удалось обработать запрос. Проверь авторизацию и попробуй снова.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-sm font-bold px-5 py-2.5 rounded-xl shadow-[0_8px_20px_-8px_rgba(57,197,187,0.6)] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Обновить страницу</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
