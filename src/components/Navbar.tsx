import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AppView } from '../types';

interface NavbarProps {
  currentView: AppView;
  unreadCount: number;
  isOfficer: boolean;
  onNavigate: (view: AppView, anchorId?: string) => void;
  onApplyClick: () => void;
}

export function Navbar({
  currentView,
  unreadCount,
  isOfficer,
  onNavigate,
  onApplyClick,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView, anchorId?: string) => {
    setMobileOpen(false);
    onNavigate(view, anchorId);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/88 dark:bg-[#0F191D]/90 backdrop-blur-xl border-b border-[#DCEEEB] dark:border-[#22383D]">
      <div className="max-w-[1160px] mx-auto px-6 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('landing')}
          className="font-display text-lg font-bold tracking-[0.04em] uppercase text-[#1D2F33] dark:text-[#EAF6F6] hover:text-[#118C84] dark:hover:text-[#7DE0D8] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#47CFC5]"
        >
          МИКУЕВО
        </button>

        {/* Zone 2: Navigation tabs — 1: О клане, 2: Правила, 3: Роли, 4: Фан-факты, 5: Мои тикеты, (admin-only: Панель клана) */}
        <nav className="hidden md:flex items-center gap-5 text-sm font-semibold text-[#5E777B] dark:text-[#96B4B7]">
          <button
            type="button"
            onClick={() => handleNav('landing', 'about')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'landing'
                ? 'border-[#47CFC5] text-[#1D2F33] dark:text-[#EAF6F6]'
                : 'border-transparent hover:border-[#5CD6CD] hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
            }`}
          >
            О клане
          </button>
          <button
            type="button"
            onClick={() => handleNav('rules')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'rules'
                ? 'border-[#47CFC5] text-[#1D2F33] dark:text-[#EAF6F6]'
                : 'border-transparent hover:border-[#5CD6CD] hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
            }`}
          >
            Правила
          </button>
          <button
            type="button"
            onClick={() => handleNav('roles')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'roles'
                ? 'border-[#47CFC5] text-[#1D2F33] dark:text-[#EAF6F6]'
                : 'border-transparent hover:border-[#5CD6CD] hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
            }`}
          >
            Роли
          </button>
          <button
            type="button"
            onClick={() => handleNav('facts')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'facts'
                ? 'border-[#DF6DA3] text-[#1D2F33] dark:text-[#EAF6F6]'
                : 'border-transparent hover:border-[#DF6DA3] hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
            }`}
          >
            Фан-факты
          </button>
          <button
            type="button"
            onClick={() => handleNav('my-tickets')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              currentView === 'my-tickets'
                ? 'border-[#47CFC5] text-[#1D2F33] dark:text-[#EAF6F6]'
                : 'border-transparent hover:border-[#5CD6CD] hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
            }`}
          >
            Мои тикеты{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </button>
          {isOfficer && (
            <button
              type="button"
              onClick={() => handleNav('officer-desk')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                currentView === 'officer-desk'
                  ? 'border-[#DF6DA3] text-[#1D2F33] dark:text-[#EAF6F6]'
                  : 'border-transparent hover:border-[#DF6DA3] hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
              }`}
            >
              Панель клана{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
          )}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onApplyClick();
            }}
            className="bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold px-4 py-2 rounded-xl shadow-[0_8px_20px_-8px_rgba(57,197,187,0.65)] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#47CFC5]"
          >
            Подать заявку
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Закрыть меню' : 'Открыть меню'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#1D2F33] dark:text-[#EAF6F6] hover:text-[#118C84] border border-[#DCEEEB] dark:border-[#243D42] rounded-xl cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#DCEEEB] dark:border-[#22383D] bg-white dark:bg-[#0F191D] px-6 py-4 flex flex-col gap-3 text-sm font-semibold text-[#5E777B] dark:text-[#96B4B7]">
          <button
            type="button"
            onClick={() => handleNav('landing', 'about')}
            className={`text-left py-2 cursor-pointer ${
              currentView === 'landing'
                ? 'text-[#0E837B] dark:text-[#6EE0D8]'
                : 'hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
            }`}
          >
            О клане
          </button>
          <button
            type="button"
            onClick={() => handleNav('rules')}
            className={`text-left py-2 cursor-pointer ${
              currentView === 'rules'
                ? 'text-[#0E837B] dark:text-[#6EE0D8]'
                : 'hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
            }`}
          >
            Правила
          </button>
          <button
            type="button"
            onClick={() => handleNav('roles')}
            className={`text-left py-2 cursor-pointer ${
              currentView === 'roles'
                ? 'text-[#0E837B] dark:text-[#6EE0D8]'
                : 'hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
            }`}
          >
            Роли
          </button>
          <button
            type="button"
            onClick={() => handleNav('facts')}
            className={`text-left py-2 cursor-pointer ${
              currentView === 'facts'
                ? 'text-[#C63D7D] dark:text-[#F29BC3]'
                : 'hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
            }`}
          >
            Фан-факты
          </button>
          <button
            type="button"
            onClick={() => handleNav('my-tickets')}
            className={`text-left py-2 cursor-pointer tabular-nums ${
              currentView === 'my-tickets'
                ? 'text-[#0E837B] dark:text-[#6EE0D8]'
                : 'hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
            }`}
          >
            Мои тикеты{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </button>
          {isOfficer && (
            <button
              type="button"
              onClick={() => handleNav('officer-desk')}
              className={`text-left py-2 cursor-pointer tabular-nums ${
                currentView === 'officer-desk'
                  ? 'text-[#C63D7D] dark:text-[#F29BC3]'
                  : 'hover:text-[#1D2F33] dark:hover:text-[#EAF6F6]'
              }`}
            >
              Панель клана{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
          )}
        </div>
      )}
    </header>
  );
}
