import type { Timestamp } from 'firebase/firestore';

export type TargetSquad = 'collector' | 'farmer' | 'builder' | 'pvp' | 'farm';

export type ActiveSquad = 'collector' | 'farmer' | 'builder';

export type TicketStatus = 'pending' | 'in_review' | 'accepted' | 'rejected';

export type SnakeSpeedTier = 'chill' | 'normal' | 'fast';

export interface Ticket {
  id: string;
  ticketCode: string;
  applicantUid: string;
  applicantEmail: string;
  callsign: string;
  contact: string;
  age: number;
  timezonePrime: string;
  targetSquad: TargetSquad;
  gameAndRole: string;
  hoursPlayed: number;
  experience: string;
  portfolioUrl: string;
  notifyByEmail?: boolean;
  status: TicketStatus;
  assignedClan: string;
  decisionNote: string;
  reviewedByUid: string;
  reviewedByName: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  ticketApplicantUid: string;
  senderUid: string;
  senderName: string;
  senderRole: 'applicant' | 'officer';
  body: string;
  createdAt: Timestamp | null;
}

export interface AdminOfficer {
  uid: string;
  callsign: string;
  roleTitle: string;
  addedByUid: string;
  createdAt: Timestamp | null;
}

export interface SnakeScoreEntry {
  uid: string;
  callsign: string;
  score: number;
  speed: SnakeSpeedTier;
  gamesPlayed: number;
  updatedAt: Timestamp | null;
}

export interface FunFact {
  id: string;
  text: string;
  category: string;
  authorName: string;
  addedByUid: string;
  createdAt: Timestamp | null;
}

export interface AppNotification {
  id: string;
  kind: 'new-ticket' | 'new-message' | 'status-change';
  title: string;
  body: string;
  ticketId: string;
  ticketCode: string;
  targetView: 'my-tickets' | 'officer-desk';
  createdAtMs: number;
  read: boolean;
}

export type AppView =
  | 'landing'
  | 'rules'
  | 'roles'
  | 'facts'
  | 'my-tickets'
  | 'officer-desk';

export type ThemeMode = 'light' | 'dark';

export const SQUAD_LABELS: Record<TargetSquad, string> = {
  collector: 'Сборщик',
  farmer: 'Фармер',
  builder: 'Строитель',
  pvp: 'Сборщик',
  farm: 'Фармер',
};

export const SNAKE_SPEED_LABELS: Record<SnakeSpeedTier, string> = {
  chill: 'Чилл',
  normal: 'Норм',
  fast: 'Турбо',
};

export const ASSIGNED_CLAN_PRESETS: string[] = [
  'Микуево — Основной состав',
  'Микуево — Сборщики',
  'Микуево — Фермеры',
  'Микуево — Строители',
];

export const STATUS_LABELS: Record<TicketStatus, string> = {
  pending: 'На рассмотрении',
  in_review: 'Смотрят тикет',
  accepted: 'Принят в клан',
  rejected: 'Отказ',
};
