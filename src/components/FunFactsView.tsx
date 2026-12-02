import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  DatabaseZap,
  Music2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { FunFact } from '../types';
import { STARTER_FUN_FACTS } from '../utils/starterData';
import { FIELD_LIMITS, sanitizeString } from '../utils/validation';

interface FunFactsViewProps {
  user: User | null;
  isOfficer: boolean;
  onApplyClick: () => void;
}

export function FunFactsView({
  user,
  isOfficer,
  onApplyClick,
}: FunFactsViewProps) {
  const [dbFacts, setDbFacts] = useState<FunFact[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('Все');
  const [spotlightIdx, setSpotlightIdx] = useState(0);

  // Admin creation controls
  const [composerOpen, setComposerOpen] = useState(false);
  const [factCategory, setFactCategory] = useState('Вокалоид');
  const [factText, setFactText] = useState('');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'funFacts'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: FunFact[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            text: String(data.text ?? ''),
            category: String(data.category ?? 'Факт'),
            authorName: String(data.authorName ?? 'Микуево'),
            addedByUid: String(data.addedByUid ?? ''),
            createdAt: data.createdAt ?? null,
          };
        });
        setDbFacts(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const allFacts: FunFact[] = useMemo(() => {
    if (dbFacts.length > 0) return dbFacts;
    return STARTER_FUN_FACTS.map((f) => ({
      id: f.id,
      text: f.text,
      category: f.category,
      authorName: 'Микуево',
      addedByUid: '',
      createdAt: null,
    }));
  }, [dbFacts]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    allFacts.forEach((f) => {
      if (f.category.trim()) set.add(f.category.trim());
    });
    return ['Все', ...Array.from(set)];
  }, [allFacts]);

  const filteredFacts = useMemo(() => {
    if (selectedCategory === 'Все') return allFacts;
    return allFacts.filter((f) => f.category.trim() === selectedCategory);
  }, [allFacts, selectedCategory]);

  useEffect(() => {
    if (spotlightIdx >= allFacts.length) {
      setSpotlightIdx(0);
    }
  }, [allFacts.length, spotlightIdx]);

  const spotlight = allFacts[spotlightIdx] ?? allFacts[0];

  const handleNextSpotlight = () => {
    if (allFacts.length <= 1) return;
    setSpotlightIdx((prev) => (prev + 1) % allFacts.length);
  };

  const handleAddFact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isOfficer) return;
    setFormError(null);
    setFeedback(null);

    const catClean = sanitizeString(factCategory, FIELD_LIMITS.funFactCategory.max);
    const textClean = sanitizeString(factText, FIELD_LIMITS.funFactText.max);
    const rawAuthor = sanitizeString(
      user.displayName || user.email?.split('@')[0] || 'Админ',
      32
    );
    const authorClean = rawAuthor.length >= 2 ? rawAuthor : 'Админ';

    if (catClean.length < FIELD_LIMITS.funFactCategory.min) {
      setFormError('Тема факта должна быть минимум 2 символа.');
      return;
    }
    if (textClean.length < FIELD_LIMITS.funFactText.min) {
      setFormError('Текст факта должен быть минимум 8 символов.');
      return;
    }

    const factId = `fact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setSaving(true);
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
      setComposerOpen(false);
      setSelectedCategory('Все');
      setFeedback('Факт опубликован в базу знаний Микуево!');
    } catch (err) {
      setFormError('Не удалось добавить факт.');
      handleFirestoreError(err, OperationType.WRITE, `funFacts/${factId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSeedStarterFacts = async () => {
    if (!user || !isOfficer) return;
    setSeeding(true);
    setFormError(null);
    setFeedback(null);
    const existingIds = new Set(dbFacts.map((f) => f.id));
    const rawAuthor = sanitizeString(
      user.displayName || user.email?.split('@')[0] || 'Админ',
      32
    );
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
      setFeedback(
        added > 0
          ? `Добавлено ${added} стартовых фактов в базу!`
          : 'Все стартовые факты уже есть в базе.'
      );
    } catch (err) {
      setFormError('Ошибка при заполнении базы фактов.');
      handleFirestoreError(err, OperationType.WRITE, 'funFacts');
    } finally {
      setSeeding(false);
    }
  };

  const handleDeleteFact = async (factId: string) => {
    try {
      await deleteDoc(doc(db, 'funFacts', factId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `funFacts/${factId}`);
    }
  };

  return (
    <section className="py-12 min-h-[calc(100vh-180px)] relative z-10">
      <div className="max-w-[1160px] mx-auto px-6 space-y-9">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#DCEEEB] dark:border-[#243B40]">
          <div>
            <p className="text-xs font-mono font-semibold text-[#C63D7D] dark:text-[#F29BC3] mb-2">
              База знаний «Микуево» · 01
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1D2F33] dark:text-[#EAF6F6]">
              Фан-факты о Хацунэ Мику
            </h1>
            <p className="text-sm sm:text-base text-[#4E696D] dark:text-[#A5C3C6] mt-2.5 max-w-2xl leading-relaxed">
              Интересные истории, лор числа 39, концерты и редкие детали о Хацунэ Мику — обновляются админами нашего клана.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {isOfficer && (
              <>
                <button
                  type="button"
                  onClick={() => setComposerOpen((o) => !o)}
                  className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold px-4 py-2.5 rounded-xl shadow-[0_8px_20px_-8px_rgba(57,197,187,0.6)] transition-all cursor-pointer whitespace-nowrap"
                >
                  {composerOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{composerOpen ? 'Скрыть форму' : 'Добавить факт'}</span>
                </button>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedStarterFacts}
                  className="inline-flex items-center gap-2 bg-white dark:bg-[#17282D] border border-[#CBE6E4] dark:border-[#294A4F] hover:border-[#47CFC5] text-[#1D2F33] dark:text-[#EAF6F6] text-xs font-bold px-4 py-2.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <DatabaseZap className="w-4 h-4 text-[#0E837B] dark:text-[#6EE0D8]" />
                  <span>{seeding ? 'Заполняем...' : 'Заполнить стартовые'}</span>
                </button>
              </>
            )}
            {!isOfficer && (
              <button
                type="button"
                onClick={onApplyClick}
                className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold px-5 py-2.5 rounded-xl shadow-[0_8px_20px_-8px_rgba(57,197,187,0.6)] transition-all cursor-pointer whitespace-nowrap"
              >
                <span>Подать тикет в клан</span>
              </button>
            )}
          </div>
        </div>

        {/* Admin Inline Add Form */}
        {isOfficer && composerOpen && (
          <div className="miku-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Music2 className="w-4 h-4 text-[#C63D7D] dark:text-[#F29BC3]" />
              <h2 className="font-display text-lg font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                Добавить новый фан-факт о Мику
              </h2>
            </div>

            <form onSubmit={handleAddFact} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-3">
                <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5">
                  Тема
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.funFactCategory.max}
                  value={factCategory}
                  onChange={(e) => setFactCategory(e.target.value)}
                  placeholder="Число 39 / Голос"
                  className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6]"
                />
              </div>
              <div className="md:col-span-7">
                <label className="block text-xs font-bold text-[#3C565A] dark:text-[#B9D5D8] mb-1.5">
                  Текст факта ({factText.length}/{FIELD_LIMITS.funFactText.max})
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.funFactText.max}
                  value={factText}
                  onChange={(e) => setFactText(e.target.value)}
                  placeholder="Напиши интересный факт о Хацунэ Мику..."
                  className="w-full bg-[#F8FCFC] dark:bg-[#122024] border border-[#CBE6E4] dark:border-[#284449] focus:border-[#47CFC5] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-[#1D2F33] dark:text-[#EAF6F6]"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full bg-[#5CD6CD] hover:bg-[#45C7BE] disabled:opacity-50 text-[#083532] text-xs font-bold py-3 rounded-xl transition-colors cursor-pointer"
                >
                  {saving ? 'Публикуем...' : 'Опубликовать'}
                </button>
              </div>
            </form>

            {formError && (
              <p className="text-xs font-semibold text-[#C63D7D] dark:text-[#F29BC3]">
                {formError}
              </p>
            )}
          </div>
        )}

        {feedback && (
          <div className="miku-mint-card rounded-xl px-5 py-3 text-xs font-semibold text-[#0E837B] dark:text-[#7DE0D8]">
            {feedback}
          </div>
        )}

        {/* Spotlight Card + Counters */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {spotlight && (
            <div className="lg:col-span-8 miku-blush-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[#C63D7D] dark:text-[#F29BC3]">
                  <Sparkles className="w-4 h-4" />
                  <span>Случайный факт · {spotlight.category}</span>
                </span>
                <button
                  type="button"
                  onClick={handleNextSpotlight}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 dark:bg-[#2A1D27] border border-[#F3D2E3] dark:border-[#513146] text-xs font-bold text-[#B43571] dark:text-[#F29BC3] hover:border-[#C63D7D] transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Следующий факт</span>
                </button>
              </div>

              <p className="font-display text-lg sm:text-xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] leading-snug">
                {spotlight.text}
              </p>

              <div className="flex items-center justify-between text-xs font-mono text-[#6E5965] dark:text-[#C8A4B8]">
                <span>Добавил: {spotlight.authorName}</span>
                <span className="tabular-nums">
                  {spotlightIdx + 1} / {allFacts.length}
                </span>
              </div>
            </div>
          )}

          <div className="lg:col-span-4 miku-card rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-[#6E888C] dark:text-[#86A6A9]">
                Всего собрано фактов
              </p>
              <p className="font-display text-3xl font-bold text-[#1D2F33] dark:text-[#EAF6F6] tabular-nums mt-1">
                {allFacts.length}
              </p>
            </div>
            <div className="pt-4 border-t border-[#E5F2F1] dark:border-[#243B40] grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-mono text-[#6E888C] dark:text-[#86A6A9]">Категорий</p>
                <p className="font-display text-xl font-bold text-[#0E837B] dark:text-[#6EE0D8] tabular-nums mt-1">
                  {Math.max(0, categories.length - 1)}
                </p>
              </div>
              <div>
                <p className="text-xs font-mono text-[#6E888C] dark:text-[#86A6A9]">В базе клана</p>
                <p className="font-display text-xl font-bold text-[#C63D7D] dark:text-[#F29BC3] tabular-nums mt-1">
                  {dbFacts.length}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/90 dark:bg-[#152227] border border-[#DCEEEB] dark:border-[#243B40]">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-[#5CD6CD] text-[#083532]'
                    : 'text-[#5E777B] dark:text-[#96B4B7] hover:text-[#1D2F33] dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono text-[#6E888C] dark:text-[#88A9AC] tabular-nums">
            Показано: {filteredFacts.length}
            {dbFacts.length === 0 ? ' · стартовая подборка' : ''}
          </span>
        </div>

        {/* Facts Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="h-44 rounded-2xl bg-white/80 dark:bg-[#162429] border border-[#DCEEEB] dark:border-[#243B40] animate-pulse" />
            <div className="h-44 rounded-2xl bg-white/80 dark:bg-[#162429] border border-[#DCEEEB] dark:border-[#243B40] animate-pulse" />
            <div className="h-44 rounded-2xl bg-white/80 dark:bg-[#162429] border border-[#DCEEEB] dark:border-[#243B40] animate-pulse" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredFacts.map((fact, idx) => (
              <article
                key={fact.id}
                className="miku-card rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-[#0E837B] dark:text-[#6EE0D8]">
                      #{String(idx + 1).padStart(2, '0')} · {fact.category}
                    </span>
                    {isOfficer && dbFacts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFact(fact.id)}
                        aria-label="Удалить факт"
                        className="p-1.5 text-[#708B8F] dark:text-[#86A6A9] hover:text-[#C63D7D] dark:hover:text-[#F29BC3] rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="text-sm sm:text-[15px] font-medium text-[#1D2F33] dark:text-[#EAF6F6] leading-relaxed">
                    {fact.text}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E5F2F1] dark:border-[#243B40] flex items-center justify-between text-xs font-mono text-[#6E888C] dark:text-[#8EB0B3]">
                  <span>Автор: {fact.authorName}</span>
                  <span className="text-[#C63D7D] dark:text-[#F29BC3]">39 ♪</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
