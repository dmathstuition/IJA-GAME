'use client';

import { createContext, useContext, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, CameraOff, Flame } from 'lucide-react';
import { currentQuestion, currentRound, pointsFor, timeFor } from '@/lib/engine';
import { CHOICES, type CamState, type Competition, type Live } from '@/lib/types';
import { AutoFit, TimerRing } from './parts';
import { BonusFlash, BuzzFlash, ease, QTag, questionStatus, StatusLine, Tally, teamById, TeamEmblem, WrongFlash } from './scenes';

type P = { comp: Competition; live: Live };

/**
 * Where the camera picture comes from:
 * - stream: a real camera on this display computer
 * - placeholder: the host's preview (never opens a camera)
 * - overlay: OBS / streaming overlay — leave a transparent hole; the streaming app puts the camera underneath
 */
export type CamSource = { kind: 'stream'; stream: MediaStream | null; mirror: boolean; error: string | null } | { kind: 'placeholder' } | { kind: 'overlay' };
export const CamCtx = createContext<CamSource>({ kind: 'placeholder' });

/** Is the camera filling the whole screen for this state? */
export const isCamFull = (live: Live) => live.scene === 'camera' || (live.scene === 'question' && live.cam?.layout === 'full');

function Video({ stream, mirror }: { stream: MediaStream; mirror: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (v && v.srcObject !== stream) {
      v.srcObject = stream;
      void v.play().catch(() => {});
    }
  }, [stream]);
  return <video ref={ref} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', transform: mirror ? 'scaleX(-1)' : undefined, display: 'block' }} />;
}

/** The camera picture (or its stand-in), filling its parent. */
export function CamFeed() {
  const src = useContext(CamCtx);
  if (src.kind === 'overlay') return null;
  if (src.kind === 'stream' && src.stream) return <Video stream={src.stream} mirror={src.mirror} />;
  const failed = src.kind === 'stream' && src.error;
  return (
    <div className="sd-cam-ph">
      {failed ? <CameraOff size={120} strokeWidth={1.5} /> : <Camera size={120} strokeWidth={1.5} />}
      <b>{failed ? 'Camera not available' : src.kind === 'stream' ? 'Starting camera…' : 'Live camera'}</b>
      {failed && <span>{src.error}</span>}
    </div>
  );
}

function LiveTag({ caption }: { caption?: string }) {
  return (
    <div className="sd-cam-tag">
      <i /> LIVE
      {caption && <span>{caption}</span>}
    </div>
  );
}

// ── full-screen camera, behind the graphics ─────────────────────────────────
export function CameraFill() {
  return (
    <motion.div className="sd-cam-fill" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
      <CamFeed />
      <div className="sd-cam-shade" />
    </motion.div>
  );
}

// ── picture-in-picture camera over the normal graphics ─────────────────────
const PIP_W = { s: 420, m: 580, l: 760 } as const;

export function CameraPip({ cam, raised }: { cam: CamState; raised: boolean }) {
  const w = PIP_W[cam.size];
  const h = Math.round((w * 9) / 16);
  const top = cam.corner[0] === 't';
  const left = cam.corner[1] === 'l';
  const pos: React.CSSProperties = {
    width: w,
    height: h,
    [left ? 'left' : 'right']: 44,
    ...(top ? { top: 128 } : { bottom: raised ? 178 : 48 }),
  };
  return (
    <motion.div
      className="sd-cam-pip"
      style={pos}
      initial={{ opacity: 0, scale: 0.6, x: left ? -120 : 120 }}
      animate={{ opacity: 1, scale: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.7 }}
      transition={{ type: 'spring', stiffness: 200, damping: 22 }}
    >
      <div className="sd-cam-pip-in">
        <CamFeed />
      </div>
      <LiveTag caption={cam.caption} />
    </motion.div>
  );
}

// ── "Camera" scene: just the room, with a caption ───────────────────────────
export function CameraScene({ comp, live }: P) {
  const round = currentRound(comp, live);
  return (
    <div className="sd-scene">
      <motion.div className="sd-cam-caption" initial={{ x: -500, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.7, ease, delay: 0.2 }}>
        <div className="sd-cam-caption-live">
          <i /> Live
        </div>
        <div>
          <div className="sd-display" style={{ fontSize: 64 }}>
            {live.cam.caption || comp.title}
          </div>
          <div style={{ fontSize: 28, fontWeight: 600, opacity: 0.85 }}>{live.cam.caption ? comp.title : round ? round.title : comp.subtitle}</div>
        </div>
      </motion.div>
    </div>
  );
}

// ── question as a lower panel over the camera ───────────────────────────────
export function CameraQuestion({ comp, live }: P) {
  const round = currentRound(comp, live);
  if (!round) return null;
  const raised = !!live.ticker;
  const bottom = raised ? 228 : 178;

  // Rapid fire: hot-seat strip.
  if (round.type === 'rapid') {
    const rp = live.rapid;
    const team = teamById(comp, rp?.teamId);
    const q = round.questions[live.qIdx];
    const running = !!rp?.running && live.phase === 'open';
    return (
      <div className="sd-scene">
        <motion.div className="sd-cam-panel" style={{ bottom }} initial={{ y: 200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6, ease }}>
          <div className="sd-cam-q sd-glass" style={team ? { borderTop: `6px solid ${team.color}` } : undefined}>
            <div className="sd-cam-tags">
              <QTag>
                <Flame size={24} /> Rapid fire
              </QTag>
              {team && (
                <QTag bg={team.color} color="#fff">
                  Hot seat: {team.short}
                </QTag>
              )}
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={running ? `q${live.qIdx}` : 'idle'} initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} transition={{ duration: 0.25 }}>
                <AutoFit
                  text={!team ? "Who's in the hot seat?" : running && q ? q.text : rp && !rp.running && live.phase === 'revealed' ? `Time! ${rp.correct} correct · +${rp.correct * round.points}` : 'Get ready!'}
                  max={54}
                  min={24}
                  style={{ height: 150, display: 'flex', alignItems: 'center', fontWeight: 800, lineHeight: 1.12 }}
                />
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="sd-cam-side sd-glass">
            <TimerRing timer={live.timer ?? { total: round.time * 1000, endsAt: null, paused: round.time * 1000 }} size={190} />
            {rp && (
              <div style={{ display: 'flex', gap: 10, transform: 'scale(.8)' }}>
                <Tally n={rp.correct} good />
                <Tally n={rp.wrong} />
              </div>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  const q = currentQuestion(comp, live);
  if (!q) return null;
  const idle = live.phase === 'idle';
  const revealed = live.phase === 'revealed';
  const hasOptions = round.type === 'mcq' || (!!q.options && CHOICES.some((c) => q.options?.[c]));
  const directed = round.type === 'theory' && round.theoryMode === 'directed' ? teamById(comp, live.directedTo) : undefined;
  const buzzed = teamById(comp, live.buzzedTeam);
  const holder = buzzed ?? directed;
  const pts = live.isBonus ? round.bonus : pointsFor(round, q);
  const { status, statusColor, pulse } = questionStatus(comp, live, round);
  const colors = ['#ff9f1a', '#2f80ff', '#ff3b8b', '#12c97a'];

  return (
    <div className="sd-scene">
      <motion.div className="sd-cam-panel" style={{ bottom }} initial={{ y: 220, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6, ease }}>
        <div className="sd-cam-q sd-glass">
          <div className="sd-cam-tags">
            <QTag>
              Q{live.qIdx + 1} / {round.questions.length}
            </QTag>
            <QTag bg="rgba(0,0,0,.7)" color="#fff">
              {pts} pts
            </QTag>
            {directed && (
              <QTag bg={directed.color} color="#fff">
                For: {directed.short}
              </QTag>
            )}
            {live.isBonus && (
              <QTag bg="#ff3b8b" color="#fff">
                Bonus
              </QTag>
            )}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={`${live.roundIdx}-${live.qIdx}-${idle}`} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.4, ease }}>
              {idle ? (
                <div className="sd-display sd-gold-text" style={{ fontSize: 96, height: 120, display: 'flex', alignItems: 'center' }}>
                  Question {live.qIdx + 1}
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
                  {q.image && <img src={q.image} alt="" style={{ height: 130, maxWidth: 260, objectFit: 'contain', borderRadius: 12, background: 'rgba(255,255,255,.06)' }} />}
                  <AutoFit text={q.text} max={hasOptions ? 44 : 54} min={22} style={{ flex: 1, height: hasOptions ? 110 : 150, display: 'flex', alignItems: 'center', fontWeight: 700, lineHeight: 1.15 }} />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          {!idle && hasOptions && q.options && (
            <div className="sd-cam-opts">
              {CHOICES.filter((c) => q.options?.[c]).map((c, i) => {
                const right = revealed && q.answer === c;
                const pickers = revealed ? comp.teams.filter((t) => live.answers[t.id]?.choice === c) : [];
                return (
                  <motion.div key={c} className={`sd-cam-opt${right ? ' right' : revealed ? ' dim' : ''}`} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.08 }}>
                    <b style={{ background: right ? '#7dffbf' : colors[i], color: right ? '#004d28' : '#fff' }}>{c}</b>
                    <AutoFit text={q.options![c]!} max={28} min={16} style={{ flex: 1, height: 52, display: 'flex', alignItems: 'center', fontWeight: 700 }} />
                    {pickers.map((t) => (
                      <span key={t.id} className="sd-picker" style={{ background: t.color, fontSize: 16, padding: '2px 8px' }}>
                        {t.short}
                      </span>
                    ))}
                  </motion.div>
                );
              })}
            </div>
          )}
          <AnimatePresence>
            {revealed && !hasOptions && (
              <motion.div className="sd-cam-answer" initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 18 }}>
                <span className="sd-display">Answer</span>
                <AutoFit text={q.answer} max={36} min={18} style={{ flex: 1, height: 50, display: 'flex', alignItems: 'center', fontWeight: 800 }} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="sd-cam-side sd-glass">
          <TimerRing timer={live.timer} size={180} label={live.phase === 'buzzed' ? 'TO ANSWER' : undefined} idle={revealed ? 'done' : live.isBonus && round.bonusTime > 0 ? round.bonusTime : timeFor(round, q)} />
          <AnimatePresence mode="wait">
            {holder && !revealed && (live.phase === 'buzzed' || directed) ? (
              <motion.div key={holder.id} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <TeamEmblem team={holder} size={56} />
                <div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1, maxWidth: 190 }}>{holder.name}</div>
              </motion.div>
            ) : null}
          </AnimatePresence>
          <div style={{ transform: 'scale(.62)', margin: '-14px -40px' }}>{status && <StatusLine text={status} color={statusColor} pulse={pulse} />}</div>
        </div>
      </motion.div>

      {comp.settings.buzzFlash && <BuzzFlash comp={comp} live={live} />}
      <WrongFlash comp={comp} live={live} />
      {comp.settings.bonusFlash && <BonusFlash comp={comp} live={live} />}
    </div>
  );
}
