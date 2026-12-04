import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
} from '../firebase';
import {
  SQUAD_LABELS,
  STATUS_LABELS,
  type AppNotification,
  type TargetSquad,
  type TicketStatus,
} from '../types';
import { playMessageSound, playTicketSound } from '../utils/sound';

interface TicketSummary {
  id: string;
  ticketCode: string;
  callsign: string;
  targetSquad: TargetSquad;
  status: TicketStatus;
  applicantUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

type ReadTimestampMap = Record<string, number>;

function loadReadMap(uid: string): ReadTimestampMap {
  try {
    const raw = localStorage.getItem(`mikuevo-read-state-${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as ReadTimestampMap;
    }
    return {};
  } catch {
    return {};
  }
}

function saveReadMap(uid: string, map: ReadTimestampMap): void {
  try {
    localStorage.setItem(`mikuevo-read-state-${uid}`, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function toMs(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function useRealtimeNotifications(user: User | null, authReady: boolean) {
  const [isOfficer, setIsOfficer] = useState(false);
  const [officerReady, setOfficerReady] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<AppNotification[]>([]);
  const [unreadTicketIds, setUnreadTicketIds] = useState<Record<string, number>>({});
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mikuevo-sound') !== 'off';
    } catch {
      return true;
    }
  });
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'denied';
  });

  const soundRef = useRef(soundEnabled);
  const readMapRef = useRef<ReadTimestampMap>({});
  const emittedKeysRef = useRef<Set<string>>(new Set());
  const activeUidRef = useRef<string | null>(null);

  useEffect(() => {
    soundRef.current = soundEnabled;
    try {
      localStorage.setItem('mikuevo-sound', soundEnabled ? 'on' : 'off');
    } catch {
      // ignore
    }
  }, [soundEnabled]);

  useEffect(() => {
    if (user?.uid) {
      activeUidRef.current = user.uid;
      readMapRef.current = loadReadMap(user.uid);
      emittedKeysRef.current.clear();
    } else {
      activeUidRef.current = null;
      readMapRef.current = {};
      emittedKeysRef.current.clear();
    }
  }, [user?.uid]);

  const pushNotification = useCallback(
    (
      item: Omit<AppNotification, 'id' | 'createdAtMs' | 'read'>,
      dedupeKey?: string,
      customTimestampMs?: number
    ) => {
      if (dedupeKey) {
        if (emittedKeysRef.current.has(dedupeKey)) return;
        emittedKeysRef.current.add(dedupeKey);
      }

      const full: AppNotification = {
        ...item,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAtMs: customTimestampMs && customTimestampMs > 0 ? customTimestampMs : Date.now(),
        read: false,
      };

      setNotifications((prev) => [full, ...prev].slice(0, 40));
      setToasts((prev) => [full, ...prev].slice(0, 4));
      setUnreadTicketIds((prev) => ({
        ...prev,
        [full.ticketId]: (prev[full.ticketId] || 0) + 1,
      }));

      if (soundRef.current) {
        if (full.kind === 'new-message') playMessageSound();
        else playTicketSound();
      }

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(full.title, {
            body: full.body,
            tag: `${full.ticketId}-${full.kind}`,
          });
        } catch {
          // ignore
        }
      }

      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== full.id));
      }, 7500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const markTicketRead = useCallback((ticketId: string) => {
    if (activeUidRef.current) {
      readMapRef.current = {
        ...readMapRef.current,
        [ticketId]: Date.now(),
      };
      saveReadMap(activeUidRef.current, readMapRef.current);
    }

    setUnreadTicketIds((prev) => {
      if (!prev[ticketId]) return prev;
      const copy = { ...prev };
      delete copy[ticketId];
      return copy;
    });
    setNotifications((prev) =>
      prev.map((n) => (n.ticketId === ticketId ? { ...n, read: true } : n))
    );
  }, []);

  const markAllRead = useCallback(() => {
    const now = Date.now();
    if (activeUidRef.current) {
      const updated: ReadTimestampMap = { ...readMapRef.current };
      notifications.forEach((n) => {
        updated[n.ticketId] = now;
      });
      Object.keys(unreadTicketIds).forEach((id) => {
        updated[id] = now;
      });
      readMapRef.current = updated;
      saveReadMap(activeUidRef.current, updated);
    }

    setUnreadTicketIds({});
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, [notifications, unreadTicketIds]);

  const requestBrowserNotifications = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setBrowserPermission(result);
    } catch {
      // ignore
    }
  }, []);

  // Determine officer role cleanly
  useEffect(() => {
    if (!authReady) {
      setOfficerReady(false);
      return;
    }
    if (!user) {
      setIsOfficer(false);
      setOfficerReady(true);
      return;
    }
    const bootstrapped = Boolean(
      user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL
    );
    if (bootstrapped) {
      setIsOfficer(true);
      setOfficerReady(true);
      return;
    }

    setOfficerReady(false);
    const unsub = onSnapshot(
      doc(db, 'admins', user.uid),
      (snap) => {
        setIsOfficer(snap.exists());
        setOfficerReady(true);
      },
      () => {
        setIsOfficer(false);
        setOfficerReady(true);
      }
    );
    return () => unsub();
  }, [authReady, user]);

  // Listen to candidate's own tickets + messages (live + offline catch-up)
  useEffect(() => {
    if (!authReady || !user) {
      setNotifications([]);
      setUnreadTicketIds({});
      return;
    }

    const initializedTickets = { current: false };
    const prevStatusMap = new Map<string, TicketStatus>();
    const threadUnsubs = new Map<string, () => void>();

    const attachThreadWatcher = (
      ticket: TicketSummary,
      targetView: 'my-tickets' | 'officer-desk'
    ) => {
      if (threadUnsubs.has(ticket.id)) return;
      let threadInitialized = false;
      const seenMsgIds = new Set<string>();

      const unsubThread = onSnapshot(
        query(
          collection(db, 'tickets', ticket.id, 'messages'),
          where('ticketApplicantUid', '==', user.uid)
        ),
        (msgSnap) => {
          if (!threadInitialized) {
            msgSnap.docs.forEach((d) => seenMsgIds.add(d.id));
            threadInitialized = true;

            // Offline catch-up: check latest message in thread chronologically
            const sortedDocs = [...msgSnap.docs].sort(
              (a, b) => toMs(a.data().createdAt) - toMs(b.data().createdAt)
            );
            const lastDoc = sortedDocs[sortedDocs.length - 1];
            if (lastDoc) {
              const m = lastDoc.data();
              const senderUid = String(m.senderUid ?? '');
              const msgTime = toMs(m.createdAt);
              const lastRead = readMapRef.current[ticket.id] ?? 0;
              if (senderUid !== user.uid && (msgTime === 0 || msgTime > lastRead)) {
                const senderName = String(m.senderName ?? 'Админ клана');
                const body = String(m.body ?? '').slice(0, 90);
                pushNotification(
                  {
                    kind: 'new-message',
                    title: `Ответ клана · ${ticket.ticketCode}`,
                    body: `${senderName}: ${body}`,
                    ticketId: ticket.id,
                    ticketCode: ticket.ticketCode,
                    targetView,
                  },
                  `own-msg-catchup-${ticket.id}-${lastDoc.id}`,
                  msgTime || undefined
                );
              }
            }
            return;
          }

          for (const change of msgSnap.docChanges()) {
            if (change.type === 'added' && !seenMsgIds.has(change.doc.id)) {
              seenMsgIds.add(change.doc.id);
              const m = change.doc.data();
              const senderUid = String(m.senderUid ?? '');
              if (senderUid !== user.uid) {
                const senderName = String(m.senderName ?? 'Админ клана');
                const body = String(m.body ?? '').slice(0, 90);
                pushNotification(
                  {
                    kind: 'new-message',
                    title: `Новое сообщение · ${ticket.ticketCode}`,
                    body: `${senderName}: ${body}`,
                    ticketId: ticket.id,
                    ticketCode: ticket.ticketCode,
                    targetView,
                  },
                  `own-msg-live-${ticket.id}-${change.doc.id}`
                );
              }
            }
          }
        },
        () => {
          // silent watcher fallback
        }
      );

      threadUnsubs.set(ticket.id, unsubThread);
    };

    const qOwn = query(collection(db, 'tickets'), where('applicantUid', '==', user.uid));
    const unsubOwn = onSnapshot(
      qOwn,
      (snap) => {
        const list: TicketSummary[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ticketCode: String(data.ticketCode ?? ''),
            callsign: String(data.callsign ?? ''),
            targetSquad: (data.targetSquad as TargetSquad) ?? 'collector',
            status: (data.status as TicketStatus) ?? 'pending',
            applicantUid: String(data.applicantUid ?? ''),
            createdAtMs: toMs(data.createdAt),
            updatedAtMs: toMs(data.updatedAt),
          };
        });

        if (!initializedTickets.current) {
          list.forEach((t) => {
            prevStatusMap.set(t.id, t.status);
            // Offline catch-up if status changed while user was away
            const lastRead = readMapRef.current[t.id] ?? 0;
            if (t.status !== 'pending' && t.updatedAtMs > lastRead) {
              const docData = snap.docs.find((d) => d.id === t.id)?.data();
              const assigned = String(docData?.assignedClan ?? '');
              pushNotification(
                {
                  kind: 'status-change',
                  title: `Вердикт по заявке ${t.ticketCode}`,
                  body:
                    t.status === 'accepted' && assigned
                      ? `${STATUS_LABELS[t.status]} (${assigned})`
                      : STATUS_LABELS[t.status],
                  ticketId: t.id,
                  ticketCode: t.ticketCode,
                  targetView: 'my-tickets',
                },
                `own-status-catchup-${t.id}-${t.status}-${t.updatedAtMs}`,
                t.updatedAtMs
              );
            }
          });
          initializedTickets.current = true;
        } else {
          for (const change of snap.docChanges()) {
            if (change.type === 'modified') {
              const data = change.doc.data();
              const nextStatus = (data.status as TicketStatus) ?? 'pending';
              const prevStatus = prevStatusMap.get(change.doc.id);
              if (prevStatus && prevStatus !== nextStatus) {
                const code = String(data.ticketCode ?? '');
                const assigned = String(data.assignedClan ?? '');
                pushNotification(
                  {
                    kind: 'status-change',
                    title: `Вердикт по заявке ${code}`,
                    body:
                      nextStatus === 'accepted' && assigned
                        ? `${STATUS_LABELS[nextStatus]} (${assigned})`
                        : STATUS_LABELS[nextStatus],
                    ticketId: change.doc.id,
                    ticketCode: code,
                    targetView: 'my-tickets',
                  },
                  `own-status-live-${change.doc.id}-${nextStatus}-${toMs(data.updatedAt)}`
                );
              }
              prevStatusMap.set(change.doc.id, nextStatus);
            } else if (change.type === 'added') {
              const data = change.doc.data();
              prevStatusMap.set(change.doc.id, (data.status as TicketStatus) ?? 'pending');
            }
          }
        }

        // Watch up to 15 own ticket chat threads
        list.slice(0, 15).forEach((t) => attachThreadWatcher(t, 'my-tickets'));
      },
      () => {
        // handled in view components
      }
    );

    return () => {
      unsubOwn();
      threadUnsubs.forEach((u) => u());
      threadUnsubs.clear();
    };
  }, [authReady, user, pushNotification]);

  // Listen to ALL tickets & incoming applicant messages when officer (live + offline catch-up)
  useEffect(() => {
    if (!authReady || !user || !isOfficer) return;

    let initialized = false;
    const seenTicketIds = new Set<string>();
    const officerThreadUnsubs = new Map<string, () => void>();

    const attachOfficerThreadWatcher = (ticket: TicketSummary) => {
      if (officerThreadUnsubs.has(ticket.id)) return;
      let threadReady = false;
      const seenMsgs = new Set<string>();

      const unsub = onSnapshot(
        query(collection(db, 'tickets', ticket.id, 'messages'), orderBy('createdAt', 'asc')),
        (msgSnap) => {
          if (!threadReady) {
            msgSnap.docs.forEach((d) => seenMsgs.add(d.id));
            threadReady = true;

            // Offline catch-up: alert if last message is from applicant & unread
            const lastDoc = msgSnap.docs[msgSnap.docs.length - 1];
            if (lastDoc) {
              const m = lastDoc.data();
              const senderUid = String(m.senderUid ?? '');
              const senderRole = String(m.senderRole ?? '');
              const msgTime = toMs(m.createdAt);
              const lastRead = readMapRef.current[ticket.id] ?? 0;
              if (
                senderUid !== user.uid &&
                senderRole === 'applicant' &&
                (msgTime === 0 || msgTime > lastRead)
              ) {
                const senderName = String(m.senderName ?? ticket.callsign);
                const body = String(m.body ?? '').slice(0, 90);
                pushNotification(
                  {
                    kind: 'new-message',
                    title: `Сообщение игрока · ${ticket.ticketCode}`,
                    body: `${senderName}: ${body}`,
                    ticketId: ticket.id,
                    ticketCode: ticket.ticketCode,
                    targetView: 'officer-desk',
                  },
                  `officer-msg-catchup-${ticket.id}-${lastDoc.id}`,
                  msgTime || undefined
                );
              }
            }
            return;
          }

          for (const change of msgSnap.docChanges()) {
            if (change.type === 'added' && !seenMsgs.has(change.doc.id)) {
              seenMsgs.add(change.doc.id);
              const m = change.doc.data();
              const senderUid = String(m.senderUid ?? '');
              const senderRole = String(m.senderRole ?? '');
              if (senderUid !== user.uid && senderRole === 'applicant') {
                const senderName = String(m.senderName ?? ticket.callsign);
                const body = String(m.body ?? '').slice(0, 90);
                pushNotification(
                  {
                    kind: 'new-message',
                    title: `Ответ игрока · ${ticket.ticketCode}`,
                    body: `${senderName}: ${body}`,
                    ticketId: ticket.id,
                    ticketCode: ticket.ticketCode,
                    targetView: 'officer-desk',
                  },
                  `officer-msg-live-${ticket.id}-${change.doc.id}`
                );
              }
            }
          }
        },
        () => {
          // ignore
        }
      );

      officerThreadUnsubs.set(ticket.id, unsub);
    };

    const qAll = query(collection(db, 'tickets'), orderBy('createdAt', 'desc'));
    const unsubAll = onSnapshot(
      qAll,
      (snap) => {
        const list: TicketSummary[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ticketCode: String(data.ticketCode ?? ''),
            callsign: String(data.callsign ?? ''),
            targetSquad: (data.targetSquad as TargetSquad) ?? 'collector',
            status: (data.status as TicketStatus) ?? 'pending',
            applicantUid: String(data.applicantUid ?? ''),
            createdAtMs: toMs(data.createdAt),
            updatedAtMs: toMs(data.updatedAt),
          };
        });

        if (!initialized) {
          list.forEach((t) => {
            seenTicketIds.add(t.id);
            const lastRead = readMapRef.current[t.id] ?? 0;
            // Offline catch-up for pending tickets that haven't been read by this admin yet
            if (
              t.applicantUid !== user.uid &&
              t.status === 'pending' &&
              (lastRead === 0 || t.createdAtMs > lastRead)
            ) {
              pushNotification(
                {
                  kind: 'new-ticket',
                  title: `Ожидает разбора · ${t.ticketCode}`,
                  body: `${t.callsign} (${SQUAD_LABELS[t.targetSquad] ?? t.targetSquad})`,
                  ticketId: t.id,
                  ticketCode: t.ticketCode,
                  targetView: 'officer-desk',
                },
                `officer-ticket-catchup-${t.id}`,
                t.createdAtMs || undefined
              );
            }
          });
          initialized = true;
        } else {
          for (const change of snap.docChanges()) {
            if (change.type === 'added' && !seenTicketIds.has(change.doc.id)) {
              seenTicketIds.add(change.doc.id);
              const data = change.doc.data();
              const applicantUid = String(data.applicantUid ?? '');
              if (applicantUid !== user.uid) {
                const code = String(data.ticketCode ?? '');
                const callsign = String(data.callsign ?? 'Игрок');
                const squad = (data.targetSquad as TargetSquad) ?? 'collector';
                pushNotification(
                  {
                    kind: 'new-ticket',
                    title: `Новый тикет ${code}`,
                    body: `${callsign} подал заявку (${SQUAD_LABELS[squad] ?? squad})`,
                    ticketId: change.doc.id,
                    ticketCode: code,
                    targetView: 'officer-desk',
                  },
                  `officer-ticket-live-${change.doc.id}`
                );
              }
            }
          }
        }

        // Watch up to 25 most recent tickets for applicant messages
        list.slice(0, 25).forEach((t) => attachOfficerThreadWatcher(t));
      },
      () => {
        // ignore
      }
    );

    return () => {
      unsubAll();
      officerThreadUnsubs.forEach((u) => u());
      officerThreadUnsubs.clear();
    };
  }, [authReady, user, isOfficer, pushNotification]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title =
      unreadCount > 0
        ? `(${unreadCount}) Клан Микуево — Заявки и тикеты`
        : 'Клан Микуево — Заявки и тикеты';
  }, [unreadCount]);

  return {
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
  };
}
