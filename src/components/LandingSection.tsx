import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Compass,
  Layers,
  MessageSquareText,
  Music2,
  Pickaxe,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import type { ActiveSquad, ThemeMode } from '../types';
import { ApplicationForm } from './ApplicationForm';
import { SnakeGame } from './SnakeGame';

interface LandingSectionProps {
  user: User | null;
  authReady: boolean;
  theme: ThemeMode;
  selectedSquad: ActiveSquad;
  onSelectSquad: (squad: ActiveSquad) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onTicketCreated: (ticketId: string) => void;
  onScrollToApply: () => void;
  onOpenRoles: () => void;
  onOpenMyTickets: () => void;
}

const HERO_IMAGE = './src/assets/images/miku_clan_hero_1796128239931.jpg';

function ShowcaseImage({
  src,
  alt,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative w-full h-full bg-gradient-to-br from-[#ECF9F8] via-[#FAFDFD] to-[#FDF1F7] dark:from-[#15282C] dark:via-[#122125] dark:to-[#241A24] overflow-hidden">
      {!failed ? (
        <>
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover object-center transition-all duration-300 group-hover:scale-[1.03] dark:brightness-[0.86] dark:contrast-[1.05]"
          />
          <div
            aria-hidden="true"
            className="hidden dark:block absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#182B30]/90 via-[#182B30]/35 to-transparent pointer-events-none"
          />
        </>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-white dark:bg-[#17282D] border border-[#DCEEEB] dark:border-[#294B50] flex items-center justify-center text-[#0E837B] dark:text-[#7DE0D8]">
            <Music2 className="w-6 h-6" />
          </div>
          <p className="font-display text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
            {fallbackTitle}
          </p>
        </div>
      )}
    </div>
  );
}

export function LandingSection({
  user,
  authReady,
  theme,
  selectedSquad,
  onSelectSquad,
  onSignIn,
  onSignOut,
  onTicketCreated,
  onScrollToApply,
  onOpenRoles,
  onOpenMyTickets,
}: LandingSectionProps) {
  return (
    <div className="relative z-10">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#DCEEEB] dark:border-[#22383D]">
        <div className="relative z-10 max-w-[1160px] mx-auto px-6 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Editorial Column */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-8 py-2">
              <div className="space-y-6">
                <div className="flex items-center gap-3 text-xs font-mono font-semibold text-[#0E837B] dark:text-[#6EE0D8]">
                  <span>01</span>
                  <span aria-hidden="true" className="text-[#9AB9BC] dark:text-[#4F6D70]">·</span>
                  <span>Minecraft-клан · Набор открыт</span>
                </div>

                <h1 className="font-display text-4xl sm:text-5xl lg:text-[52px] font-bold tracking-tight leading-[1.08] text-[#1D2F33] dark:text-[#EAF6F6]">
                  Клан <span className="text-[#12988F] dark:text-[#5CD6CD]">«Микуево»</span>
                </h1>

                <p className="text-base sm:text-lg text-[#4E696D] dark:text-[#A8C5C8] leading-relaxed max-w-xl">
                  Уютное и активное Minecraft-сообщество в эстетике Хацунэ Мику. Строим общую базу, держим фермы и склады, играем без токсичности и отбираем новичков через живые тикеты.
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onScrollToApply}
                    className="inline-flex items-center gap-2.5 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-sm font-bold px-6 py-3.5 rounded-xl shadow-[0_12px_28px_-10px_rgba(57,197,187,0.65)] transition-all cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Заполнить анкету</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={onOpenRoles}
                    className="inline-flex items-center gap-2 bg-white/90 dark:bg-[#17272C] hover:bg-[#EDF9F8] dark:hover:bg-[#1C3238] text-[#1D2F33] dark:text-[#EAF6F6] border border-[#CBE6E4] dark:border-[#294A4F] text-sm font-semibold px-4 py-3.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Pickaxe className="w-4 h-4 text-[#0E837B] dark:text-[#6EE0D8]" />
                    <span>Роли клана</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenMyTickets}
                    className="inline-flex items-center gap-2 bg-white/90 dark:bg-[#17272C] hover:bg-[#EDF9F8] dark:hover:bg-[#1C3238] text-[#1D2F33] dark:text-[#EAF6F6] border border-[#CBE6E4] dark:border-[#294A4F] text-sm font-semibold px-4 py-3.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Мои тикеты</span>
                    <ArrowRight className="w-4 h-4 text-[#0E837B] dark:text-[#6EE0D8]" />
                  </button>
                </div>
              </div>

              {/* Clean 3-step workflow strip */}
              <div className="pt-6 border-t border-[#DCEEEB] dark:border-[#243B40] grid grid-cols-1 sm:grid-cols-3 gap-5">
                <button
                  type="button"
                  onClick={onOpenRoles}
                  className="text-left group cursor-pointer"
                >
                  <p className="font-mono text-xs font-semibold text-[#C63D7D] dark:text-[#F29BC3] tabular-nums">
                    01
                  </p>
                  <p className="text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6] group-hover:text-[#0E837B] dark:group-hover:text-[#6EE0D8] transition-colors mt-1">
                    Выбираешь роль →
                  </p>
                  <p className="text-xs text-[#5E777B] dark:text-[#8EB0B3] mt-0.5">
                    Сборщик, Фермер или Строитель
                  </p>
                </button>
                <div>
                  <p className="font-mono text-xs font-semibold text-[#0E837B] dark:text-[#6EE0D8] tabular-nums">
                    02
                  </p>
                  <p className="text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6] mt-1">
                    Собираешь пропуск
                  </p>
                  <p className="text-xs text-[#5E777B] dark:text-[#8EB0B3] mt-0.5">
                    Навыки, прайм-тайм и ник
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs font-semibold text-[#0E837B] dark:text-[#6EE0D8] tabular-nums">
                    03
                  </p>
                  <p className="text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6] mt-1">
                    Получаешь вердикт
                  </p>
                  <p className="text-xs text-[#5E777B] dark:text-[#8EB0B3] mt-0.5">
                    Уведомление и чат прямо на сайте
                  </p>
                </div>
              </div>
            </div>

            {/* Right Hatsune Miku Key-Visual Frame */}
            <div className="lg:col-span-6 flex">
              <div className="miku-card rounded-2xl p-3 sm:p-4 w-full flex flex-col justify-between gap-3 group">
                <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#E4F2F1] dark:border-[#2A474D]">
                  <ShowcaseImage
                    src={HERO_IMAGE}
                    alt="Хацунэ Мику с воксельным кубом клана Микуево"
                    fallbackTitle="Клан «Микуево» · 01"
                  />
                </div>

                <div className="px-2 py-1 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-display text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6] whitespace-nowrap">
                      МИКУЕВО
                    </span>
                    <span aria-hidden="true" className="text-[#9AB9BC] dark:text-[#4F6D70]">·</span>
                    <span className="text-xs text-[#5E777B] dark:text-[#96B4B7] truncate">
                      Вокалоид-эстетика &amp; Minecraft выживание
                    </span>
                  </div>
                  <div className="flex items-end gap-1 h-4 shrink-0" aria-hidden="true">
                    <span className="w-1 h-2 bg-[#7DE0D8] rounded-sm" />
                    <span className="w-1 h-4 bg-[#47CFC5] rounded-sm" />
                    <span className="w-1 h-2.5 bg-[#EB91BC] rounded-sm" />
                    <span className="w-1 h-3.5 bg-[#47CFC5] rounded-sm" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 01: Soft Pastel Bento Grid — About the Clan */}
      <section id="about" className="py-20 border-b border-[#DCEEEB] dark:border-[#22383D] bg-[#F6FBFB]/25 dark:bg-[#0E171A]/20">
        <div className="max-w-[1160px] mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-mono font-semibold text-[#0E837B] dark:text-[#6EE0D8] mb-2">
                01. О клане
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1D2F33] dark:text-[#EAF6F6]">
                Как устроено «Микуево»
              </h2>
            </div>
            <p className="text-sm text-[#5E777B] dark:text-[#96B4B7] max-w-md">
              Мы не гонимся за пустыми цифрами — важнее живой состав, общие постройки и добрая атмосфера.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-7 miku-card rounded-2xl p-7 sm:p-8 flex flex-col justify-between gap-6">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-xl bg-[#EAF9F8] dark:bg-[#163337] border border-[#C3EAE6] dark:border-[#294D52] flex items-center justify-center text-[#0E837B] dark:text-[#7DE0D8]">
                  <Layers className="w-5 h-5" />
                </div>
                <span className="font-mono text-xs text-[#7E9699] dark:text-[#7F9FA2]">База</span>
              </div>
              <div>
                <h3 className="font-display text-xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] mb-2">
                  Общая территория и масштабные проекты
                </h3>
                <p className="text-sm sm:text-base text-[#4E696D] dark:text-[#A8C5C8] leading-relaxed">
                  Мы строим единый клановый город со складами, хабом в Незере, автоматическими фермами и оформленными кварталами. Каждый участник вкладывается в общее пространство, а не прячется за тысячи блоков от команды.
                </p>
              </div>
            </div>

            <div className="md:col-span-5 miku-mint-card rounded-2xl p-7 sm:p-8 flex flex-col justify-between gap-6">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#132227] border border-[#C3EAE6] dark:border-[#2A4B50] flex items-center justify-center text-[#0E837B] dark:text-[#7DE0D8]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="font-mono text-xs text-[#C63D7D] dark:text-[#F29BC3] font-semibold">
                  01 · Правила
                </span>
              </div>
              <div>
                <h3 className="font-display text-xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] mb-2">
                  Своя атмосфера без токсичности
                </h3>
                <p className="text-sm text-[#436064] dark:text-[#B4CED0] leading-relaxed">
                  В «Микуево» ценят уважение и спокойную игру. Никакого грифа своих, воровства с сундуков или криков в войсе — просто тёплая компания и тематика Мику.
                </p>
              </div>
            </div>

            <div className="md:col-span-5 miku-blush-card rounded-2xl p-7 sm:p-8 flex flex-col justify-between gap-6">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#2A1C26] border border-[#F3D2E3] dark:border-[#4F2F42] flex items-center justify-center text-[#C63D7D] dark:text-[#F29BC3]">
                  <MessageSquareText className="w-5 h-5" />
                </div>
                <span className="font-mono text-xs text-[#C63D7D] dark:text-[#F29BC3]">Тикеты</span>
              </div>
              <div>
                <h3 className="font-display text-xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] mb-2">
                  Живой разбор каждой заявки
                </h3>
                <p className="text-sm text-[#5E4A56] dark:text-[#D9B8CA] leading-relaxed">
                  Твой тикет попадает напрямую к администрации клана, а сообщения и вердикты приходят в реальном времени прямо на сайте и в уведомлениях браузера.
                </p>
              </div>
            </div>

            <div className="md:col-span-7 miku-card rounded-2xl p-7 sm:p-8 flex flex-col justify-between gap-6">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-xl bg-[#EAF9F8] dark:bg-[#163337] border border-[#C3EAE6] dark:border-[#294D52] flex items-center justify-center text-[#0E837B] dark:text-[#7DE0D8]">
                  <Compass className="w-5 h-5" />
                </div>
                <span className="font-mono text-xs text-[#7E9699] dark:text-[#7F9FA2]">Решение</span>
              </div>
              <div>
                <h3 className="font-display text-xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] mb-2">
                  Прозрачный вердикт и ветка состава
                </h3>
                <p className="text-sm sm:text-base text-[#4E696D] dark:text-[#A8C5C8] leading-relaxed">
                  После рассмотрения ты сразу видишь результат в разделе «Мои тикеты»: в какой состав «Микуево» тебя зачислили и куда заходить в Discord, либо честный ответ, если пока не совпали.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 02: Interactive Candidate Pass & Application Builder */}
      <section id="apply" className="py-20 border-b border-[#DCEEEB] dark:border-[#22383D]">
        <div className="max-w-[1160px] mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-mono font-semibold text-[#C63D7D] dark:text-[#F29BC3] mb-2">
                02. Заявка в клан
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1D2F33] dark:text-[#EAF6F6]">
                Собери карточку кандидата
              </h2>
              <p className="text-sm sm:text-base text-[#4E696D] dark:text-[#A5C3C6] mt-2 leading-relaxed">
                Заполняй шаги слева и смотри, как обновляется твой пропуск в «Микуево» справа.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenRoles}
              className="text-xs font-bold text-[#0E837B] dark:text-[#6EE0D8] hover:underline whitespace-nowrap cursor-pointer shrink-0"
            >
              Подробнее про роли клана →
            </button>
          </div>

          <ApplicationForm
            user={user}
            authReady={authReady}
            selectedSquad={selectedSquad}
            onSelectSquad={onSelectSquad}
            onSignIn={onSignIn}
            onSignOut={onSignOut}
            onTicketCreated={onTicketCreated}
          />
        </div>
      </section>

      {/* Section 03: Miku Snake Mini-Game + Leaderboard */}
      <section id="snake" className="py-14 bg-white/30 dark:bg-[#111D21]/28">
        <div className="max-w-[1160px] mx-auto px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
            <div>
              <p className="text-xs font-mono font-semibold text-[#0E837B] dark:text-[#6EE0D8] mb-1">
                03. Мини-игра
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1D2F33] dark:text-[#EAF6F6]">
                Змейка «Микуево»
              </h2>
            </div>
            <p className="text-sm text-[#5E777B] dark:text-[#96B4B7]">
              Коротай время и ставь рекорды в общем топе, пока ждёшь ответа по заявке.
            </p>
          </div>

          <SnakeGame theme={theme} user={user} onSignIn={onSignIn} />
        </div>
      </section>
    </div>
  );
}
