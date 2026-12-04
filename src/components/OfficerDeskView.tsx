import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  DatabaseZap,
  Eye,
  LogOut,
  Music2,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  ASSIGNED_CLAN_PRESETS,
  SQUAD_LABELS,
  STATUS_LABELS,
  type AdminOfficer,
  type FunFact,
  type TargetSquad,
  type Ticket,
  type TicketStatus,
} from '../types';
import { STARTER_FUN_FACTS } from '../utils/starterData';
import { deleteTicketWithMessages } from '../utils/ticketActions';
import { FIELD_LIMITS, sanitizeString } from '../utils/validation';
import { GoogleSignInButton } from './GoogleSignInButton';
import { MinecraftSkinAvatar } from './MinecraftSkinAvatar';
import { formatTimestamp, StatusText } from './StatusText';
import { TicketThread } from './TicketThread';

export type OfficerDeskTab = 'tickets' | 'facts' | 'officers';

interface OfficerDeskViewProps {
  user: User | null;
  authReady: boolean;
  initialTab?: OfficerDeskTab;
  initialSelectedId?: string | null;
  unreadTicketIds: Record<string, number>;
  browserPermission: NotificationPermission;
  onRequestBrowserPush: () => void;
  onMarkTicketRead: (ticketId: string) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

type StatusFilter = 'all' | TicketStatus;

export function OfficerDeskView({
  user,
  authReady,
  initialTab = 'tickets',
  initialSelectedId = null,
  unreadTicketIds,
  browserPermission,
  onRequestBrowserPush,
  onMarkTicketRead,
  onSignIn,
  onSignOut,
}: OfficerDeskViewProps) {
  const [adminDoc, setAdminDoc] = useState<AdminOfficer | null>(null);
  const [checkingRole, setCheckingRole] = useState(true);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);

  const [deskTab, setDeskTab] = useState<OfficerDeskTab>(initialTab);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);

  const [officerCustomNick, setOfficerCustomNick] = useState<string>(() => {
    try {
      return localStorage.getItem('mikuevo-officer-nick') || '';
    } catch {
      return '';
    }
  });

  const [assignedClan, setAssignedClan] = useState<string>(ASSIGNED_CLAN_PRESETS[0]);
  const [decisionNote, setDecisionNote] = useState('');
  const [savingDecision, setSavingDecision] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionFeedback, setDecisionFeedback] = useState<string | null>(null);
  const [confirmDeleteTicketId, setConfirmDeleteTicketId] = useState<string | null>(null);
  const [deletingTicket, setDeletingTicket] = useState(false);

  const [officers, setOfficers] = useState<AdminOfficer[]>([]);
  const [newOfficerUid, setNewOfficerUid] = useState('');
  const [newOfficerCallsign, setNewOfficerCallsign] = useState('');
  const [newOfficerRole, setNewOfficerRole] = useState('Админ клана');
  const [addingOfficer, setAddingOfficer] = useState(false);
  const [officerFormError, setOfficerFormError] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  // Miku Fun Facts CRUD + Seeding
  const [funFacts, setFunFacts] = useState<FunFact[]>([]);
  const [factCategory, setFactCategory] = useState('Вокалоид');
  const [factText, setFactText] = useState('');
  const [savingFact, setSavingFact] = useState(false);
  const [seedingFacts, setSeedingFacts] = useState(false);
  const [factFormError, setFactFormError] = useState<string | null>(null);
  const [factFeedback, setFactFeedback] = useState<string | null>(null);

  useEffect(() => {
    setDeskTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
      setDeskTab('tickets');
      onMarkTicketRead(initialSelectedId);
    }
  }, [initialSelectedId, onMarkTicketRead]);

  useEffect(() => {
    try {
      localStorage.setItem('mikuevo-officer-nick', officerCustomNick);
    } catch {
      // ignore
    }
  }, [officerCustomNick]);

  const isBootstrappedAdmin = Boolean(
    user && user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL
  );
  const isOfficer = isBootstrappedAdmin || adminDoc !== null;

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setAdminDoc(null);
      setCheckingRole(false);
      return;
    }

    setCheckingRole(true);
    const adminPath = `admins/${user.uid}`;
    const unsub = onSnapshot(
      doc(db, 'admins', user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setAdminDoc({
            uid: snap.id,
            callsign: String(data.callsign ?? ''),
            roleTitle: String(data.roleTitle ?? ''),
            addedByUid: String(data.addedByUid ?? ''),
            createdAt: data.createdAt ?? null,
          });
        } else {
          setAdminDoc(null);
        }
        setCheckingRole(false);
      },
      (err) => {
        setCheckingRole(false);
        handleFirestoreError(err, OperationType.GET, adminPath);
      }
    );

    return () => unsub();
  }, [authReady, user]);

  useEffect(() => {
    if (!isOfficer) {
      setTickets([]);
      return;
    }

    setLoadingTickets(true);
    const q = query(collection(db, 'tickets'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Ticket[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ticketCode: String(data.ticketCode ?? ''),
            applicantUid: String(data.applicantUid ?? ''),
            applicantEmail: String(data.applicantEmail ?? ''),
            callsign: String(data.callsign ?? ''),
            contact: String(data.contact ?? ''),
            age: Number(data.age ?? 16),
            timezonePrime: String(data.timezonePrime ?? ''),
            targetSquad: (data.targetSquad as TargetSquad) ?? 'collector',
            gameAndRole: String(data.gameAndRole ?? ''),
            hoursPlayed: Number(data.hoursPlayed ?? 0),
            experience: String(data.experience ?? ''),
            portfolioUrl: String(data.portfolioUrl ?? ''),
            notifyByEmail: data.notifyByEmail !== false,
            status: data.status ?? 'pending',
            assignedClan: String(data.assignedClan ?? ''),
            decisionNote: String(data.decisionNote ?? ''),
            reviewedByUid: String(data.reviewedByUid ?? ''),
            reviewedByName: String(data.reviewedByName ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setTickets(list);
        setLoadingTickets(false);
      },
      (err) => {
        setLoadingTickets(false);
        handleFirestoreError(err, OperationType.LIST, 'tickets');
      }
    );

    return () => unsub();
  }, [isOfficer]);

  useEffect(() => {
    if (!isOfficer) {
      setOfficers([]);
      setFunFacts([]);
      return;
    }

    const unsubOfficers = onSnapshot(
      collection(db, 'admins'),
      (snap) => {
        const list: AdminOfficer[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: d.id,
            callsign: String(data.callsign ?? ''),
            roleTitle: String(data.roleTitle ?? ''),
            addedByUid: String(data.addedByUid ?? ''),
            createdAt: data.createdAt ?? null,
          };
        });
        setOfficers(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'admins');
      }
    );

    const qFacts = query(collection(db, 'funFacts'), orderBy('createdAt', 'desc'));
    const unsubFacts = onSnapshot(
      qFacts,
      (snap) => {
        const list: FunFact[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            text: String(data.text ?? ''),
            category: String(data.category ?? ''),
            authorName: String(data.authorName ?? ''),
            addedByUid: String(data.addedByUid ?? ''),
            createdAt: data.createdAt ?? null,
          };
        });
        setFunFacts(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'funFacts');
      }
    );

    return () => {
      unsubOfficers();
      unsubFacts();
    };
  }, [isOfficer]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.callsign.toLowerCase().includes(q) ||
        t.ticketCode.toLowerCase().includes(q) ||
        t.contact.toLowerCase().includes(q)
      );
    });
  }, [tickets, statusFilter, searchQuery]);

  const activeTicket = useMemo(() => {
    if (filteredTickets.length === 0) return null;
    if (selectedId) {
      const found = filteredTickets.find((t) => t.id === selectedId);
      if (found) return found;
    }
    return filteredTickets[0];
  }, [filteredTickets, selectedId]);

  useEffect(() => {
    if (!activeTicket) return;
    onMarkTicketRead(activeTicket.id);
    const defaultBranch =
      activeTicket.assignedClan ||
      (activeTicket.targetSquad === 'collector' || activeTicket.targetSquad === 'pvp'
        ? ASSIGNED_CLAN_PRESETS[1]
        : activeTicket.targetSquad === 'farmer' || activeTicket.targetSquad === 'farm'
        ? ASSIGNED_CLAN_PRESETS[2]
        : ASSIGNED_CLAN_PRESETS[3]);
    setAssignedClan(defaultBranch);
    setDecisionNote(activeTicket.decisionNote || '');
    setDecisionError(null);
    setDecisionFeedback(null);
    setConfirmDeleteTicketId(null);
  }, [activeTicket?.id]);

  const officerDisplayName = useMemo(() => {
    const custom = officerCustomNick.trim();
    if (custom.length >= 2) return custom.slice(0, 32);
    if (adminDoc?.callsign) return adminDoc.callsign;
    return user?.displayName || user?.email?.split('@')[0] || 'Глава клана';
  }, [officerCustomNick, adminDoc, user]);

  const applyDecision = async (newStatus: TicketStatus) => {
    if (!activeTicket || !user) return;
    setDecisionError(null);
    setDecisionFeedback(null);

    const branchClean = sanitizeString(assignedClan, FIELD_LIMITS.assignedClan.max);
    const noteClean = sanitizeString(decisionNote, FIELD_LIMITS.decisionNote.max);

    if (newStatus === 'accepted') {
      if (branchClean.length < 2) {
        setDecisionError('Укажи, в какой состав/клан принимаем игрока.');
        return;
      }
      if (noteClean.length < 2) {
        setDecisionError('Напиши ответ игроку (например, инвайт в Discord).');
        return;
      }
    }

    if (newStatus === 'rejected' && noteClean.length < 2) {
      setDecisionError('Напиши причину отказа по тикету.');
      return;
    }

    setSavingDecision(true);
    const path = `tickets/${activeTicket.id}`;
    const reviewerClean = sanitizeString(officerDisplayName, FIELD_LIMITS.reviewedByName.max);
    try {
      await updateDoc(doc(db, 'tickets', activeTicket.id), {
        status: newStatus,
        assignedClan: newStatus === 'rejected' ? '' : branchClean,
        decisionNote: noteClean,
        reviewedByUid: user.uid,
        reviewedByName: reviewerClean,
        updatedAt: serverTimestamp(),
      });

      const baseFeedback =
        newStatus === 'accepted'
          ? `Тикет ${activeTicket.ticketCode} принят — игрок зачислен в «${branchClean}».`
          : newStatus === 'rejected'
          ? `Тикет ${activeTicket.ticketCode} отклонён.`
          : `Тикет ${activeTicket.ticketCode} взят на рассмотрение.`;

      setDecisionFeedback(baseFeedback);
    } catch (err) {
      setDecisionError('Ошибка при сохранении решения.');
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSavingDecision(false);
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    if (!user) return;
    setDeletingTicket(true);
    setDecisionError(null);
    setDecisionFeedback(null);
    try {
      onMarkTicketRead(ticketId);
      await deleteTicketWithMessages(ticketId, 'officer', user.uid);
      setConfirmDeleteTicketId(null);
      if (selectedId === ticketId) {
        setSelectedId(null);
      }
    } catch (err) {
      setDecisionError('Не удалось удалить тикет.');
      handleFirestoreError(err, OperationType.DELETE, `tickets/${ticketId}`);
    } finally {
      setDeletingTicket(false);
    }
  };

  const handleAddOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setOfficerFormError(null);

    const uidClean = newOfficerUid.trim();
    const callsignClean = sanitizeString(newOfficerCallsign, 64);
    const roleClean = sanitizeString(newOfficerRole, FIELD_LIMITS.officerRoleTitle.max);

    if (!FIELD_LIMITS.uid.pattern.test(uidClean)) {
      setOfficerFormError('UID должен содержать только латинские буквы, цифры, _ или -.');
      return;
    }
    if (callsignClean.length < 2) {
      setOfficerFormError('Укажи ник админа (минимум 2 символа).');
      return;
    }
    if (roleClean.length < 2) {
      setOfficerFormError('Укажи роль в клане.');
      return;
    }

    setAddingOfficer(true);
    const path = `admins/${uidClean}`;
    try {
      await setDoc(doc(db, 'admins', uidClean), {
        uid: uidClean,
        callsign: callsignClean,
        roleTitle: roleClean,
        addedByUid: user.uid,
        createdAt: serverTimestamp(),
      });
      setNewOfficerUid('');
      setNewOfficerCallsign('');
    } catch (err) {
      setOfficerFormError('Не удалось добавить админа.');
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setAddingOfficer(false);
    }
  };

  const handleRemoveOfficer = async (uid: string) => {
    const path = `admins/${uid}`;
    try {
      await deleteDoc(doc(db, 'admins', uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleAddFact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFactFormError(null);
    setFactFeedback(null);

    const catClean = sanitizeString(factCategory, FIELD_LIMITS.funFactCategory.max);
    const textClean = sanitizeString(factText, FIELD_LIMITS.funFactText.max);
    const rawAuthor = sanitizeString(officerDisplayName, 32);
    const authorClean = rawAuthor.length >= 2 ? rawAuthor : 'Админ';

    if (catClean.length < FIELD_LIMITS.funFactCategory.min) {
      setFactFormError('Тема факта должна быть минимум 2 символа.');
      return;
    }
    if (textClean.length < FIELD_LIMITS.funFactText.min) {
      setFactFormError('Текст факта должен быть минимум 8 символов.');
      return;
    }

    const factId = `fact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setSavingFact(true);
    try {
      await setDoc(doc(db, 'funFacts', factId), {
        id: factId,
        text: textClean,
        category: catClean,
        authorName: authorClean,
        addedByUid: user.uid,
        createdAt: serverTimestamp(),
      });
      setFactText('');
      setFactFeedback('Факт о Мику опубликован в верхней ленте!');
    } catch (err) {
      setFactFormError('Не удалось сохранить факт.');
      handleFirestoreError(err, OperationType.WRITE, `funFacts/${factId}`);
    } finally {
      setSavingFact(false);
    }
  };

  const handleSeedStarterFacts = async () => {
    if (!user) return;
    setSeedingFacts(true);
    setFactFormError(null);
    setFactFeedback(null);
    const existingIds = new Set(funFacts.map((f) => f.id));
    const rawAuthor = sanitizeString(officerDisplayName, 32);
    const authorClean = rawAuthor.length >= 2 ? rawAuthor : 'Админ';
    let added = 0;

    try {
      for (const preset of STARTER_FUN_FACTS) {
        if (existingIds.has(preset.id)) continue;
        await setDoc(doc(db, 'funFacts', preset.id), {
          id: preset.id,
          text: preset.text,
          category: preset.category,
          authorName: authorClean,
          addedByUid: user.uid,
          createdAt: serverTimestamp(),
        });
        added += 1;
      }
      setFactFeedback(
        added > 0
          ? `Добавлено ${added} стартовых фактов о Хацунэ Мику!`
          : 'Все стартовые факты уже есть в базе.'
      );
    } catch (err) {
      setFactFormError('Ошибка при заполнении фактов.');
      handleFirestoreError(err, OperationType.WRITE, 'funFacts');
    } finally {
      setSeedingFacts(false);
    }
  };

  const handleRemoveFact = async (factId: string) => {
    try {
      await deleteDoc(doc(db, 'funFacts', factId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `funFacts/${factId}`);
    }
  };

  const counts = useMemo(() => {
    return {
      all: tickets.length,
      pending: tickets.filter((t) => t.status === 'pending').length,
      in_review: tickets.filter((t) => t.status === 'in_review').length,
      accepted: tickets.filter((t) => t.status === 'accepted').length,
      rejected: tickets.filter((t) => t.status === 'rejected').length,
    };
  }, [tickets]);

  const handleCopyUid = async () => {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // ignore clipboard fallback
    }
  };

  return (
    <section className="py-12 min-h-[calc(100vh-180px)] relative z-10">
      <div className="max-w-[1160px] mx-auto px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#DCEEEB] dark:border-[#243B40]">
          <div>
            <p className="text-xs font-mono font-semibold text-[#C63D7D] dark:text-[#F29BC3] mb-2">
              Управление «Микуево» · База данных
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1D2F33] dark:text-[#EAF6F6]">
              Панель клана
            </h1>
          </div>

          {user && (
            <div className="flex flex-wrap items-center gap-3">
              {isOfficer && (
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/90 dark:bg-[#152227] border border-[#DCEEEB] dark:border-[#243B40]">
                  <button
                    type="button"
                    onClick={() => setDeskTab('tickets')}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      deskTab === 'tickets'
                        ? 'bg-[#5CD6CD] text-[#083532]'
                        : 'text-[#5E777B] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white'
                    }`}
                  >
                    Тикеты ({tickets.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeskTab('facts')}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      deskTab === 'facts'
                        ? 'bg-[#5CD6CD] text-[#083532]'
                        : 'text-[#5E777B] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white'
                    }`}
                  >
                    Факты о Мику ({funFacts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeskTab('officers')}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      deskTab === 'officers'
                        ? 'bg-[#5CD6CD] text-[#083532]'
                        : 'text-[#5E777B] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white'
                    }`}
                  >
                    Доступ админов
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#587478] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white bg-white dark:bg-[#17282D] border border-[#DCEEEB] dark:border-[#284449] hover:border-[#7DE0D8] rounded-xl px-3.5 py-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Выйти</span>
              </button>
            </div>
          )}
        </div>

        {/* Officer Nickname, Gmail & Push Controls Strip */}
        {user && isOfficer && (
          <div className="mt-6 miku-card rounded-2xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <MinecraftSkinAvatar callsign={officerDisplayName} sizeClass="w-10 h-10" accent="sakura" />
              <div className="min-w-0">
                <p className="text-[11px] font-mono text-[#6E888C] dark:text-[#86A6A9]">
                  Твой ник в ответах и фактах
                </p>
                <p className="text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6] truncate">
                  {officerDisplayName}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                maxLength={32}
                value={officerCustomNick}
                onChange={(e) => setOfficerCustomNick(e.target.value)}
                placeholder="Задать игровой ник админа..."
                className="w-52 bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3 py-2 text-xs font-mono text-[#1D2F33] dark:text-[#EAF6F6]"
              />

              {typeof window !== 'undefined' &&
                'Notification' in window &&
                browserPermission === 'default' && (
                  <button
                    type="button"
                    onClick={onRequestBrowserPush}
                    className="inline-flex items-center gap-1.5 bg-[#FCECF4] dark:bg-[#311C2A] border border-[#F0B8D4] dark:border-[#5D314A] text-[#B43571] dark:text-[#F29BC3] text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    <span>Включить пуш-уведомления</span>
                  </button>
                )}
            </div>
          </div>
        )}

        {!authReady || checkingRole ? (
          <div className="py-16 space-y-4">
            <div className="h-14 rounded-2xl bg-white/80 dark:bg-[#162429] border border-[#DCEEEB] dark:border-[#243B40] animate-pulse" />
            <div className="h-72 rounded-2xl bg-white/80 dark:bg-[#162429] border border-[#DCEEEB] dark:border-[#243B40] animate-pulse" />
          </div>
        ) : !user ? (
          <div className="py-20 max-w-lg">
            <h2 className="font-display text-2xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] mb-3">
              Вход для руководства клана
            </h2>
            <p className="text-sm text-[#587478] dark:text-[#9AB8BB] leading-relaxed mb-6">
              Войди через Google-аккаунт с правами админа «Микуево», чтобы смотреть заявки и добавлять факты о Мику.
            </p>
            <GoogleSignInButton onClick={onSignIn} />
          </div>
        ) : !isOfficer ? (
          <div className="py-16 max-w-xl">
            <div className="miku-card rounded-2xl p-8 space-y-5">
              <div className="flex items-center gap-3 text-[#C63D7D] dark:text-[#F29BC3]">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                  Нет прав админа клана
                </h2>
              </div>
              <p className="text-sm text-[#587478] dark:text-[#9AB8BB] leading-relaxed">
                Твой аккаунт <span className="font-semibold text-[#1D2F33] dark:text-white">{user.email}</span> сейчас без доступа к панели. Если ты проверяешь заявки в «Микуево», передай этот UID главе клана.
              </p>
              <div className="bg-[#F8FCFC] dark:bg-[#122024] border border-[#DCEEEB] dark:border-[#264146] rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-[#6E888C] dark:text-[#86A6A9] mb-1">Твой UID</p>
                  <p className="font-mono text-xs font-semibold text-[#1D2F33] dark:text-[#EAF6F6] truncate">
                    {user.uid}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="inline-flex items-center gap-1.5 bg-white dark:bg-[#18292E] border border-[#DCEEEB] dark:border-[#284449] hover:border-[#7DE0D8] rounded-lg text-xs font-semibold text-[#1D2F33] dark:text-[#EAF6F6] px-3 py-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedUid ? (
                    <Check className="w-3.5 h-3.5 text-[#0E837B] dark:text-[#6EE0D8]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedUid ? 'Скопировано' : 'Скопировать UID'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : deskTab === 'facts' ? (
          <div className="pt-8 space-y-6">
            <div className="miku-blush-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                  Факты про Хацунэ Мику в разделе «Фан-факты»
                </p>
                <p className="text-xs text-[#5E4A56] dark:text-[#D9B8CA] mt-0.5">
                  Любой опубликованный факт сразу появляется на отдельной странице «Фан-факты» в верхнем меню.
                </p>
              </div>
              <button
                type="button"
                disabled={seedingFacts}
                onClick={handleSeedStarterFacts}
                className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] disabled:opacity-50 text-[#083532] text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
              >
                <DatabaseZap className="w-4 h-4" />
                <span>{seedingFacts ? 'Добавляем...' : 'Заполнить стартовыми фактами'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 miku-card rounded-2xl p-6 space-y-5">
                <div className="flex items-center gap-2 text-[#1D2F33] dark:text-[#EAF6F6]">
                  <Music2 className="w-4 h-4 text-[#C63D7D] dark:text-[#F29BC3]" />
                  <h2 className="font-display text-lg font-bold">Новый факт о Мику</h2>
                </div>
                <form onSubmit={handleAddFact} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5">
                      Короткая тема
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.funFactCategory.max}
                      value={factCategory}
                      onChange={(e) => setFactCategory(e.target.value)}
                      placeholder="Например: Число 39 / Концерты"
                      className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5">
                      Текст факта ({factText.length}/{FIELD_LIMITS.funFactText.max})
                    </label>
                    <textarea
                      rows={4}
                      required
                      maxLength={FIELD_LIMITS.funFactText.max}
                      value={factText}
                      onChange={(e) => setFactText(e.target.value)}
                      placeholder="Напиши интересный факт о Хацунэ Мику..."
                      className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6]"
                    />
                  </div>
                  {factFormError && (
                    <p className="text-xs font-semibold text-[#C63D7D] dark:text-[#F29BC3]">
                      {factFormError}
                    </p>
                  )}
                  {factFeedback && (
                    <p className="text-xs font-semibold text-[#0E837B] dark:text-[#6EE0D8]">
                      {factFeedback}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={savingFact}
                    className="w-full bg-[#5CD6CD] hover:bg-[#45C7BE] disabled:opacity-50 text-[#083532] text-xs font-bold py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    {savingFact ? 'Публикуем...' : 'Опубликовать факт'}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 miku-card rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                  Факты в базе данных ({funFacts.length})
                </h2>
                {funFacts.length === 0 ? (
                  <p className="text-sm text-[#5E777B] dark:text-[#96B4B7] py-4">
                    Своих фактов пока нет (в ленте показываются встроенные факты). Нажми «Заполнить стартовыми фактами» или добавь свой слева!
                  </p>
                ) : (
                  <div className="divide-y divide-[#E5F2F1] dark:divide-[#243B40]">
                    {funFacts.map((fact) => (
                      <div key={fact.id} className="py-3.5 flex items-start justify-between gap-4">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-xs font-mono">
                            <span className="font-bold text-[#C63D7D] dark:text-[#F29BC3]">
                              {fact.category}
                            </span>
                            <span aria-hidden="true" className="text-[#9AB9BC]">·</span>
                            <span className="text-[#6E888C] dark:text-[#86A6A9]">
                              добавил {fact.authorName}
                            </span>
                          </div>
                          <p className="text-sm text-[#1D2F33] dark:text-[#EAF6F6] leading-relaxed">
                            {fact.text}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFact(fact.id)}
                          aria-label="Удалить факт"
                          className="p-2 text-[#5E777B] dark:text-[#96B4B7] hover:text-[#C63D7D] dark:hover:text-[#F29BC3] rounded-lg transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : deskTab === 'officers' ? (
          <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 miku-card rounded-2xl p-6 space-y-5">
              <div className="flex items-center gap-2 text-[#1D2F33] dark:text-[#EAF6F6]">
                <UserPlus className="w-4 h-4 text-[#0E837B] dark:text-[#6EE0D8]" />
                <h2 className="font-display text-lg font-bold">Добавить проверяющего</h2>
              </div>
              <p className="text-xs text-[#5E777B] dark:text-[#96B4B7] leading-relaxed">
                Вставь UID тиммейта, чтобы он тоже мог принимать тикеты и добавлять факты о Мику.
              </p>
              <form onSubmit={handleAddOfficer} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5">
                    UID пользователя
                  </label>
                  <input
                    type="text"
                    required
                    value={newOfficerUid}
                    onChange={(e) => setNewOfficerUid(e.target.value)}
                    placeholder="Вставь Firebase UID"
                    className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#1D2F33] dark:text-[#EAF6F6] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5">
                    Ник в клане
                  </label>
                  <input
                    type="text"
                    required
                    value={newOfficerCallsign}
                    onChange={(e) => setNewOfficerCallsign(e.target.value)}
                    placeholder="Ник"
                    className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5">
                    Роль
                  </label>
                  <input
                    type="text"
                    required
                    value={newOfficerRole}
                    onChange={(e) => setNewOfficerRole(e.target.value)}
                    className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6] transition-colors"
                  />
                </div>
                {officerFormError && (
                  <p className="text-xs font-semibold text-[#C63D7D] dark:text-[#F29BC3]">
                    {officerFormError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={addingOfficer}
                  className="w-full bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  {addingOfficer ? 'Добавляем...' : 'Выдать доступ'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 miku-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                Кто может разбирать тикеты
              </h2>
              <div className="divide-y divide-[#E5F2F1] dark:divide-[#243B40]">
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                      Глава клана · {BOOTSTRAPPED_ADMIN_EMAIL}
                    </p>
                    <p className="text-xs font-semibold text-[#0E837B] dark:text-[#6EE0D8]">
                      Создатель «Микуево»
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#6E888C] dark:text-[#86A6A9]">OWNER</span>
                </div>
                {officers.map((off) => (
                  <div key={off.uid} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6] truncate">
                        {off.callsign}
                      </p>
                      <p className="text-xs text-[#5E777B] dark:text-[#96B4B7] truncate">
                        {off.roleTitle} ·{' '}
                        <span className="font-mono text-[#839A9D] dark:text-[#6F8E91]">{off.uid}</span>
                      </p>
                    </div>
                    {isBootstrappedAdmin && off.uid !== user.uid && (
                      <button
                        type="button"
                        onClick={() => handleRemoveOfficer(off.uid)}
                        aria-label={`Снять права с ${off.callsign}`}
                        className="p-2 text-[#5E777B] dark:text-[#96B4B7] hover:text-[#C63D7D] dark:hover:text-[#F29BC3] rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-8 space-y-6">
            {/* Real Ticket Telemetry Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 miku-card rounded-2xl divide-y lg:divide-y-0 lg:divide-x divide-[#E5F2F1] dark:divide-[#243B40] overflow-hidden">
              <div className="p-5">
                <p className="text-xs font-mono text-[#6E888C] dark:text-[#86A6A9]">Всего тикетов</p>
                <p className="font-display text-3xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] tabular-nums mt-1.5">
                  {counts.all}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-mono text-[#6E888C] dark:text-[#86A6A9]">Ждут ответа</p>
                <p className="font-display text-3xl font-bold text-[#237A97] dark:text-[#7CC8E0] tabular-nums mt-1.5">
                  {counts.pending + counts.in_review}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-mono text-[#6E888C] dark:text-[#86A6A9]">
                  Принято в клан
                </p>
                <p className="font-display text-3xl font-bold text-[#0E837B] dark:text-[#6EE0D8] tabular-nums mt-1.5">
                  {counts.accepted}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-mono text-[#6E888C] dark:text-[#86A6A9]">Отказано</p>
                <p className="font-display text-3xl font-bold text-[#C63D7D] dark:text-[#F29BC3] tabular-nums mt-1.5">
                  {counts.rejected}
                </p>
              </div>
            </div>

            {/* Filter bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/90 dark:bg-[#152227] border border-[#DCEEEB] dark:border-[#243B40]">
                {(
                  [
                    ['all', `Все (${counts.all})`],
                    ['pending', `Новые (${counts.pending})`],
                    ['in_review', `Смотрят (${counts.in_review})`],
                    ['accepted', `Приняты (${counts.accepted})`],
                    ['rejected', `Отказы (${counts.rejected})`],
                  ] as [StatusFilter, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      statusFilter === key
                        ? 'bg-[#5CD6CD] text-[#083532]'
                        : 'text-[#5E777B] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-[#6E888C] dark:text-[#86A6A9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Поиск по нику или MKV-коду..."
                  className="w-full bg-white/90 dark:bg-[#152227] border border-[#DCEEEB] dark:border-[#243B40] focus:border-[#47CFC5] focus:outline-none rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6] placeholder:text-[#90AAAC] dark:placeholder:text-[#5F7E82] transition-colors"
                />
              </div>
            </div>

            {loadingTickets ? (
              <div className="h-72 rounded-2xl bg-white/80 dark:bg-[#162429] border border-[#DCEEEB] dark:border-[#243B40] animate-pulse" />
            ) : filteredTickets.length === 0 ? (
              <div className="miku-card rounded-2xl p-12 text-center">
                <p className="font-display text-xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] mb-2">
                  Тикетов пока нет
                </p>
                <p className="text-sm text-[#5E777B] dark:text-[#96B4B7]">
                  Как только люди отправят заявки, они появятся здесь.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left ticket queue */}
                <div className="lg:col-span-5 miku-card rounded-2xl divide-y divide-[#E5F2F1] dark:divide-[#243B40] max-h-[760px] overflow-y-auto">
                  {filteredTickets.map((t) => {
                    const active = activeTicket?.id === t.id;
                    const unread = unreadTicketIds[t.id] || 0;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(t.id);
                          onMarkTicketRead(t.id);
                        }}
                        className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#EAF9F8] dark:bg-[#163135]'
                            : unread > 0
                            ? 'bg-[#FCECF4]/75 dark:bg-[#2B1B26]/75 hover:bg-[#F7DCE9]/85 dark:hover:bg-[#35212E]'
                            : 'hover:bg-[#F7FBFB] dark:hover:bg-[#17272C]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-xs font-semibold text-[#0E837B] dark:text-[#6EE0D8] tabular-nums shrink-0">
                              {t.ticketCode}
                              {unread > 0 ? ` · +${unread}` : ''}
                            </span>
                            <span aria-hidden="true" className="text-[#9AB9BC] dark:text-[#4F6D70]">
                              ·
                            </span>
                            <span className="text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6] truncate">
                              {t.callsign}
                            </span>
                          </div>
                          <StatusText status={t.status} />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[#5E777B] dark:text-[#96B4B7]">
                          <span className="truncate">
                            {SQUAD_LABELS[t.targetSquad] ?? t.targetSquad} · {t.contact}
                          </span>
                          <span className="font-mono tabular-nums shrink-0">{t.age} лет</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Right detail + Verdict console */}
                {activeTicket && (
                  <div className="lg:col-span-7 miku-card rounded-2xl p-6 sm:p-8 space-y-7">
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E5F2F1] dark:border-[#243B40]">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-mono text-[#6E888C] dark:text-[#86A6A9] mb-1.5 tabular-nums">
                          <span className="text-[#0E837B] dark:text-[#6EE0D8] font-semibold">
                            {activeTicket.ticketCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatTimestamp(activeTicket.createdAt)}</span>
                        </div>
                        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                          {activeTicket.callsign}
                        </h2>
                        <p className="text-xs text-[#5E777B] dark:text-[#96B4B7] mt-1">
                          {activeTicket.applicantEmail} · {activeTicket.contact}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <StatusText status={activeTicket.status} />

                        {confirmDeleteTicketId === activeTicket.id ? (
                          <div className="flex items-center gap-1.5 bg-[#FDF3F8] dark:bg-[#311C2A] border border-[#F0B8D4] dark:border-[#5D314A] rounded-xl px-2.5 py-1">
                            <span className="text-[11px] font-bold text-[#B43571] dark:text-[#F29BC3]">
                              Удалить?
                            </span>
                            <button
                              type="button"
                              disabled={deletingTicket}
                              onClick={() => handleDeleteTicket(activeTicket.id)}
                              className="text-[11px] font-bold bg-[#C63D7D] hover:bg-[#AE316C] disabled:opacity-50 text-white px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              {deletingTicket ? '...' : 'Да'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingTicket}
                              onClick={() => setConfirmDeleteTicketId(null)}
                              className="text-[11px] font-semibold text-[#5E777B] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white px-2 py-1 rounded-lg cursor-pointer"
                            >
                              Отмена
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTicketId(activeTicket.id)}
                            aria-label={`Удалить тикет ${activeTicket.ticketCode}`}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E888C] dark:text-[#96B4B7] hover:text-[#C63D7D] dark:hover:text-[#F29BC3] bg-[#F8FCFC] dark:bg-[#132227] border border-[#DCEEEB] dark:border-[#264147] hover:border-[#F0B8D4] dark:hover:border-[#5D314A] px-3 py-1.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Удалить</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Candidate metadata grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-xs text-[#6E888C] dark:text-[#86A6A9] mb-1">
                          Направление
                        </p>
                        <p className="font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                          {SQUAD_LABELS[activeTicket.targetSquad] ?? activeTicket.targetSquad}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-[#6E888C] dark:text-[#86A6A9] mb-1">Возраст</p>
                        <p className="font-mono font-semibold text-[#1D2F33] dark:text-[#EAF6F6] tabular-nums">
                          {activeTicket.age} лет
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-[#6E888C] dark:text-[#86A6A9] mb-1">
                          Прайм-тайм
                        </p>
                        <p className="font-semibold text-[#1D2F33] dark:text-[#EAF6F6]">
                          {activeTicket.timezonePrime || 'Свободный'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-[#6E888C] dark:text-[#86A6A9] mb-1">Связь</p>
                        <p className="font-mono font-semibold text-[#1D2F33] dark:text-[#EAF6F6] break-all">
                          {activeTicket.contact}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {activeTicket.portfolioUrl && (
                        <p className="text-xs text-[#6E888C] dark:text-[#86A6A9]">
                          Ссылки:{' '}
                          <a
                            href={
                              activeTicket.portfolioUrl.startsWith('http')
                                ? activeTicket.portfolioUrl
                                : `https://${activeTicket.portfolioUrl}`
                            }
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-[#0E837B] dark:text-[#6EE0D8] hover:underline break-all"
                          >
                            {activeTicket.portfolioUrl}
                          </a>
                        </p>
                      )}
                      <p className="text-sm text-[#2E464A] dark:text-[#D5EAEB] leading-relaxed whitespace-pre-wrap bg-[#F8FCFC] dark:bg-[#122024] border border-[#DCEEEB] dark:border-[#264146] rounded-xl p-4 mt-2">
                        {activeTicket.experience}
                      </p>
                    </div>

                    {/* Clan Verdict Console */}
                    <div className="bg-[#F4FBFB] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] rounded-xl p-5 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h3 className="font-display text-base font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                          Вердикт по тикету
                        </h3>
                        {activeTicket.status === 'pending' && (
                          <button
                            type="button"
                            disabled={savingDecision}
                            onClick={() => applyDecision('in_review')}
                            className="inline-flex items-center gap-1.5 bg-white dark:bg-[#18292E] border border-[#CBE6E4] dark:border-[#2B4B50] hover:border-[#47CFC5] rounded-lg text-xs font-semibold text-[#1D2F33] dark:text-[#EAF6F6] px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Взять на рассмотрение</span>
                          </button>
                        )}
                      </div>

                      <div className="space-y-3">
                        <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8]">
                          Куда берём (какой состав / ветка)
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {ASSIGNED_CLAN_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setAssignedClan(preset)}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                                assignedClan === preset
                                  ? 'bg-[#5CD6CD] border-[#47CFC5] text-[#083532]'
                                  : 'bg-white dark:bg-[#18282D] border-[#DCEEEB] dark:border-[#284449] text-[#4E696D] dark:text-[#A5C3C6] hover:text-[#1D2F33] dark:hover:text-white'
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={assignedClan}
                          maxLength={FIELD_LIMITS.assignedClan.max}
                          onChange={(e) => setAssignedClan(e.target.value)}
                          placeholder="Или напиши название клана вручную..."
                          className="w-full bg-white dark:bg-[#16272C] border border-[#CBE6E4] dark:border-[#284449] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6] transition-colors"
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8]">
                            Ответ игроку
                          </label>
                          <div className="flex items-center gap-3 text-xs font-semibold">
                            <button
                              type="button"
                              onClick={() =>
                                setDecisionNote(
                                  `Рассмотрели тикет — принимаем тебя в ${assignedClan}! Отпиши в Discord, закинем в клан.`
                                )
                              }
                              className="text-[#0E837B] dark:text-[#6EE0D8] hover:underline cursor-pointer"
                            >
                              Шаблон: принять
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDecisionNote(
                                  'Рассмотрели тикет, но пока отказ. Можешь попробовать подать заявку позже.'
                                )
                              }
                              className="text-[#5E777B] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white hover:underline cursor-pointer"
                            >
                              Шаблон: отказ
                            </button>
                          </div>
                        </div>
                        <textarea
                          rows={3}
                          value={decisionNote}
                          maxLength={FIELD_LIMITS.decisionNote.max}
                          onChange={(e) => setDecisionNote(e.target.value)}
                          placeholder="Напиши: в какой клан берём или почему отказ..."
                          className="w-full bg-white dark:bg-[#16272C] border border-[#CBE6E4] dark:border-[#284449] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6] transition-colors"
                        />
                      </div>

                      {decisionError && (
                        <p className="text-xs font-semibold text-[#C63D7D] dark:text-[#F29BC3]">
                          {decisionError}
                        </p>
                      )}
                      {decisionFeedback && (
                        <p className="text-xs font-semibold text-[#0E837B] dark:text-[#6EE0D8]">
                          {decisionFeedback}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          disabled={savingDecision}
                          onClick={() => applyDecision('accepted')}
                          className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] disabled:opacity-50 text-[#083532] text-xs font-bold px-5 py-2.5 rounded-xl shadow-[0_8px_20px_-8px_rgba(57,197,187,0.65)] transition-all cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Принять в клан</span>
                        </button>

                        <button
                          type="button"
                          disabled={savingDecision}
                          onClick={() => applyDecision('rejected')}
                          className="inline-flex items-center gap-2 bg-[#FCECF4] dark:bg-[#311C2A] hover:bg-[#F7D7E8] dark:hover:bg-[#3F2435] border border-[#F0B8D4] dark:border-[#5D314A] disabled:opacity-50 text-[#B43571] dark:text-[#F29BC3] text-xs font-bold px-5 py-2.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Отказать</span>
                        </button>
                      </div>
                    </div>

                    {/* Real-time thread */}
                    <TicketThread
                      ticket={activeTicket}
                      currentUid={user.uid}
                      currentDisplayName={officerDisplayName}
                      viewerRole="officer"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
