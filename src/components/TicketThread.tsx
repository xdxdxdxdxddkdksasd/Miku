import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type { Ticket, TicketMessage } from '../types';
import { FIELD_LIMITS, sanitizeString } from '../utils/validation';
import { formatTimestamp } from './StatusText';

interface TicketThreadProps {
  ticket: Ticket;
  currentUid: string;
  currentDisplayName: string;
  viewerRole: 'applicant' | 'officer';
}

export function TicketThread({
  ticket,
  currentUid,
  currentDisplayName,
  viewerRole,
}: TicketThreadProps) {
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const messagesPath = `tickets/${ticket.id}/messages`;
    const q =
      viewerRole === 'applicant'
        ? query(
            collection(db, messagesPath),
            where('ticketApplicantUid', '==', currentUid)
          )
        : query(collection(db, messagesPath), orderBy('createdAt', 'asc'));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: TicketMessage[] = snap.docs
          .map((docSnap): TicketMessage => {
            const data = docSnap.data();
            return {
              id: docSnap.id,
              ticketId: String(data.ticketId ?? ticket.id),
              ticketApplicantUid: String(data.ticketApplicantUid ?? ticket.applicantUid),
              senderUid: String(data.senderUid ?? ''),
              senderName: String(data.senderName ?? 'Игрок'),
              senderRole: data.senderRole === 'officer' ? 'officer' : 'applicant',
              body: String(data.body ?? ''),
              createdAt: data.createdAt ?? null,
            };
          })
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            const tb = b.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            return ta - tb;
          });
        setMessages(list);
      },
      (err) => {
        setErrorMsg('Не удалось загрузить историю сообщений.');
        handleFirestoreError(err, OperationType.LIST, messagesPath);
      }
    );

    return () => unsub();
  }, [ticket.id, ticket.applicantUid, viewerRole, currentUid]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeString(body, FIELD_LIMITS.messageBody.max);
    if (cleaned.length < FIELD_LIMITS.messageBody.min) return;

    setSending(true);
    setErrorMsg(null);
    const messagesPath = `tickets/${ticket.id}/messages`;
    const senderNameClean = sanitizeString(currentDisplayName || 'Игрок', 64);

    try {
      await addDoc(collection(db, messagesPath), {
        ticketId: ticket.id,
        ticketApplicantUid: ticket.applicantUid,
        senderUid: currentUid,
        senderName: senderNameClean,
        senderRole: viewerRole,
        body: cleaned,
        createdAt: serverTimestamp(),
      });
      setBody('');
    } catch (err) {
      setErrorMsg('Не удалось отправить сообщение.');
      handleFirestoreError(err, OperationType.CREATE, messagesPath);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="pt-6 border-t border-[#E5F2F1] dark:border-[#243B40]">
      <div className="flex items-center justify-between mb-4">
        <h4 className="font-display text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
          Чат по тикету
        </h4>
        <span className="text-xs font-mono text-[#6E888C] dark:text-[#8EB0B3] tabular-nums">
          Сообщений: {messages.length}
        </span>
      </div>

      <div className="space-y-3 mb-5 max-h-72 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <p className="text-sm text-[#5E777B] dark:text-[#96B4B7] py-4 border-y border-[#E5F2F1] dark:border-[#243B40]">
            Сообщений пока нет. Сюда можно дописать детали или дождаться ответа от клана.
          </p>
        ) : (
          messages.map((msg) => {
            const isOfficerMsg = msg.senderRole === 'officer';
            return (
              <div
                key={msg.id}
                className={`p-4 rounded-xl border ${
                  isOfficerMsg
                    ? 'bg-[#EAF9F8] dark:bg-[#152E32] border-[#7DE0D8] dark:border-[#2C565C]'
                    : 'bg-[#F8FCFC] dark:bg-[#132125] border-[#DCEEEB] dark:border-[#253D42]'
                }`}
              >
                <div className="flex items-center justify-between gap-4 mb-1.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-[#1D2F33] dark:text-[#EAF6F6] truncate">
                      {msg.senderName}
                    </span>
                    <span aria-hidden="true" className="text-[#9AB9BC] dark:text-[#4F6D70]">
                      ·
                    </span>
                    <span
                      className={
                        isOfficerMsg
                          ? 'font-semibold text-[#0E837B] dark:text-[#6EE0D8]'
                          : 'text-[#5E777B] dark:text-[#96B4B7]'
                      }
                    >
                      {isOfficerMsg ? 'Админ Микуево' : 'Кандидат'}
                    </span>
                  </div>
                  <span className="font-mono text-[#6E888C] dark:text-[#89A7AA] tabular-nums whitespace-nowrap shrink-0">
                    {formatTimestamp(msg.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-[#2E464A] dark:text-[#D5EAEB] leading-relaxed whitespace-pre-wrap break-words">
                  {msg.body}
                </p>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2.5">
        <input
          type="text"
          value={body}
          maxLength={FIELD_LIMITS.messageBody.max}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            viewerRole === 'officer'
              ? 'Ответить игроку...'
              : 'Написать сообщение по заявке...'
          }
          className="flex-1 bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6] placeholder:text-[#90AAAC] dark:placeholder:text-[#5F7E82] transition-colors"
        />
        <button
          type="submit"
          disabled={sending || body.trim().length === 0}
          className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] disabled:opacity-45 text-[#083532] text-sm font-bold px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sending ? 'Отправка...' : 'Отправить'}</span>
        </button>
      </form>
      {errorMsg && (
        <p className="text-xs font-semibold text-[#C63D7D] dark:text-[#F29BC3] mt-2">{errorMsg}</p>
      )}
    </div>
  );
}
