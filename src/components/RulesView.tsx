import { ArrowRight, BookOpen, MessageSquare, Pickaxe, Scale, Search, ShieldCheck, Users } from 'lucide-react';
import { useMemo, useState } from 'react';

interface RulesViewProps {
  onApplyClick: () => void;
}

interface RuleItem {
  code: string;
  title: string;
  body: string;
}

interface RuleSection {
  id: 'order' | 'diplomacy' | 'discord' | 'gameplay';
  number: string;
  title: string;
  subtitle: string;
  accent: 'teal' | 'pink';
  icon: typeof Scale;
  items: RuleItem[];
}

const RULE_SECTIONS: RuleSection[] = [
  {
    id: 'order',
    number: '01',
    title: 'Порядок, управление и правосудие',
    subtitle: 'Внутренний устав клана, голосования и разбор спорных ситуаций',
    accent: 'teal',
    icon: Scale,
    items: [
      {
        code: '1.1',
        title: 'Уважай законы мира',
        body: 'Никогда не нарушай общие правила самого проекта Sakeva.',
      },
      {
        code: '1.2',
        title: 'Сор из избы не выносим',
        body: 'Тикеты и жалобы администрации сервера на своих соклановцев допустимы только в самых крайних и безвыходных случаях. Сначала пробуем решить всё внутри.',
      },
      {
        code: '1.3',
        title: 'Голос большинства',
        body: 'Если большая часть клана выступает за выдачу тебе наказания, главы вправе применить его, даже если формально ты не нарушил ни один пункт из этого списка. Давайте жить дружно.',
      },
      {
        code: '1.4',
        title: 'Справедливые опросы',
        body: 'Большинство спорных и важных решений принимаются через открытые голосования внутри клана. Твой голос важен.',
      },
      {
        code: '1.5',
        title: 'Правила площадки',
        body: 'В нашем Discord-сервере обязательно соблюдай официальные правила платформы (ToS).',
      },
      {
        code: '1.6',
        title: 'Уважай время старших',
        body: 'Любой из вышестоящих участников (кроме kanaehokari) может временно оставить твою просьбу без ответа. Это не значит, что заместителям всё равно — просто они тоже живые люди и бывают заняты.',
      },
      {
        code: '1.7',
        title: 'Честный суд',
        body: 'Если жалоба подана на кого-то из глав или присяжных, этот человек автоматически отстраняется от рассмотрения дела и судейства.',
      },
      {
        code: '1.8',
        title: 'Право на защиту',
        body: 'Если ты не согласен с выданным наказанием, ты всегда можешь оспорить его, предоставив доказательства своей невиновности лично руководству клана.',
      },
      {
        code: '1.9',
        title: 'Защита наших тайн',
        body: 'Запрещено сливать внутреннюю информацию клана посторонним игрокам. Наши секретики остаются только между нами.',
      },
    ],
  },
  {
    id: 'diplomacy',
    number: '02',
    title: 'Дружба, общение и дипломатия',
    subtitle: 'Правила поведения внутри коллектива и отношение к соседям по серверу',
    accent: 'pink',
    icon: Users,
    items: [
      {
        code: '2.1',
        title: 'Никакого негатива к своим',
        body: 'Запрещено проявлять агрессию, токсичность и грубость по отношению к соклановцам. Мы здесь, чтобы отдыхать и поддерживать друг друга.',
      },
      {
        code: '2.2',
        title: 'Береги личные границы',
        body: 'Твоя свобода заканчивается там, где начинается комфорт другого человека. Если соклановцу неприятно твоё поведение или шутки — сразу остановись.',
      },
      {
        code: '2.3',
        title: 'Мирная дипломатия',
        body: 'Запрещены агрессия, сплетни, провокации и распускание слухов о других кланах.',
      },
      {
        code: '2.4',
        title: 'Спрашивай перед шутками',
        body: 'Любые розыгрыши, пранки над соклановцами и дружеские дуэли разрешены только по обоюдному согласию. Не превращай веселье в гриферство.',
      },
    ],
  },
  {
    id: 'discord',
    number: '03',
    title: 'Атмосфера и чистота в Discord',
    subtitle: 'Порядок в текстовых и голосовых каналах нашего сервера',
    accent: 'teal',
    icon: MessageSquare,
    items: [
      {
        code: '3.1',
        title: 'Никакого спорного контента',
        body: 'В Discord-сервере запрещены провокационные, шокирующие и спорные материалы (NSFW, политика, жёсткие конфликты). Если модератор посчитал твоё сообщение спорным и удалил его — присылать его повторно строго запрещено.',
      },
      {
        code: '3.2',
        title: 'Уют в голосовых каналах',
        body: 'Уважаем ушки друг друга — не включай громкие скримеры, бассбуст или раздражающие звуки в войсе без согласия всех сидящих в комнате.',
      },
      {
        code: '3.3',
        title: 'Порядок в каналах',
        body: 'Старайся писать сообщения и кидать мемы или скрины в предназначенные для этого ветки, чтобы в чатах всегда был порядок и чистота.',
      },
    ],
  },
  {
    id: 'gameplay',
    number: '04',
    title: 'Игровой процесс',
    subtitle: 'Бережное отношение к постройкам, ресурсам и общим фермам',
    accent: 'pink',
    icon: Pickaxe,
    items: [
      {
        code: '4.1',
        title: 'Уважай чужой труд',
        body: 'Не трогай чужие сундуки, фермы, питомцев и постройки на клановой территории без разрешения.',
      },
      {
        code: '4.2',
        title: 'Совместные стройки и фермы',
        body: 'Если ты попользовался фермой — почини инструменты, засади грядки обратно или пополни расходники (например, топливо в печках). Выключай фермы за собой и соблюдай порядок.',
      },
    ],
  },
];

type SectionFilter = 'all' | RuleSection['id'];

export function RulesView({ onApplyClick }: RulesViewProps) {
  const [activeSection, setActiveSection] = useState<SectionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const visibleSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return RULE_SECTIONS.filter((sec) => activeSection === 'all' || sec.id === activeSection)
      .map((sec) => {
        if (!q) return sec;
        const matchedItems = sec.items.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.body.toLowerCase().includes(q) ||
            item.code.toLowerCase().includes(q)
        );
        return { ...sec, items: matchedItems };
      })
      .filter((sec) => sec.items.length > 0);
  }, [activeSection, searchQuery]);

  return (
    <section className="py-12 min-h-[calc(100vh-180px)] relative z-10">
      <div className="max-w-[1160px] mx-auto px-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#DCEEEB] dark:border-[#243B40]">
          <div className="max-w-2xl">
            <p className="text-xs font-mono font-semibold text-[#0E837B] dark:text-[#6EE0D8] mb-2">
              02. Устав клана «Микуево» · Проект Sakeva
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1D2F33] dark:text-[#EAF6F6] text-balance">
              Свод правил клана
            </h1>
            <p className="text-sm sm:text-base text-[#5E777B] dark:text-[#96B4B7] mt-2.5 leading-relaxed">
              Добро пожаловать в МИКУЕВО! Чтобы всем было комфортно играть и общаться, пожалуйста, придерживайся этих простых правил.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onApplyClick}
              className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold px-5 py-3 rounded-xl shadow-[0_10px_24px_-10px_rgba(57,197,187,0.65)] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Подать заявку</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filter Bar + Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#EFF9F8] dark:bg-[#122125] p-1 rounded-xl border border-[#D4ECEA] dark:border-[#243F44]">
            <button
              type="button"
              onClick={() => setActiveSection('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeSection === 'all'
                  ? 'bg-[#5CD6CD] text-[#083532] shadow-sm'
                  : 'text-[#587478] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white'
              }`}
            >
              Все разделы
            </button>
            {RULE_SECTIONS.map((sec) => {
              const active = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSection(sec.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? sec.accent === 'pink'
                        ? 'bg-[#E97DB0] text-[#2F0D1E] shadow-sm'
                        : 'bg-[#5CD6CD] text-[#083532] shadow-sm'
                      : 'text-[#587478] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white'
                  }`}
                >
                  {sec.number}. {sec.title.split(',')[0]}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-[#7E9699] dark:text-[#7FA0A4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск по правилам..."
              className="w-full bg-white dark:bg-[#132227] border border-[#DCEEEB] dark:border-[#274348] focus:border-[#47CFC5] focus:outline-none rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-[#1D2F33] dark:text-[#EAF6F6] placeholder:text-[#8BA6A9] dark:placeholder:text-[#5F7E82] transition-colors"
            />
          </div>
        </div>

        {/* Rule Sections */}
        {visibleSections.length === 0 ? (
          <div className="miku-card rounded-2xl p-10 text-center space-y-3">
            <BookOpen className="w-7 h-7 text-[#0E837B] dark:text-[#6EE0D8] mx-auto" />
            <p className="font-display text-lg font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
              Ничего не найдено
            </p>
            <p className="text-sm text-[#5E777B] dark:text-[#96B4B7]">
              Попробуй другой запрос или сбрось фильтр разделов.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveSection('all');
              }}
              className="inline-flex items-center justify-center bg-[#EAF9F8] dark:bg-[#163236] hover:bg-[#5CD6CD] text-[#0E6D66] dark:text-[#7DE0D8] hover:text-[#083532] border border-[#C3EAE6] dark:border-[#2B5358] text-xs font-bold px-4 py-2 rounded-xl transition-colors cursor-pointer"
            >
              Показать все правила
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {visibleSections.map((section) => {
              const Icon = section.icon;
              const isPink = section.accent === 'pink';
              return (
                <section
                  key={section.id}
                  className="miku-card rounded-2xl p-6 sm:p-8 space-y-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E5F2F1] dark:border-[#264146]">
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                          isPink
                            ? 'bg-[#FDF1F7] dark:bg-[#2F1B26] border-[#F4CCE0] dark:border-[#5D3349] text-[#C63D7D] dark:text-[#F29BC3]'
                            : 'bg-[#EAF9F8] dark:bg-[#163236] border-[#C3EAE6] dark:border-[#294D53] text-[#0E837B] dark:text-[#6EE0D8]'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 text-xs font-mono text-[#708B8F] dark:text-[#88A9AC] tabular-nums">
                          <span>Раздел {section.number}</span>
                          <span aria-hidden="true">·</span>
                          <span>{section.items.length} п.</span>
                        </div>
                        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] mt-0.5">
                          {section.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-[#5E777B] dark:text-[#96B4B7] mt-1">
                          {section.subtitle}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
                    {section.items.map((item) => (
                      <div
                        key={item.code}
                        className="flex items-start gap-3.5 pb-4 border-b border-[#EEF7F6] dark:border-[#1E3539] last:border-b-0"
                      >
                        <span
                          className={`font-mono text-xs font-bold tabular-nums pt-0.5 shrink-0 ${
                            isPink
                              ? 'text-[#C63D7D] dark:text-[#F29BC3]'
                              : 'text-[#0E837B] dark:text-[#6EE0D8]'
                          }`}
                        >
                          {item.code}
                        </span>
                        <div className="space-y-1 min-w-0">
                          <h3 className="text-sm font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                            {item.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-[#4E696D] dark:text-[#A5C3C6] leading-relaxed">
                            {item.body}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* Bottom Confirmation Strip */}
        <div className="miku-pass-card rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#132227] border border-[#C3EAE6] dark:border-[#2A4B50] flex items-center justify-center text-[#0E837B] dark:text-[#6EE0D8] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display text-base sm:text-lg font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                Правила понятны и подходят тебе?
              </p>
              <p className="text-xs sm:text-sm text-[#5E777B] dark:text-[#96B4B7] mt-0.5">
                Заполняй анкету кандидата — после отправки откроется личный тикет с чатом для общения с админами.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onApplyClick}
            className="inline-flex items-center justify-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold px-5 py-3 rounded-xl shadow-[0_10px_24px_-10px_rgba(57,197,187,0.65)] transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Перейти к анкете</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
