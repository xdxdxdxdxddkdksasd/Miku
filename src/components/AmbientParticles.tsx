import { useEffect, useRef } from 'react';
import type { ThemeMode } from '../types';

interface AmbientParticlesProps {
  enabled: boolean;
  theme: ThemeMode;
}

type ItemKind = 'mote' | 'cube' | 'note' | 'crystal' | 'leek' | 'petal';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  swayPhase: number;
  swayAmp: number;
  alpha: number;
  kind: ItemKind;
  hueIndex: number;
}

const KINDS: ItemKind[] = ['note', 'crystal', 'leek', 'petal', 'cube', 'mote', 'note', 'crystal'];

export function AmbientParticles({ enabled, theme }: AmbientParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });

  useEffect(() => {
    if (!enabled) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = width < 768 ? 11 : 18;
    const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -(0.12 + Math.random() * 0.22),
      size: 5 + Math.random() * 5.5,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.009,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 0.12 + Math.random() * 0.22,
      alpha: 0.14 + Math.random() * 0.14,
      kind: KINDS[i % KINDS.length],
      hueIndex: i % 3,
    }));

    const onMouseMove = (e: MouseEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onMouseLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseleave', onMouseLeave);

    const isDark = theme === 'dark';

    const palette = isDark
      ? {
          mint: '#5CD6CD',
          mintSoft: '#35A39B',
          sakura: '#E994BD',
          emerald: '#5EC9AA',
          leekGreen: '#47B892',
          leekWhite: '#CBEAE8',
        }
      : {
          mint: '#3CC2B7',
          mintSoft: '#7BDCD5',
          sakura: '#E58BB7',
          emerald: '#41C2A1',
          leekGreen: '#4CC298',
          leekWhite: '#D8F2EF',
        };

    const drawCube = (s: number, colorA: string, colorB: string) => {
      const h = s * 0.58;
      ctx.fillStyle = colorA;
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(h * 0.9, -h * 0.45);
      ctx.lineTo(0, 0.05 * h);
      ctx.lineTo(-h * 0.9, -h * 0.45);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = colorB;
      ctx.beginPath();
      ctx.moveTo(-h * 0.9, -h * 0.45);
      ctx.lineTo(0, 0.05 * h);
      ctx.lineTo(0, h);
      ctx.lineTo(-h * 0.9, h * 0.45);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha *= 0.72;
      ctx.beginPath();
      ctx.moveTo(h * 0.9, -h * 0.45);
      ctx.lineTo(0, 0.05 * h);
      ctx.lineTo(0, h);
      ctx.lineTo(h * 0.9, h * 0.45);
      ctx.closePath();
      ctx.fill();
    };

    const drawCrystal = (s: number, color: string) => {
      const r = s * 0.58;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.72, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.72, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.52);
      ctx.lineTo(r * 0.34, 0);
      ctx.lineTo(0, r * 0.52);
      ctx.stroke();
    };

    const drawNote = (s: number, color: string) => {
      const r = s * 0.25;
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.4, s * 0.12);
      ctx.beginPath();
      ctx.ellipse(-r * 0.7, r * 1.05, r * 1.15, r * 0.85, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.25, r * 0.95);
      ctx.lineTo(r * 0.25, -s * 0.55);
      ctx.lineTo(s * 0.46, -s * 0.35);
      ctx.stroke();
    };

    const drawLeek = (s: number) => {
      const w = Math.max(2.5, s * 0.26);
      const h = s * 0.9;
      ctx.fillStyle = palette.leekWhite;
      ctx.fillRect(-w / 2, 0, w, h * 0.48);
      ctx.fillStyle = palette.leekGreen;
      ctx.fillRect(-w / 2, -h * 0.42, w, h * 0.44);
      ctx.fillRect(-w * 1.2, -h * 0.58, w * 0.9, h * 0.24);
      ctx.fillRect(w * 0.3, -h * 0.58, w * 0.9, h * 0.24);
    };

    const drawPetal = (s: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.quadraticCurveTo(s * 0.58, -s * 0.1, 0, s * 0.55);
      ctx.quadraticCurveTo(-s * 0.58, -s * 0.1, 0, -s * 0.55);
      ctx.fill();
    };

    const step = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.swayPhase += 0.012;
        p.x += p.vx + Math.sin(p.swayPhase + time * 0.0004) * p.swayAmp;
        p.y += p.vy;
        p.rotation += p.rotSpeed;

        if (pointerRef.current.active) {
          const dx = p.x - pointerRef.current.x;
          const dy = p.y - pointerRef.current.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 11000 && distSq > 1) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / 105) * 0.3;
            p.x += (dx / dist) * force;
            p.y += (dy / dist) * force;
          }
        }

        if (p.y < -24) {
          p.y = height + 20;
          p.x = Math.random() * width;
        }
        if (p.x < -24) p.x = width + 20;
        if (p.x > width + 24) p.x = -20;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = p.alpha;

        if (p.kind === 'mote') {
          const r = p.size * 0.36;
          ctx.fillStyle =
            p.hueIndex === 0
              ? palette.mint
              : p.hueIndex === 1
              ? palette.sakura
              : palette.mintSoft;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'cube') {
          drawCube(p.size, palette.mintSoft, palette.mint);
        } else if (p.kind === 'crystal') {
          drawCrystal(p.size, p.hueIndex === 1 ? palette.mint : palette.emerald);
        } else if (p.kind === 'note') {
          drawNote(p.size, p.hueIndex === 2 ? palette.sakura : palette.mint);
        } else if (p.kind === 'leek') {
          drawLeek(p.size);
        } else {
          drawPetal(p.size * 0.9, palette.sakura);
        }

        ctx.restore();
      }

      animId = window.requestAnimationFrame(step);
    };

    animId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [enabled, theme]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[1]"
    />
  );
}
