'use client';

// ─────────────────────────────────────────────────────────────────────────────
//  Podium screen: a tablet or phone standing on each school's desk, facing the
//  audience and the cameras. Name, live score and position; it lights up in
//  the school's colour when they buzz, goes red when they're locked out and
//  flashes green when they score. It only ever sees the phones' safe state.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Maximize, WifiOff } from 'lucide-react';
import { remainingMs } from '@/lib/engine';
import { fmtClock, useNow } from '@/lib/hooks';
import { useLinkProblem, ViewerLink, type LinkStatus } from '@/lib/sync';
import type { PadState } from '@/lib/types';
import { CountUp } from '../display/parts';
import './podium.css';

const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th'];

type Mood = 'idle' | 'armed' | 'answering' | 'bonus' | 'yours' | 'other' | 'out' | 'right' | 'wrong';

function moodOf(pad: PadState, id: string): { mood: Mood; text: string } {
  const q = pad.scene === 'question';
  if (q && pad.phase === 'revealed') {
    if (pad.correctTeams.includes(id)) return { mood: 'right', text: 'Correct!' };
    if (pad.roundType === 'buzzer' && pad.lockedOut.includes(id)) return { mood: 'wrong', text: 'Not this time' };
    return { mood: 'idle', text: '' };
  }
  if (q && pad.buzzedTeam === id) return pad.isBonus ? { mood: 'bonus', text: 'Bonus — answer now' } : { mood: 'answering', text: 'Answering' };
  if (q && pad.roundType === 'theory' && pad.directedTo === id && pad.phase !== 'idle') return pad.isBonus ? { mood: 'bonus', text: 'Bonus to you' } : { mood: 'yours', text: 'Your question' };
  if (q && pad.roundType === 'buzzer' && pad.lockedOut.includes(id)) return { mood: 'out', text: 'Locked out' };
  if (q && pad.buzzedTeam) return { mood: 'other', text: '' };
  if (q && pad.roundType === 'buzzer' && pad.phase === 'open') return { mood: 'armed', text: 'Buzzers open' };
  if (q && pad.roundType === 'mcq' && pad.phase === 'open') return pad.answered.includes(id) ? { mood: 'yours', text: 'Answer locked in' } : { mood: 'armed', text: 'Choose your answer' };
  if (q && pad.roundType === 'rapid' && pad.rapidTeam === id) return { mood: 'yours', text: 'Rapid fire' };
  return { mood: 'idle', text: '' };
}

export default function PodiumApp() {
  const params = useSearchParams();
  const router = useRouter();
  const room = (params.get('room') ?? '').toUpperCase();
  const want = (params.get('team') ?? '').toUpperCase();
  const [pad, setPad] = useState<PadState | null>(null);
  const [status, setStatus] = useState<LinkStatus>('connecting');
  const problem = useLinkProblem(status);
  const [skew, setSkew] = useState(0);
  const rev = useRef(0);
  const now = useNow(200) + skew;

  useEffect(() => {
    if (!room) return;
    const l = new ViewerLink(
      { room, who: 'pad', online: true },
      (m) => {
        if (m.t === 'pad' && m.pad.rev >= rev.current) {
          rev.current = m.pad.rev;
          setSkew(m.now - Date.now());
          setPad(m.pad);
        }
      },
      setStatus,
    );
    return () => l.close();
  }, [room]);

  // Keep the screen awake on the desk.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    const get = () =>
      nav.wakeLock
        ?.request('screen')
        .then((l) => (lock = l))
        .catch(() => {});
    get();
    const onVis = () => document.visibilityState === 'visible' && get();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  }, []);

  const team = pad?.teams.find((t) => t.short.toUpperCase() === want || t.id === params.get('team'));

  // Celebrate each new award for this school.
  const [pop, setPop] = useState<{ delta: number; id: string } | null>(null);
  const lastAward = useRef<string | null>(null);
  useEffect(() => {
    if (!pad || !team) return;
    const a = pad.lastAward;
    // The first state only sets the baseline, so reopening the page doesn't replay an old score.
    if (lastAward.current === null) return void (lastAward.current = a?.id ?? '');
    if (!a || a.id === lastAward.current) return;
    lastAward.current = a.id;
    if (a.teamId !== team.id || !a.delta) return;
    setPop({ delta: a.delta, id: a.id });
    if (a.delta > 0) navigator.vibrate?.(120);
  }, [pad, team]);
  useEffect(() => {
    if (!pop) return;
    const t = setTimeout(() => setPop(null), 2600);
    return () => clearTimeout(t);
  }, [pop]);

  if (!room) {
    return (
      <div className="p-app p-center">
        <h1>Podium screen</h1>
        <p>Open this from the link on the host console (Presenter & podium screens).</p>
      </div>
    );
  }
  if (!pad) {
    return (
      <div className="p-app p-center">
        <div className="p-spin" />
        <h2>Connecting to room {room}…</h2>
        {status === 'error' && (
          <p className="p-warn">
            <WifiOff size={18} />{' '}
            {problem === 'server-down'
              ? "The quiz's online server isn't responding. Please tell the organiser."
              : problem === 'no-internet'
                ? 'This device is offline. Check the Wi-Fi.'
                : 'Cannot reach the quiz.'}
          </p>
        )}
      </div>
    );
  }
  if (!team) {
    return (
      <div className="p-app p-center">
        <h2>Which desk is this?</h2>
        <div className="p-pick">
          {pad.teams.map((t) => (
            <button key={t.id} style={{ ['--tc' as string]: t.color }} onClick={() => router.replace(`/podium?room=${room}&team=${encodeURIComponent(t.short)}`)}>
              <b>{t.short}</b>
              <span>{t.name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const { mood, text } = moodOf(pad, team.id);
  const ranked = [...pad.teams].sort((a, b) => (pad.scores[b.id] ?? 0) - (pad.scores[a.id] ?? 0));
  const score = pad.scores[team.id] ?? 0;
  const pos = ranked.findIndex((t) => (pad.scores[t.id] ?? 0) === score);
  const tied = ranked.filter((t) => (pad.scores[t.id] ?? 0) === score).length > 1;
  const left = remainingMs(pad.timer, now);
  const showClock = left !== null && (mood === 'answering' || mood === 'bonus' || mood === 'yours');
  const myBuzz = pad.buzzLog.slice().sort((a, b) => a.ms - b.ms);
  const buzzIdx = myBuzz.findIndex((b) => b.teamId === team.id);

  return (
    <div className={`p-app p-${mood}`} style={{ ['--tc' as string]: team.color }} onDoubleClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}>
      <div className="p-glow" />
      <AnimatePresence>
        {(mood === 'answering' || mood === 'bonus') && <motion.div key={`f${pad.rev}`} className="p-flash" initial={{ opacity: 0.95 }} animate={{ opacity: 0 }} transition={{ duration: 0.9 }} />}
      </AnimatePresence>

      <div className="p-top">
        <span className="p-title">{pad.title}</span>
        <span className="p-pos">
          {ORD[pos] ?? ''}
          {tied ? ' =' : ''}
        </span>
      </div>

      <div className="p-main">
        <div className="p-code">{team.short}</div>
        <div className="p-name">{team.name}</div>
      </div>

      <div className="p-score">
        <CountUp value={score} />
        <small>points</small>
        <AnimatePresence>
          {pop && (
            <motion.span
              key={pop.id}
              className={`p-pop${pop.delta < 0 ? ' neg' : ''}`}
              initial={{ y: 30, opacity: 0, scale: 0.6 }}
              animate={{ y: -20, opacity: 1, scale: 1 }}
              exit={{ y: -80, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16 }}
            >
              {pop.delta > 0 ? '+' : ''}
              {pop.delta}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="p-status">
        <AnimatePresence mode="wait">
          {text && (
            <motion.div key={text} className="p-chip" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}>
              {text}
              {showClock && <b>{fmtClock(left ?? 0)}</b>}
              {buzzIdx >= 0 && mood !== 'armed' && <em>{`${ORD[buzzIdx]} · ${(myBuzz[buzzIdx].ms / 1000).toFixed(2)}s`}</em>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <button className="p-fs" onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})} title="Full screen">
        <Maximize size={16} />
      </button>
    </div>
  );
}
