import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  LogIn,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db } from '../firebase';
import {
  SNAKE_SPEED_LABELS,
  type SnakeScoreEntry,
  type SnakeSpeedTier,
  type ThemeMode,
} from '../types';
import { playSnakeEatSound, playSnakeOverSound } from '../utils/sound';
import { FIELD_LIMITS, sanitizeString } from '../utils/validation';
import { MinecraftSkinAvatar } from './MinecraftSkinAvatar';

interface SnakeGameProps {
  theme: ThemeMode;
  user?: User | null;
  onSignIn?: () => Promise<void>;
  compact?: boolean;
}

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface Point {
  x: number;
  y: number;
}

interface FoodItem {
  x: number;
  y: number;
  bonus: boolean;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  ttl: number;
  color: string;
}

const GRID_COLS = 18;
const GRID_ROWS = 14;
const CELL_PX = 22;

const SPEED_MS: Record<SnakeSpeedTier, number> = {
  chill: 155,
  normal: 112,
  fast: 80,
};

const SPEED_TIERS: SnakeSpeedTier[] = ['chill', 'normal', 'fast'];
const LEGACY_BEST_KEY = 'mikuevo-snake-best';
const BEST_KEY_PREFIX = 'mikuevo-snake-best-';
const GAMES_COUNT_KEY = 'mikuevo-snake-games';
const NICK_STORAGE_KEY = 'mikuevo-snake-nick';

function loadBestBySpeed(): Record<SnakeSpeedTier, number> {
  const result: Record<SnakeSpeedTier, number> = {
    chill: 0,
    normal: 0,
    fast: 0,
  };
  try {
    SPEED_TIERS.forEach((tier) => {
      const val = Number(localStorage.getItem(`${BEST_KEY_PREFIX}${tier}`) || '0');
      result[tier] = Number.isFinite(val) && val > 0 ? val : 0;
    });
    if (result.normal === 0) {
      const legacy = Number(localStorage.getItem(LEGACY_BEST_KEY) || '0');
      if (Number.isFinite(legacy) && legacy > 0) {
        result.normal = legacy;
      }
    }
  } catch {
    // ignore storage read error
  }
  return result;
}

function createInitialSnake(): Point[] {
  return [
    { x: 6, y: 7 },
    { x: 5, y: 7 },
    { x: 4, y: 7 },
  ];
}

function spawnFood(snake: Point[]): FoodItem {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const free: Point[] = [];
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      if (!occupied.has(`${x},${y}`)) {
        free.push({ x, y });
      }
    }
  }
  const pick = free[Math.floor(Math.random() * free.length)] || { x: 10, y: 7 };
  return {
    x: pick.x,
    y: pick.y,
    bonus: Math.random() < 0.24,
  };
}

export function SnakeGame({
  theme,
  user = null,
  onSignIn,
  compact = false,
}: SnakeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [bestBySpeed, setBestBySpeed] = useState<Record<SnakeSpeedTier, number>>(
    loadBestBySpeed
  );
  const [gamesPlayed, setGamesPlayed] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(GAMES_COUNT_KEY) || '0');
      return Number.isFinite(saved) ? saved : 0;
    } catch {
      return 0;
    }
  });

  const [nickname, setNickname] = useState<string>(() => {
    try {
      return localStorage.getItem(NICK_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [nickSavedToast, setNickSavedToast] = useState(false);

  const [speed, setSpeed] = useState<SnakeSpeedTier>('normal');
  const [leaderboardSpeed, setLeaderboardSpeed] = useState<SnakeSpeedTier>('normal');
  const [muted, setMuted] = useState(false);
  const [allScores, setAllScores] = useState<SnakeScoreEntry[]>([]);

  const snakeRef = useRef<Point[]>(createInitialSnake());
  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirRef = useRef<Point>({ x: 1, y: 0 });
  const foodRef = useRef<FoodItem>(spawnFood(snakeRef.current));
  const popupsRef = useRef<FloatingPopup[]>([]);
  const scoreRef = useRef(0);
  const bestBySpeedRef = useRef<Record<SnakeSpeedTier, number>>(bestBySpeed);
  const gamesPlayedRef = useRef(gamesPlayed);

  useEffect(() => {
    bestBySpeedRef.current = bestBySpeed;
  }, [bestBySpeed]);

  useEffect(() => {
    gamesPlayedRef.current = gamesPlayed;
  }, [gamesPlayed]);

  useEffect(() => {
    if (!nickname.trim() && user) {
      const defaultNick =
        user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'MikuPlayer';
      setNickname(defaultNick.slice(0, FIELD_LIMITS.callsign.max));
    }
  }, [user, nickname]);

  // Listen to live top players across all speed modes
  useEffect(() => {
    const q = query(
      collection(db, 'snakeScores'),
      orderBy('score', 'desc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: SnakeScoreEntry[] = snap.docs.map((d) => {
          const data = d.data();
          const tier = data.speed as SnakeSpeedTier;
          return {
            uid: String(data.uid ?? d.id),
            callsign: String(data.callsign ?? 'Игрок'),
            score: Number(data.score ?? 0),
            speed: SPEED_TIERS.includes(tier) ? tier : 'normal',
            gamesPlayed: Number(data.gamesPlayed ?? 1),
            updatedAt: data.updatedAt ?? null,
          };
        });
        setAllScores(list);

        if (user) {
          const nextBest = { ...bestBySpeedRef.current };
          let bestChanged = false;
          let maxGames = gamesPlayedRef.current;

          list
            .filter((e) => e.uid === user.uid)
            .forEach((ownEntry) => {
              if (ownEntry.score > nextBest[ownEntry.speed]) {
                nextBest[ownEntry.speed] = ownEntry.score;
                bestChanged = true;
                try {
                  localStorage.setItem(
                    `${BEST_KEY_PREFIX}${ownEntry.speed}`,
                    String(ownEntry.score)
                  );
                } catch {
                  // ignore
                }
              }
              if (ownEntry.gamesPlayed > maxGames) {
                maxGames = ownEntry.gamesPlayed;
              }
            });

          if (bestChanged) {
            bestBySpeedRef.current = nextBest;
            setBestBySpeed(nextBest);
          }
          if (maxGames > gamesPlayedRef.current) {
            gamesPlayedRef.current = maxGames;
            setGamesPlayed(maxGames);
          }
        }
      },
      () => {
        // graceful fallback
      }
    );

    return () => unsub();
  }, [user]);

  const modeLeaderboard = useMemo(() => {
    const byPlayer = new Map<string, SnakeScoreEntry>();
    allScores
      .filter((entry) => entry.speed === leaderboardSpeed)
      .forEach((entry) => {
        const existing = byPlayer.get(entry.uid);
        if (!existing || entry.score > existing.score) {
          byPlayer.set(entry.uid, entry);
        }
      });
    return Array.from(byPlayer.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }, [allScores, leaderboardSpeed]);

  const syncScoreToCloud = useCallback(
    async (newScore: number, nextGamesCount: number, runSpeed: SnakeSpeedTier) => {
      if (!user || !user.emailVerified) return;
      const ownCloudBest = allScores
        .filter((e) => e.uid === user.uid && e.speed === runSpeed)
        .reduce((max, e) => Math.max(max, e.score), 0);
      const topToSave = Math.max(newScore, bestBySpeedRef.current[runSpeed], ownCloudBest);
      if (topToSave <= 0 && newScore <= 0) return;

      const callsignClean = sanitizeString(
        nickname.trim() || user.displayName || user.email?.split('@')[0] || 'MikuPlayer',
        FIELD_LIMITS.callsign.max
      );
      if (callsignClean.length < 2) return;

      const docId = `${user.uid}_${runSpeed}`;
      try {
        await setDoc(doc(db, 'snakeScores', docId), {
          uid: user.uid,
          callsign: callsignClean,
          score: topToSave,
          speed: runSpeed,
          gamesPlayed: Math.max(1, nextGamesCount),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // keep game uninterrupted if cloud write is skipped
      }
    },
    [user, allScores, nickname]
  );

  const handleSaveNickname = async () => {
    const clean = sanitizeString(nickname, FIELD_LIMITS.callsign.max);
    if (clean.length < 2) return;
    setNickname(clean);
    try {
      localStorage.setItem(NICK_STORAGE_KEY, clean);
    } catch {
      // ignore
    }
    if (user && user.emailVerified) {
      const tiersWithScore = SPEED_TIERS.filter((t) => bestBySpeedRef.current[t] > 0);
      for (const tier of tiersWithScore) {
        await syncScoreToCloud(
          bestBySpeedRef.current[tier],
          Math.max(1, gamesPlayedRef.current),
          tier
        );
      }
    }
    setNickSavedToast(true);
    setTimeout(() => setNickSavedToast(false), 1800);
  };

  const handleSelectSpeed = (tier: SnakeSpeedTier) => {
    setSpeed(tier);
    setLeaderboardSpeed(tier);
  };

  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = theme === 'dark';
    const w = GRID_COLS * CELL_PX;
    const h = GRID_ROWS * CELL_PX;

    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    if (isDark) {
      bgGrad.addColorStop(0, '#102026');
      bgGrad.addColorStop(1, '#181B26');
    } else {
      bgGrad.addColorStop(0, '#F0FBFB');
      bgGrad.addColorStop(1, '#FDF3F8');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = isDark ? 'rgba(92, 214, 205, 0.08)' : 'rgba(57, 197, 187, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= GRID_COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL_PX + 0.5, 0);
      ctx.lineTo(x * CELL_PX + 0.5, h);
      ctx.stroke();
    }
    for (let y = 0; y <= GRID_ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL_PX + 0.5);
      ctx.lineTo(w, y * CELL_PX + 0.5);
      ctx.stroke();
    }

    // Miku collectible: Leek (+1) or Pink Note (+3)
    const f = foodRef.current;
    const fx = f.x * CELL_PX + CELL_PX / 2;
    const fy = f.y * CELL_PX + CELL_PX / 2;
    ctx.save();
    ctx.translate(fx, fy);
    if (f.bonus) {
      ctx.fillStyle = isDark ? '#F59CC5' : '#DB4C93';
      ctx.beginPath();
      ctx.ellipse(-2.5, 3, 4.2, 3.2, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isDark ? '#F59CC5' : '#DB4C93';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(1, 2.5);
      ctx.lineTo(1, -6.5);
      ctx.lineTo(6.5, -4);
      ctx.stroke();
    } else {
      ctx.rotate(-0.45);
      ctx.fillStyle = isDark ? '#E0F7F5' : '#FFFFFF';
      ctx.fillRect(-2.2, 0, 4.4, 7.5);
      ctx.fillStyle = '#39C5BB';
      ctx.fillRect(-2.2, -6, 4.4, 6.2);
      ctx.fillStyle = '#4FD1A5';
      ctx.fillRect(-5, -8.5, 3.4, 3.8);
      ctx.fillRect(1.6, -8.5, 3.4, 3.8);
    }
    ctx.restore();

    // Snake
    const snake = snakeRef.current;
    snake.forEach((seg, idx) => {
      const px = seg.x * CELL_PX + 2;
      const py = seg.y * CELL_PX + 2;
      const size = CELL_PX - 4;
      const isHead = idx === 0;

      if (isHead) {
        ctx.fillStyle = isDark ? '#5CD6CD' : '#26B4AA';
      } else if (idx % 4 === 0) {
        ctx.fillStyle = isDark ? 'rgba(242, 155, 195, 0.8)' : 'rgba(229, 116, 170, 0.72)';
      } else {
        const fade = Math.max(0.48, 1 - (idx / Math.max(snake.length + 2, 10)) * 0.5);
        ctx.fillStyle = isDark
          ? `rgba(125, 224, 216, ${fade})`
          : `rgba(57, 197, 187, ${fade})`;
      }

      ctx.beginPath();
      ctx.roundRect(px, py, size, size, isHead ? 6 : 4);
      ctx.fill();

      if (isHead) {
        const d = dirRef.current;
        ctx.fillStyle = isDark ? '#0A181B' : '#083532';
        const cx = seg.x * CELL_PX + CELL_PX / 2;
        const cy = seg.y * CELL_PX + CELL_PX / 2;
        const eyeOffset = 4;
        if (d.x !== 0) {
          ctx.fillRect(cx + d.x * 3 - 1, cy - eyeOffset - 1, 2.5, 2.5);
          ctx.fillRect(cx + d.x * 3 - 1, cy + eyeOffset - 1, 2.5, 2.5);
        } else {
          ctx.fillRect(cx - eyeOffset - 1, cy + d.y * 3 - 1, 2.5, 2.5);
          ctx.fillRect(cx + eyeOffset - 1, cy + d.y * 3 - 1, 2.5, 2.5);
        }
        ctx.fillStyle = '#EE7EB4';
        ctx.fillRect(px + 1, py + 1, 3.5, 3.5);
        ctx.fillRect(px + size - 4.5, py + 1, 3.5, 3.5);
      }
    });

    popupsRef.current.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.ttl / 10);
      ctx.fillStyle = p.color;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    });
  }, [theme]);

  useEffect(() => {
    drawBoard();
  }, [drawBoard, gameState, score]);

  const startGame = useCallback(() => {
    const initial = createInitialSnake();
    snakeRef.current = initial;
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    foodRef.current = spawnFood(initial);
    popupsRef.current = [];
    scoreRef.current = 0;
    setScore(0);
    setGameState('PLAYING');
  }, []);

  const changeDirection = useCallback((dx: number, dy: number) => {
    const current = dirRef.current;
    if (current.x === -dx && current.y === -dy) return;
    nextDirRef.current = { x: dx, y: dy };
  }, []);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const timer = window.setInterval(() => {
      popupsRef.current = popupsRef.current
        .map((p) => ({ ...p, y: p.y - 1.3, ttl: p.ttl - 1 }))
        .filter((p) => p.ttl > 0);

      dirRef.current = nextDirRef.current;
      const head = snakeRef.current[0];
      const nextHead: Point = {
        x: head.x + dirRef.current.x,
        y: head.y + dirRef.current.y,
      };

      const hitWall =
        nextHead.x < 0 ||
        nextHead.x >= GRID_COLS ||
        nextHead.y < 0 ||
        nextHead.y >= GRID_ROWS;

      const food = foodRef.current;
      const willEat = nextHead.x === food.x && nextHead.y === food.y;

      const bodyToCheck = willEat
        ? snakeRef.current
        : snakeRef.current.slice(0, snakeRef.current.length - 1);

      const hitSelf = bodyToCheck.some(
        (seg) => seg.x === nextHead.x && seg.y === nextHead.y
      );

      if (hitWall || hitSelf) {
        if (!muted) playSnakeOverSound();
        const nextGames = gamesPlayedRef.current + 1;
        gamesPlayedRef.current = nextGames;
        setGamesPlayed(nextGames);
        try {
          localStorage.setItem(GAMES_COUNT_KEY, String(nextGames));
        } catch {
          // ignore
        }
        void syncScoreToCloud(scoreRef.current, nextGames, speed);
        setGameState('GAME_OVER');
        drawBoard();
        return;
      }

      const nextSnake = [nextHead, ...snakeRef.current];
      if (!willEat) {
        nextSnake.pop();
      } else {
        const delta = food.bonus ? 3 : 1;
        const nextScore = scoreRef.current + delta;
        scoreRef.current = nextScore;
        setScore(nextScore);

        popupsRef.current.push({
          x: food.x * CELL_PX + CELL_PX / 2,
          y: food.y * CELL_PX + 6,
          text: food.bonus ? '+3 ♪' : '+1',
          ttl: 10,
          color: food.bonus ? '#EA6CA8' : '#0E837B',
        });

        if (nextScore > bestBySpeedRef.current[speed]) {
          const updatedBest = {
            ...bestBySpeedRef.current,
            [speed]: nextScore,
          };
          bestBySpeedRef.current = updatedBest;
          setBestBySpeed(updatedBest);
          try {
            localStorage.setItem(`${BEST_KEY_PREFIX}${speed}`, String(nextScore));
          } catch {
            // ignore
          }
        }
        if (!muted) playSnakeEatSound(food.bonus);
        foodRef.current = spawnFood(nextSnake);
      }

      snakeRef.current = nextSnake;
      drawBoard();
    }, SPEED_MS[speed]);

    return () => window.clearInterval(timer);
  }, [gameState, speed, muted, drawBoard, syncScoreToCloud]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING' && gameState !== 'PAUSED') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      if (key === 'arrowup' || key === 'w' || key === 'ц') {
        e.preventDefault();
        changeDirection(0, -1);
      } else if (key === 'arrowdown' || key === 's' || key === 'ы') {
        e.preventDefault();
        changeDirection(0, 1);
      } else if (key === 'arrowleft' || key === 'a' || key === 'ф') {
        e.preventDefault();
        changeDirection(-1, 0);
      } else if (key === 'arrowright' || key === 'd' || key === 'в') {
        e.preventDefault();
        changeDirection(1, 0);
      } else if (key === ' ') {
        e.preventDefault();
        setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, changeDirection]);

  const currentBest = bestBySpeed[speed];
  const canvasW = GRID_COLS * CELL_PX;
  const canvasH = GRID_ROWS * CELL_PX;

  return (
    <div className="miku-card rounded-2xl p-4 sm:p-6">
      <div className={`grid grid-cols-1 ${compact ? '' : 'lg:grid-cols-12'} gap-5 items-start`}>
        {/* Left: Compact bar + Canvas */}
        <div className={`${compact ? '' : 'lg:col-span-7'} space-y-3`}>
          {/* Single sleek status + controls bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 max-w-[460px] mx-auto">
            <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
              <span className="text-[#587478] dark:text-[#96B4B7]">
                Счёт:{' '}
                <strong className="text-[#0E837B] dark:text-[#6EE0D8] text-sm">
                  {score}
                </strong>
              </span>
              <span className="text-[#587478] dark:text-[#96B4B7]">
                Рекорд ({SNAKE_SPEED_LABELS[speed]}):{' '}
                <strong className="text-[#C63D7D] dark:text-[#F29BC3] text-sm">
                  {currentBest}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex items-center p-0.5 rounded-lg bg-[#EFF9F8] dark:bg-[#132227] border border-[#D4ECEA] dark:border-[#243E44]">
                {SPEED_TIERS.map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => handleSelectSpeed(tier)}
                    className={`px-2 py-1 text-[11px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      speed === tier
                        ? 'bg-[#5CD6CD] text-[#083532]'
                        : 'text-[#587478] dark:text-[#8EB0B3] hover:text-[#1D2F33] dark:hover:text-white'
                    }`}
                  >
                    {SNAKE_SPEED_LABELS[tier]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (gameState === 'PLAYING') setGameState('PAUSED');
                  else if (gameState === 'PAUSED') setGameState('PLAYING');
                  else startGame();
                }}
                aria-label={gameState === 'PLAYING' ? 'Пауза' : 'Старт'}
                className="p-1.5 rounded-lg border border-[#DCEEEB] dark:border-[#28454A] bg-[#F8FCFC] dark:bg-[#132227] text-[#4E696D] dark:text-[#A5C3C6] hover:text-[#0E837B] dark:hover:text-[#7DE0D8] transition-colors cursor-pointer"
              >
                {gameState === 'PLAYING' ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Включить звук' : 'Выключить звук'}
                className="p-1.5 rounded-lg border border-[#DCEEEB] dark:border-[#28454A] bg-[#F8FCFC] dark:bg-[#132227] text-[#4E696D] dark:text-[#A5C3C6] hover:text-[#0E837B] dark:hover:text-[#7DE0D8] transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Canvas */}
          <div
            className="relative rounded-xl overflow-hidden border border-[#CBE6E4] dark:border-[#2C4E55] bg-[#F3FBFB] dark:bg-[#102026] w-full max-w-[460px] mx-auto touch-none"
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              const start = touchStartRef.current;
              const t = e.changedTouches[0];
              touchStartRef.current = null;
              if (!start || !t || gameState !== 'PLAYING') return;
              const dx = t.clientX - start.x;
              const dy = t.clientY - start.y;
              if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
              if (Math.abs(dx) > Math.abs(dy)) {
                changeDirection(dx > 0 ? 1 : -1, 0);
              } else {
                changeDirection(0, dy > 0 ? 1 : -1);
              }
            }}
          >
            <canvas
              ref={canvasRef}
              width={canvasW}
              height={canvasH}
              className="block w-full h-auto"
            />

            {gameState !== 'PLAYING' && (
              <div className="absolute inset-0 bg-white/85 dark:bg-[#0E1B1F]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center gap-3">
                {gameState === 'TITLE_MENU' && (
                  <>
                    <p className="font-display text-base font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                      Собирай порей (+1) и ноты (+3 ♪)
                    </p>
                    <button
                      type="button"
                      onClick={startGame}
                      className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold px-5 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Играть ({SNAKE_SPEED_LABELS[speed]})</span>
                    </button>
                  </>
                )}

                {gameState === 'PAUSED' && (
                  <>
                    <p className="font-display text-base font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                      Пауза
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setGameState('PLAYING')}
                        className="inline-flex items-center gap-1.5 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Продолжить</span>
                      </button>
                      <button
                        type="button"
                        onClick={startGame}
                        className="inline-flex items-center gap-1.5 bg-white dark:bg-[#17282D] border border-[#DCEEEB] dark:border-[#2B494F] text-[#1D2F33] dark:text-[#EAF6F6] text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Сначала</span>
                      </button>
                    </div>
                  </>
                )}

                {gameState === 'GAME_OVER' && (
                  <>
                    <p className="font-display text-base font-bold text-[#C63D7D] dark:text-[#F29BC3]">
                      Счёт: {score} · Рекорд ({SNAKE_SPEED_LABELS[speed]}): {currentBest}
                    </p>
                    <button
                      type="button"
                      onClick={startGame}
                      className="inline-flex items-center gap-2 bg-[#5CD6CD] hover:bg-[#45C7BE] text-[#083532] text-xs font-bold px-5 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Сыграть ещё</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Desktop tiny key hint */}
          <p className="hidden sm:block text-center text-[11px] text-[#6E888C] dark:text-[#86A6A9]">
            Управление: стрелки или WASD · Пробел — пауза
          </p>

          {/* Mobile-only compact D-pad */}
          <div className="sm:hidden flex flex-col items-center gap-1 pt-1">
            <button
              type="button"
              aria-label="Вверх"
              onClick={() => changeDirection(0, -1)}
              className="w-11 h-9 rounded-lg bg-[#EAF9F8] dark:bg-[#162C30] border border-[#C3EAE6] dark:border-[#294C51] text-[#0E6D66] dark:text-[#7DE0D8] flex items-center justify-center cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Влево"
                onClick={() => changeDirection(-1, 0)}
                className="w-11 h-9 rounded-lg bg-[#EAF9F8] dark:bg-[#162C30] border border-[#C3EAE6] dark:border-[#294C51] text-[#0E6D66] dark:text-[#7DE0D8] flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Вниз"
                onClick={() => changeDirection(0, 1)}
                className="w-11 h-9 rounded-lg bg-[#EAF9F8] dark:bg-[#162C30] border border-[#C3EAE6] dark:border-[#294C51] text-[#0E6D66] dark:text-[#7DE0D8] flex items-center justify-center cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Вправо"
                onClick={() => changeDirection(1, 0)}
                className="w-11 h-9 rounded-lg bg-[#EAF9F8] dark:bg-[#162C30] border border-[#C3EAE6] dark:border-[#294C51] text-[#0E6D66] dark:text-[#7DE0D8] flex items-center justify-center cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Single clean Top Players card with mode filter */}
        <div className={`${compact ? '' : 'lg:col-span-5'} bg-[#F8FCFC] dark:bg-[#132227] border border-[#DCEEEB] dark:border-[#264147] rounded-xl overflow-hidden`}>
          <div className="px-4 py-3 border-b border-[#DCEEEB] dark:border-[#243E45] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-[#1D2F33] dark:text-[#EAF6F6]">
                <Trophy className="w-3.5 h-3.5 text-[#C63D7D] dark:text-[#F29BC3]" />
                <span>Топ · {SNAKE_SPEED_LABELS[leaderboardSpeed]}</span>
              </span>
              {!user && onSignIn && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C63D7D] dark:text-[#F29BC3] hover:underline cursor-pointer"
                >
                  <LogIn className="w-3 h-3" />
                  <span>Войти</span>
                </button>
              )}
            </div>

            {/* Mode tabs for viewing records per mode */}
            <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#EFF9F8] dark:bg-[#101C20] border border-[#D4ECEA] dark:border-[#243E44]">
              {SPEED_TIERS.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setLeaderboardSpeed(tier)}
                  className={`py-1 px-2 text-[11px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    leaderboardSpeed === tier
                      ? 'bg-[#5CD6CD] text-[#083532]'
                      : 'text-[#587478] dark:text-[#8EB0B3] hover:text-[#1D2F33] dark:hover:text-white'
                  }`}
                >
                  {SNAKE_SPEED_LABELS[tier]}
                  {bestBySpeed[tier] > 0 ? ` · ${bestBySpeed[tier]}` : ''}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                aria-label="Твой ник в таблице рекордов"
                maxLength={FIELD_LIMITS.callsign.max}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Твой ник"
                className="flex-1 min-w-0 bg-white dark:bg-[#101C20] border border-[#CBE6E4] dark:border-[#294950] focus:border-[#47CFC5] focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#1D2F33] dark:text-[#EAF6F6]"
              />
              <button
                type="button"
                onClick={handleSaveNickname}
                className="inline-flex items-center gap-1 bg-[#EAF9F8] dark:bg-[#173236] hover:bg-[#5CD6CD] text-[#0E6D66] dark:text-[#7DE0D8] hover:text-[#083532] border border-[#BEE7E3] dark:border-[#2C5257] text-xs font-bold px-3 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                {nickSavedToast ? <Check className="w-3.5 h-3.5" /> : null}
                <span>{nickSavedToast ? 'Ок!' : 'Ок'}</span>
              </button>
            </div>
          </div>

          {modeLeaderboard.length === 0 ? (
            <p className="p-5 text-xs text-[#5E777B] dark:text-[#96B4B7] text-center">
              Рекордов в режиме «{SNAKE_SPEED_LABELS[leaderboardSpeed]}» пока нет — сыграй первым!
            </p>
          ) : (
            <div className="divide-y divide-[#E5F2F1] dark:divide-[#21383D] max-h-64 overflow-y-auto">
              {modeLeaderboard.map((entry, idx) => {
                const isMe = user?.uid === entry.uid;
                return (
                  <div
                    key={`${entry.uid}-${entry.speed}`}
                    className={`px-3.5 py-2 flex items-center justify-between gap-2 text-xs ${
                      isMe ? 'bg-[#EAF9F8] dark:bg-[#173338]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-mono font-bold w-5 text-center tabular-nums shrink-0 ${
                          idx === 0
                            ? 'text-[#C63D7D] dark:text-[#F29BC3]'
                            : idx < 3
                            ? 'text-[#0E837B] dark:text-[#6EE0D8]'
                            : 'text-[#708B8F] dark:text-[#7D9C9F]'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <MinecraftSkinAvatar
                        callsign={entry.callsign}
                        sizeClass="w-6 h-6"
                        accent={idx === 0 ? 'sakura' : 'mint'}
                      />
                      <span className="font-bold text-[#1D2F33] dark:text-[#EAF6F6] truncate">
                        {entry.callsign}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-sm text-[#0E837B] dark:text-[#6EE0D8] tabular-nums shrink-0">
                      {entry.score}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
