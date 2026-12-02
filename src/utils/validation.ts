import type { ActiveSquad } from '../types';

// Exact constants synchronized with firebase-blueprint.json
export const FIELD_LIMITS = {
  ticketCode: { min: 8, max: 24, pattern: /^MKV-[0-9]{4,6}$/ },
  uid: { min: 1, max: 128, pattern: /^[a-zA-Z0-9_-]+$/ },
  email: { min: 3, max: 160 },
  callsign: { min: 2, max: 32 },
  contact: { min: 2, max: 64 },
  age: { min: 14, max: 80 },
  timezonePrime: { min: 2, max: 64 },
  gameAndRole: { min: 2, max: 80 },
  hoursPlayed: { min: 0, max: 50000 },
  experience: { min: 10, max: 1200 },
  portfolioUrl: { max: 256 },
  assignedClan: { max: 80 },
  decisionNote: { max: 800 },
  reviewedByName: { max: 64 },
  messageBody: { min: 1, max: 1000 },
  officerRoleTitle: { min: 2, max: 64 },
  staffId: { min: 1, max: 64, pattern: /^[a-zA-Z0-9_-]+$/ },
  staffRole: { min: 2, max: 48 },
  staffBio: { min: 4, max: 240 },
  funFactText: { min: 8, max: 220 },
  funFactCategory: { min: 2, max: 32 },
} as const;

export function generateTicketCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `MKV-${num}`;
}

export function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export interface TicketFormInput {
  callsign: string;
  contact: string;
  age: number;
  targetSquad: ActiveSquad;
  experience: string;
  portfolioUrl: string;
}

export function validateTicketForm(input: TicketFormInput): string | null {
  const callsign = input.callsign.trim();
  if (callsign.length < FIELD_LIMITS.callsign.min || callsign.length > FIELD_LIMITS.callsign.max) {
    return `Ник должен быть от ${FIELD_LIMITS.callsign.min} до ${FIELD_LIMITS.callsign.max} символов.`;
  }

  const contact = input.contact.trim();
  if (contact.length < FIELD_LIMITS.contact.min || contact.length > FIELD_LIMITS.contact.max) {
    return `Укажи Discord или Telegram (от ${FIELD_LIMITS.contact.min} символов).`;
  }

  if (!Number.isInteger(input.age) || input.age < FIELD_LIMITS.age.min || input.age > FIELD_LIMITS.age.max) {
    return `Возраст должен быть от ${FIELD_LIMITS.age.min} до ${FIELD_LIMITS.age.max} лет.`;
  }

  const exp = input.experience.trim();
  if (exp.length < FIELD_LIMITS.experience.min || exp.length > FIELD_LIMITS.experience.max) {
    return `Напиши о себе хотя бы ${FIELD_LIMITS.experience.min} символов.`;
  }

  const url = input.portfolioUrl.trim();
  if (url.length > FIELD_LIMITS.portfolioUrl.max) {
    return `Ссылка не должна быть длиннее ${FIELD_LIMITS.portfolioUrl.max} символов.`;
  }

  return null;
}
