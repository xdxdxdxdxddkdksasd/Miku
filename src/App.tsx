import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AmbientParticles } from './components/AmbientParticles';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FunFactsView } from './components/FunFactsView';
import { LandingSection } from './components/LandingSection';
import { MyTicketsView } from './components/MyTicketsView';
import { Navbar } from './components/Navbar';
import { OfficerDeskView, type OfficerDeskTab } from './components/OfficerDeskView';
import { RolesView } from './components/RolesView';
import { RulesView } from './components/RulesView';
import { ToastStack } from './components/ToastStack';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { auth, googleProvider } from './firebase';
import { useRealtimeNotifications } from './hooks/useRealtimeNotifications';
import type { ActiveSquad, AppNotification, AppView, ThemeMode } from './types';

function AppShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [currentView, setCurrentView] = useState<AppView>('landing');
  const [selectedSquad, setSelectedSquad] = useState<ActiveSquad>('collector');
  const [createdTicketId, setCreatedTicketId] = useState<string | null>(null);
  const [officerSelectedTicketId, setOfficerSelectedTicketId] = useState<string | null>(null);
  const [officerInitialTab, setOfficerInitialTab] = useState<OfficerDeskTab>('tickets');
  const [authError, setAuthError] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('mikuevo-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [particlesEnabled, setParticlesEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mikuevo-particles') !== 'off';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('mikuevo-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('mikuevo-particles', particlesEnabled ? 'on' : 'off');
    } catch {
      // ignore
    }
  }, [particlesEnabled]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const {
    isOfficer,
    officerReady,
    notifications,
    toasts,
    unreadCount,
    unreadTicketIds,
    soundEnabled,
    setSoundEnabled,
    browserPermission,
    requestBrowserNotifications,
    dismissToast,
    markTicketRead,
    markAllRead,
  } = useRealtimeNotifications(user, authReady);

  // Keep admin panel strictly hidden & inaccessible to non-admins
  useEffect(() => {
    if (authReady && officerReady && !isOfficer && currentView === 'officer-desk') {
      setCurrentView('landing');
    }
  }, [authReady, officerReady, isOfficer, currentView]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const msg = err instanceof Error ? err.message : '';

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }

      if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'твой домен';
        setAuthError(
          `Домен «${host}» ещё не разрешён в Firebase. Открой Firebase Console → Authentication → Settings → Authorized domains и добавь «${host}».`
        );
        return;
      }

      if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          setAuthError('Браузер заблокировал всплывающее окно Google. Разреши pop-up окна для этого сайта и попробуй снова.');
          return;
        }
      }

      if (code === 'auth/operation-not-supported-in-this-environment') {
        setAuthError('В этом браузере или встроенном окне вход через Google заблокирован. Открой сайт в обычном браузере (Chrome / Safari).');
        return;
      }

      setAuthError(
        `Не удалось открыть вход Google${code ? ` (${code})` : ''}. Разреши всплывающие окна или проверь домен в Firebase Console.`
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const scrollToElement = (id: string) => {
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  const handleNavigate = (view: AppView, anchorId?: string) => {
    if (view === 'officer-desk') {
      if (!isOfficer) return;
      setOfficerInitialTab('tickets');
    }
    setCurrentView(view);
    if (view === 'landing' && anchorId) {
      scrollToElement(anchorId);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleApplyClick = () => {
    setCurrentView('landing');
    scrollToElement('apply');
  };

  const handlePickRoleAndApply = (squad: ActiveSquad) => {
    setSelectedSquad(squad);
    setCurrentView('landing');
    scrollToElement('apply');
  };

  const handleOpenSnake = () => {
    if (currentView === 'my-tickets') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setCurrentView('landing');
    scrollToElement('snake');
  };

  const handleTicketCreated = (ticketId: string) => {
    setCreatedTicketId(ticketId);
    setCurrentView('my-tickets');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenNotification = (n: AppNotification) => {
    dismissToast(n.id);
    markTicketRead(n.ticketId);
    if (n.targetView === 'officer-desk' && isOfficer) {
      setOfficerInitialTab('tickets');
      setOfficerSelectedTicketId(n.ticketId);
      setCurrentView('officer-desk');
    } else {
      setCreatedTicketId(n.ticketId);
      setCurrentView('my-tickets');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col miku-soft-aura text-[#1D2F33] dark:text-[#EAF6F6] relative">
      <AmbientParticles enabled={particlesEnabled} theme={theme} />

      <Navbar
        currentView={currentView}
        unreadCount={unreadCount}
        isOfficer={isOfficer}
        onNavigate={handleNavigate}
        onApplyClick={handleApplyClick}
      />

      <WorkspaceToolbar
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        particlesEnabled={particlesEnabled}
        onToggleParticles={() => setParticlesEnabled((p) => !p)}
        notifications={notifications}
        unreadCount={unreadCount}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        browserPermission={browserPermission}
        onRequestBrowserPush={requestBrowserNotifications}
        onOpenNotification={handleOpenNotification}
        onMarkAllRead={markAllRead}
        onOpenSnake={handleOpenSnake}
        isSignedIn={Boolean(user)}
      />

      {authError && (
        <div
          role="alert"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,600px)] rounded-2xl bg-[#FDF3F8] dark:bg-[#311C2A] border border-[#EFAFD0] dark:border-[#6C3755] shadow-[0_18px_40px_-14px_rgba(198,61,125,0.4)] px-4 py-3.5 flex items-start justify-between gap-3 text-xs sm:text-sm font-semibold text-[#A12C63] dark:text-[#F6B4D3]"
        >
          <p className="leading-relaxed">{authError}</p>
          <button
            type="button"
            onClick={() => setAuthError(null)}
            aria-label="Закрыть сообщение об ошибке"
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="flex-1 relative z-10">
        {currentView === 'landing' && (
          <LandingSection
            user={user}
            authReady={authReady}
            theme={theme}
            selectedSquad={selectedSquad}
            onSelectSquad={setSelectedSquad}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onTicketCreated={handleTicketCreated}
            onScrollToApply={() => scrollToElement('apply')}
            onOpenRoles={() => handleNavigate('roles')}
            onOpenMyTickets={() => handleNavigate('my-tickets')}
          />
        )}

        {currentView === 'rules' && (
          <RulesView onApplyClick={handleApplyClick} />
        )}

        {currentView === 'roles' && (
          <RolesView
            selectedSquad={selectedSquad}
            onPickRoleAndApply={handlePickRoleAndApply}
          />
        )}

        {currentView === 'facts' && (
          <FunFactsView
            user={user}
            isOfficer={isOfficer}
            onApplyClick={handleApplyClick}
          />
        )}

        {currentView === 'my-tickets' && (
          <MyTicketsView
            user={user}
            authReady={authReady}
            theme={theme}
            initialSelectedId={createdTicketId}
            unreadTicketIds={unreadTicketIds}
            browserPermission={browserPermission}
            onRequestBrowserPush={requestBrowserNotifications}
            onMarkTicketRead={markTicketRead}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onGoToApply={handleApplyClick}
          />
        )}

        {currentView === 'officer-desk' && isOfficer && (
          <OfficerDeskView
            user={user}
            authReady={authReady}
            initialTab={officerInitialTab}
            initialSelectedId={officerSelectedTicketId}
            unreadTicketIds={unreadTicketIds}
            browserPermission={browserPermission}
            onRequestBrowserPush={requestBrowserNotifications}
            onMarkTicketRead={markTicketRead}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      <footer className="relative z-20 border-t border-[#DCEEEB] dark:border-[#22383D] bg-white/90 dark:bg-[#101B1E]/95 backdrop-blur-sm">
        <div className="max-w-[1160px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5E777B] dark:text-[#96B4B7]">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <span className="font-display text-sm font-bold tracking-wider uppercase text-[#1D2F33] dark:text-[#EAF6F6]">
                МИКУЕВО
              </span>
              <span aria-hidden="true">·</span>
              <span>Minecraft клан · Заявки и тикеты</span>
            </div>
            <p className="text-[11px] text-[#839A9D] dark:text-[#6E8E91]">
              Неофициальное сообщество Minecraft. Не связано с Mojang AB и Microsoft.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 font-semibold">
            <button
              type="button"
              onClick={() => handleNavigate('landing', 'about')}
              className="hover:text-[#0E837B] dark:hover:text-[#6EE0D8] transition-colors cursor-pointer"
            >
              О клане
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('rules')}
              className="hover:text-[#0E837B] dark:hover:text-[#6EE0D8] transition-colors cursor-pointer"
            >
              Правила
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('roles')}
              className="hover:text-[#0E837B] dark:hover:text-[#6EE0D8] transition-colors cursor-pointer"
            >
              Роли
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('facts')}
              className="hover:text-[#C63D7D] dark:hover:text-[#F29BC3] transition-colors cursor-pointer"
            >
              Фан-факты
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('my-tickets')}
              className="hover:text-[#0E837B] dark:hover:text-[#6EE0D8] transition-colors cursor-pointer"
            >
              Мои тикеты
            </button>
            {isOfficer && (
              <button
                type="button"
                onClick={() => handleNavigate('officer-desk')}
                className="hover:text-[#C63D7D] dark:hover:text-[#F29BC3] transition-colors cursor-pointer"
              >
                Панель клана
              </button>
            )}
          </div>
        </div>
      </footer>

      <ToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        onOpen={handleOpenNotification}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
