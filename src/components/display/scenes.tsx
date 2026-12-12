'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Check, ChevronRight, Crown, Flame, Gift, ListChecks, Lock, Sparkles, Star, Trophy, X, Zap } from 'lucide-react';
import { currentQuestion, currentRound, pointsFor, timeFor } from '@/lib/engine';
import { ROUND_LABEL } from '@/lib/defaults';
import { fmtClock } from '@/lib/hooks';
import { CHOICES, type Competition, type Live, type Round, type RoundType, type Team } from '@/lib/types';
import { AutoFit, CountUp, Emblem, Fireworks, TimerRing, useHostNow } from './parts';

type P = { comp: Competition; live: Live };

export const ease = [0.16, 1, 0.3, 1] as const;
const ROUND_ICON: Record<RoundType, typeof Zap> = { buzzer: Zap, mcq: ListChecks, rapid: Flame, theory: BookOpen };

export const teamById = (comp: Competition, id: string | null | undefined) => comp.teams.find((t) => t.id === id);
export const ranked = (comp: Competition, live: Live) => [...comp.teams].sort((a, b) => (live.scores[b.id] ?? 0) - (live.scores[a.id] ?? 0));
export const sponsors = (comp: Competition) =>
  comp.sponsors
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export function TeamEmblem({ team, size }: { team: Team; size: number }) {
  return <Emblem color={team.color} logo={team.logo} text={team.short} size={size} />;
}

export function CompEmblem({ comp, size }: { comp: Competition; size: number }) {
  if (comp.logo) return <Emblem color="var(--accent)" logo={comp.logo} text="" size={size} />;
  return (
    <div style={{ filter: `drop-shadow(0 0 ${size / 6}px var(--accent))` }}>
      <div className="sd-emblem" style={{ width: size, height: size * 0.9, background: 'linear-gradient(145deg, #fff3c4, var(--accent) 45%, color-mix(in srgb, var(--accent) 55%, #000))' }}>
        <Trophy size={size * 0.48} color="#2a1800" strokeWidth={1.8} />
      </div>
    </div>
  );
}

export function Marquee({ items, label }: { items: string[]; label: string }) {
  if (!items.length) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 24, width: '100%' }}>
      <div className="sd-label" style={{ fontSize: 16, flexShrink: 0, color: 'rgba(255,255,255,.55)' }}>
        {label}
      </div>
      <div className="sd-marquee" style={{ flex: 1 }}>
        <div className="sd-display" style={{ fontSize: 40, color: 'rgba(255,255,255,.85)' }}>
          {[...items, ...items].map((s, i) => (
            <span key={i} style={{ marginRight: 90 }}>
              <Star size={22} style={{ verticalAlign: 'middle', marginRight: 22, color: 'var(--accent)' }} fill="currentColor" />
              {s}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  WELCOME
// ═════════════════════════════════════════════════════════════════════════════
export function WelcomeScene({ comp, live }: P) {
  const words = comp.title.split(/\s+/).filter(Boolean);
  return (
    <div className="sd-scene sd-center" style={{ paddingBottom: 120 }}>
      <motion.div initial={{ scale: 0, rotate: -120, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.1 }} style={{ position: 'relative', marginBottom: 40 }}>
        <div className="sd-spin-slow" style={{ position: 'absolute', inset: -46, borderRadius: '50%', border: '3px dashed color-mix(in srgb, var(--accent2) 60%, transparent)' }} />
        <div className="sd-spin-rev" style={{ position: 'absolute', inset: -80, borderRadius: '50%', border: '2px solid transparent', borderTopColor: 'var(--accent)', borderBottomColor: 'var(--accent)' }} />
        <div className="sd-float">
          <CompEmblem comp={comp} size={250} />
        </div>
      </motion.div>
      <motion.div className="sd-label" initial={{ opacity: 0, letterSpacing: '30px' }} animate={{ opacity: 1, letterSpacing: '10px' }} transition={{ duration: 1.2, delay: 0.5, ease }} style={{ fontSize: 26, marginBottom: 14 }}>
        Welcome to
      </motion.div>
      <div className="sd-display sd-shine" style={{ fontSize: words.join(' ').length > 22 ? 150 : 190, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 34px', maxWidth: 1760, padding: '0 20px' }}>
        {words.map((w, i) => (
          <motion.span key={i} className="sd-gold-text" initial={{ y: 120, opacity: 0, filter: 'blur(18px)' }} animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }} transition={{ duration: 0.9, delay: 0.7 + i * 0.12, ease }}>
            {w}
          </motion.span>
        ))}
      </div>
      {comp.subtitle && (
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3, duration: 0.8, ease }} style={{ fontSize: 44, fontWeight: 700, color: '#fff', marginTop: 18, letterSpacing: 2 }}>
          {comp.subtitle}
        </motion.div>
      )}
      {comp.organizer && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.7, duration: 1 }} style={{ fontSize: 26, color: 'rgba(255,255,255,.65)', marginTop: 22, fontWeight: 600 }}>
          Presented by <b style={{ color: 'var(--accent2)' }}>{comp.organizer}</b>
        </motion.div>
      )}
      <motion.div className="sd-abs" style={{ left: 80, right: 80, bottom: live.ticker ? 100 : 56 }} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2, duration: 0.8 }}>
        <Marquee items={sponsors(comp)} label="Supported by" />
      </motion.div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  TEAM PARADE
// ═════════════════════════════════════════════════════════════════════════════
export function TeamsScene({ comp }: P) {
  const n = comp.teams.length;
  const cols = n <= 4 ? Math.max(n, 1) : n <= 8 ? 4 : 6;
  const rows = Math.ceil(n / cols);
  const cardH = rows === 1 ? 560 : rows === 2 ? 330 : 240;
  const emb = rows === 1 ? 210 : rows === 2 ? 130 : 96;
  return (
    <div className="sd-scene" style={{ padding: '170px 90px 80px' }}>
      <motion.div className="sd-display sd-gold-text" initial={{ opacity: 0, y: -40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }} style={{ fontSize: 110, textAlign: 'center', marginBottom: 40 }}>
        Meet the Contenders
      </motion.div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 30, perspective: 1600 }}>
        {comp.teams.map((t, i) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, rotateY: 95, y: 80 }}
            animate={{ opacity: 1, rotateY: 0, y: 0 }}
            transition={{ duration: 0.9, delay: 0.4 + i * 0.18, ease }}
            className="sd-glass sd-shine sd-center"
            style={{ height: cardH, padding: 24, borderTop: `8px solid ${t.color}`, boxShadow: `0 30px 80px rgba(0,0,0,.55), 0 0 60px color-mix(in srgb, ${t.color} 35%, transparent)`, gap: rows === 1 ? 20 : 10 }}
          >
            <TeamEmblem team={t} size={emb} />
            <div className="sd-display" style={{ fontSize: rows === 1 ? 92 : 64, color: t.color, textShadow: '0 4px 20px rgba(0,0,0,.5)' }}>
              {t.short}
            </div>
            <div style={{ fontSize: rows === 1 ? 30 : 22, fontWeight: 800, lineHeight: 1.15 }}>{t.name}</div>
            {t.members && rows < 3 && <div style={{ fontSize: rows === 1 ? 22 : 17, color: 'rgba(255,255,255,.65)', lineHeight: 1.3 }}>{t.members}</div>}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  ROUND INTRO
// ═════════════════════════════════════════════════════════════════════════════
function rules(r: Round): string[] {
  const n = `${r.questions.length} question${r.questions.length === 1 ? '' : 's'}`;
  switch (r.type) {
    case 'mcq':
      return [`${r.points} points per correct answer`, `${r.time} seconds to lock in`, 'Every team answers every question', n];
    case 'buzzer':
      return ['First team to buzz answers', `+${r.points} for a correct answer`, r.penalty ? `−${r.penalty} for a wrong buzz` : 'No penalty for wrong buzzes', `${r.time}s buzz window`];
    case 'rapid':
      return [`${r.time} seconds on the clock`, `${r.points} points per correct answer`, 'As many as you can — no passing back', `${r.questions.length} questions in the pool`];
    case 'theory':
      return r.theoryMode === 'directed'
        ? [`Directed questions · up to ${r.points} marks`, `Wrong answers pass over as a ${r.bonus}-mark bonus`, `${r.time}s thinking time`, n]
        : ['Every team answers every question', `Up to ${r.points} marks each`, `${r.time}s thinking time`, n];
  }
}

export function RoundScene({ comp, live }: P) {
  const r = currentRound(comp, live);
  if (!r) return null;
  const Icon = ROUND_ICON[r.type];
  const title = r.title.replace(/^round\s*\d+\s*[—–:-]\s*/i, '');
  return (
    <div className="sd-scene sd-center" style={{ paddingBottom: 140 }}>
      <motion.div className="sd-streak" style={{ top: 470 }} initial={{ scaleX: 0, opacity: 0 }} animate={{ scaleX: 1, opacity: 1 }} transition={{ duration: 0.8, ease }} />
      <motion.div className="sd-streak" style={{ top: 810 }} initial={{ scaleX: 0, opacity: 0 }} animate={{ scaleX: 1, opacity: 0.6 }} transition={{ duration: 0.8, delay: 0.2, ease }} />
      <motion.div initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 13 }} style={{ width: 150, height: 150, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'radial-gradient(circle, var(--accent), color-mix(in srgb, var(--accent) 40%, #000))', boxShadow: '0 0 80px var(--accent)', marginBottom: 30 }}>
        <Icon size={84} color="#1b1200" strokeWidth={2.2} />
      </motion.div>
      <motion.div className="sd-label" initial={{ opacity: 0, x: -200 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25, duration: 0.7, ease }} style={{ fontSize: 34 }}>
        Round {live.roundIdx + 1} of {comp.rounds.length} · {ROUND_LABEL[r.type]}
      </motion.div>
      <motion.div className="sd-display sd-gold-text" initial={{ scale: 2.6, opacity: 0, filter: 'blur(30px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ delay: 0.35, duration: 0.7, ease }} style={{ fontSize: title.length > 18 ? 150 : 210, margin: '10px 60px 40px', maxWidth: 1760 }}>
        {title}
      </motion.div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, justifyContent: 'center', maxWidth: 1600 }}>
        {rules(r).map((t, i) => (
          <motion.div key={i} className="sd-badge" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 + i * 0.15, duration: 0.6, ease }} style={{ fontSize: 26, letterSpacing: 1, textTransform: 'none', fontWeight: 700 }}>
            <Sparkles size={22} color="var(--accent)" /> {t}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  QUESTION
// ═════════════════════════════════════════════════════════════════════════════
export function StatusLine({ text, color = 'var(--accent2)', pulse }: { text: string; color?: string; pulse?: boolean }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div key={text} initial={{ opacity: 0, y: 20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.35 }} className={`sd-display${pulse ? ' sd-pulse' : ''}`} style={{ fontSize: 54, color, textAlign: 'center', textShadow: `0 0 30px ${color}` }}>
        {text}
      </motion.div>
    </AnimatePresence>
  );
}

function AnswerBanner({ text, teams, top }: { text: string; teams: Team[]; top: number }) {
  return (
    <motion.div className="sd-abs" style={{ left: 80, right: 80, top, display: 'flex', gap: 20 }} initial={{ opacity: 0, y: 80, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 40 }} transition={{ type: 'spring', stiffness: 170, damping: 18 }}>
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 26, padding: '18px 34px', borderRadius: 26, background: 'linear-gradient(90deg, #0fb86c, #067a45)', border: '2px solid #7dffbf', boxShadow: '0 0 60px rgba(34,224,138,.55)' }}>
        <div className="sd-display" style={{ fontSize: 40, color: '#003b20', background: '#7dffbf', padding: '6px 18px', borderRadius: 12, flexShrink: 0 }}>
          Answer
        </div>
        <AutoFit text={text} max={52} min={24} style={{ flex: 1, height: 96, display: 'flex', alignItems: 'center', fontWeight: 800, lineHeight: 1.1 }} />
      </div>
      {teams.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '0 26px', borderRadius: 26, background: 'rgba(0,0,0,.5)', border: '2px solid rgba(255,255,255,.18)' }}>
          <Check size={42} color="#7dffbf" strokeWidth={3} />
          {teams.slice(0, 4).map((t) => (
            <TeamEmblem key={t.id} team={t} size={78} />
          ))}
        </div>
      )}
    </motion.div>
  );
}

function OptionsGrid({ comp, live, top }: P & { top: number }) {
  const q = currentQuestion(comp, live)!;
  const revealed = live.phase === 'revealed';
  const colors = ['#ff9f1a', '#2f80ff', '#ff3b8b', '#12c97a'];
  return (
    <div className="sd-abs" style={{ left: 80, right: 80, top, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26 }}>
      {CHOICES.filter((c) => q.options?.[c]).map((c, i) => {
        const correct = revealed && q.answer === c;
        const pickers = revealed ? comp.teams.filter((t) => live.answers[t.id]?.choice === c) : [];
        return (
          <motion.div key={c} initial={{ opacity: 0, x: i % 2 ? 160 : -160, rotateX: 60 }} animate={{ opacity: 1, x: 0, rotateX: 0 }} transition={{ delay: 0.5 + i * 0.14, duration: 0.6, ease }} className={`sd-opt${correct ? ' correct' : revealed ? ' dim' : ''}`}>
            <div className="sd-opt-letter" style={{ background: correct ? '#7dffbf' : `linear-gradient(145deg, color-mix(in srgb, ${colors[i]} 70%, #fff), ${colors[i]})`, color: correct ? '#004d28' : '#fff' }}>
              {correct ? <Check size={56} strokeWidth={3.5} /> : c}
            </div>
            <AutoFit text={q.options![c]!} max={44} min={22} className="sd-opt-text" style={{ flex: 1, height: 104, display: 'flex', alignItems: 'center' }} />
            {pickers.length > 0 && (
              <div className="sd-pickers">
                {pickers.map((t, k) => (
                  <motion.span key={t.id} className="sd-picker" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.4 + k * 0.1, type: 'spring' }} style={{ background: t.color }}>
                    {t.short}
                  </motion.span>
                ))}
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

function QuestionCard({ text, image, height, qKey, tag }: { text: string; image?: string; height: number; qKey: string; tag: React.ReactNode }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div key={qKey} className="sd-abs sd-edge" style={{ left: 80, width: 1390, top: 160, height }} initial={{ opacity: 0, y: 60, rotateX: -25, scale: 0.94 }} animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }} exit={{ opacity: 0, y: -40, scale: 0.97 }} transition={{ duration: 0.6, ease }}>
        <div className="sd-glass" style={{ height: '100%', display: 'flex', gap: 36, padding: '40px 50px', alignItems: 'center' }}>
          {image && <img src={image} alt="" style={{ height: '100%', maxWidth: 520, objectFit: 'contain', borderRadius: 18, background: 'rgba(255,255,255,.06)' }} />}
          <AutoFit text={text} max={image ? 58 : 72} min={26} style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'center', fontWeight: 700, lineHeight: 1.18 }} />
        </div>
        <div style={{ position: 'absolute', top: -22, left: 40, display: 'flex', gap: 12 }}>{tag}</div>
      </motion.div>
    </AnimatePresence>
  );
}

export function QTag({ children, bg = 'var(--accent)', color = '#1b1200' }: { children: React.ReactNode; bg?: string; color?: string }) {
  return (
    <motion.div initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.3 }} className="sd-display" style={{ fontSize: 32, padding: '6px 20px', borderRadius: 12, background: bg, color, boxShadow: `0 8px 26px color-mix(in srgb, ${bg} 50%, transparent)`, display: 'flex', alignItems: 'center', gap: 10 }}>
      {children}
    </motion.div>
  );
}

/** Right-hand column: timer + current state. */
function SidePanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="sd-abs sd-center" style={{ left: 1500, right: 50, top: 150, gap: 26 }}>
      {children}
    </div>
  );
}

/** The one-line status under the timer, shared by the full graphics and the camera layout. */
export function questionStatus(comp: Competition, live: Live, round: Round): { status: string; statusColor: string; pulse: boolean } {
  const revealed = live.phase === 'revealed';
  const buzzed = teamById(comp, live.buzzedTeam);
  const directed = teamById(comp, live.directedTo);
  const correct = live.correctTeams.map((id) => teamById(comp, id)).filter(Boolean) as Team[];
  const answered = Object.keys(live.answers).length;
  let status = '';
  let statusColor = 'var(--accent2)';
  let pulse = false;
  if (round.type === 'buzzer') {
    if (live.phase === 'reading') status = live.lockedOut.length && live.lockedOut.length >= comp.teams.length ? 'No one got it' : 'Listen carefully…';
    if (live.phase === 'open') (status = 'Buzzers open!'), (statusColor = '#22e08a'), (pulse = true);
    if (live.phase === 'buzzed' && buzzed) (status = live.isBonus ? `Bonus: ${buzzed.short} to answer` : `${buzzed.short} to answer`), (statusColor = buzzed.color);
    if (live.phase === 'reading' && live.isBonus && live.lockedOut.length) (status = 'No bonus taken'), (statusColor = 'var(--accent)');
  } else if (round.type === 'mcq') {
    if (live.phase === 'reading') status = 'Get ready…';
    if (live.phase === 'open') (status = `Lock in! ${answered}/${comp.teams.length}`), (pulse = true);
    if (live.phase === 'locked') (status = 'Answers locked'), (statusColor = 'var(--accent)');
  } else if (round.type === 'theory') {
    if (live.phase === 'reading') status = directed && round.theoryMode === 'directed' ? (live.isBonus ? `Bonus to ${directed.short}` : `Over to ${directed.short}`) : 'Listen carefully…';
    if (live.phase === 'open') {
      pulse = true;
      status = live.isBonus && directed ? `Bonus: ${directed.short} thinking` : 'Thinking time';
      if (live.isBonus && directed) statusColor = directed.color;
    }
  }
  if (revealed) (status = correct.length ? (correct.length === 1 ? `${correct[0].short} scores!` : `${correct.length} teams score!`) : 'The answer is…'), (statusColor = correct.length ? '#22e08a' : 'var(--accent)');

  return { status, statusColor, pulse };
}

export function QuestionScene({ comp, live }: P) {
  const round = currentRound(comp, live);
  if (!round) return null;
  if (round.type === 'rapid') return <RapidView comp={comp} live={live} round={round} />;
  const q = currentQuestion(comp, live);
  if (!q) return <div className="sd-scene sd-center sd-display" style={{ fontSize: 80 }}>No question loaded</div>;
  if (live.phase === 'idle') return <QuestionTeaser comp={comp} live={live} round={round} />;

  const revealed = live.phase === 'revealed';
  const hasOptions = round.type === 'mcq' || (!!q.options && CHOICES.some((c) => q.options?.[c]));
  const cardH = hasOptions ? 400 : 520;
  const qNo = `Q${live.qIdx + 1} / ${round.questions.length}`;
  const buzzed = teamById(comp, live.buzzedTeam);
  const directed = teamById(comp, live.directedTo);
  const correct = live.correctTeams.map((id) => teamById(comp, id)).filter(Boolean) as Team[];
  const answered = Object.keys(live.answers).length;
  const pts = live.isBonus ? round.bonus : pointsFor(round, q);

  const tags = (
    <>
      <QTag>{qNo}</QTag>
      <QTag bg="rgba(0,0,0,.7)" color="#fff">
        {pts} pts
      </QTag>
      {round.type === 'theory' && directed && round.theoryMode === 'directed' && (
        <QTag bg={directed.color} color="#fff">
          For: {directed.short}
        </QTag>
      )}
      {live.isBonus && (
        <QTag bg="#ff3b8b" color="#fff">
          <Star size={26} fill="#fff" /> Bonus
        </QTag>
      )}
    </>
  );

  const { status, statusColor, pulse } = questionStatus(comp, live, round);

  return (
    <div className="sd-scene">
      <QuestionCard qKey={`${live.roundIdx}-${live.qIdx}`} text={q.text} image={q.image} height={cardH} tag={tags} />

      <SidePanel>
        <div style={{ position: 'relative' }}>
          {live.phase === 'open' && round.type === 'buzzer' && (
            <div className="sd-rings" style={{ ['--rc' as string]: '#22e08a' }}>
              <span />
              <span />
              <span />
            </div>
          )}
          <TimerRing timer={live.timer} size={300} label={live.phase === 'buzzed' ? 'TO ANSWER' : undefined} idle={revealed ? 'done' : live.isBonus && round.bonusTime > 0 ? round.bonusTime : timeFor(round, q)} />
        </div>
        {status && <StatusLine text={status} color={statusColor} pulse={pulse} />}
        <AnimatePresence>
          {live.phase === 'buzzed' && buzzed && (
            <motion.div key={buzzed.id} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ type: 'spring', stiffness: 220, damping: 15 }} className="sd-center" style={{ gap: 10 }}>
              <TeamEmblem team={buzzed} size={150} />
              <div style={{ fontSize: 24, fontWeight: 800, textAlign: 'center', lineHeight: 1.15 }}>{buzzed.name}</div>
            </motion.div>
          )}
          {round.type === 'theory' && directed && round.theoryMode === 'directed' && live.phase !== 'buzzed' && !revealed && (
            <motion.div key={'d' + directed.id} initial={{ opacity: 0, x: 80 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="sd-center" style={{ gap: 10 }}>
              <TeamEmblem team={directed} size={140} />
              <div style={{ fontSize: 24, fontWeight: 800, textAlign: 'center', lineHeight: 1.15 }}>{directed.name}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </SidePanel>

      {hasOptions && q.options && <OptionsGrid comp={comp} live={live} top={160 + cardH + 34} />}

      <AnimatePresence>{revealed && !hasOptions && <AnswerBanner key="ans" text={q.answer} teams={correct} top={160 + cardH + 40} />}</AnimatePresence>
      <AnimatePresence>
        {revealed && round.type === 'theory' && Object.keys(live.marks).length > 0 && (
          <motion.div key="marks" className="sd-abs" style={{ left: 1500, right: 50, top: 600, display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {comp.teams
              .filter((t) => live.marks[t.id] !== undefined)
              .map((t) => (
                <div key={t.id} className="sd-badge" style={{ background: t.color, borderColor: 'transparent', fontSize: 24 }}>
                  {t.short} +{live.marks[t.id]}
                </div>
              ))}
          </motion.div>
        )}
      </AnimatePresence>

      {comp.settings.buzzFlash && <BuzzFlash comp={comp} live={live} />}
      <WrongFlash comp={comp} live={live} />
      {comp.settings.bonusFlash && <BonusFlash comp={comp} live={live} />}
    </div>
  );
}

// ── "Question 3" teaser shown before the host reveals the text ─────────────
function QuestionTeaser({ comp, live, round }: P & { round: Round }) {
  const q = round.questions[live.qIdx];
  const directed = round.type === 'theory' && round.theoryMode === 'directed' ? teamById(comp, live.directedTo) : undefined;
  return (
    <div className="sd-scene sd-center" style={{ paddingBottom: 120, gap: 20 }}>
      <motion.div className="sd-streak" style={{ top: 540 }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.7, ease }} />
      <motion.div className="sd-label" initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} style={{ fontSize: 30 }}>
        {round.title}
      </motion.div>
      <motion.div key={live.qIdx} className="sd-display sd-gold-text" initial={{ scale: 0.3, opacity: 0, rotateX: 80 }} animate={{ scale: 1, opacity: 1, rotateX: 0 }} transition={{ type: 'spring', stiffness: 140, damping: 14 }} style={{ fontSize: 260 }}>
        Question {live.qIdx + 1}
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <span className="sd-badge">{q ? pointsFor(round, q) : round.points} points</span>
        {directed && (
          <span className="sd-badge" style={{ background: directed.color, borderColor: 'transparent' }}>
            For {directed.name}
          </span>
        )}
      </motion.div>
    </div>
  );
}

// ── buzz takeover: full-screen team-colour burst on every new buzz ─────────
export function BuzzFlash({ comp, live }: P) {
  const [shown, setShown] = useState<number | null>(null);
  const seen = useRef(live.buzzSeq);
  useEffect(() => {
    if (live.buzzSeq <= seen.current) return;
    seen.current = live.buzzSeq;
    if (!live.buzzedTeam) return;
    setShown(live.buzzSeq);
    const t = setTimeout(() => setShown(null), 1700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.buzzSeq]);
  const team = teamById(comp, live.buzzedTeam);
  return (
    <AnimatePresence>
      {shown !== null && team && (
        <motion.div key={shown} className="sd-flash" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.1 }} transition={{ duration: 0.25 }} style={{ background: `radial-gradient(circle, color-mix(in srgb, ${team.color} 85%, #fff) 0%, ${team.color} 35%, color-mix(in srgb, ${team.color} 40%, #000) 100%)` }}>
          <div className="sd-rings" style={{ ['--rc' as string]: 'rgba(255,255,255,.7)' }}>
            <span />
            <span />
            <span />
          </div>
          <motion.div initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="sd-center" style={{ gap: 24, position: 'relative' }}>
            <Emblem color={`color-mix(in srgb, ${team.color} 55%, #000)`} logo={team.logo} text={team.short} size={300} />
            <div className="sd-display" style={{ fontSize: 220, color: '#fff', textShadow: '0 10px 60px rgba(0,0,0,.5)' }}>
              {team.short} buzzed!
            </div>
            <div style={{ fontSize: 48, fontWeight: 800, color: '#fff' }}>{team.name}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── wrong-answer sting (buzzer lock-outs and theory pass-overs) ─────────────
export function WrongFlash({ comp, live }: P) {
  const [team, setTeam] = useState<Team | null>(null);
  const [wasPass, setWasPass] = useState(false);
  const last = live.lockedOut[live.lockedOut.length - 1];
  const count = live.lockedOut.length;
  const seen = useRef({ count, bonus: live.bonusSeq });
  useEffect(() => {
    const passed = live.bonusSeq > seen.current.bonus;
    const grew = count > seen.current.count;
    seen.current = { count, bonus: live.bonusSeq };
    if (!grew || !last || (passed && comp.settings.bonusFlash)) return;
    setTeam(teamById(comp, last) ?? null);
    setWasPass(passed);
    const t = setTimeout(() => setTeam(null), 1400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  return (
    <AnimatePresence>
      {team && (
        <motion.div key={count} className="sd-flash" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ background: 'radial-gradient(circle, rgba(255,40,70,.55), rgba(60,0,10,.85))' }}>
          <motion.div initial={{ scale: 0.3, rotate: -20 }} animate={{ scale: 1, rotate: 0, x: [0, -24, 24, -16, 16, 0] }} transition={{ duration: 0.6 }} className="sd-center" style={{ gap: 10 }}>
            <X size={260} color="#fff" strokeWidth={3.5} style={{ filter: 'drop-shadow(0 0 40px #ff2b4a)' }} />
            <div className="sd-display" style={{ fontSize: 120 }}>
              {wasPass ? `Wrong — passed over!` : `Wrong — ${team.short}`}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── bonus pass-over: "BONUS!" with the question flying to the next team ─────
export function BonusFlash({ comp, live }: P) {
  const [shown, setShown] = useState<number | null>(null);
  const seen = useRef(live.bonusSeq);
  useEffect(() => {
    if (live.bonusSeq <= seen.current) return;
    seen.current = live.bonusSeq;
    setShown(live.bonusSeq);
    const t = setTimeout(() => setShown(null), 3400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.bonusSeq]);
  const round = currentRound(comp, live);
  const from = teamById(comp, live.bonusFrom);
  const to = teamById(comp, live.buzzedTeam ?? live.directedTo);
  return (
    <AnimatePresence>
      {shown !== null && from && to && (
        <motion.div
          key={shown}
          className="sd-flash sd-bonus"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.08, filter: 'blur(10px)' }}
          transition={{ duration: 0.3 }}
          style={{ ['--from' as string]: from.color, ['--to' as string]: to.color }}
        >
          <div className="sd-bonus-rays" />
          <motion.div className="sd-bonus-word sd-display" initial={{ scale: 4, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 17 }}>
            <Gift size={150} strokeWidth={2.4} />
            Bonus!
          </motion.div>
          <div className="sd-bonus-row">
            <motion.div className="sd-center" style={{ gap: 14 }} initial={{ x: 0, opacity: 1 }} animate={{ x: [0, 0, -30], opacity: [1, 1, 0.8] }} transition={{ duration: 1.1, times: [0, 0.5, 1] }}>
              <div style={{ position: 'relative' }}>
                <motion.div initial={{ filter: 'grayscale(0) brightness(1)' }} animate={{ filter: ['grayscale(0) brightness(1)', 'grayscale(0) brightness(1)', 'grayscale(1) brightness(0.55)'] }} transition={{ duration: 1.1, times: [0, 0.5, 1] }}>
                  <TeamEmblem team={from} size={190} />
                </motion.div>
                <motion.div className="sd-bonus-x" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 400, damping: 14 }}>
                  <X size={150} strokeWidth={3.5} />
                </motion.div>
              </div>
              <div className="sd-display" style={{ fontSize: 64 }}>
                {from.short}
              </div>
            </motion.div>

            <div className="sd-bonus-arrow">
              {[0, 1, 2, 3, 4].map((i) => (
                <motion.span key={i} initial={{ opacity: 0, x: -60 }} animate={{ opacity: [0, 1, 0.25], x: [-60, 0, 40] }} transition={{ delay: 0.55 + i * 0.09, duration: 0.9, repeat: 1, repeatDelay: 0.15 }}>
                  <ChevronRight size={120} strokeWidth={4} />
                </motion.span>
              ))}
              <motion.div
                className="sd-bonus-orb"
                initial={{ left: '0%', scale: 0.4, opacity: 0 }}
                animate={{ left: ['0%', '100%'], scale: [0.4, 1, 0.6], opacity: [0, 1, 0] }}
                transition={{ delay: 0.6, duration: 0.9, ease: 'easeInOut' }}
              />
            </div>

            <motion.div className="sd-center" style={{ gap: 14 }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.25, 1], opacity: 1 }} transition={{ delay: 1.25, duration: 0.6, times: [0, 0.6, 1] }}>
              <div className="sd-bonus-halo">
                <TeamEmblem team={to} size={250} />
              </div>
              <div className="sd-display" style={{ fontSize: 84, color: '#fff', textShadow: `0 0 40px ${to.color}` }}>
                {to.short}
              </div>
            </motion.div>
          </div>
          <motion.div className="sd-bonus-caption" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.5, duration: 0.5, ease }}>
            Over to <b>{to.name}</b>
            {round && round.bonus > 0 && <span className="sd-bonus-pts">for {round.bonus} pts</span>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── rapid fire hot-seat ─────────────────────────────────────────────────────
function RapidView({ comp, live, round }: P & { round: Round }) {
  const rp = live.rapid;
  const team = teamById(comp, rp?.teamId);
  const q = round.questions[live.qIdx];
  const running = !!rp?.running && live.phase === 'open';
  const done = !!rp && !rp.running && live.phase === 'revealed';
  if (!rp || !team)
    return (
      <div className="sd-scene sd-center" style={{ gap: 30 }}>
        <Flame size={160} color="var(--accent)" />
        <div className="sd-display sd-gold-text" style={{ fontSize: 160 }}>
          Rapid Fire
        </div>
        <div style={{ fontSize: 36, fontWeight: 700, color: 'rgba(255,255,255,.7)' }}>Who&apos;s in the hot seat?</div>
      </div>
    );
  return (
    <div className="sd-scene">
      {/* hot seat */}
      <motion.div className="sd-abs sd-glass sd-center" style={{ left: 60, top: 150, width: 560, height: 700, gap: 18, borderTop: `8px solid ${team.color}`, boxShadow: `0 0 90px color-mix(in srgb, ${team.color} 45%, transparent)` }} initial={{ x: -400, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.7, ease }}>
        <div className="sd-label" style={{ fontSize: 22, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Flame size={24} /> Hot seat
        </div>
        <TeamEmblem team={team} size={170} />
        <div className="sd-display" style={{ fontSize: 76, color: team.color }}>
          {team.short}
        </div>
        <div style={{ fontSize: 24, fontWeight: 700, textAlign: 'center', padding: '0 20px', lineHeight: 1.15 }}>{team.name}</div>
        <div style={{ display: 'flex', gap: 22, marginTop: 10 }}>
          <Tally n={rp.correct} good />
          <Tally n={rp.wrong} />
        </div>
      </motion.div>

      {/* clock */}
      <div className="sd-abs" style={{ right: 70, top: 150 }}>
        <TimerRing timer={live.timer ?? { total: round.time * 1000, endsAt: null, paused: round.time * 1000 }} size={280} />
      </div>

      <AnimatePresence mode="wait">
        {running && q ? (
          <motion.div key={`rq-${live.qIdx}`} className="sd-abs sd-edge" style={{ left: 660, right: 380, top: 220, height: 560 }} initial={{ x: 300, opacity: 0, rotateY: -30 }} animate={{ x: 0, opacity: 1, rotateY: 0 }} exit={{ x: -300, opacity: 0, rotateY: 30 }} transition={{ duration: 0.28, ease }}>
            <div className="sd-glass" style={{ height: '100%', padding: '40px 46px', display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="sd-label" style={{ fontSize: 24 }}>
                Question {live.qIdx + 1}
              </div>
              <AutoFit text={q.text} max={80} min={30} style={{ flex: 1, display: 'flex', alignItems: 'center', fontWeight: 800, lineHeight: 1.15 }} />
            </div>
          </motion.div>
        ) : (
          <motion.div key={done ? 'done' : 'ready'} className="sd-abs sd-center" style={{ left: 660, right: 380, top: 220, height: 560, gap: 20 }} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.2, opacity: 0 }} transition={{ type: 'spring', stiffness: 180, damping: 16 }}>
            {done ? (
              <>
                <div className="sd-display" style={{ fontSize: 130, color: 'var(--accent)' }}>
                  Time!
                </div>
                <div className="sd-display" style={{ fontSize: 90 }}>
                  {rp.correct} correct · +{rp.correct * round.points}
                </div>
              </>
            ) : (
              <>
                <div className="sd-label" style={{ fontSize: 30 }}>
                  {round.time} seconds on the clock
                </div>
                <div className="sd-display sd-gold-text sd-pulse" style={{ fontSize: 170 }}>
                  Get ready!
                </div>
                {!q && <div style={{ fontSize: 30, color: 'rgba(255,255,255,.7)' }}>The question pool is used up.</div>}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Tally({ n, good }: { n: number; good?: boolean }) {
  const c = good ? '#22e08a' : '#ff4d6d';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 24px', borderRadius: 18, background: `color-mix(in srgb, ${c} 18%, transparent)`, border: `2px solid ${c}` }}>
      {good ? <Check size={44} color={c} strokeWidth={3} /> : <X size={44} color={c} strokeWidth={3} />}
      <AnimatePresence mode="popLayout">
        <motion.span key={n} className="sd-display" style={{ fontSize: 70, color: c, display: 'inline-block' }} initial={{ y: -40, opacity: 0, scale: 1.6 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 40, opacity: 0 }}>
          {n}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  SCOREBOARD — bar race
// ═════════════════════════════════════════════════════════════════════════════
export function ScoresScene({ comp, live }: P) {
  const list = ranked(comp, live);
  const max = Math.max(1, ...list.map((t) => live.scores[t.id] ?? 0));
  const n = list.length;
  const rowH = Math.min(118, Math.floor((790 - (n - 1) * 14) / Math.max(n, 1)));
  const lead = live.scores[list[0]?.id] ?? 0;
  const r = currentRound(comp, live);
  return (
    <div className="sd-scene" style={{ padding: '150px 110px 0' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 30 }}>
        <motion.div className="sd-display sd-gold-text" initial={{ x: -120, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.7, ease }} style={{ fontSize: 120 }}>
          Leaderboard
        </motion.div>
        {r && (
          <motion.div className="sd-label" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} style={{ fontSize: 26, paddingBottom: 18 }}>
            {r.title}
          </motion.div>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {list.map((t, i) => {
          const s = live.scores[t.id] ?? 0;
          const leader = s === lead && s > 0;
          return (
            <motion.div key={t.id} layout transition={{ layout: { type: 'spring', stiffness: 120, damping: 18 } }} initial={{ opacity: 0, x: -200 }} animate={{ opacity: 1, x: 0 }} style={{ height: rowH, display: 'flex', alignItems: 'center', gap: 22 }}>
              <div className="sd-display" style={{ width: 70, fontSize: rowH * 0.6, textAlign: 'center', color: i === 0 ? 'var(--accent)' : 'rgba(255,255,255,.5)' }}>
                {i + 1}
              </div>
              <TeamEmblem team={t} size={rowH * 0.95} />
              <div style={{ width: 380, minWidth: 0 }}>
                <div className="sd-display" style={{ fontSize: rowH * 0.48, color: t.color }}>
                  {t.short}
                  {leader && <Crown size={rowH * 0.36} color="var(--accent)" fill="var(--accent)" style={{ marginLeft: 12, verticalAlign: 'baseline' }} />}
                </div>
                <div style={{ fontSize: Math.max(14, rowH * 0.2), fontWeight: 700, color: 'rgba(255,255,255,.7)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.name}</div>
              </div>
              <div style={{ flex: 1, height: rowH * 0.62, background: 'rgba(255,255,255,.06)', borderRadius: 14, border: '1px solid rgba(255,255,255,.08)' }}>
                <motion.div className="sd-bar" initial={{ width: '0%' }} animate={{ width: `${Math.max(2, (Math.max(0, s) / max) * 100)}%` }} transition={{ duration: 1.4, delay: 0.3 + i * 0.08, ease }} style={{ background: `linear-gradient(90deg, color-mix(in srgb, ${t.color} 50%, #000), ${t.color})`, boxShadow: `0 0 30px color-mix(in srgb, ${t.color} 60%, transparent)` }} />
              </div>
              <div className="sd-display" style={{ width: 190, textAlign: 'right', fontSize: rowH * 0.72, color: '#fff', textShadow: '0 0 24px color-mix(in srgb, var(--accent) 50%, transparent)' }}>
                <CountUp value={s} ms={1600} />
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  CHAMPION
// ═════════════════════════════════════════════════════════════════════════════
export function ChampionScene({ comp, live }: P) {
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setRevealed(true), 2700);
    return () => clearTimeout(t);
  }, []);
  const list = ranked(comp, live);
  const top = live.scores[list[0]?.id] ?? 0;
  const winners = list.filter((t) => (live.scores[t.id] ?? 0) === top);
  const colors = useMemo(() => winners.map((w) => w.color), [winners.map((w) => w.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const podium = [list[1], list[0], list[2]];
  const rankOf = (t: Team) => 1 + list.filter((x) => (live.scores[x.id] ?? 0) > (live.scores[t.id] ?? 0)).length;
  const names = winners.map((w) => w.name).join(' & ');
  const heights = [250, 340, 190];
  const champ = winners[0];
  if (!champ) return null;
  return (
    <div className="sd-scene">
      <AnimatePresence mode="wait">
        {!revealed ? (
          <motion.div key="suspense" className="sd-scene sd-center" exit={{ opacity: 0, scale: 1.4, filter: 'blur(20px)' }} transition={{ duration: 0.4 }}>
            <motion.div className="sd-label" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ fontSize: 34 }}>
              {comp.title}
            </motion.div>
            <motion.div className="sd-display" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: [0.6, 1, 1.04, 1], opacity: 1 }} transition={{ duration: 2.4 }} style={{ fontSize: 150, marginTop: 20 }}>
              {winners.length > 1 ? 'And the joint champions are…' : 'And the champion is…'}
            </motion.div>
          </motion.div>
        ) : (
          <motion.div key="reveal" className="sd-scene" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {comp.settings.fireworks && <Fireworks colors={colors} />}
            <motion.div className="sd-abs" style={{ inset: 0, background: `radial-gradient(ellipse at 50% 30%, color-mix(in srgb, ${champ.color} 45%, transparent), transparent 60%)` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1 }} />
            <div className="sd-abs sd-center" style={{ left: 0, right: 0, top: 70, zIndex: 4 }}>
              <motion.div initial={{ y: -300, rotate: -30, scale: 0.4 }} animate={{ y: 0, rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 110, damping: 11 }} className="sd-float">
                <Trophy size={170} color="var(--accent)" fill="color-mix(in srgb, var(--accent) 45%, transparent)" strokeWidth={1.4} style={{ filter: 'drop-shadow(0 0 40px var(--accent))' }} />
              </motion.div>
              <motion.div className="sd-label" initial={{ opacity: 0, letterSpacing: '40px' }} animate={{ opacity: 1, letterSpacing: '14px' }} transition={{ delay: 0.2, duration: 1 }} style={{ fontSize: 34, color: '#fff' }}>
                {winners.length > 1 ? 'Joint champions' : 'Champions'}
              </motion.div>
              <motion.div className="sd-display sd-gold-text sd-shine" initial={{ scale: 3, opacity: 0, filter: 'blur(30px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ delay: 0.15, duration: 0.8, ease }} style={{ fontSize: names.length > 40 ? 80 : names.length > 24 ? 104 : 150, maxWidth: 1800, textAlign: 'center', padding: '0 40px' }}>
                {names}
              </motion.div>
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }} className="sd-display" style={{ fontSize: 60, color: '#fff' }}>
                <CountUp value={top} ms={1800} /> points
              </motion.div>
            </div>
            <div className="sd-abs" style={{ left: 0, right: 0, bottom: 0, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 26, zIndex: 4 }}>
              {podium.map((t, i) =>
                t ? (
                  <motion.div key={t.id} initial={{ y: 400 }} animate={{ y: 0 }} transition={{ delay: 1 + [0.3, 0.6, 0][i], type: 'spring', stiffness: 90, damping: 15 }} className="sd-center" style={{ width: 360, gap: 12 }}>
                    <TeamEmblem team={t} size={i === 1 ? 140 : 110} />
                    <div className="sd-display" style={{ fontSize: 46, color: t.color }}>
                      {t.short} · {live.scores[t.id] ?? 0}
                    </div>
                    <div className="sd-glass sd-center" style={{ width: '100%', height: heights[i], borderRadius: '24px 24px 0 0', background: `linear-gradient(180deg, color-mix(in srgb, ${t.color} 55%, transparent), rgba(0,0,0,.5))`, borderBottom: 'none' }}>
                      <div className="sd-display" style={{ fontSize: 150, color: rankOf(t) === 1 ? 'var(--accent)' : '#fff', opacity: 0.9 }}>
                        {rankOf(t)}
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <div key={i} style={{ width: 360 }} />
                ),
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  BREAK & HOLD
// ═════════════════════════════════════════════════════════════════════════════
export function BreakScene({ comp, live }: P) {
  const now = useHostNow(250);
  const left = live.breakEndsAt ? Math.max(0, live.breakEndsAt - now) : null;
  const top3 = ranked(comp, live).slice(0, 3);
  return (
    <div className="sd-scene sd-center" style={{ gap: 26, paddingBottom: 160 }}>
      <motion.div className="sd-display sd-gold-text sd-shine" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.8, ease }} style={{ fontSize: 150, maxWidth: 1700, textAlign: 'center' }}>
        {live.breakLabel}
      </motion.div>
      {left !== null && (
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3, type: 'spring' }} className="sd-center">
          <div className="sd-label" style={{ fontSize: 26 }}>
            {left > 0 ? 'Back in' : 'Starting now'}
          </div>
          <div className="sd-display" style={{ fontSize: 230, lineHeight: 1, textShadow: '0 0 60px var(--accent2)' }}>
            {fmtClock(left)}
          </div>
        </motion.div>
      )}
      <div style={{ display: 'flex', gap: 24, marginTop: 10 }}>
        {top3.map((t, i) => (
          <motion.div key={t.id} className="sd-glass" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 + i * 0.15 }} style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '16px 28px', borderLeft: `6px solid ${t.color}` }}>
            <div className="sd-display" style={{ fontSize: 50, color: i === 0 ? 'var(--accent)' : 'rgba(255,255,255,.6)' }}>
              {i + 1}
            </div>
            <TeamEmblem team={t} size={70} />
            <div className="sd-display" style={{ fontSize: 50 }}>
              {t.short}
            </div>
            <div className="sd-display" style={{ fontSize: 50, color: 'var(--accent)' }}>
              {live.scores[t.id] ?? 0}
            </div>
          </motion.div>
        ))}
      </div>
      <div className="sd-abs" style={{ left: 80, right: 80, bottom: live.ticker ? 100 : 56 }}>
        <Marquee items={sponsors(comp)} label="Supported by" />
      </div>
    </div>
  );
}

export function HoldScene({ comp }: P) {
  return (
    <div className="sd-scene sd-center" style={{ gap: 30 }}>
      <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1, ease }} className="sd-float">
        <CompEmblem comp={comp} size={220} />
      </motion.div>
      <motion.div className="sd-display sd-gold-text" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3, duration: 1 }} style={{ fontSize: 120, textAlign: 'center', maxWidth: 1700 }}>
        {comp.title}
      </motion.div>
      <motion.div className="sd-label" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.4, 1] }} transition={{ delay: 0.8, duration: 2 }} style={{ fontSize: 26 }}>
        Stand by
      </motion.div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  OVERLAYS — header bug, lower-third scoreboard, ticker
// ═════════════════════════════════════════════════════════════════════════════
export function Bug({ comp, live }: P) {
  const r = currentRound(comp, live);
  const showRound = live.scene === 'question' && r;
  return (
    <motion.div className="sd-bug" initial={{ y: -120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -120, opacity: 0 }} transition={{ duration: 0.6, ease }}>
      <div className="sd-bug-left">
        <CompEmblem comp={comp} size={74} />
        <div>
          <div className="sd-display sd-bug-title">{comp.title}</div>
          {comp.subtitle && <div className="sd-bug-sub">{comp.subtitle}</div>}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <AnimatePresence mode="wait">
          {showRound && (
            <motion.div key={r.id} className="sd-roundtag" initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 80, opacity: 0 }}>
              {ROUND_LABEL[r.type]}
            </motion.div>
          )}
        </AnimatePresence>
        <div className="sd-live">
          <i /> LIVE
        </div>
      </div>
    </motion.div>
  );
}

export function LowerThird({ comp, live }: P) {
  const now = useHostNow(250);
  const round = currentRound(comp, live);
  const hot = live.buzzedTeam ?? live.rapid?.teamId ?? (round?.type === 'theory' && round.theoryMode === 'directed' ? live.directedTo : null);
  const showLocked = round?.type === 'mcq' && (live.phase === 'open' || live.phase === 'locked');
  return (
    <motion.div className={`sd-lower${live.ticker ? ' with-ticker' : ''}`} initial={{ y: 200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 200, opacity: 0 }} transition={{ duration: 0.6, ease }}>
      {comp.teams.map((t, i) => {
        const out = live.lockedOut.includes(t.id) && live.phase !== 'revealed';
        const pops = live.awards.filter((a) => a.teamId === t.id && now - a.at < 2600);
        return (
          <motion.div key={t.id} className={`sd-chip${out ? ' out' : ''}${hot === t.id ? ' hot' : ''}`} style={{ ['--tc' as string]: t.color }} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 + i * 0.06 }}>
            <Emblem color={t.color} logo={t.logo} text={t.short} size={comp.teams.length > 8 ? 52 : 70} glow={false} />
            <div style={{ minWidth: 0 }}>
              <div className="sd-chip-name" style={{ fontSize: comp.teams.length > 8 ? 30 : 40 }}>
                {t.short}
              </div>
              {comp.teams.length <= 6 && comp.settings.fullNames && <div className="sd-chip-full">{t.name}</div>}
            </div>
            <div className="sd-chip-score" style={{ fontSize: comp.teams.length > 8 ? 42 : 58 }}>
              <CountUp value={live.scores[t.id] ?? 0} />
            </div>
            <AnimatePresence>
              {showLocked && live.answers[t.id] && (
                <motion.div className="sd-chip-lock" initial={{ scale: 0, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0 }}>
                  <Lock size={11} strokeWidth={3} style={{ marginRight: 4, verticalAlign: -1 }} />
                  LOCKED IN
                </motion.div>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {pops.map((a) => (
                <motion.div key={a.id} className="sd-pop" initial={{ y: 0, x: '-50%', opacity: 0, scale: 0.5 }} animate={{ y: -110, opacity: 1, scale: 1.2 }} exit={{ opacity: 0, y: -160 }} transition={{ duration: 0.9, ease }} style={{ color: a.delta > 0 ? '#5dffb0' : '#ff6b84' }}>
                  {a.delta > 0 ? `+${a.delta}` : a.delta}
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </motion.div>
  );
}

export function Ticker({ text }: { text: string }) {
  return (
    <motion.div className="sd-ticker" initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }} transition={{ duration: 0.5, ease }}>
      <div className="sd-ticker-tag">News</div>
      <div className="sd-ticker-track">
        <div className="sd-ticker-text" style={{ ['--dur' as string]: `${Math.max(14, text.length * 0.22)}s` }}>
          {text}
        </div>
      </div>
    </motion.div>
  );
}

export const SCENES = {
  welcome: WelcomeScene,
  teams: TeamsScene,
  round: RoundScene,
  question: QuestionScene,
  scores: ScoresScene,
  champion: ChampionScene,
  break: BreakScene,
  hold: HoldScene,
} as const;
