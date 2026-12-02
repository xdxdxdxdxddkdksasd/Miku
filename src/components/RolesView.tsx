import {
  ArrowRight,
  Check,
  Hammer,
  Music2,
  Pickaxe,
  Sprout,
} from 'lucide-react';
import { useState } from 'react';
import type { ActiveSquad } from '../types';

interface RolesViewProps {
  selectedSquad: ActiveSquad;
  onPickRoleAndApply: (squad: ActiveSquad) => void;
}

interface RoleCardConfig {
  id: ActiveSquad;
  index: string;
  title: string;
  subtitle: string;
  description: string;
  tasks: string;
  perks: string[];
  image: string;
  imageAlt: string;
  icon: typeof Pickaxe;
}

const ROLE_CARDS: RoleCardConfig[] = [
  {
    id: 'collector',
    index: '01',
    title: 'Сборщик',
    subtitle: 'Ресурсы · Вылазки · Логистика',
    description:
      'Добыча руды и незерита, вылазки в Энд за шалкерами и элитрами, поиск редких биомов и снабжение общих складов клана.',
    tasks: 'Шахты и Незер · Данжи · Снабжение базы',
    perks: [
      'Стартовая экипировка для шахт и Незера',
      'Совместные рейды в города Энда',
      'Доступ к общим шалкерам логистики',
    ],
    image: './src/assets/images/miku_role_collector_1796128241234.jpg',
    imageAlt: 'Хацунэ Мику в образе сборщика Minecraft с киркой и шалкером',
    icon: Pickaxe,
  },
  {
    id: 'farmer',
    index: '02',
    title: 'Фармер',
    subtitle: 'Фермы · Жители · Экономика',
    description:
      'Настройка ферм опыта, мобов и еды, выведение жителей с нужными книгами, зельеварение и поддержка ресурсов на каждый день.',
    tasks: 'Фермы XP · Трейды жителей · Зелья и еда',
    perks: [
      'Закреплённые территории под крупные фермы',
      'Доступ к торговой базе жителей и книгам',
      'Приоритет на материалы для редстоун-ферм',
    ],
    image: './src/assets/images/miku_role_farmer_1796128241741.jpg',
    imageAlt: 'Хацунэ Мику в образе фермера Minecraft с пшеницей и изумрудом',
    icon: Sprout,
  },
  {
    id: 'builder',
    index: '03',
    title: 'Строитель',
    subtitle: 'База · Архитектура · Редстоун',
    description:
      'Стройка и оформление клановой территории, проектирование хабов, складов, автосортировок и красивых кварталов в стиле клана.',
    tasks: 'Постройки и декор · Склады · Редстоун-схемы',
    perks: [
      'Полное снабжение блоками со складов',
      'Авторские кварталы и хабы «Микуево»',
      'Работа в команде с другими билдерами',
    ],
    image: './src/assets/images/miku_role_builder_1796128242361.jpg',
    imageAlt: 'Хацунэ Мику в образе строителя Minecraft с макетами построек',
    icon: Hammer,
  },
];

function RoleArtwork({
  src,
  alt,
  fallbackTitle,
  Icon,
}: {
  src: string;
  alt: string;
  fallbackTitle: string;
  Icon: typeof Music2;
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
            <Icon className="w-6 h-6" />
          </div>
          <p className="font-display text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
            {fallbackTitle}
          </p>
        </div>
      )}
    </div>
  );
}

export function RolesView({
  selectedSquad,
  onPickRoleAndApply,
}: RolesViewProps) {
  return (
    <section className="py-12 min-h-[calc(100vh-180px)] relative z-10">
      <div className="max-w-[1160px] mx-auto px-6 space-y-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#DCEEEB] dark:border-[#243B40]">
          <div>
            <p className="text-xs font-mono font-semibold text-[#0E837B] dark:text-[#6EE0D8] mb-2">
              02. Направления клана «Микуево»
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1D2F33] dark:text-[#EAF6F6]">
              Роли в клане
            </h1>
            <p className="text-sm sm:text-base text-[#5E777B] dark:text-[#96B4B7] mt-2 max-w-2xl leading-relaxed">
              Выбери направление, которое ближе всего по стилю игры: Сборщик, Фермер или Строитель. Нажми на нужную карточку — роль автоматически подставится в анкету.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onPickRoleAndApply(selectedSquad)}
              className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold px-5 py-3 rounded-xl shadow-[0_10px_24px_-10px_rgba(57,197,187,0.65)] transition-all cursor-pointer whitespace-nowrap"
            >
              <span>К анкете</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Three Miku Role Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {ROLE_CARDS.map((role) => {
            const Icon = role.icon;
            const isSelected = selectedSquad === role.id;
            return (
              <article
                key={role.id}
                className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all group backdrop-blur-md ${
                  isSelected
                    ? 'bg-white/95 dark:bg-[#1D353C]/95 border-[#47CFC5] dark:border-[#5CD6CD] ring-2 ring-[#7DE0D8]/45 dark:ring-[#5CD6CD]/35 shadow-[0_22px_48px_-22px_rgba(57,197,187,0.42)]'
                    : 'bg-[#FAFDFD]/95 dark:bg-[#192C32]/92 border-[#DCEEEB] dark:border-[#2E4F56] hover:border-[#7DE0D8] dark:hover:border-[#5CD6CD] shadow-[0_14px_34px_-24px_rgba(45,136,130,0.2)] dark:shadow-[0_18px_38px_-24px_rgba(0,0,0,0.7)]'
                }`}
              >
                <div>
                  <div className="p-3 pb-0">
                    <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#E5F2F1] dark:border-[#2D4D54]">
                      <RoleArtwork
                        src={role.image}
                        alt={role.imageAlt}
                        fallbackTitle={role.title}
                        Icon={Icon}
                      />
                    </div>
                  </div>

                  <div className="p-6 space-y-3.5">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-[#0E837B] dark:text-[#6EE0D8] font-semibold">
                        {role.subtitle}
                      </span>
                      <span className="text-[#9AB9BC] dark:text-[#7DA0A4] tabular-nums">
                        {role.index}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#EAF9F8] dark:bg-[#14252A] border border-[#C3EAE6] dark:border-[#2D4D54] flex items-center justify-center text-[#0E837B] dark:text-[#7DE0D8] shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h2 className="font-display text-xl font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                        {role.title}
                      </h2>
                    </div>

                    <p className="text-sm text-[#4E696D] dark:text-[#B2D0D3] leading-relaxed">
                      {role.description}
                    </p>

                    <div className="pt-2 border-t border-[#E5F2F1] dark:border-[#29444A] space-y-2">
                      {role.perks.map((perk) => (
                        <div key={perk} className="flex items-start gap-2 text-xs text-[#4E696D] dark:text-[#A5C3C6]">
                          <Check className="w-3.5 h-3.5 text-[#0E837B] dark:text-[#6EE0D8] shrink-0 mt-0.5" />
                          <span>{perk}</span>
                        </div>
                      ))}
                    </div>

                    <p className="text-xs font-mono font-medium text-[#708B8F] dark:text-[#8FB0B4] pt-1">
                      {role.tasks}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6">
                  <button
                    type="button"
                    onClick={() => onPickRoleAndApply(role.id)}
                    className={`w-full inline-flex items-center justify-between rounded-xl text-xs font-bold px-4 py-3 border transition-all cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#5CD6CD] border-[#47CFC5] text-[#083532] shadow-[0_8px_20px_-8px_rgba(57,197,187,0.65)]'
                        : 'bg-[#EAF9F8] dark:bg-[#132429] hover:bg-[#5CD6CD] border-[#C3EAE6] dark:border-[#2E545B] hover:border-[#47CFC5] text-[#0E6D66] dark:text-[#7DE0D8] hover:text-[#083532]'
                    }`}
                  >
                    <span>
                      {isSelected
                        ? `Выбрано: ${role.title} · Заполнить анкету`
                        : `Выбрать «${role.title}» и подать заявку`}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
