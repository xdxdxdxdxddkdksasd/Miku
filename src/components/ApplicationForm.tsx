import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Hammer,
  LogOut,
  Pickaxe,
  Sprout,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { SQUAD_LABELS, type ActiveSquad } from '../types';
import {
  FIELD_LIMITS,
  generateTicketCode,
  sanitizeString,
  validateTicketForm,
} from '../utils/validation';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PixelAvatar } from './PixelAvatar';

interface ApplicationFormProps {
  user: User | null;
  authReady: boolean;
  selectedSquad: ActiveSquad;
  onSelectSquad: (squad: ActiveSquad) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onTicketCreated: (ticketId: string) => void;
}

const PLAYTIME_OPTIONS = ['Утро', 'День', 'Вечер', 'Ночь', 'Свободный'] as const;

const EXPERIENCE_LEVELS = [
  'Играю недавно',
  'Уверенный игрок',
  'Опытный ветеран',
] as const;

const ROLE_SKILLS: Record<ActiveSquad, string[]> = {
  collector: [
    'Шахты и незерит',
    'Поиск элитр и данжей',
    'Фарм дерева и камня',
    'Сортировка шалкеров',
  ],
  farmer: [
    'Фермы мобов и XP',
    'Трейды с жителями',
    'Автофермы еды',
    'Зельеварение',
  ],
  builder: [
    'Дома и декор',
    'Ландшафт и дороги',
    'Редстоун и сортировки',
    'Схемы Litematica',
  ],
};

const ROLE_ICONS: Record<ActiveSquad, typeof Pickaxe> = {
  collector: Pickaxe,
  farmer: Sprout,
  builder: Hammer,
};

export function ApplicationForm({
  user,
  authReady,
  selectedSquad,
  onSelectSquad,
  onSignIn,
  onSignOut,
  onTicketCreated,
}: ApplicationFormProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [callsign, setCallsign] = useState('');
  const [contact, setContact] = useState('');
  const [age, setAge] = useState(16);
  const [timezonePrime, setTimezonePrime] = useState<string>('Вечер');
  const [targetSquad, setTargetSquad] = useState<ActiveSquad>(selectedSquad);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([
    ROLE_SKILLS[selectedSquad][0],
  ]);
  const [expLevel, setExpLevel] = useState<string>(EXPERIENCE_LEVELS[1]);
  const [experience, setExperience] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setTargetSquad(selectedSquad);
    setSelectedSkills([ROLE_SKILLS[selectedSquad][0]]);
  }, [selectedSquad]);

  const handleSquadChange = (squad: ActiveSquad) => {
    setTargetSquad(squad);
    onSelectSquad(squad);
    setSelectedSkills([ROLE_SKILLS[squad][0]]);
  };

  const toggleSkill = (skill: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const applyDraftFromSkills = () => {
    const skillsText =
      selectedSkills.length > 0
        ? selectedSkills.join(', ').toLowerCase()
        : 'общие задачи клана';
    const draft = `Иду в клан как ${SQUAD_LABELS[targetSquad].toLowerCase()} (${expLevel.toLowerCase()}). Лучше всего получается: ${skillsText}. Хочу играть вместе с командой «Микуево».`;
    setExperience((prev) => (prev.trim() ? `${prev.trim()}\n${draft}` : draft));
  };

  const composedGameAndRole = useMemo(() => {
    const base = SQUAD_LABELS[targetSquad];
    const extra = selectedSkills.slice(0, 2).join(', ');
    return sanitizeString(
      extra ? `${base} · ${extra}` : `${base} · ${expLevel}`,
      FIELD_LIMITS.gameAndRole.max
    );
  }, [targetSquad, selectedSkills, expLevel]);

  const readinessChecks = useMemo(
    () => [
      { label: 'Ник указан', done: callsign.trim().length >= FIELD_LIMITS.callsign.min },
      { label: 'Навыки выбраны', done: selectedSkills.length > 0 },
      { label: 'Рассказ о себе', done: experience.trim().length >= FIELD_LIMITS.experience.min },
      { label: 'Контакт готов', done: contact.trim().length >= FIELD_LIMITS.contact.min },
    ],
    [callsign, selectedSkills.length, experience, contact]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!user) {
      setStep(3);
      setFormError('Войди через Google, чтобы тикет привязался к твоему аккаунту.');
      return;
    }

    if (!user.emailVerified || !user.email) {
      setFormError('Нужен подтверждённый Google-аккаунт.');
      return;
    }

    const callsignClean = callsign.trim();
    if (
      callsignClean.length < FIELD_LIMITS.callsign.min ||
      callsignClean.length > FIELD_LIMITS.callsign.max
    ) {
      setStep(1);
      setFormError('Укажи свой ник в Minecraft (от 2 символов).');
      return;
    }

    const expClean = experience.trim();
    if (expClean.length < FIELD_LIMITS.experience.min) {
      setStep(2);
      setFormError(
        'Напиши хотя бы 10 символов о себе (можно нажать кнопку автозаполнения по навыкам).'
      );
      return;
    }

    const contactClean = contact.trim();
    if (contactClean.length < FIELD_LIMITS.contact.min) {
      setStep(3);
      setFormError('Укажи Discord или Telegram для связи.');
      return;
    }

    const validationError = validateTicketForm({
      callsign,
      contact,
      age,
      targetSquad,
      experience,
      portfolioUrl,
    });

    if (validationError) {
      setFormError(validationError);
      return;
    }

    const skillsPrefix =
      selectedSkills.length > 0
        ? `Навыки: ${selectedSkills.join(', ')} (${expLevel}).\n\n`
        : `Уровень: ${expLevel}.\n\n`;
    const fullExperience = sanitizeString(
      `${skillsPrefix}${expClean}`,
      FIELD_LIMITS.experience.max
    );
    const ticketCode = generateTicketCode();
    const cleanNick = sanitizeString(callsign, FIELD_LIMITS.callsign.max);
    const cleanContact = sanitizeString(contact, FIELD_LIMITS.contact.max);

    setSubmitting(true);
    try {
      const docRef = await addDoc(collection(db, 'tickets'), {
        ticketCode,
        applicantUid: user.uid,
        applicantEmail: sanitizeString(user.email, FIELD_LIMITS.email.max),
        callsign: cleanNick,
        contact: cleanContact,
        age,
        timezonePrime: sanitizeString(timezonePrime, FIELD_LIMITS.timezonePrime.max),
        targetSquad,
        gameAndRole: composedGameAndRole,
        hoursPlayed: 0,
        experience: fullExperience,
        portfolioUrl: sanitizeString(portfolioUrl, FIELD_LIMITS.portfolioUrl.max),
        notifyByEmail: false,
        status: 'pending',
        assignedClan: '',
        decisionNote: '',
        reviewedByUid: '',
        reviewedByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      onTicketCreated(docRef.id);
    } catch (err) {
      setFormError('Не удалось отправить заявку. Проверь поля и попробуй ещё раз.');
      handleFirestoreError(err, OperationType.CREATE, 'tickets');
    } finally {
      setSubmitting(false);
    }
  };

  const ActiveRoleIcon = ROLE_ICONS[targetSquad];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Interactive 3-Step Builder */}
      <div className="lg:col-span-7 miku-card rounded-2xl p-6 sm:p-8 space-y-6">
        {/* Interactive Step Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E5F2F1] dark:border-[#243B40]">
          <div className="grid grid-cols-3 gap-1.5 w-full sm:w-auto flex-1 bg-[#EFF9F8] dark:bg-[#122125] p-1 rounded-xl border border-[#D4ECEA] dark:border-[#243F44]">
            {(
              [
                [1, '01. Профиль'],
                [2, '02. Навыки'],
                [3, '03. Отправка'],
              ] as [1 | 2 | 3, string][]
            ).map(([idx, label]) => {
              const active = step === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setStep(idx);
                  }}
                  className={`py-2 px-2.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap truncate ${
                    active
                      ? 'bg-[#5CD6CD] text-[#083532] shadow-[0_4px_12px_-4px_rgba(57,197,187,0.55)]'
                      : 'text-[#587478] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {authReady && user && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#587478] dark:text-[#9AB8BB] hover:text-[#1D2F33] dark:hover:text-white bg-[#F5FBFB] dark:bg-[#132227] border border-[#DCEEEB] dark:border-[#264146] rounded-lg px-3 py-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="max-w-[120px] truncate">{user.displayName || user.email}</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {step === 1 && (
            <div className="space-y-5">
              {/* Visual Role Cards */}
              <div>
                <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-2">
                  Кем хочешь играть в клане
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(['collector', 'farmer', 'builder'] as ActiveSquad[]).map((sq) => {
                    const active = targetSquad === sq;
                    const Icon = ROLE_ICONS[sq];
                    return (
                      <button
                        key={sq}
                        type="button"
                        onClick={() => handleSquadChange(sq)}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                          active
                            ? 'bg-[#E8F9F8] dark:bg-[#163337] border-[#47CFC5] text-[#083532] dark:text-[#EAF6F6] shadow-[0_8px_20px_-12px_rgba(57,197,187,0.55)]'
                            : 'bg-[#F9FDFD] dark:bg-[#122024] border-[#DCEEEB] dark:border-[#253D42] text-[#4E696D] dark:text-[#A5C3C6] hover:border-[#7DE0D8]'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#5CD6CD] text-[#083532]'
                              : 'bg-white dark:bg-[#182B30] border border-[#DCEEEB] dark:border-[#29464B] text-[#0E837B] dark:text-[#7DE0D8]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-sm font-bold whitespace-nowrap">
                          {SQUAD_LABELS[sq]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Nickname */}
              <div>
                <label
                  htmlFor="callsign"
                  className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5"
                >
                  Твой ник в Minecraft
                </label>
                <input
                  id="callsign"
                  type="text"
                  required
                  minLength={FIELD_LIMITS.callsign.min}
                  maxLength={FIELD_LIMITS.callsign.max}
                  value={callsign}
                  onChange={(e) => setCallsign(e.target.value)}
                  placeholder="Например, MikuCraft39"
                  className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-4 py-3 text-sm font-semibold text-[#1D2F33] dark:text-[#EAF6F6] placeholder:text-[#90AAAC] dark:placeholder:text-[#5F7E82] transition-colors"
                />
              </div>

              {/* Interactive Age Stepper / Slider */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="age-range"
                    className="text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8]"
                  >
                    Возраст
                  </label>
                  <span className="font-mono text-sm font-bold text-[#0E837B] dark:text-[#6EE0D8] tabular-nums">
                    {age} лет
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <input
                    id="age-range"
                    type="range"
                    min={FIELD_LIMITS.age.min}
                    max={35}
                    value={Math.min(age, 35)}
                    onChange={(e) => setAge(Number(e.target.value))}
                    className="flex-1 accent-[#39C5BB] cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    {[14, 16, 18, 21].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAge(preset)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                          age === preset
                            ? 'bg-[#5CD6CD] border-[#47CFC5] text-[#083532]'
                            : 'bg-[#F8FCFC] dark:bg-[#122024] border-[#DCEEEB] dark:border-[#264146] text-[#587478] dark:text-[#96B4B7] hover:border-[#7DE0D8]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Playtime Selector */}
              <div>
                <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-2">
                  Когда обычно заходишь играть
                </label>
                <div className="flex flex-wrap gap-2">
                  {PLAYTIME_OPTIONS.map((slot) => {
                    const active = timezonePrime === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTimezonePrime(slot)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#5CD6CD] border-[#47CFC5] text-[#083532]'
                            : 'bg-[#F8FCFC] dark:bg-[#122024] border-[#DCEEEB] dark:border-[#264146] text-[#4E696D] dark:text-[#A5C3C6] hover:border-[#7DE0D8]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setStep(2);
                  }}
                  className="inline-flex items-center gap-2 bg-[#EAF9F8] dark:bg-[#163236] hover:bg-[#5CD6CD] text-[#0E6D66] dark:text-[#7DE0D8] hover:text-[#083532] border border-[#C3EAE6] dark:border-[#2B5358] hover:border-[#47CFC5] text-xs font-bold px-5 py-3 rounded-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  <span>Дальше: навыки и опыт</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              {/* Role-specific Interactive Skill Tiles */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8]">
                    Что лучше всего получается ({SQUAD_LABELS[targetSquad]})
                  </label>
                  <span className="text-xs text-[#708B8F] dark:text-[#86A6A9]">
                    Можно выбрать несколько
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ROLE_SKILLS[targetSquad].map((skill) => {
                    const checked = selectedSkills.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleSkill(skill)}
                        className={`px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                          checked
                            ? 'bg-[#E8F9F8] dark:bg-[#163337] border-[#47CFC5] text-[#083532] dark:text-[#EAF6F6]'
                            : 'bg-[#F8FCFC] dark:bg-[#122024] border-[#DCEEEB] dark:border-[#264146] text-[#4E696D] dark:text-[#A5C3C6] hover:border-[#7DE0D8]'
                        }`}
                      >
                        <span className="truncate">{skill}</span>
                        {checked && (
                          <Check className="w-3.5 h-3.5 text-[#0E837B] dark:text-[#6EE0D8] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Experience Level */}
              <div>
                <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-2">
                  Опыт в Minecraft
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {EXPERIENCE_LEVELS.map((lvl) => {
                    const active = expLevel === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setExpLevel(lvl)}
                        className={`py-2.5 px-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer truncate ${
                          active
                            ? 'bg-[#5CD6CD] border-[#47CFC5] text-[#083532]'
                            : 'bg-[#F8FCFC] dark:bg-[#122024] border-[#DCEEEB] dark:border-[#264146] text-[#4E696D] dark:text-[#A5C3C6] hover:border-[#7DE0D8]'
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Story / About */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="experience"
                    className="text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8]"
                  >
                    Расскажи немного о себе
                  </label>
                  <button
                    type="button"
                    onClick={applyDraftFromSkills}
                    className="text-xs font-semibold text-[#C63D7D] dark:text-[#F29BC3] hover:underline cursor-pointer"
                  >
                    Собрать текст из тегов
                  </button>
                </div>
                <textarea
                  id="experience"
                  rows={4}
                  required
                  minLength={FIELD_LIMITS.experience.min}
                  maxLength={FIELD_LIMITS.experience.max}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="На каких серверах играл, какие проекты любишь делать и почему решил зайти в «Микуево»..."
                  className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-4 py-3 text-sm text-[#1D2F33] dark:text-[#EAF6F6] placeholder:text-[#90AAAC] dark:placeholder:text-[#5F7E82] resize-y transition-colors"
                />
                <div className="flex justify-end mt-1">
                  <span className="text-xs font-mono text-[#7E9699] dark:text-[#86A6A9] tabular-nums">
                    {experience.length}/{FIELD_LIMITS.experience.max}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="portfolio"
                  className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5"
                >
                  Скрины построек или ссылки (если есть)
                </label>
                <input
                  id="portfolio"
                  type="text"
                  maxLength={FIELD_LIMITS.portfolioUrl.max}
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-4 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6] placeholder:text-[#90AAAC] dark:placeholder:text-[#5F7E82] transition-colors"
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#587478] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white px-3 py-2 rounded-lg cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Назад</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setStep(3);
                  }}
                  className="inline-flex items-center gap-2 bg-[#EAF9F8] dark:bg-[#163236] hover:bg-[#5CD6CD] text-[#0E6D66] dark:text-[#7DE0D8] hover:text-[#083532] border border-[#C3EAE6] dark:border-[#2B5358] hover:border-[#47CFC5] text-xs font-bold px-5 py-3 rounded-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  <span>Дальше: контакт и отправка</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="contact"
                  className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5"
                >
                  Куда написать ответ (Discord или Telegram)
                </label>
                <input
                  id="contact"
                  type="text"
                  required
                  minLength={FIELD_LIMITS.contact.min}
                  maxLength={FIELD_LIMITS.contact.max}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Например, ds: miku_fan или @telegram"
                  className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:bg-white dark:focus:bg-[#16272C] focus:border-[#47CFC5] focus:outline-none rounded-xl px-4 py-3 text-sm font-semibold text-[#1D2F33] dark:text-[#EAF6F6] placeholder:text-[#90AAAC] dark:placeholder:text-[#5F7E82] transition-colors"
                />
              </div>

              <div className="bg-[#F4FBFB] dark:bg-[#122024] border border-[#DCEEEB] dark:border-[#264146] rounded-xl p-4 space-y-1.5 text-xs text-[#4E696D] dark:text-[#A5C3C6]">
                <p className="font-bold text-[#1D2F33] dark:text-[#EAF6F6]">Что будет после отправки:</p>
                <p>
                  Заявка сохранится как твой личный тикет и сразу попадёт на рассмотрение администрации. В разделе «Мои тикеты» придут живые уведомления об ответе, а пока ждёшь — можно поиграть в змейку.
                </p>
              </div>

              {formError && (
                <div className="p-3.5 rounded-xl bg-[#FDF3F8] dark:bg-[#311C2A] border border-[#F0B8D4] dark:border-[#5D314A] text-xs font-semibold text-[#B43571] dark:text-[#F29BC3]">
                  {formError}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#587478] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white px-3 py-2 rounded-lg cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Назад</span>
                </button>

                {!authReady ? (
                  <span className="text-xs text-[#587478] dark:text-[#96B4B7]">
                    Проверяем сессию...
                  </span>
                ) : user ? (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] disabled:opacity-50 text-[#083532] text-sm font-bold px-6 py-3 rounded-xl shadow-[0_10px_24px_-8px_rgba(57,197,187,0.65)] transition-all cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>{submitting ? 'Отправляем...' : 'Отправить тикет в Микуево'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <GoogleSignInButton
                    label="Войти через Google и отправить"
                    onClick={onSignIn}
                  />
                )}
              </div>
            </div>
          )}

          {step !== 3 && formError && (
            <div className="p-3.5 rounded-xl bg-[#FDF3F8] dark:bg-[#311C2A] border border-[#F0B8D4] dark:border-[#5D314A] text-xs font-semibold text-[#B43571] dark:text-[#F29BC3]">
              {formError}
            </div>
          )}
        </form>
      </div>

      {/* Right: Soft Frosted Pearl-Mint Vocaloid Candidate Pass Preview */}
      <div className="lg:col-span-5 space-y-4">
        <div className="miku-pass-card rounded-2xl p-6 sm:p-7 text-[#1D2F33] dark:text-[#EAF6F6] space-y-6">
          <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#CBE6E4] dark:border-[#2B4B50]">
            <div className="flex items-center gap-3.5 min-w-0">
              <PixelAvatar seed={callsign} />
              <div className="min-w-0">
                <p className="text-[11px] font-mono font-semibold text-[#0E837B] dark:text-[#6EE0D8] tracking-wider">
                  Пропуск кандидата · 01
                </p>
                <p className="font-display text-xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] truncate mt-0.5">
                  {callsign.trim() || 'Новый игрок'}
                </p>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#132227] border border-[#C3EAE6] dark:border-[#2A4B50] flex items-center justify-center text-[#0E837B] dark:text-[#7DE0D8] shrink-0 shadow-sm">
              <ActiveRoleIcon className="w-5 h-5" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-[#6B8689] dark:text-[#88A9AC] mb-1">Роль в клане</p>
              <p className="font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                {SQUAD_LABELS[targetSquad]}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B8689] dark:text-[#88A9AC] mb-1">Возраст</p>
              <p className="font-mono font-bold text-[#0E837B] dark:text-[#6EE0D8] tabular-nums">
                {age} лет
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B8689] dark:text-[#88A9AC] mb-1">Прайм-тайм</p>
              <p className="font-semibold text-[#1D2F33] dark:text-[#EAF6F6]">{timezonePrime}</p>
            </div>
            <div>
              <p className="text-xs text-[#6B8689] dark:text-[#88A9AC] mb-1">Опыт</p>
              <p className="font-semibold text-[#1D2F33] dark:text-[#EAF6F6] truncate">
                {expLevel}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#CBE6E4] dark:border-[#2B4B50] space-y-2">
            <p className="text-xs text-[#6B8689] dark:text-[#88A9AC]">Выбранные навыки</p>
            <p className="text-xs font-semibold text-[#2A4A4F] dark:text-[#B9D5D8] leading-relaxed">
              {selectedSkills.length > 0 ? selectedSkills.join(' · ') : 'Ещё не выбраны'}
            </p>
          </div>

          <div className="pt-4 border-t border-[#CBE6E4] dark:border-[#2B4B50] flex items-center justify-between gap-4 text-xs">
            <span className="font-mono text-[#5E777B] dark:text-[#96B4B7] truncate">
              {contact.trim() || 'Контакт не указан'}
            </span>
            <span className="font-mono text-[#C63D7D] dark:text-[#F29BC3] font-bold shrink-0">
              MIKUEVO
            </span>
          </div>
        </div>

        {/* Readiness indicator strip */}
        <div className="miku-card rounded-2xl p-4 grid grid-cols-2 gap-2.5 text-xs">
          {readinessChecks.map((item) => (
            <div key={item.label} className="flex items-center gap-2">
              <span
                className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 ${
                  item.done
                    ? 'bg-[#5CD6CD] text-[#083532]'
                    : 'bg-[#EEF6F6] dark:bg-[#17282D] text-[#9AB5B7] dark:text-[#4F6E72]'
                }`}
              >
                <Check className="w-3 h-3" />
              </span>
              <span
                className={
                  item.done
                    ? 'font-semibold text-[#1D2F33] dark:text-[#EAF6F6]'
                    : 'text-[#708B8F] dark:text-[#7D9C9F]'
                }
              >
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
