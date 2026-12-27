'use client';

import { AnimatePresence, motion } from 'motion/react';
import { Award, Flame, Gift, Hand, Target, Timer as TimerIcon, Trophy, Zap } from 'lucide-react';
import { useMediaUrl } from '@/lib/media';
import type { Competition, Live, Member, Team } from '@/lib/types';
import { Emblem, useHostNow } from './parts';
import { CompEmblem, ease, Marquee, ranked, sponsors, teamById, TeamEmblem } from './scenes';

type P = { comp: Competition; live: Live };

/** h:mm:ss / mm:ss clock with fixed-width minutes. */
function fmtLong(ms: number) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
}

/** An <img> for a media reference (IndexedDB) or a data URL. Renders `fallback` while missing. */
export function MediaImg({ src, alt = '', style, className, fallback = null }: { src?: string; alt?: string; style?: React.CSSProperties; className?: string; fallback?: React.ReactNode }) {
  const url = useMediaUrl(src);
  if (!url) return <>{fallback}</>;
  return <img src={url} alt={alt} style={style} className={className} />;
}

// ═════════════════════════════════════════════════════════════════════════════
//  COUNTDOWN to the start of the show
// ═════════════════════════════════════════════════════════════════════════════
function Digit({ ch, urgent }: { ch: string; urgent: boolean }) {
  return (
    <span className={`sd-cd-digit${urgent ? ' urgent' : ''}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={ch} initial={{ y: '-70%', opacity: 0, rotateX: 80 }} animate={{ y: 0, opacity: 1, rotateX: 0 }} exit={{ y: '70%', opacity: 0, rotateX: -80 }} transition={{ duration: 0.45, ease }}>
          {ch}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function CountdownScene({ comp, live }: P) {
  const now = useHostNow(200);
  const left = live.countdownEndsAt ? Math.max(0, live.countdownEndsAt - now) : null;
  const urgent = left !== null && left > 0 && left <= 10_000;
  const clock = left === null ? '' : fmtLong(left);
  return (
    <div className="sd-scene sd-center" style={{ paddingBottom: 150, gap: 10 }}>
      <motion.div initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 14 }} style={{ position: 'relative', marginBottom: 26 }}>
        <div className="sd-spin-slow" style={{ position: 'absolute', inset: -34, borderRadius: '50%', border: '3px dashed color-mix(in srgb, var(--accent2) 60%, transparent)' }} />
        <div className="sd-float">
          <CompEmblem comp={comp} size={170} />
        </div>
      </motion.div>
      <motion.div className="sd-display sd-gold-text" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.7, ease }} style={{ fontSize: comp.title.length > 24 ? 84 : 110, textAlign: 'center', maxWidth: 1700 }}>
        {comp.title}
      </motion.div>
      <motion.div className="sd-label" initial={{ opacity: 0, letterSpacing: '30px' }} animate={{ opacity: 1, letterSpacing: '10px' }} transition={{ delay: 0.6, duration: 1 }} style={{ fontSize: 30, marginTop: 20 }}>
        {left ? live.countdownLabel : ''}
      </motion.div>
      {left === null ? (
        <motion.div className="sd-display sd-pulse" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ fontSize: 170 }}>
          Starting soon
        </motion.div>
      ) : left === 0 ? (
        <motion.div className="sd-display sd-gold-text" initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 14 }} style={{ fontSize: 220 }}>
          Starting now!
        </motion.div>
      ) : (
        <div className="sd-cd" style={{ perspective: 900 }}>
          {clock.split('').map((ch, i) => (ch === ':' ? <span key={i} className="sd-cd-colon">:</span> : <Digit key={i} ch={ch} urgent={urgent} />))}
        </div>
      )}
      {comp.teams.length > 0 && (
        <motion.div className="sd-abs" style={{ left: 0, right: 0, bottom: live.ticker ? 190 : 140, display: 'flex', justifyContent: 'center', gap: 22 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
          {comp.teams.map((t, i) => (
            <motion.div key={t.id} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.1 + i * 0.08, type: 'spring' }}>
              <TeamEmblem team={t} size={comp.teams.length > 8 ? 64 : 84} />
            </motion.div>
          ))}
        </motion.div>
      )}
      <div className="sd-abs" style={{ left: 80, right: 80, bottom: live.ticker ? 100 : 56 }}>
        <Marquee items={sponsors(comp)} label="Supported by" />
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  WALK-ON INTRO for one school
// ═════════════════════════════════════════════════════════════════════════════
export function rosterOf(team: Team): Member[] {
  if (team.roster?.length) return team.roster.filter((m) => m.name.trim());
  return (team.members ?? '')
    .split(/[,\n;]+/)
    .map((n) => n.trim())
    .filter(Boolean)
    .map((name, i) => ({ id: String(i), name }));
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

function MemberCard({ m, team, i, big }: { m: Member; team: Team; i: number; big: boolean }) {
  const size = big ? 190 : 150;
  return (
    <motion.div className="sd-member" initial={{ y: 160, opacity: 0, rotate: i % 2 ? 8 : -8 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ delay: 1.5 + i * 0.16, type: 'spring', stiffness: 160, damping: 15 }}>
      <div className="sd-member-photo" style={{ width: size, height: size, ['--tc' as string]: team.color }}>
        <MediaImg src={m.photo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} fallback={<span style={{ fontSize: size * 0.36 }}>{initials(m.name)}</span>} />
      </div>
      <div className="sd-member-name" style={{ fontSize: big ? 30 : 25 }}>
        {m.name}
      </div>
      {m.role && <div className="sd-member-role">{m.role}</div>}
    </motion.div>
  );
}

export function IntroScene({ comp, live }: P) {
  const team = teamById(comp, live.introTeam) ?? comp.teams[0];
  if (!team) return null;
  const idx = comp.teams.findIndex((t) => t.id === team.id);
  const roster = rosterOf(team).slice(0, 6);
  const hasPhoto = !!team.photo;
  const nameSize = team.name.length > 34 ? 84 : team.name.length > 22 ? 104 : 130;
  return (
    <div className="sd-scene" key={team.id}>
      {/* colour sweep */}
      <motion.div className="sd-abs sd-intro-sweep" style={{ ['--tc' as string]: team.color }} initial={{ x: '-120%' }} animate={{ x: '0%' }} transition={{ duration: 0.8, ease }} />
      <motion.div className="sd-abs sd-intro-band" style={{ ['--tc' as string]: team.color }} initial={{ x: '110%' }} animate={{ x: '-110%' }} transition={{ duration: 1.3, ease: 'easeInOut', delay: 0.15 }} />

      <motion.div className="sd-label" style={{ position: 'absolute', left: 120, top: 170, fontSize: 26 }} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 }}>
        Introducing · School {idx + 1} of {comp.teams.length}
      </motion.div>

      {/* emblem */}
      <div className="sd-abs" style={{ left: 120, top: 230 }}>
        <div className="sd-intro-rays" style={{ ['--tc' as string]: team.color }} />
        <motion.div initial={{ scale: 3.2, opacity: 0, rotate: -40 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ delay: 0.45, type: 'spring', stiffness: 220, damping: 16 }}>
          <Emblem color={team.color} logo={team.logo} text={team.short} size={260} />
        </motion.div>
      </div>

      {/* name */}
      <div className="sd-abs" style={{ left: 430, right: hasPhoto ? 640 : 120, top: 240 }}>
        <motion.div className="sd-display" style={{ fontSize: 120, color: team.color, textShadow: `0 0 40px color-mix(in srgb, ${team.color} 70%, transparent)` }} initial={{ opacity: 0, x: 80 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7, duration: 0.6, ease }}>
          {team.short}
        </motion.div>
        <div className="sd-display" style={{ fontSize: nameSize, lineHeight: 0.95, display: 'flex', flexWrap: 'wrap', gap: '0 24px' }}>
          {team.name.split(/\s+/).map((w, i) => (
            <motion.span key={i} initial={{ y: 80, opacity: 0, filter: 'blur(10px)' }} animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }} transition={{ delay: 0.85 + i * 0.09, duration: 0.6, ease }}>
              {w}
            </motion.span>
          ))}
        </div>
        {team.tagline && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }} style={{ marginTop: 16, fontSize: 34, fontWeight: 700, color: 'rgba(255,255,255,.85)' }}>
            {team.tagline}
          </motion.div>
        )}
      </div>

      {/* team photo */}
      {hasPhoto && (
        <motion.div className="sd-abs sd-intro-photo" style={{ right: 110, top: 190, ['--tc' as string]: team.color }} initial={{ x: 500, rotate: 12, opacity: 0 }} animate={{ x: 0, rotate: 3, opacity: 1 }} transition={{ delay: 1.0, type: 'spring', stiffness: 120, damping: 16 }}>
          <MediaImg src={team.photo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </motion.div>
      )}

      {/* contestants — or a big welcome when none were entered */}
      {roster.length === 0 && (
        <motion.div
          className="sd-abs sd-display"
          style={{ left: 0, right: 0, bottom: live.ticker ? 150 : 110, textAlign: 'center', fontSize: 92, color: 'rgba(255,255,255,.92)', textShadow: `0 0 40px ${team.color}` }}
          initial={{ opacity: 0, scale: 0.7, letterSpacing: '40px' }}
          animate={{ opacity: 1, scale: 1, letterSpacing: '6px' }}
          transition={{ delay: 1.4, duration: 0.9, ease }}
        >
          Let&apos;s hear it for {team.short}!
        </motion.div>
      )}
      {roster.length > 0 && (
        <div className="sd-abs" style={{ left: 80, right: 80, bottom: live.ticker ? 120 : 70, display: 'flex', justifyContent: 'center', gap: roster.length > 4 ? 26 : 50 }}>
          {roster.map((m, i) => (
            <MemberCard key={m.id} m={m} team={team} i={i} big={roster.length <= 4} />
          ))}
        </div>
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  SPONSOR SLIDES
// ═════════════════════════════════════════════════════════════════════════════
/** Index of the slide to show, the same on every display (driven by the host clock). */
export function useSlideIndex(count: number, secs: number) {
  const now = useHostNow(500);
  return count ? Math.floor(now / (Math.max(3, secs) * 1000)) % count : 0;
}

export function SlideCard({ comp, width, height }: { comp: Competition; width: number; height: number }) {
  const idx = useSlideIndex(comp.slides.length, comp.settings.slideSecs);
  const slide = comp.slides[idx];
  if (!slide) return null;
  return (
    <div className="sd-slide" style={{ width, height }}>
      <AnimatePresence mode="popLayout">
        <motion.div key={slide.id} className="sd-slide-in" initial={{ opacity: 0, scale: 1.08, x: 80 }} animate={{ opacity: 1, scale: 1, x: 0 }} exit={{ opacity: 0, scale: 0.96, x: -80 }} transition={{ duration: 0.8, ease }}>
          <MediaImg src={slide.image} className="sd-kenburns" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          {slide.caption && <div className="sd-slide-cap">{slide.caption}</div>}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function SponsorsScene({ comp, live }: P) {
  const idx = useSlideIndex(comp.slides.length, comp.settings.slideSecs);
  const names = sponsors(comp);
  return (
    <div className="sd-scene sd-center" style={{ gap: 26, paddingBottom: 60 }}>
      <motion.div className="sd-label" initial={{ opacity: 0, letterSpacing: '30px' }} animate={{ opacity: 1, letterSpacing: '12px' }} transition={{ duration: 1 }} style={{ fontSize: 30 }}>
        Thank you to our sponsors
      </motion.div>
      {comp.slides.length ? (
        <>
          <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.7, ease }}>
            <SlideCard comp={comp} width={1500} height={760} />
          </motion.div>
          <div style={{ display: 'flex', gap: 12 }}>
            {comp.slides.map((s, i) => (
              <span key={s.id} className={`sd-dot${i === idx ? ' on' : ''}`} />
            ))}
          </div>
        </>
      ) : names.length ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 30, maxWidth: 1600 }}>
          {names.map((n, i) => (
            <motion.div key={n} className="sd-glass sd-display" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 + i * 0.12, type: 'spring' }} style={{ fontSize: 76, padding: '30px 60px' }}>
              {n}
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="sd-display" style={{ fontSize: 90, opacity: 0.6 }}>
          {comp.title}
        </div>
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  HIGHLIGHTS — end-of-show awards from the running stats
// ═════════════════════════════════════════════════════════════════════════════
type Highlight = { key: string; icon: typeof Award; title: string; team: Team; stat: string; note: string; color: string };

function maxOf(rec: Record<string, number>, teams: Team[]): { team: Team; n: number } | null {
  let best: { team: Team; n: number } | null = null;
  for (const t of teams) {
    const n = rec[t.id] ?? 0;
    if (n > 0 && (!best || n > best.n)) best = { team: t, n };
  }
  return best;
}

export function computeHighlights(comp: Competition, live: Live): Highlight[] {
  const s = live.stats;
  if (!s) return [];
  const out: Highlight[] = [];
  const leader = ranked(comp, live)[0];
  if (leader && (live.scores[leader.id] ?? 0) > 0) out.push({ key: 'top', icon: Trophy, title: 'Top scorers', team: leader, stat: `${live.scores[leader.id]} pts`, note: 'Most points overall', color: '#ffc83d' });

  const fast = s.fastest && teamById(comp, s.fastest.teamId);
  if (fast && s.fastest) out.push({ key: 'fast', icon: Zap, title: 'Fastest fingers', team: fast, stat: `${(s.fastest.ms / 1000).toFixed(2)}s`, note: `Quickest buzz · ${comp.rounds[s.fastest.roundIdx]?.title ?? ''} Q${s.fastest.qIdx + 1}`, color: '#35d7ff' });

  const minTries = Math.max(1, Math.min(3, ...comp.teams.map((t) => s.tries[t.id] ?? 0).filter((n) => n > 0)));
  let acc: { team: Team; pct: number; r: number; n: number } | null = null;
  for (const t of comp.teams) {
    const n = s.tries[t.id] ?? 0;
    const r = s.right[t.id] ?? 0;
    if (n < minTries || !r) continue;
    const pct = r / n;
    if (!acc || pct > acc.pct || (pct === acc.pct && n > acc.n)) acc = { team: t, pct, r, n };
  }
  if (acc) out.push({ key: 'acc', icon: Target, title: 'Sharpest shooters', team: acc.team, stat: `${Math.round(acc.pct * 100)}%`, note: `${acc.r} of ${acc.n} answers right`, color: '#22e08a' });

  const buzz = maxOf(s.buzzWins, comp.teams);
  if (buzz) out.push({ key: 'buzz', icon: Hand, title: 'Buzzer masters', team: buzz.team, stat: `${buzz.n}`, note: `First to the buzzer ${buzz.n} time${buzz.n === 1 ? '' : 's'}`, color: '#ff9f1a' });

  let bestRound: { team: Team; pts: number; title: string } | null = null;
  for (const [ri, rec] of Object.entries(s.roundPts)) {
    for (const t of comp.teams) {
      const pts = rec[t.id] ?? 0;
      if (pts > 0 && (!bestRound || pts > bestRound.pts)) bestRound = { team: t, pts, title: comp.rounds[Number(ri)]?.title ?? 'a round' };
    }
  }
  if (bestRound) out.push({ key: 'round', icon: Award, title: 'Best round', team: bestRound.team, stat: `+${bestRound.pts}`, note: bestRound.title.replace(/^Round \d+\s*[—-]\s*/, ''), color: '#b67dff' });

  const bonus = maxOf(s.bonusWins, comp.teams);
  if (bonus) out.push({ key: 'bonus', icon: Gift, title: 'Bonus hunters', team: bonus.team, stat: `${bonus.n}`, note: `Bonus question${bonus.n === 1 ? '' : 's'} won`, color: '#ff3b8b' });

  const rapid = s.rapidBest && teamById(comp, s.rapidBest.teamId);
  if (rapid && s.rapidBest) out.push({ key: 'rapid', icon: Flame, title: 'Rapid-fire record', team: rapid, stat: `${s.rapidBest.n}`, note: 'Correct answers in one turn', color: '#ff6b2b' });

  return out.slice(0, 6);
}

export function HighlightsScene({ comp, live }: P) {
  const items = computeHighlights(comp, live);
  return (
    <div className="sd-scene sd-center" style={{ gap: 40, paddingBottom: 40, paddingTop: 70 }}>
      <motion.div className="sd-display sd-gold-text sd-shine" initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.8, ease }} style={{ fontSize: 120 }}>
        Show highlights
      </motion.div>
      {items.length ? (
        <div className="sd-hl-grid" style={{ ['--hw' as string]: items.length > 4 ? '560px' : '780px' }}>
          {items.map((h, i) => {
            const Icon = h.icon;
            return (
              <motion.div
                key={h.key}
                className="sd-hl"
                style={{ ['--hc' as string]: h.color, ['--tc' as string]: h.team.color }}
                initial={{ rotateY: 90, opacity: 0, scale: 0.8 }}
                animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                transition={{ delay: 0.5 + i * 0.55, duration: 0.8, ease }}
              >
                <div className="sd-hl-head">
                  <Icon size={34} />
                  <span>{h.title}</span>
                </div>
                <div className="sd-hl-body">
                  <TeamEmblem team={h.team} size={110} />
                  <div style={{ minWidth: 0 }}>
                    <div className="sd-display" style={{ fontSize: 64, color: h.team.color, lineHeight: 0.9 }}>
                      {h.team.short}
                    </div>
                    <div style={{ fontSize: 20, fontWeight: 700, opacity: 0.85, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.team.name}</div>
                  </div>
                  <motion.div className="sd-display sd-hl-stat" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.9 + i * 0.55, type: 'spring', stiffness: 260, damping: 14 }}>
                    {h.stat}
                  </motion.div>
                </div>
                <div className="sd-hl-note">{h.note}</div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div style={{ fontSize: 40, opacity: 0.7, display: 'flex', alignItems: 'center', gap: 16 }}>
          <TimerIcon size={40} /> Highlights appear here as the show goes on.
        </div>
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  STINGER — branded logo sweep that covers the cut between two screens
// ═════════════════════════════════════════════════════════════════════════════
export function Stinger({ comp }: { comp: Competition }) {
  const t = { duration: 1.15, times: [0, 0.3, 0.62, 1], ease: 'easeInOut' as const };
  return (
    <div className="sd-sting">
      <motion.div className="sd-sting-band b1" initial={{ x: '-135%' }} animate={{ x: ['-135%', '0%', '0%', '135%'] }} transition={t} />
      <motion.div className="sd-sting-band b2" initial={{ x: '-135%' }} animate={{ x: ['-135%', '0%', '0%', '135%'] }} transition={{ ...t, duration: 1.2 }} />
      <motion.div className="sd-sting-band b3" initial={{ x: '-135%' }} animate={{ x: ['-135%', '0%', '0%', '135%'] }} transition={{ ...t, duration: 1.1 }} />
      <motion.div
        className="sd-sting-logo"
        initial={{ scale: 0, rotate: -60, opacity: 0 }}
        animate={{ scale: [0, 1.15, 1, 0], rotate: [-60, 0, 0, 40], opacity: [0, 1, 1, 0] }}
        transition={{ duration: 1.15, times: [0.15, 0.35, 0.6, 0.85] }}
      >
        <CompEmblem comp={comp} size={190} />
      </motion.div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  PHOTO FINISH — who buzzed, in what order, and how close it was
// ═════════════════════════════════════════════════════════════════════════════
const PHOTO_MS = 8000;
export const photoFinishVisible = (live: Live, now: number) => !!live.photoFinishAt && now >= live.photoFinishAt && now < live.photoFinishAt + PHOTO_MS && (live.buzzLog?.length ?? 0) > 0;

const secs = (ms: number) => `${(ms / 1000).toFixed(2)}s`;
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th'];

export function PhotoFinish({ comp, live }: P) {
  const log = [...(live.buzzLog ?? [])].sort((a, b) => a.ms - b.ms);
  const first = log[0]?.ms ?? 0;
  const span = Math.max(250, (log[log.length - 1]?.ms ?? 0) - first);
  return (
    <motion.div className="sd-pf-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.4 } }}>
      <motion.div className="sd-pf" initial={{ y: 80, scale: 0.92 }} animate={{ y: 0, scale: 1 }} transition={{ duration: 0.6, ease }}>
        <div className="sd-pf-head">
          <span className="sd-pf-flash" />
          <span className="sd-display">Photo finish</span>
          <span className="sd-pf-sub">Buzz order · reaction time after the buzzers opened</span>
        </div>
        <div className="sd-pf-lanes">
          {log.map((b, i) => {
            const t = teamById(comp, b.teamId);
            if (!t) return null;
            // Finishing line on the right; later buzzers stop further back.
            const pos = 93 - ((b.ms - first) / span) * 40;
            return (
              <div key={b.teamId} className={`sd-pf-lane${i === 0 ? ' win' : ''}`} style={{ ['--tc' as string]: t.color }}>
                <div className="sd-pf-rank sd-display">{ORD[i]}</div>
                <div className="sd-pf-track">
                  <motion.div className="sd-pf-trail" initial={{ width: '0%' }} animate={{ width: `${pos}%` }} transition={{ delay: 0.5 + i * 0.12, duration: 0.9 + (b.ms - first) / 1500, ease: [0.2, 0.7, 0.2, 1] }}>
                    <span className="sd-pf-token">
                      <TeamEmblem team={t} size={74} />
                    </span>
                  </motion.div>
                </div>
                <motion.div className="sd-pf-time sd-display" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.4 + i * 0.25 }}>
                  {secs(b.ms)}
                  {i > 0 && <small>+{secs(b.ms - first)}</small>}
                </motion.div>
              </div>
            );
          })}
        </div>
        {log.length > 1 && log[1].ms - first < 150 && (
          <motion.div className="sd-pf-close sd-display" initial={{ scale: 0, rotate: -8 }} animate={{ scale: 1, rotate: -4 }} transition={{ delay: 2.2, type: 'spring', stiffness: 260, damping: 12 }}>
            Won by {Math.max(1, Math.round((log[1].ms - first) / 10))} hundredth{Math.round((log[1].ms - first) / 10) === 1 ? '' : 's'}!
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  );
}
