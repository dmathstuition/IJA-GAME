'use client';

import { useEffect, useState } from 'react';
import { Camera as CameraIcon, Check, ChevronLeft, Coffee, Copy, Crown, ExternalLink, Eye, EyeOff, Flame, Hand, Home, Hourglass, Image as ImageIcon, ListOrdered, Lock, Mic, MonitorSmartphone, Music, Pause, Play, Plus, Sparkles, Star, Trophy, Users, Video, VolumeX, X, Zap } from 'lucide-react';
import {
  addTime,
  adjustScore,
  awardDirected,
  buzz,
  canPass,
  currentQuestion,
  currentRound,
  judgeBuzz,
  loadQuestion,
  lockAnswers,
  openBuzzers,
  passBonus,
  pauseTimer,
  pointsFor,
  rapidEnd,
  rapidMark,
  rapidSetTeam,
  rapidStart,
  remainingMs,
  resetScores,
  resumeTimer,
  reveal,
  revealMcq,
  selectRound,
  setAnswer,
  setDirected,
  setMarks,
  setCam,
  setIntro,
  setMusic,
  setScene,
  setScore,
  setTicker,
  showPhotoFinish,
  showQuestion,
  startAnswering,
  startBreak,
  startCountdown,
  startThinking,
} from '@/lib/engine';
import { cueDetail, cueLabel, cuesOf, runCue } from '@/lib/cues';
import { ROUND_LABEL } from '@/lib/defaults';
import { fmtClock, useNow } from '@/lib/hooks';
import { CHOICES, type Competition, type Live, type Round, type Scene } from '@/lib/types';
import { DisplayView } from '../display/DisplayView';
import { MathText } from '../MathText';
import type { Apply } from './HostApp';

type Props = {
  comp: Competition;
  live: Live;
  apply: Apply;
  undo: () => void;
  resetShow: () => void;
  onTeamKey: (k: string) => boolean;
  /** Display link for OBS / streaming software (null when online links are not configured). */
  streamLink: string | null;
  copy: (text: string, what: string) => void;
  /** Links for the presenter tablet and podium screens (null = online link not configured). */
  screens: { presenter: string; podium: (teamShort: string) => string; online: boolean };
};
type Action = { label: string; run: (l: Live, now: number) => Live };

const SCENE_BTNS: { scene: Scene; label: string; icon: typeof Home }[] = [
  { scene: 'countdown', label: 'Countdown', icon: Hourglass },
  { scene: 'welcome', label: 'Welcome', icon: Home },
  { scene: 'teams', label: 'Teams', icon: Users },
  { scene: 'intro', label: 'Walk-on', icon: Star },
  { scene: 'round', label: 'Round intro', icon: Zap },
  { scene: 'question', label: 'Question', icon: Hand },
  { scene: 'scores', label: 'Leaderboard', icon: Trophy },
  { scene: 'champion', label: 'Champion', icon: Crown },
  { scene: 'highlights', label: 'Highlights', icon: Sparkles },
  { scene: 'sponsors', label: 'Sponsors', icon: ImageIcon },
  { scene: 'hold', label: 'Hold', icon: Pause },
  { scene: 'camera', label: 'Camera', icon: Video },
];

const PHASE_LABEL: Record<Live['phase'], string> = {
  idle: 'Teaser (hidden)',
  reading: 'On screen',
  open: 'Open / running',
  buzzed: 'Team answering',
  locked: 'Answers locked',
  revealed: 'Answer revealed',
};

/** What the big button (and Space) does right now. */
function primaryAction(comp: Competition, live: Live): Action | null {
  if (live.scene === 'countdown') return { label: 'Start the show', run: (l) => setScene(l, 'welcome') };
  if (live.scene === 'intro' && comp.teams.length) {
    // The intro screen falls back to the first school when none is picked.
    const cur = Math.max(0, comp.teams.findIndex((t) => t.id === live.introTeam));
    const nextTeam = comp.teams[cur + 1];
    return nextTeam ? { label: `Next school: ${nextTeam.short}`, run: (l) => setIntro(l, nextTeam.id) } : { label: 'Show all teams', run: (l) => setScene(l, 'teams') };
  }
  const r = currentRound(comp, live);
  if (!r) return null;
  if (r.type === 'rapid') {
    if (!live.rapid) return null;
    if (live.scene !== 'question') return { label: 'Show hot seat', run: (l) => setScene(l, 'question') };
    if (live.rapid.running) return { label: 'Correct ✓', run: (l, n) => rapidMark(comp, l, true, n) };
    if (live.phase !== 'revealed') return { label: 'Start the clock', run: (l, n) => rapidStart(comp, l, n) };
    return null;
  }
  if (!r.questions.length) return null;
  if (live.scene !== 'question') return { label: 'Go to question', run: (l) => setScene(l, 'question') };
  const last = live.qIdx >= r.questions.length - 1;
  const next: Action = last ? { label: 'Show leaderboard', run: (l) => setScene(l, 'scores') } : { label: 'Next question', run: (l) => loadQuestion(comp, l, l.qIdx + 1) };
  if (live.phase === 'idle') return { label: 'Reveal question', run: (l) => showQuestion(l) };
  if (live.phase === 'revealed') return next;
  switch (r.type) {
    case 'buzzer':
      if (live.phase === 'reading' && r.bonusOn && live.lockedOut.length) return { label: 'Reveal answer', run: (l) => reveal(l) };
      if (live.phase === 'reading') return { label: 'Open buzzers', run: (l, n) => openBuzzers(comp, l, n) };
      if (live.phase === 'open') return { label: 'Reveal answer', run: (l) => reveal(l) };
      return null;
    case 'mcq':
      if (live.phase === 'reading') return { label: 'Start answering', run: (l, n) => startAnswering(comp, l, n) };
      if (live.phase === 'open') return { label: 'Lock answers', run: (l) => lockAnswers(l) };
      if (live.phase === 'locked') return { label: 'Reveal answer', run: (l, n) => revealMcq(comp, l, n) };
      return null;
    case 'theory':
      if (live.phase === 'reading') return { label: live.isBonus ? 'Start bonus time' : 'Start thinking time', run: (l, n) => startThinking(comp, l, n) };
      if (r.theoryMode === 'all') return { label: 'Reveal answer', run: (l) => reveal(l) };
      return null;
  }
}

/** C / X keys. */
function judge(comp: Competition, live: Live, correct: boolean): Action | null {
  const r = currentRound(comp, live);
  if (!r) return null;
  if (r.type === 'buzzer' && live.phase === 'buzzed') return { label: '', run: (l, n) => judgeBuzz(comp, l, correct, n) };
  if (r.type === 'rapid' && live.rapid?.running) return { label: '', run: (l, n) => rapidMark(comp, l, correct, n) };
  if (r.type === 'theory' && r.theoryMode === 'directed' && live.directedTo && (live.phase === 'reading' || live.phase === 'open')) {
    if (correct) return { label: '', run: (l, n) => awardDirected(comp, l, l.isBonus ? r.bonus : pointsFor(r, currentQuestion(comp, l)), n) };
    return { label: '', run: (l, n) => passBonus(comp, l, n) };
  }
  return null;
}

/** GO: run the next step of the running order. */
function goAction(comp: Competition, live: Live): Action | null {
  const cues = cuesOf(comp);
  const i = live.cueIdx + 1;
  return i < cues.length ? { label: cueLabel(comp, cues[i]), run: (l, n) => runCue(comp, l, i, n) } : null;
}
const photoOn = (l: Live, now: number) => !!l.photoFinishAt && now < l.photoFinishAt + 8000;

export function LiveConsole({ comp, live, apply, undo, resetShow, onTeamKey, streamLink, copy, screens }: Props) {
  const round = currentRound(comp, live);
  const q = currentQuestion(comp, live);
  const primary = primaryAction(comp, live);
  const [preview, setPreview] = useState(true);

  useEffect(() => {
    try {
      setPreview(localStorage.getItem('showdown.preview') !== '0');
    } catch {}
  }, []);
  const togglePreview = () => {
    setPreview((p) => {
      try {
        localStorage.setItem('showdown.preview', p ? '0' : '1');
      } catch {}
      return !p;
    });
  };

  // ── keyboard ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 'z') e.preventDefault(), undo();
        return;
      }
      if (e.altKey || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k.length === 1 && onTeamKey(k)) return void e.preventDefault();
      let a: Action | null = null;
      if (k === ' ' || k === 'enter') a = primary;
      else if (k === 'g') a = goAction(comp, live);
      else if (k === 'f' && round?.type === 'buzzer' && (live.buzzLog?.length ?? 0) > 0) a = { label: '', run: (l, n) => showPhotoFinish(l, !photoOn(l, n), n) };
      else if (k === 'c') a = judge(comp, live, true);
      else if (k === 'x') a = judge(comp, live, false);
      else if ((k === 'arrowright' || k === 'n') && round && round.type !== 'rapid') a = { label: '', run: (l) => loadQuestion(comp, l, l.qIdx + 1) };
      else if ((k === 'arrowleft' || k === 'p') && round && round.type !== 'rapid') a = { label: '', run: (l) => loadQuestion(comp, l, l.qIdx - 1) };
      else if (k === 'r' && live.phase !== 'revealed') a = { label: '', run: (l, n) => (round?.type === 'mcq' ? revealMcq(comp, l, n) : round?.type === 'rapid' ? l : reveal(l)) };
      if (a) {
        e.preventDefault();
        apply(a.run);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [comp, live, round, primary, apply, undo, onTeamKey]);

  return (
    <div className="h-live">
      {/* ─────────── left: scenes, rounds, questions ─────────── */}
      <aside className="h-col">
        <RunningOrder comp={comp} live={live} apply={apply} />

        <section className="h-card">
          <h3>Screen</h3>
          <div className="h-scenes">
            {SCENE_BTNS.map(({ scene, label, icon: Icon }) => (
              <button key={scene} className={live.scene === scene ? 'on' : ''} onClick={() => apply((l) => (scene === 'intro' && live.scene !== 'intro' ? setIntro(l, comp.teams[0]?.id ?? null) : setScene(l, scene)))}>
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>
        </section>

        <section className="h-card">
          <h3>Rounds</h3>
          <div className="h-list">
            {comp.rounds.map((r, i) => (
              <button key={r.id} className={`h-round${i === live.roundIdx ? ' on' : ''}`} onClick={() => apply((l) => setScene(selectRound(comp, l, i), 'round'))}>
                <span className="h-num">{i + 1}</span>
                <span className="h-grow">
                  <b>{r.title}</b>
                  <small>
                    {ROUND_LABEL[r.type]} · {r.questions.length} Q
                  </small>
                </span>
              </button>
            ))}
            {!comp.rounds.length && <p className="h-muted">Add rounds in Setup.</p>}
          </div>
        </section>

        {round && round.type !== 'rapid' && (
          <section className="h-card">
            <h3>Questions</h3>
            <div className="h-qgrid">
              {round.questions.map((qq, i) => (
                <button key={qq.id} className={i === live.qIdx ? 'on' : ''} title={qq.text} onClick={() => apply((l) => setScene(loadQuestion(comp, l, i), 'question'))}>
                  {i + 1}
                </button>
              ))}
            </div>
            {!round.questions.length && <p className="h-muted">This round has no questions yet.</p>}
          </section>
        )}
        {round?.type === 'rapid' && (
          <section className="h-card">
            <h3>Rapid-fire pool</h3>
            <p className="h-muted">
              Next question: {Math.min((live.rapidCursor[round.id] ?? 0) + 1, round.questions.length)} of {round.questions.length}. Each turn continues where the last one stopped.
            </p>
            <button className="h-btn ghost sm" onClick={() => apply((l) => ({ ...l, rev: l.rev + 1, qIdx: 0, rapidCursor: { ...l.rapidCursor, [round.id]: 0 } }))}>
              Restart pool from Q1
            </button>
          </section>
        )}
      </aside>

      {/* ─────────── centre: the question and its controls ─────────── */}
      <main className="h-col h-main">
        {round ? (
          <>
            <div className="h-qhead">
              <div>
                <div className="h-kicker">
                  Round {live.roundIdx + 1} · {ROUND_LABEL[round.type]}
                </div>
                <h2>{round.title}</h2>
              </div>
              <div className="h-chips">
                {round.type !== 'rapid' && round.questions.length > 0 && (
                  <span className="h-chip">
                    Q{live.qIdx + 1}/{round.questions.length}
                  </span>
                )}
                <span className={`h-chip phase-${live.phase}`}>{PHASE_LABEL[live.phase]}</span>
                <span className="h-chip dim">Screen: {live.scene}</span>
              </div>
            </div>

            {q && (round.type !== 'rapid' || live.rapid) && (
              <div className="h-qcard">
                {q.image && <img src={q.image} alt="" />}
                <div className="h-grow">
                  <p className="h-qtext">
                    <MathText text={q.text} />
                  </p>
                  {q.options && CHOICES.some((c) => q.options?.[c]) && (
                    <div className="h-opts">
                      {CHOICES.filter((c) => q.options?.[c]).map((c) => (
                        <div key={c} className={q.answer === c ? 'right' : ''}>
                          <b>{c}</b> <MathText text={q.options![c]!} />
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="h-answer">
                    <Eye size={14} /> Answer (only you see this): <b>
                      <MathText text={round.type === 'mcq' ? `${q.answer} — ${q.options?.[q.answer as 'A'] ?? ''}` : q.answer} />
                    </b>
                  </div>
                </div>
              </div>
            )}

            <div className="h-primary-row">
              <button className="h-primary" disabled={!primary} onClick={() => primary && apply(primary.run)}>
                {primary ? primary.label : round.type === 'rapid' && !live.rapid ? 'Pick a team for the hot seat ↓' : 'Judge the answer ↓'}
                <kbd>Space</kbd>
              </button>
              <TimerControls live={live} apply={apply} />
            </div>

            {round.type === 'buzzer' && <BuzzerControls comp={comp} live={live} apply={apply} round={round} />}
            {round.type === 'mcq' && <McqControls comp={comp} live={live} apply={apply} />}
            {round.type === 'rapid' && <RapidControls comp={comp} live={live} apply={apply} round={round} />}
            {round.type === 'theory' && <TheoryControls comp={comp} live={live} apply={apply} round={round} />}

            <p className="h-keys">
              <kbd>Space</kbd> main action · <kbd>C</kbd> correct · <kbd>X</kbd> wrong / pass · <kbd>R</kbd> reveal · <kbd>←</kbd>
              <kbd>→</kbd> question · <kbd>G</kbd> GO · <kbd>F</kbd> photo finish · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · team buzzer keys:{' '}
              {comp.teams.map((t) => (
                <span key={t.id}>
                  <kbd style={{ borderColor: t.color }}>{t.key || '–'}</kbd> {t.short}{' '}
                </span>
              ))}
            </p>
          </>
        ) : (
          <div className="h-empty">Create a round in Setup to start.</div>
        )}
      </main>

      {/* ─────────── right: preview, scores, extras ─────────── */}
      <aside className="h-col">
        <section className="h-card">
          <h3>
            Preview
            <button className="h-icon" onClick={togglePreview} title={preview ? 'Hide preview (saves CPU)' : 'Show preview'}>
              {preview ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </h3>
          {preview && (
            <div className="h-preview">
              <DisplayView comp={comp} live={live} preview />
            </div>
          )}
        </section>

        <Scoreboard comp={comp} live={live} apply={apply} />

        <section className="h-card">
          <h3>
            <Star size={14} /> Show opening & music
          </h3>
          <ShowOpening comp={comp} live={live} apply={apply} />
        </section>

        <section className="h-card">
          <h3>
            <MonitorSmartphone size={14} /> Presenter & podium screens
          </h3>
          <ExtraScreens comp={comp} screens={screens} copy={copy} />
        </section>

        <section className="h-card">
          <h3>
            <Video size={14} /> Live camera & streaming
          </h3>
          <CameraControls live={live} apply={apply} streamLink={streamLink} copy={copy} />
        </section>

        <section className="h-card">
          <h3>Ticker & break</h3>
          <TickerBreak live={live} apply={apply} />
        </section>

        <section className="h-card">
          <h3>Reset</h3>
          <div className="h-row">
            <button className="h-btn ghost sm" onClick={() => confirm('Set every score back to 0?') && apply((l) => resetScores(comp, l))}>
              Reset scores
            </button>
            <button className="h-btn ghost sm warn" onClick={() => confirm('Restart the whole show? Scores and progress reset (you can undo).') && resetShow()}>
              Restart show
            </button>
          </div>
        </section>
      </aside>
    </div>
  );
}

// ── timer ────────────────────────────────────────────────────────────────────
function TimerControls({ live, apply }: { live: Live; apply: Apply }) {
  const now = useNow(200);
  const t = live.timer;
  const left = remainingMs(t, now);
  const running = !!t && t.endsAt !== null;
  return (
    <div className={`h-timer${left !== null && left <= 5000 && running ? ' urgent' : ''}`}>
      <div className="h-clock">{t ? fmtClock(left ?? 0) : '--'}</div>
      <div className="h-row">
        <button className="h-icon" disabled={!t || (!running && !(t.paused && t.paused > 0))} onClick={() => apply((l, n) => (running ? pauseTimer(l, n) : resumeTimer(l, n)))} title={running ? 'Pause timer' : 'Resume timer'}>
          {running ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <button className="h-icon" disabled={!t} onClick={() => apply((l, n) => addTime(l, 5, n))} title="Add 5 seconds">
          +5
        </button>
        <button className="h-icon" disabled={!t} onClick={() => apply((l, n) => addTime(l, 15, n))} title="Add 15 seconds">
          +15
        </button>
      </div>
    </div>
  );
}

// ── buzzer ───────────────────────────────────────────────────────────────────
function BuzzerControls({ comp, live, apply, round }: { comp: Competition; live: Live; apply: Apply; round: Round }) {
  const buzzed = comp.teams.find((t) => t.id === live.buzzedTeam);
  return (
    <section className="h-card">
      <h3>
        Buzzers <small className="h-muted">{round.bonusOn ? `wrong answers pass to the next team (${live.passes}/${round.bonusPasses})` : 'wrong answers re-open the buzzers'}</small>
      </h3>
      {buzzed ? (
        <div className="h-judge" style={{ ['--tc' as string]: buzzed.color }}>
          <div>
            <small>{live.isBonus ? `BONUS (${round.bonus} pts) — answering now` : 'Answering now'}</small>
            <b>{buzzed.name}</b>
          </div>
          <button className="h-btn good" onClick={() => apply((l, n) => judgeBuzz(comp, l, true, n))}>
            <Check size={18} /> Correct <kbd>C</kbd>
          </button>
          <button className="h-btn bad" onClick={() => apply((l, n) => judgeBuzz(comp, l, false, n))}>
            <X size={18} /> {canPass(comp, live) ? 'Wrong — pass bonus' : 'Wrong'} <kbd>X</kbd>
          </button>
        </div>
      ) : (
        <p className="h-muted">{live.phase === 'open' ? 'Buzzers are open — waiting for the first team…' : 'Buzzers are closed. Open them when the question has been read.'}</p>
      )}
      <div className="h-teamgrid">
        {comp.teams.map((t) => {
          const out = live.lockedOut.includes(t.id);
          const order = live.buzzOrder.indexOf(t.id);
          return (
            <button key={t.id} className="h-teambtn" disabled={live.phase !== 'open' || out} style={{ ['--tc' as string]: t.color }} onClick={() => apply((l, n) => buzz(comp, l, t.id, n))} title="Buzz in for this team">
              <b>{t.short}</b>
              <small>{out ? 'locked out' : order >= 0 ? `buzzed #${order + 1}` : t.key ? `key ${t.key}` : 'tap to buzz'}</small>
            </button>
          );
        })}
      </div>
      <div className="h-row">
        <button className="h-btn ghost sm" disabled={live.phase === 'open' || live.phase === 'buzzed'} onClick={() => apply((l, n) => openBuzzers(comp, l, n))}>
          {live.lockedOut.length ? 'Re-open buzzers' : 'Open buzzers'}
        </button>
        <button className="h-btn ghost sm" disabled={live.phase === 'revealed'} onClick={() => apply((l) => reveal(l))}>
          Reveal answer
        </button>
        <PhotoFinishButton live={live} apply={apply} />
      </div>
    </section>
  );
}

function PhotoFinishButton({ live, apply }: { live: Live; apply: Apply }) {
  const now = useNow(500);
  const n = live.buzzLog?.length ?? 0;
  const on = photoOn(live, now);
  return (
    <button className={`h-btn sm${on ? '' : ' ghost'}`} disabled={!n} onClick={() => apply((l, t) => showPhotoFinish(l, !on, t), { undoable: false })} title="Show the buzz order and reaction times on screen (F)">
      <CameraIcon size={14} /> {on ? 'Hide photo finish' : `Photo finish${n ? ` (${n})` : ''}`} <kbd>F</kbd>
    </button>
  );
}

// ── multiple choice ──────────────────────────────────────────────────────────
function McqControls({ comp, live, apply }: { comp: Competition; live: Live; apply: Apply }) {
  const q = currentQuestion(comp, live);
  const revealed = live.phase === 'revealed';
  return (
    <section className="h-card">
      <h3>
        Team answers <small className="h-muted">phones lock in automatically — or tap for teams without phones</small>
      </h3>
      <div className="h-mcq">
        {comp.teams.map((t) => {
          const a = live.answers[t.id]?.choice;
          return (
            <div key={t.id} className="h-mcq-row" style={{ ['--tc' as string]: t.color }}>
              <b>{t.short}</b>
              {CHOICES.filter((c) => q?.options?.[c]).map((c) => (
                <button key={c} disabled={revealed} className={`${a === c ? 'on' : ''}${revealed && q?.answer === c ? ' right' : ''}`} onClick={() => apply((l, n) => setAnswer(l, t.id, a === c ? null : c, n))}>
                  {c}
                </button>
              ))}
              <span className="h-muted">{revealed ? (a === q?.answer ? '✓ correct' : a ? '✗' : 'no answer') : a ? 'locked in' : '—'}</span>
            </div>
          );
        })}
      </div>
      <div className="h-row">
        <button className="h-btn ghost sm" disabled={live.phase === 'open' || revealed} onClick={() => apply((l, n) => startAnswering(comp, l, n))}>
          Start answering
        </button>
        <button className="h-btn ghost sm" disabled={live.phase !== 'open'} onClick={() => apply((l) => lockAnswers(l))}>
          <Lock size={14} /> Lock
        </button>
        <button className="h-btn ghost sm" disabled={revealed} onClick={() => apply((l, n) => revealMcq(comp, l, n))}>
          Reveal & score
        </button>
      </div>
    </section>
  );
}

// ── rapid fire ───────────────────────────────────────────────────────────────
function RapidControls({ comp, live, apply, round }: { comp: Competition; live: Live; apply: Apply; round: Round }) {
  const rp = live.rapid;
  const running = !!rp?.running;
  return (
    <section className="h-card">
      <h3>
        <Flame size={16} /> Hot seat
      </h3>
      <div className="h-teamgrid">
        {comp.teams.map((t) => (
          <button key={t.id} className={`h-teambtn${rp?.teamId === t.id ? ' on' : ''}`} disabled={running} style={{ ['--tc' as string]: t.color }} onClick={() => apply((l) => rapidSetTeam(comp, l, t.id))}>
            <b>{t.short}</b>
            <small>{rp?.teamId === t.id ? `${rp.correct} ✓ · ${rp.wrong} ✗` : 'put in hot seat'}</small>
          </button>
        ))}
      </div>
      {rp && (
        <div className="h-row">
          <button className="h-btn" disabled={running || live.qIdx >= round.questions.length} onClick={() => apply((l, n) => rapidStart(comp, l, n))}>
            <Play size={16} /> Start clock
          </button>
          <button className="h-btn good" disabled={!running} onClick={() => apply((l, n) => rapidMark(comp, l, true, n))}>
            <Check size={18} /> Correct <kbd>C</kbd>
          </button>
          <button className="h-btn bad" disabled={!running} onClick={() => apply((l, n) => rapidMark(comp, l, false, n))}>
            <X size={18} /> Wrong / pass <kbd>X</kbd>
          </button>
          <button className="h-btn ghost" disabled={!running} onClick={() => apply((l) => rapidEnd(comp, l))}>
            End turn
          </button>
        </div>
      )}
    </section>
  );
}

// ── theory ───────────────────────────────────────────────────────────────────
function markSteps(cap: number) {
  if (cap <= 10) return Array.from({ length: cap + 1 }, (_, i) => i);
  return Array.from(new Set([0, Math.round(cap / 4), Math.round(cap / 2), Math.round((cap * 3) / 4), cap]));
}

function TheoryControls({ comp, live, apply, round }: { comp: Competition; live: Live; apply: Apply; round: Round }) {
  const q = currentQuestion(comp, live);
  const cap = live.isBonus ? round.bonus : pointsFor(round, q);
  const revealed = live.phase === 'revealed';
  if (round.theoryMode === 'all') {
    return (
      <section className="h-card">
        <h3>Marks for this question (max {cap})</h3>
        <div className="h-mcq">
          {comp.teams.map((t) => (
            <div key={t.id} className="h-mcq-row" style={{ ['--tc' as string]: t.color }}>
              <b>{t.short}</b>
              {markSteps(cap).map((m) => (
                <button key={m} className={live.marks[t.id] === m ? 'on' : ''} onClick={() => apply((l, n) => setMarks(comp, l, t.id, m, n))}>
                  {m}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="h-row">
          <button className="h-btn ghost sm" disabled={live.phase === 'open'} onClick={() => apply((l, n) => startThinking(comp, l, n))}>
            Start thinking time
          </button>
          <button className="h-btn ghost sm" disabled={revealed} onClick={() => apply((l) => reveal(l))}>
            Reveal answer
          </button>
        </div>
      </section>
    );
  }
  const directed = comp.teams.find((t) => t.id === live.directedTo);
  return (
    <section className="h-card">
      <h3>
        Directed question {live.isBonus && <span className="h-chip hot">BONUS · {round.bonus} marks</span>}
        <small className="h-muted">{round.bonusOn ? `bonus passes ${live.passes}/${round.bonusPasses}` : 'bonus off'}</small>
      </h3>
      <div className="h-row wrap">
        <span className="h-muted">For:</span>
        {comp.teams.map((t) => (
          <button key={t.id} className={`h-pill${live.directedTo === t.id ? ' on' : ''}`} style={{ ['--tc' as string]: t.color }} disabled={revealed} onClick={() => apply((l) => setDirected(l, t.id))}>
            {t.short}
          </button>
        ))}
      </div>
      {directed && !revealed && (
        <>
          <div className="h-row wrap">
            <span className="h-muted">Award {directed.short}:</span>
            {markSteps(cap).map((m) => (
              <button key={m} className={`h-pill${m === cap ? ' good' : ''}`} onClick={() => apply((l, n) => awardDirected(comp, l, m, n))}>
                {m}
              </button>
            ))}
          </div>
          <div className="h-row">
            <button className="h-btn ghost sm" disabled={live.phase === 'open'} onClick={() => apply((l, n) => startThinking(comp, l, n))}>
              Start {live.isBonus ? 'bonus' : 'thinking'} time
            </button>
            <button className="h-btn bad sm" onClick={() => apply((l, n) => passBonus(comp, l, n))}>
              {canPass(comp, live) ? 'Wrong — pass as bonus' : 'Wrong — reveal answer'} <kbd>X</kbd>
            </button>
            <button className="h-btn ghost sm" onClick={() => apply((l) => reveal(l))}>
              Reveal answer
            </button>
          </div>
        </>
      )}
      {revealed && Object.keys(live.marks).length > 0 && (
        <p className="h-muted">
          Awarded: {comp.teams.filter((t) => live.marks[t.id] !== undefined).map((t) => `${t.short} ${live.marks[t.id]}`).join(' · ')}
        </p>
      )}
    </section>
  );
}

// ── scoreboard ───────────────────────────────────────────────────────────────
function Scoreboard({ comp, live, apply }: { comp: Competition; live: Live; apply: Apply }) {
  const r = currentRound(comp, live);
  const step = r ? Math.max(1, r.points) : 10;
  const [edit, setEdit] = useState<string | null>(null);
  return (
    <section className="h-card">
      <h3>Scores</h3>
      <div className="h-scores">
        {comp.teams.map((t) => (
          <div key={t.id} className="h-score" style={{ ['--tc' as string]: t.color }}>
            <b title={t.name}>{t.short}</b>
            <button className="h-icon" onClick={() => apply((l, n) => adjustScore(l, t.id, -step, n))}>
              −{step}
            </button>
            <button className="h-icon" onClick={() => apply((l, n) => adjustScore(l, t.id, -1, n))}>
              −1
            </button>
            {edit === t.id ? (
              <input
                autoFocus
                type="number"
                defaultValue={live.scores[t.id] ?? 0}
                onBlur={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) apply((l, n) => setScore(l, t.id, v, n));
                  setEdit(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  if (e.key === 'Escape') setEdit(null);
                }}
              />
            ) : (
              <span className="h-val" onClick={() => setEdit(t.id)} title="Click to type a score">
                {live.scores[t.id] ?? 0}
              </span>
            )}
            <button className="h-icon" onClick={() => apply((l, n) => adjustScore(l, t.id, 1, n))}>
              +1
            </button>
            <button className="h-icon" onClick={() => apply((l, n) => adjustScore(l, t.id, step, n))}>
              <Plus size={12} />
              {step}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

const CORNERS: { id: Live['cam']['corner']; label: string }[] = [
  { id: 'tl', label: '↖' },
  { id: 'tr', label: '↗' },
  { id: 'bl', label: '↙' },
  { id: 'br', label: '↘' },
];

function CameraControls({ live, apply, streamLink, copy }: { live: Live; apply: Apply; streamLink: string | null; copy: (t: string, w: string) => void }) {
  const cam = live.cam;
  const [caption, setCaption] = useState(cam.caption);
  const set = (patch: Partial<Live['cam']>) => apply((l) => setCam(l, patch), { undoable: false });
  const layouts: { id: Live['cam']['layout']; label: string; title: string }[] = [
    { id: 'off', label: 'Off', title: 'No camera on the display' },
    { id: 'corner', label: 'Corner', title: 'Camera in a corner over the normal graphics' },
    { id: 'full', label: 'Full + question', title: 'Camera fills the screen; the question shows as a panel at the bottom' },
  ];
  return (
    <div className="h-stack">
      <div className="s-seg" role="group" aria-label="Camera layout">
        {layouts.map((x) => (
          <button key={x.id} className={cam.layout === x.id ? 'on' : ''} title={x.title} onClick={() => set({ layout: x.id })}>
            {x.label}
          </button>
        ))}
      </div>
      {cam.layout === 'corner' && (
        <div className="h-row wrap">
          <span className="h-muted">Corner</span>
          {CORNERS.map((c) => (
            <button key={c.id} className={`h-btn sm${cam.corner === c.id ? '' : ' ghost'}`} onClick={() => set({ corner: c.id })} title="Camera position">
              {c.label}
            </button>
          ))}
          <span className="h-muted">Size</span>
          {(['s', 'm', 'l'] as const).map((z) => (
            <button key={z} className={`h-btn sm${cam.size === z ? '' : ' ghost'}`} onClick={() => set({ size: z })}>
              {z.toUpperCase()}
            </button>
          ))}
        </div>
      )}
      <div className="h-row">
        <input
          className="h-input"
          placeholder="Caption, e.g. Live from the main hall"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          onBlur={() => caption.trim() !== cam.caption && set({ caption: caption.trim() })}
          onKeyDown={(e) => e.key === 'Enter' && set({ caption: caption.trim() })}
        />
        <button className={`h-btn sm${live.scene === 'camera' ? '' : ' ghost'}`} onClick={() => apply((l) => setScene(l, live.scene === 'camera' ? 'question' : 'camera'))} title="Show only the camera (e.g. between rounds)">
          <Video size={14} /> {live.scene === 'camera' ? 'Back' : 'Camera only'}
        </button>
      </div>
      <p className="h-muted">
        The camera plugs into the computer running the display. Move the mouse on the display to choose the camera. To live-stream, add the overlay link as a Browser source in OBS (1920×1080) on top of your camera.
      </p>
      <button className="h-btn ghost sm" disabled={!streamLink} onClick={() => streamLink && copy(streamLink, 'Streaming overlay link')} title={streamLink ? 'Transparent graphics for OBS — keep it private' : 'Needs the online link (Supabase keys) configured'}>
        <Copy size={14} /> Copy streaming overlay link (OBS)
      </button>
    </div>
  );
}

function ShowOpening({ comp, live, apply }: { comp: Competition; live: Live; apply: Apply }) {
  const [label, setLabel] = useState(live.countdownLabel);
  const [mode, setMode] = useState<'mins' | 'clock'>('mins');
  const [mins, setMins] = useState(10);
  const [clock, setClock] = useState('');
  const endsAt = (now: number): number | null => {
    if (mode === 'mins') return mins > 0 ? now + mins * 60_000 : null;
    const m = /^(\d{1,2}):(\d{2})$/.exec(clock);
    if (!m) return null;
    const d = new Date(now);
    d.setHours(Number(m[1]), Number(m[2]), 0, 0);
    if (d.getTime() < now - 60_000) d.setDate(d.getDate() + 1); // a time already gone means tomorrow
    return d.getTime();
  };
  const hasMusic = Object.values(comp.music ?? {}).some(Boolean);
  return (
    <div className="h-stack">
      <div className="h-row">
        <input className="h-input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="The show starts in" title="Words above the countdown" />
      </div>
      <div className="h-row">
        <select className="h-input" style={{ flex: '0 0 auto', width: 'auto' }} value={mode} onChange={(e) => setMode(e.target.value as 'mins' | 'clock')}>
          <option value="mins">Minutes from now</option>
          <option value="clock">At a time of day</option>
        </select>
        {mode === 'mins' ? (
          <input className="h-input num" type="number" min={0} max={600} value={mins} onChange={(e) => setMins(Number(e.target.value))} title="Minutes (0 = “Starting soon” with no clock)" />
        ) : (
          <input className="h-input" type="time" value={clock} onChange={(e) => setClock(e.target.value)} title="Start time" />
        )}
        <button className="h-btn sm" onClick={() => apply((l, n) => startCountdown(l, label.trim(), endsAt(n)))}>
          <Hourglass size={14} /> Countdown
        </button>
      </div>
      {comp.teams.length > 0 && (
        <>
          <div className="h-sub">Walk-on intros</div>
          <div className="h-chipsel">
            {comp.teams.map((t) => (
              <button key={t.id} className={live.scene === 'intro' && live.introTeam === t.id ? 'on' : ''} style={{ ['--tc' as string]: t.color }} onClick={() => apply((l) => setIntro(l, t.id))} title={t.name}>
                {t.short}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="h-row">
        <button className={`h-btn sm${live.music ? '' : ' ghost'}`} disabled={!hasMusic} onClick={() => apply((l) => setMusic(l, !l.music), { undoable: false })} title={hasMusic ? 'Background music on the display' : 'Upload music in Setup → Music & sponsor slides'}>
          {live.music ? <Music size={14} /> : <VolumeX size={14} />} Music {live.music ? 'on' : 'off'}
        </button>
        <button className={`h-btn sm${live.scene === 'sponsors' ? '' : ' ghost'}`} onClick={() => apply((l) => setScene(l, 'sponsors'))}>
          <ImageIcon size={14} /> Sponsor slides
        </button>
        <button className={`h-btn sm${live.scene === 'highlights' ? '' : ' ghost'}`} onClick={() => apply((l) => setScene(l, 'highlights'))}>
          <Sparkles size={14} /> Highlights
        </button>
      </div>
    </div>
  );
}

function TickerBreak({ live, apply }: { live: Live; apply: Apply }) {
  const [text, setText] = useState(live.ticker);
  const [label, setLabel] = useState(live.breakLabel);
  const [mins, setMins] = useState(5);
  return (
    <div className="h-stack">
      <div className="h-row">
        <input className="h-input" placeholder="Ticker message, e.g. Welcome parents & guests!" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && apply((l) => setTicker(l, text.trim()))} />
        <button className="h-btn sm" onClick={() => apply((l) => setTicker(l, text.trim()))}>
          Show
        </button>
        <button className="h-btn ghost sm" disabled={!live.ticker} onClick={() => apply((l) => setTicker(l, ''))}>
          Clear
        </button>
      </div>
      <div className="h-row">
        <input className="h-input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Break title" />
        <input className="h-input num" type="number" min={0} max={120} value={mins} onChange={(e) => setMins(Number(e.target.value))} title="Minutes (0 = no countdown)" />
        <button className="h-btn sm" onClick={() => apply((l, n) => startBreak(l, label, mins, n))}>
          <Coffee size={14} /> Break
        </button>
      </div>
      <button className="h-btn ghost sm" onClick={() => apply((l) => setScene(l, 'question'))}>
        <ChevronLeft size={14} /> Back to the question
      </button>
    </div>
  );
}

// ── running order (cue list) ─────────────────────────────────────────────────
function RunningOrder({ comp, live, apply }: { comp: Competition; live: Live; apply: Apply }) {
  const cues = cuesOf(comp);
  const go = goAction(comp, live);
  const auto = !comp.cues?.length;
  return (
    <section className="h-card">
      <h3>
        <ListOrdered size={14} /> Running order {auto && <small className="h-muted">auto</small>}
      </h3>
      <button className="h-go" disabled={!go} onClick={() => go && apply(go.run)} title="Run the next step (G)">
        <span>GO</span>
        <small>{go ? go.label : 'End of the running order'}</small>
        <kbd>G</kbd>
      </button>
      <ol className="h-cues">
        {cues.map((c, i) => (
          <li key={c.id}>
            <button className={i === live.cueIdx ? 'on' : i === live.cueIdx + 1 ? 'next' : i < live.cueIdx ? 'done' : ''} onClick={() => apply((l, n) => runCue(comp, l, i, n))} title="Jump to this step">
              <span className="h-num">{i + 1}</span>
              <span className="h-grow">
                <b>{cueLabel(comp, c)}</b>
                {cueDetail(comp, c) && <small>{cueDetail(comp, c)}</small>}
              </span>
              {i === live.cueIdx && <em>LIVE</em>}
              {i === live.cueIdx + 1 && <em className="nx">NEXT</em>}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ── links for the presenter tablet and the podium screens ───────────────────
function ExtraScreens({ comp, screens, copy }: { comp: Competition; screens: Props['screens']; copy: Props['copy'] }) {
  const open = (url: string, name: string) => window.open(url, name);
  return (
    <div className="h-stack">
      <p className="h-muted">
        {screens.online
          ? 'Open these on tablets or phones. The presenter link shows the answers — keep it private.'
          : 'Online links need the Supabase keys. Without them, these screens only work in other windows of this browser.'}
      </p>
      <div className="h-row wrap">
        <button className="h-btn sm" onClick={() => open(screens.presenter, 'showdown-presenter')}>
          <Mic size={14} /> Presenter tablet
        </button>
        <button className="h-btn ghost sm" disabled={!screens.online} onClick={() => copy(screens.presenter, 'Presenter link')}>
          <Copy size={14} /> Copy link
        </button>
      </div>
      {comp.teams.length > 0 && (
        <>
          <div className="h-sub">Podium screens (one per desk)</div>
          <div className="h-podlinks">
            {comp.teams.map((t) => (
              <div key={t.id} style={{ ['--tc' as string]: t.color }}>
                <b>{t.short}</b>
                <button className="h-icon" onClick={() => open(screens.podium(t.short), `showdown-podium-${t.short}`)} title={`Open ${t.short}'s podium screen`}>
                  <ExternalLink size={13} />
                </button>
                <button className="h-icon" disabled={!screens.online} onClick={() => copy(screens.podium(t.short), `${t.short} podium link`)} title="Copy link">
                  <Copy size={13} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
