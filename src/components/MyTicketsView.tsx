import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  BellRing,
  Check,
  Edit3,
  ExternalLink,
  FileText,
  Gamepad2,
  LogOut,
  Plus,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { SQUAD_LABELS, type TargetSquad, type ThemeMode, type Ticket } from '../types';
import { deleteTicketWithMessages } from '../utils/ticketActions';
import { FIELD_LIMITS, sanitizeString } from '../utils/validation';
import { GoogleSignInButton } from './GoogleSignInButton';
import { SnakeGame } from './SnakeGame';
import { formatTimestamp, StatusText } from './StatusText';
import { TicketThread } from './TicketThread';

interface MyTicketsViewProps {
  user: User | null;
  authReady: boolean;
  theme: ThemeMode;
  initialSelectedId: string | null;
  unreadTicketIds: Record<string, number>;
  browserPermission: NotificationPermission;
  onRequestBrowserPush: () => void;
  onMarkTicketRead: (ticketId: string) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onGoToApply: () => void;
}

export function MyTicketsView({
  user,
  authReady,
  theme,
  initialSelectedId,
  unreadTicketIds,
  browserPermission,
  onRequestBrowserPush,
  onMarkTicketRead,
  onSignIn,
  onSignOut,
  onGoToApply,
}: MyTicketsViewProps) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [editing, setEditing] = useState(false);
  const [editContact, setEditContact] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editExp, setEditExp] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingTicket, setDeletingTicket] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showSnake, setShowSnake] = useState(false);

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
      onMarkTicketRead(initialSelectedId);
    }
  }, [initialSelectedId, onMarkTicketRead]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setTickets([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(collection(db, 'tickets'), where('applicantUid', '==', user.uid));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Ticket[] = snap.docs
          .map((d) => {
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
          })
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? Date.now();
            const tb = b.createdAt?.toMillis?.() ?? Date.now();
            return tb - ta;
          });

        setTickets(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'tickets');
      }
    );

    return () => unsub();
  }, [authReady, user]);

  const activeTicket = useMemo(() => {
    if (tickets.length === 0) return null;
    if (selectedId) {
      const match = tickets.find((t) => t.id === selectedId);
      if (match) return match;
    }
    return tickets[0];
  }, [tickets, selectedId]);

  useEffect(() => {
    setConfirmDeleteId(null);
    setDeleteError(null);
    if (activeTicket?.id) {
      onMarkTicketRead(activeTicket.id);
    }
  }, [activeTicket?.id, onMarkTicketRead]);

  useEffect(() => {
    if (
      activeTicket &&
      (activeTicket.status === 'pending' || activeTicket.status === 'in_review')
    ) {
      setShowSnake(true);
    }
  }, [activeTicket?.id]);

  const startEditing = (ticket: Ticket) => {
    setEditContact(ticket.contact);
    setEditUrl(ticket.portfolioUrl);
    setEditExp(ticket.experience);
    setEditError(null);
    setEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;

    const contactClean = sanitizeString(editContact, FIELD_LIMITS.contact.max);
    const expClean = sanitizeString(editExp, FIELD_LIMITS.experience.max);
    const urlClean = sanitizeString(editUrl, FIELD_LIMITS.portfolioUrl.max);

    if (contactClean.length < FIELD_LIMITS.contact.min) {
      setEditError('Контакт слишком короткий.');
      return;
    }
    if (expClean.length < FIELD_LIMITS.experience.min) {
      setEditError('Напиши о себе хотя бы 10 символов.');
      return;
    }

    setSavingEdit(true);
    setEditError(null);
    const path = `tickets/${activeTicket.id}`;
    try {
      await updateDoc(doc(db, 'tickets', activeTicket.id), {
        contact: contactClean,
        timezonePrime: activeTicket.timezonePrime || 'Свободный',
        portfolioUrl: urlClean,
        experience: expClean,
        updatedAt: serverTimestamp(),
      });
      setEditing(false);
    } catch (err) {
      setEditError('Не удалось сохранить правки.');
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    if (!user) return;
    setDeletingTicket(true);
    setDeleteError(null);
    try {
      onMarkTicketRead(ticketId);
      await deleteTicketWithMessages(ticketId, 'applicant', user.uid);
      setConfirmDeleteId(null);
      if (selectedId === ticketId) {
        setSelectedId(null);
      }
    } catch (err) {
      setDeleteError('Не удалось удалить тикет. Попробуй ещё раз.');
      handleFirestoreError(err, OperationType.DELETE, `tickets/${ticketId}`);
    } finally {
      setDeletingTicket(false);
    }
  };

  return (
    <section className="py-12 min-h-[calc(100vh-180px)] relative z-10">
      <div className="max-w-[1160px] mx-auto px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-[#DCEEEB] dark:border-[#243B40]">
          <div>
            <p className="text-xs font-mono font-semibold text-[#0E837B] dark:text-[#6EE0D8] mb-2">
              Статус твоих заявок
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1D2F33] dark:text-[#EAF6F6]">
              Мои тикеты в «Микуево»
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowSnake((prev) => !prev)}
              className={`inline-flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
                showSnake
                  ? 'bg-[#5CD6CD] border-[#47CFC5] text-[#083532]'
                  : 'bg-white dark:bg-[#17282D] border-[#DCEEEB] dark:border-[#294A4F] text-[#1D2F33] dark:text-[#EAF6F6] hover:border-[#5CD6CD]'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
              <span>{showSnake ? 'Скрыть змейку' : 'Змейка пока ждёшь'}</span>
            </button>

            {user && (
              <>
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-xs font-mono text-[#6E888C] dark:text-[#86A6A9]">
                    {user.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#587478] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white bg-white dark:bg-[#17282D] border border-[#DCEEEB] dark:border-[#284449] hover:border-[#7DE0D8] rounded-xl px-3.5 py-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Выйти</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* One-click browser push notification banner when signed in & not yet enabled */}
        {user &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          browserPermission === 'default' && (
            <div className="mt-6 miku-mint-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-semibold text-[#1D2F33] dark:text-[#EAF6F6]">
                Включи пуш-уведомления, чтобы сразу видеть на экране, когда админы ответят по твоему тикету.
              </p>
              <button
                type="button"
                onClick={onRequestBrowserPush}
                className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>Включить уведомления</span>
              </button>
            </div>
          )}

        {/* Collapsible Snake Waiting Lounge */}
        {showSnake && (
          <div className="pt-8">
            <SnakeGame theme={theme} user={user} onSignIn={onSignIn} />
          </div>
        )}

        {!authReady || loading ? (
          <div className="py-16 space-y-4">
            <div className="h-14 rounded-2xl bg-white dark:bg-[#162429] border border-[#DCEEEB] dark:border-[#243B40] animate-pulse" />
            <div className="h-64 rounded-2xl bg-white dark:bg-[#162429] border border-[#DCEEEB] dark:border-[#243B40] animate-pulse" />
          </div>
        ) : !user ? (
          <div className="py-16 max-w-lg">
            <h2 className="font-display text-2xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] mb-3">
              Войди, чтобы увидеть свои тикеты
            </h2>
            <p className="text-sm text-[#587478] dark:text-[#9AB8BB] leading-relaxed mb-6">
              Заявки, вердикт клана и переписка привязаны к твоему Google-аккаунту.
            </p>
            <GoogleSignInButton onClick={onSignIn} />
          </div>
        ) : tickets.length === 0 ? (
          <div className="py-16 max-w-lg">
            <div className="w-12 h-12 rounded-xl bg-white dark:bg-[#17282D] border border-[#DCEEEB] dark:border-[#294A4F] flex items-center justify-center mb-5 text-[#0E837B] dark:text-[#7DE0D8]">
              <FileText className="w-5 h-5" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] mb-3">
              У тебя пока нет заявок
            </h2>
            <p className="text-sm text-[#587478] dark:text-[#9AB8BB] leading-relaxed mb-6">
              Заполни анкету на главной — тикет сразу попадёт к нам, и здесь появится ответ.
            </p>
            <button
              type="button"
              onClick={onGoToApply}
              className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-sm font-bold px-5 py-3 rounded-xl shadow-[0_10px_24px_-8px_rgba(57,197,187,0.6)] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Написать заявку</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8 items-start">
            {/* Left ticket selector */}
            <div className="lg:col-span-4 space-y-2.5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-mono text-[#5E777B] dark:text-[#96B4B7] tabular-nums">
                  Тикетов: {tickets.length}
                </span>
                <button
                  type="button"
                  onClick={onGoToApply}
                  className="text-xs font-bold text-[#0E837B] dark:text-[#6EE0D8] hover:text-[#1D2F33] dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  + Новый тикет
                </button>
              </div>

              {tickets.map((t) => {
                const isActive = activeTicket?.id === t.id;
                const unread = unreadTicketIds[t.id] || 0;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(t.id);
                      setEditing(false);
                      onMarkTicketRead(t.id);
                    }}
                    className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-white dark:bg-[#17292E] border-[#47CFC5] ring-2 ring-[#7DE0D8]/40 shadow-sm'
                        : unread > 0
                        ? 'bg-[#FCECF4]/75 dark:bg-[#2B1B26]/75 border-[#F0B8D4] dark:border-[#5D314A] hover:border-[#DF6DA3]'
                        : 'bg-white/80 dark:bg-[#142226] border-[#DCEEEB] dark:border-[#243C41] hover:bg-white dark:hover:bg-[#17282D] hover:border-[#7DE0D8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono text-xs font-semibold text-[#0E837B] dark:text-[#6EE0D8] tabular-nums">
                        {t.ticketCode}
                        {unread > 0 ? ` · +${unread}` : ''}
                      </span>
                      <StatusText status={t.status} />
                    </div>
                    <p className="text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6] truncate">
                      {t.callsign} · {SQUAD_LABELS[t.targetSquad] ?? t.targetSquad}
                    </p>
                    <p className="text-xs text-[#6E888C] dark:text-[#86A6A9] font-mono tabular-nums mt-1">
                      {formatTimestamp(t.createdAt)}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Right active ticket detail */}
            {activeTicket && (
              <div className="lg:col-span-8 miku-card rounded-2xl p-6 sm:p-8 space-y-8">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#E5F2F1] dark:border-[#243B40]">
                  <div>
                    <div className="flex items-center gap-3 text-xs font-mono text-[#6E888C] dark:text-[#86A6A9] mb-2 tabular-nums">
                      <span className="text-[#0E837B] dark:text-[#6EE0D8] font-semibold">
                        {activeTicket.ticketCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Подан {formatTimestamp(activeTicket.createdAt)}</span>
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                      {activeTicket.callsign}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StatusText status={activeTicket.status} />

                    {confirmDeleteId === activeTicket.id ? (
                      <div className="flex items-center gap-1.5 bg-[#FDF3F8] dark:bg-[#311C2A] border border-[#F0B8D4] dark:border-[#5D314A] rounded-xl px-2.5 py-1">
                        <span className="text-[11px] font-bold text-[#B43571] dark:text-[#F29BC3]">
                          Удалить тикет?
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
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[11px] font-semibold text-[#5E777B] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white px-2 py-1 rounded-lg cursor-pointer"
                        >
                          Отмена
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setConfirmDeleteId(activeTicket.id);
                        }}
                        aria-label={`Удалить тикет ${activeTicket.ticketCode}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E888C] dark:text-[#96B4B7] hover:text-[#C63D7D] dark:hover:text-[#F29BC3] bg-[#F8FCFC] dark:bg-[#132227] border border-[#DCEEEB] dark:border-[#264147] hover:border-[#F0B8D4] dark:hover:border-[#5D314A] px-3 py-1.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Удалить</span>
                      </button>
                    )}
                  </div>
                </div>

                {deleteError && (
                  <p className="text-xs font-semibold text-[#C63D7D] dark:text-[#F29BC3]">
                    {deleteError}
                  </p>
                )}

                {/* Official Verdict Block */}
                {(activeTicket.status === 'accepted' ||
                  activeTicket.status === 'rejected' ||
                  activeTicket.decisionNote) && (
                  <div
                    className={`p-5 rounded-xl border ${
                      activeTicket.status === 'accepted'
                        ? 'bg-[#EAF9F8] dark:bg-[#152E32] border-[#7DE0D8] dark:border-[#2C565C]'
                        : activeTicket.status === 'rejected'
                        ? 'bg-[#FDF3F8] dark:bg-[#2B1B26] border-[#F0B8D4] dark:border-[#5D314A]'
                        : 'bg-[#F5FBFB] dark:bg-[#132227] border-[#DCEEEB] dark:border-[#264146]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <span className="font-display text-base sm:text-lg font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                        {activeTicket.status === 'accepted'
                          ? 'Ответ клана: Принят в «Микуево»'
                          : activeTicket.status === 'rejected'
                          ? 'Ответ клана: Отказ'
                          : 'Комментарий клана'}
                      </span>
                      {activeTicket.reviewedByName && (
                        <span className="text-xs text-[#5E777B] dark:text-[#96B4B7]">
                          Рассмотрел: {activeTicket.reviewedByName}
                        </span>
                      )}
                    </div>

                    {activeTicket.assignedClan && (
                      <p className="text-sm font-bold text-[#0E837B] dark:text-[#6EE0D8] mb-2">
                        Состав: {activeTicket.assignedClan}
                      </p>
                    )}

                    <p className="text-sm text-[#2E464A] dark:text-[#D5EAEB] leading-relaxed whitespace-pre-wrap">
                      {activeTicket.decisionNote || 'Статус твоей заявки обновлён.'}
                    </p>
                  </div>
                )}

                {/* Ticket Dossier or Edit Mode */}
                {editing ? (
                  <form onSubmit={handleSaveEdit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5">
                          Discord / Telegram
                        </label>
                        <input
                          type="text"
                          value={editContact}
                          maxLength={FIELD_LIMITS.contact.max}
                          onChange={(e) => setEditContact(e.target.value)}
                          className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6] transition-colors"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5">
                          Ссылка на скрины / видео
                        </label>
                        <input
                          type="text"
                          value={editUrl}
                          maxLength={FIELD_LIMITS.portfolioUrl.max}
                          onChange={(e) => setEditUrl(e.target.value)}
                          className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6] transition-colors"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5">
                        О себе и опыт
                      </label>
                      <textarea
                        rows={4}
                        value={editExp}
                        maxLength={FIELD_LIMITS.experience.max}
                        onChange={(e) => setEditExp(e.target.value)}
                        className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6] transition-colors"
                      />
                    </div>
                    {editError && (
                      <p className="text-xs font-semibold text-[#C63D7D] dark:text-[#F29BC3]">
                        {editError}
                      </p>
                    )}
                    <div className="flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="inline-flex items-center gap-1.5 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{savingEdit ? 'Сохраняем...' : 'Сохранить'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="text-xs font-semibold text-[#5E777B] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white px-3 py-2 rounded-lg cursor-pointer"
                      >
                        Отмена
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 text-sm">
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
                        <p className="text-xs text-[#6E888C] dark:text-[#86A6A9] mb-1">Контакт</p>
                        <p className="font-mono font-semibold text-[#1D2F33] dark:text-[#EAF6F6] break-all">
                          {activeTicket.contact}
                        </p>
                      </div>
                    </div>

                    {activeTicket.portfolioUrl && (
                      <div>
                        <p className="text-xs text-[#6E888C] dark:text-[#86A6A9] mb-1">Ссылки</p>
                        <a
                          href={
                            activeTicket.portfolioUrl.startsWith('http')
                              ? activeTicket.portfolioUrl
                              : `https://${activeTicket.portfolioUrl}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-semibold text-[#0E837B] dark:text-[#6EE0D8] hover:underline break-all"
                        >
                          <span>{activeTicket.portfolioUrl}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs text-[#6E888C] dark:text-[#86A6A9]">О себе</p>
                        {activeTicket.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => startEditing(activeTicket)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#5E777B] dark:text-[#96B4B7] hover:text-[#0E837B] dark:hover:text-[#6EE0D8] cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Редактировать</span>
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-[#2E464A] dark:text-[#D5EAEB] leading-relaxed whitespace-pre-wrap bg-[#F8FCFC] dark:bg-[#122024] border border-[#DCEEEB] dark:border-[#264146] rounded-xl p-4">
                        {activeTicket.experience}
                      </p>
                    </div>
                  </div>
                )}

                {/* Real-time thread */}
                <TicketThread
                  ticket={activeTicket}
                  currentUid={user.uid}
                  currentDisplayName={activeTicket.callsign}
                  viewerRole="applicant"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
