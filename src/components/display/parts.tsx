'use client';

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { fmtClock, useNow } from '@/lib/hooks';
import { remainingMs } from '@/lib/engine';
import { themeVars } from '@/lib/theme';
import type { ThemeId, Timer } from '@/lib/types';
import { MathText } from '../MathText';

// ── host clock ───────────────────────────────────────────────────────────────
/** Offset (ms) to add to Date.now() to get the host's clock. */
export const SkewCtx = createContext(0);
export function useHostNow(intervalMs = 100) {
  return useNow(intervalMs) + useContext(SkewCtx);
}

// ── 1920×1080 stage, scaled to fit whatever box it sits in ────────────────────
export function Stage({ theme, children, preview, lite, transparent }: { theme: ThemeId; children: ReactNode; preview?: boolean; lite?: boolean; transparent?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(el.clientWidth / 1920, el.clientHeight / 1080));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className={`sd-viewport${preview ? ' preview' : ''}${transparent ? ' sd-transparent' : ''}`} style={preview ? { position: 'absolute' } : undefined}>
      <div className={`sd-stage${lite ? ' sd-lite' : ''}${transparent ? ' sd-transparent' : ''}`} style={{ ...(themeVars(theme) as CSSProperties), transform: `translate(-50%, -50%) scale(${scale})`, visibility: scale ? 'visible' : 'hidden' }}>
        {children}
      </div>
    </div>
  );
}

// ── animated backdrop ────────────────────────────────────────────────────────
const PARTICLES = Array.from({ length: 34 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 91.7 + n * 13.3) + 1) / 2) % 1;
  return {
    left: `${(r(1) * 100).toFixed(1)}%`,
    '--s': `${2 + Math.round(r(2) * 5)}px`,
    '--d': `${9 + Math.round(r(3) * 12)}s`,
    '--dl': `${-(r(4) * 20).toFixed(1)}s`,
    '--x': `${Math.round((r(5) - 0.5) * 240)}px`,
  } as CSSProperties;
});

export function Backdrop({ calm }: { calm?: boolean }) {
  return (
    <div className="sd-bg">
      <div className="sd-glow" />
      <div className="sd-beams" />
      {!calm && <div className="sd-beams rev" />}
      <div className="sd-hex" />
      <div className="sd-floor" />
      <div className="sd-particles">
        {PARTICLES.map((style, i) => (
          <i key={i} style={style} />
        ))}
      </div>
      <div className="sd-vignette" />
      <div className="sd-scan" />
    </div>
  );
}

// ── hexagon team / competition emblem ────────────────────────────────────────
export function Emblem({ color, logo, text, size, glow = true }: { color: string; logo?: string; text: string; size: number; glow?: boolean }) {
  return (
    <div style={{ filter: glow ? `drop-shadow(0 0 ${Math.round(size / 7)}px ${color})` : undefined, flexShrink: 0 }}>
      <div
        className="sd-emblem"
        style={{
          width: size,
          height: size * 0.9,
          fontSize: size * (text.length > 3 ? 0.3 : 0.38),
          background: logo
            ? `radial-gradient(circle at 50% 35%, #ffffff, color-mix(in srgb, ${color} 25%, #e8ecff))`
            : `linear-gradient(145deg, color-mix(in srgb, ${color} 75%, #fff), ${color} 45%, color-mix(in srgb, ${color} 55%, #000))`,
        }}
      >
        {logo ? <img src={logo} alt="" /> : text}
      </div>
    </div>
  );
}

// ── countdown ring ───────────────────────────────────────────────────────────
export function TimerRing({ timer, size = 260, label, idle }: { timer: Timer | null; size?: number; label?: string; idle?: number | 'done' }) {
  const now = useHostNow(100);
  if (!timer && idle !== undefined) return <IdleRing size={size} idle={idle} />;
  return <LiveRing timer={timer} size={size} label={label} now={now} />;
}

function IdleRing({ size, idle }: { size: number; idle: number | 'done' }) {
  const done = idle === 'done';
  const color = done ? '#22e08a' : 'color-mix(in srgb, var(--accent2) 55%, transparent)';
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <div style={{ position: 'absolute', inset: 10, borderRadius: '50%', background: 'radial-gradient(circle, rgba(10,14,50,.95), rgba(2,4,20,.95))', border: `14px solid ${color}`, boxShadow: `0 0 50px ${done ? 'rgba(34,224,138,.45)' : 'color-mix(in srgb, var(--glow) 35%, transparent)'}`, margin: 6 }} />
      <div className="sd-center" style={{ position: 'absolute', inset: 0 }}>
        {done ? (
          <Check size={size * 0.42} color="#7dffbf" strokeWidth={3} />
        ) : (
          <>
            <div className="sd-display" style={{ fontSize: size * 0.4, color: 'rgba(255,255,255,.85)' }}>
              {fmtClock(idle * 1000)}
            </div>
            <div style={{ fontSize: size * 0.07, fontWeight: 800, letterSpacing: 3, color: 'rgba(255,255,255,.5)', marginTop: 4 }}>{idle >= 60 ? 'MINUTES' : 'SECONDS'}</div>
          </>
        )}
      </div>
    </div>
  );
}

function LiveRing({ timer, size, label, now }: { timer: Timer | null; size: number; label?: string; now: number }) {
  const left = remainingMs(timer, now) ?? 0;
  const frac = timer ? Math.max(0, Math.min(1, left / timer.total)) : 0;
  const r = size / 2 - 16;
  const c = 2 * Math.PI * r;
  const urgent = !!timer && left <= 5000;
  const color = !timer ? 'rgba(255,255,255,.25)' : urgent ? '#ff3b5c' : frac < 0.4 ? '#ffb400' : 'var(--accent2)';
  const paused = !!timer && timer.paused !== null && left > 0;
  return (
    <div className={urgent && left > 0 ? 'sd-pulse' : undefined} style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <div style={{ position: 'absolute', inset: 10, borderRadius: '50%', background: 'radial-gradient(circle, rgba(10,14,50,.95), rgba(2,4,20,.95))', boxShadow: `0 0 50px ${urgent ? 'rgba(255,59,92,.55)' : 'color-mix(in srgb, var(--glow) 45%, transparent)'}` }} />
      <svg width={size} height={size} style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth={14} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={14}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset .12s linear, stroke .3s', filter: `drop-shadow(0 0 10px ${color})` }}
        />
      </svg>
      <div className="sd-center" style={{ position: 'absolute', inset: 0 }}>
        <div className="sd-display" style={{ fontSize: size * 0.4, color: urgent ? '#ff6b84' : '#fff' }}>
          {timer ? fmtClock(left) : '—'}
        </div>
        <div style={{ fontSize: size * 0.07, fontWeight: 800, letterSpacing: 3, color: 'rgba(255,255,255,.6)', marginTop: 4 }}>
          {paused ? 'PAUSED' : timer && left === 0 ? "TIME'S UP" : label ?? (left >= 60000 ? 'MINUTES' : 'SECONDS')}
        </div>
      </div>
    </div>
  );
}

// ── text that shrinks until it fits its box ─────────────────────────────────
export function AutoFit({ text, max, min = 28, style, className }: { text: string; max: number; min?: number; style?: CSSProperties; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(max);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let s = max;
    el.style.fontSize = `${s}px`;
    while (s > min && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
      s -= 2;
      el.style.fontSize = `${s}px`;
    }
    setSize(s);
  }, [text, max, min]);
  return (
    <div ref={ref} className={className} style={{ ...style, fontSize: size, overflow: 'hidden' }}>
      <MathText text={text} />
    </div>
  );
}

// ── number that counts up/down to its new value ─────────────────────────────
export function CountUp({ value, ms = 900 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    if (a === value) return;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = Math.round(a + (value - a) * eased);
      setShown(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{shown}</>;
}

// ── fireworks + confetti canvas ─────────────────────────────────────────────
type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; kind: 0 | 1; rot: number; vr: number };

export function Fireworks({ colors }: { colors: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const palette = colors.length ? colors : ['#ffc83d', '#35d7ff', '#ff3b5c', '#22e08a'];
    const all = [...palette, '#ffffff', '#ffd700'];
    const ps: P[] = [];
    let raf = 0;
    let frame = 0;
    const pick = () => all[Math.floor(Math.random() * all.length)];
    const burst = () => {
      const x = 240 + Math.random() * 1440;
      const y = 120 + Math.random() * 380;
      const color = pick();
      const n = 80;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 3 + Math.random() * 7;
        ps.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 60 + Math.random() * 40, color: Math.random() < 0.2 ? '#fff' : color, size: 2 + Math.random() * 2.5, kind: 0, rot: 0, vr: 0 });
      }
    };
    const loop = () => {
      frame++;
      if (frame % 34 === 1) burst();
      if (frame < 600 || frame % 2 === 0) {
        for (let i = 0; i < 3; i++)
          ps.push({ x: Math.random() * 1920, y: -20, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4, life: 0, max: 400, color: pick(), size: 8 + Math.random() * 10, kind: 1, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3 });
      }
      ctx.clearRect(0, 0, 1920, 1080);
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.life++;
        if (p.kind === 0) {
          p.vx *= 0.975;
          p.vy = p.vy * 0.975 + 0.07;
        } else {
          p.vx += Math.sin((p.life + i) / 18) * 0.05;
          p.rot += p.vr;
        }
        p.x += p.vx;
        p.y += p.vy;
        if (p.life > p.max || p.y > 1120) {
          ps.splice(i, 1);
          continue;
        }
        const alpha = p.kind === 0 ? 1 - p.life / p.max : 1;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.kind === 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalCompositeOperation = 'source-over';
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 * (0.4 + Math.abs(Math.sin(p.life / 8))));
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [colors]);
  return <canvas ref={ref} width={1920} height={1080} style={{ position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'none' }} />;
}
