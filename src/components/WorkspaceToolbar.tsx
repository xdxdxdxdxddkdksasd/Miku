import {
  Bell,
  BellRing,
  CheckCheck,
  Gamepad2,
  Moon,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AppNotification, ThemeMode } from '../types';

interface WorkspaceToolbarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  particlesEnabled: boolean;
  onToggleParticles: () => void;
  notifications: AppNotification[];
  unreadCount: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  browserPermission: NotificationPermission;
  onRequestBrowserPush: () => void;
  onOpenNotification: (n: AppNotification) => void;
  onMarkAllRead: () => void;
  onOpenSnake: () => void;
  isSignedIn: boolean;
}

export function WorkspaceToolbar({
  theme,
  onToggleTheme,
  particlesEnabled,
  onToggleParticles,
  notifications,
  unreadCount,
  soundEnabled,
  onToggleSound,
  browserPermission,
  onRequestBrowserPush,
  onOpenNotification,
  onMarkAllRead,
  onOpenSnake,
  isSignedIn,
}: WorkspaceToolbarProps) {
  const [inboxOpen, setInboxOpen] = useState(false);
  const popRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setInboxOpen(false);
      }
    };
    if (inboxOpen) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [inboxOpen]);

  return (
    <div className="relative z-30 border-b border-[#DCEEEB] dark:border-[#22383D] bg-[#F1FBFB]/90 dark:bg-[#111C20]/90 backdrop-blur-md">
      <div className="max-w-[1160px] mx-auto px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSnake}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#18282D] border border-[#DCEEEB] dark:border-[#284449] text-[#1D2F33] dark:text-[#DDF2F2] hover:border-[#5CD6CD] font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Gamepad2 className="w-3.5 h-3.5 text-[#0E837B] dark:text-[#6EE0D8]" />
            <span>Змейка пока ждёшь</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onToggleParticles}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              particlesEnabled
                ? 'bg-[#EAF9F8] dark:bg-[#163135] border-[#BEE7E3] dark:border-[#2C5459] text-[#0E6D66] dark:text-[#7DE0D8]'
                : 'bg-white dark:bg-[#18282D] border-[#DCEEEB] dark:border-[#284449] text-[#5E777B] dark:text-[#8EB0B3]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{particlesEnabled ? 'Партиклы вкл' : 'Партиклы выкл'}</span>
          </button>

          {/* Notifications Dropdown */}
          <div className="relative" ref={popRef}>
            <button
              type="button"
              onClick={() => setInboxOpen((o) => !o)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                unreadCount > 0
                  ? 'bg-[#FCECF4] dark:bg-[#311C2A] border-[#F0B8D4] dark:border-[#5E324B] text-[#B43571] dark:text-[#F29BC3]'
                  : 'bg-white dark:bg-[#18282D] border-[#DCEEEB] dark:border-[#284449] text-[#1D2F33] dark:text-[#DDF2F2] hover:border-[#5CD6CD]'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Уведомления</span>
              {unreadCount > 0 && (
                <span className="font-mono font-bold tabular-nums">({unreadCount})</span>
              )}
            </button>

            {inboxOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 miku-card rounded-2xl p-4 shadow-xl z-50 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5F2F1] dark:border-[#253D42]">
                  <span className="font-display text-xs font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                    События по тикетам
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onToggleSound}
                      aria-label={soundEnabled ? 'Выключить звук' : 'Включить звук'}
                      className="p-1.5 rounded-lg bg-[#F5FBFB] dark:bg-[#132227] border border-[#DCEEEB] dark:border-[#264146] text-[#4E696D] dark:text-[#A5C3C6] cursor-pointer"
                    >
                      {soundEnabled ? (
                        <Volume2 className="w-3.5 h-3.5 text-[#0E837B] dark:text-[#6EE0D8]" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0E837B] dark:text-[#6EE0D8] hover:underline cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Прочитано</span>
                      </button>
                    )}
                  </div>
                </div>

                {typeof window !== 'undefined' &&
                  'Notification' in window &&
                  browserPermission !== 'granted' && (
                    <button
                      type="button"
                      onClick={onRequestBrowserPush}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#EAF9F8] dark:bg-[#163135] border border-[#C3EAE6] dark:border-[#2B5257] text-[#0E6D66] dark:text-[#7DE0D8] text-xs font-semibold cursor-pointer"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>Включить пуш-уведомления в браузере</span>
                    </button>
                  )}

                {!isSignedIn ? (
                  <p className="text-xs text-[#5E777B] dark:text-[#96B4B7] py-4 text-center">
                    Войди через Google, чтобы получать живые уведомления о новых тикетах и сообщениях.
                  </p>
                ) : notifications.length === 0 ? (
                  <p className="text-xs text-[#5E777B] dark:text-[#96B4B7] py-4 text-center">
                    Новых событий пока нет. Как только прилетит тикет или сообщение в чат — оно сразу появится здесь.
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#E5F2F1] dark:divide-[#253D42]">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setInboxOpen(false);
                          onOpenNotification(n);
                        }}
                        className={`w-full text-left py-2.5 px-2 rounded-lg transition-colors cursor-pointer ${
                          n.read
                            ? 'opacity-75 hover:bg-[#F5FBFB] dark:hover:bg-[#18292E]'
                            : 'bg-[#F0FBFB] dark:bg-[#162C30] hover:bg-[#E4F7F6] dark:hover:bg-[#1B353A]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs text-[#1D2F33] dark:text-[#EAF6F6] truncate">
                            {n.title}
                          </span>
                          <span className="text-[10px] font-mono text-[#708B8F] shrink-0">
                            {new Date(n.createdAtMs).toLocaleTimeString('ru-RU', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-[#4E696D] dark:text-[#A5C3C6] truncate mt-0.5">
                          {n.body}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Theme Switcher */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#18282D] border border-[#DCEEEB] dark:border-[#284449] text-[#1D2F33] dark:text-[#EAF6F6] hover:border-[#5CD6CD] font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-[#7DE0D8]" />
                <span>Светлая тема</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-[#C63D7D]" />
                <span>Тёмная тема</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
