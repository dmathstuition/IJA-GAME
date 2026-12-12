// ─────────────────────────────────────────────────────────────────────────────
//  Game engine — pure transitions over `Live`. The host console is the only
//  writer; every function returns a NEW object with `rev` bumped, so displays
//  can apply the highest revision they've seen and ignore stale messages.
// ─────────────────────────────────────────────────────────────────────────────
import type { CamState, Choice, Competition, Live, Phase, Question, Round, Scene, Timer } from './types';
import { uid } from './defaults';

const bump = (live: Live, patch: Partial<Live>): Live => ({ ...live, ...patch, rev: live.rev + 1 });

// ── timers ───────────────────────────────────────────────────────────────────
export const startTimer = (secs: number, now: number): Timer | null =>
  secs > 0 ? { total: secs * 1000, endsAt: now + secs * 1000, paused: null } : null;

export function remainingMs(t: Timer | null, now: number): number | null {
  if (!t) return null;
  if (t.paused !== null) return t.paused;
  return Math.max(0, (t.endsAt ?? now) - now);
}

export function pauseTimer(live: Live, now: number): Live {
  const t = live.timer;
  if (!t || t.paused !== null) return live;
  return bump(live, { timer: { ...t, endsAt: null, paused: remainingMs(t, now) } });
}

export function resumeTimer(live: Live, now: number): Live {
  const t = live.timer;
  if (!t || t.paused === null || t.paused <= 0) return live;
  return bump(live, { timer: { ...t, endsAt: now + t.paused, paused: null } });
}

export function addTime(live: Live, secs: number, now: number): Live {
  const t = live.timer;
  if (!t) return live;
  if (t.paused !== null) return bump(live, { timer: { ...t, total: t.total + secs * 1000, paused: t.paused + secs * 1000 } });
  const endsAt = Math.max(now, t.endsAt ?? now) + secs * 1000;
  return bump(live, { timer: { ...t, total: t.total + secs * 1000, endsAt } });
}

// ── lookups ──────────────────────────────────────────────────────────────────
export const currentRound = (comp: Competition, live: Live): Round | undefined => comp.rounds[live.roundIdx];
export const currentQuestion = (comp: Competition, live: Live): Question | undefined => currentRound(comp, live)?.questions[live.qIdx];
export const pointsFor = (round: Round, q?: Question) => q?.points ?? round.points;
export const timeFor = (round: Round, q?: Question) => q?.time ?? round.time;

// ── scoring ──────────────────────────────────────────────────────────────────
function withAward(live: Live, teamId: string, delta: number, now: number): Partial<Live> {
  if (!delta) return {};
  return {
    scores: { ...live.scores, [teamId]: (live.scores[teamId] ?? 0) + delta },
    awards: [...live.awards, { id: uid(), teamId, delta, at: now }].slice(-12),
  };
}

export function adjustScore(live: Live, teamId: string, delta: number, now: number): Live {
  return bump(live, withAward(live, teamId, delta, now));
}

export function setScore(live: Live, teamId: string, value: number, now: number): Live {
  return bump(live, withAward(live, teamId, value - (live.scores[teamId] ?? 0), now));
}

/** Make sure every team has a score slot (after teams are added/removed in setup). */
export function syncTeams(comp: Competition, live: Live): Live {
  const ids = comp.teams.map((t) => t.id);
  const same = ids.length === Object.keys(live.scores).length && ids.every((id) => id in live.scores);
  if (same) return live;
  return bump(live, { scores: Object.fromEntries(ids.map((id) => [id, live.scores[id] ?? 0])) });
}

// ── scenes & presentation ───────────────────────────────────────────────────
export const setScene = (live: Live, scene: Scene): Live => bump(live, { scene });
export const setTicker = (live: Live, ticker: string): Live => bump(live, { ticker });
export const setMuted = (live: Live, muted: boolean): Live => bump(live, { muted });
export const setCam = (live: Live, patch: Partial<CamState>): Live => bump(live, { cam: { ...live.cam, ...patch } });
export const startBreak = (live: Live, label: string, minutes: number, now: number): Live =>
  bump(live, { scene: 'break', breakLabel: label || "We'll be right back", breakEndsAt: minutes > 0 ? now + minutes * 60_000 : null });

// ── question loading ────────────────────────────────────────────────────────
function cleared(phase: Phase = 'idle'): Partial<Live> {
  return {
    phase,
    timer: null,
    buzzOrder: [],
    buzzedTeam: null,
    lockedOut: [],
    answers: {},
    correctTeams: [],
    marks: {},
    isBonus: false,
    bonusFrom: null,
    passes: 0,
  };
}

/** Next team in running order after `fromId`, skipping `exclude`. */
function nextTeam(comp: Competition, fromId: string, exclude: string[]): string | null {
  const n = comp.teams.length;
  const i = comp.teams.findIndex((t) => t.id === fromId);
  for (let k = 1; k < n; k++) {
    const t = comp.teams[(i + k + n) % n];
    if (!exclude.includes(t.id)) return t.id;
  }
  return null;
}

/** Can the current question still be passed on as a bonus? */
export function canPass(comp: Competition, live: Live): boolean {
  const round = currentRound(comp, live);
  const holder = live.buzzedTeam ?? live.directedTo;
  if (!round?.bonusOn || !holder || live.passes >= round.bonusPasses) return false;
  return !!nextTeam(comp, holder, [...live.lockedOut, holder]);
}

/** Default rotation for directed questions: question n goes to team n mod N. */
function directedTeam(comp: Competition, qIdx: number): string | null {
  return comp.teams.length ? comp.teams[qIdx % comp.teams.length].id : null;
}

export function selectRound(comp: Competition, live: Live, roundIdx: number): Live {
  const round = comp.rounds[roundIdx];
  if (!round) return live;
  const qIdx = round.type === 'rapid' ? live.rapidCursor[round.id] ?? 0 : 0;
  return bump(live, {
    ...cleared(),
    roundIdx,
    qIdx,
    rapid: null,
    directedTo: round.type === 'theory' && round.theoryMode === 'directed' ? directedTeam(comp, qIdx) : null,
  });
}

export function loadQuestion(comp: Competition, live: Live, qIdx: number): Live {
  const round = currentRound(comp, live);
  if (!round || qIdx < 0 || qIdx >= round.questions.length) return live;
  return bump(live, {
    ...cleared(),
    qIdx,
    directedTo: round.type === 'theory' && round.theoryMode === 'directed' ? directedTeam(comp, qIdx) : live.directedTo,
  });
}

export function showQuestion(live: Live): Live {
  return bump(live, { scene: 'question', phase: live.phase === 'idle' ? 'reading' : live.phase });
}

export function reveal(live: Live): Live {
  return bump(live, { phase: 'revealed', timer: null, buzzedTeam: null, scene: 'question' });
}

// ── buzzer round ────────────────────────────────────────────────────────────
export function openBuzzers(comp: Competition, live: Live, now: number): Live {
  const round = currentRound(comp, live);
  if (!round) return live;
  return bump(live, { scene: 'question', phase: 'open', buzzedTeam: null, timer: startTimer(timeFor(round, currentQuestion(comp, live)), now) });
}

export function buzz(comp: Competition, live: Live, teamId: string, now: number): Live {
  if (live.phase !== 'open' || live.buzzedTeam || live.lockedOut.includes(teamId)) return live;
  return bump(live, {
    phase: 'buzzed',
    buzzedTeam: teamId,
    buzzOrder: [...live.buzzOrder, teamId],
    timer: startTimer(comp.settings.answerSecs, now),
    buzzSeq: live.buzzSeq + 1,
  });
}

export function judgeBuzz(comp: Competition, live: Live, correct: boolean, now: number): Live {
  const round = currentRound(comp, live);
  const team = live.buzzedTeam;
  if (!round || !team || live.phase !== 'buzzed') return live;
  const q = currentQuestion(comp, live);
  if (correct) {
    const pts = live.isBonus ? round.bonus : pointsFor(round, q);
    return bump(live, { ...withAward(live, team, pts, now), phase: 'revealed', timer: null, correctTeams: [team], buzzedTeam: null });
  }
  const lockedOut = [...live.lockedOut, team];
  // Bonus attempts are never penalised; optionally never push a score below zero.
  let pen = live.isBonus ? 0 : round.penalty;
  if (!comp.settings.allowNegative) pen = Math.min(pen, Math.max(0, live.scores[team] ?? 0));
  const penalised = withAward(live, team, -pen, now);
  if (round.bonusOn) {
    const next = live.passes < round.bonusPasses ? nextTeam(comp, team, lockedOut) : null;
    if (next) {
      return bump(live, {
        ...penalised,
        lockedOut,
        buzzedTeam: next,
        isBonus: true,
        passes: live.passes + 1,
        bonusSeq: live.bonusSeq + 1,
        bonusFrom: team,
        phase: 'buzzed',
        timer: startTimer(round.bonusTime, now),
      });
    }
    return bump(live, { ...penalised, lockedOut, buzzedTeam: null, phase: 'reading', timer: null });
  }
  const everyoneOut = comp.teams.every((t) => lockedOut.includes(t.id));
  return bump(live, {
    ...penalised,
    lockedOut,
    buzzedTeam: null,
    phase: everyoneOut ? 'reading' : 'open',
    timer: everyoneOut ? null : startTimer(timeFor(round, q), now),
  });
}

// ── multiple choice ─────────────────────────────────────────────────────────
export function startAnswering(comp: Competition, live: Live, now: number): Live {
  const round = currentRound(comp, live);
  if (!round) return live;
  return bump(live, { scene: 'question', phase: 'open', timer: startTimer(timeFor(round, currentQuestion(comp, live)), now) });
}

export function submitAnswer(live: Live, teamId: string, choice: Choice, now: number): Live {
  if (live.phase !== 'open' || live.answers[teamId]) return live;
  return bump(live, { answers: { ...live.answers, [teamId]: { choice, at: now } } });
}

/** Host override — set or clear a team's answer while answers aren't revealed. */
export function setAnswer(live: Live, teamId: string, choice: Choice | null, now: number): Live {
  if (live.phase === 'revealed') return live;
  const answers = { ...live.answers };
  if (choice) answers[teamId] = { choice, at: answers[teamId]?.at ?? now };
  else delete answers[teamId];
  return bump(live, { answers });
}

export function lockAnswers(live: Live): Live {
  if (live.phase !== 'open') return live;
  return bump(live, { phase: 'locked', timer: live.timer ? { ...live.timer, endsAt: null, paused: 0 } : null });
}

export function revealMcq(comp: Competition, live: Live, now: number): Live {
  const round = currentRound(comp, live);
  const q = currentQuestion(comp, live);
  if (!round || !q || live.phase === 'revealed') return live;
  const winners = comp.teams.filter((t) => live.answers[t.id]?.choice === q.answer).map((t) => t.id);
  let acc: Live = live;
  for (const id of winners) acc = { ...acc, ...withAward(acc, id, pointsFor(round, q), now) };
  return bump(acc, { phase: 'revealed', timer: null, correctTeams: winners, scene: 'question' });
}

// ── rapid fire ──────────────────────────────────────────────────────────────
export function rapidSetTeam(comp: Competition, live: Live, teamId: string): Live {
  const round = currentRound(comp, live);
  if (!round) return live;
  return bump(live, {
    ...cleared(),
    rapid: { teamId, correct: 0, wrong: 0, running: false },
    directedTo: teamId,
    qIdx: live.rapidCursor[round.id] ?? 0,
    scene: 'question',
  });
}

export function rapidStart(comp: Competition, live: Live, now: number): Live {
  const round = currentRound(comp, live);
  if (!round || !live.rapid || live.rapid.running) return live;
  if (live.qIdx >= round.questions.length) return live;
  return bump(live, { phase: 'open', scene: 'question', timer: startTimer(round.time, now), rapid: { ...live.rapid, running: true } });
}

export function rapidEnd(comp: Competition, live: Live): Live {
  const round = currentRound(comp, live);
  if (!round || !live.rapid) return live;
  return bump(live, {
    phase: 'revealed',
    timer: null,
    rapid: { ...live.rapid, running: false },
    rapidCursor: { ...live.rapidCursor, [round.id]: live.qIdx },
  });
}

export function rapidMark(comp: Competition, live: Live, correct: boolean, now: number): Live {
  const round = currentRound(comp, live);
  if (!round || !live.rapid?.running || live.phase !== 'open') return live;
  const q = currentQuestion(comp, live);
  const scored = correct ? withAward(live, live.rapid.teamId, pointsFor(round, q), now) : {};
  const rapid = { ...live.rapid, correct: live.rapid.correct + (correct ? 1 : 0), wrong: live.rapid.wrong + (correct ? 0 : 1) };
  const nextIdx = live.qIdx + 1;
  const moved = bump(live, { ...scored, rapid, qIdx: nextIdx, rapidCursor: { ...live.rapidCursor, [round.id]: nextIdx } });
  return nextIdx >= round.questions.length ? rapidEnd(comp, moved) : moved;
}

// ── theory / on-stage ───────────────────────────────────────────────────────
export function startThinking(comp: Competition, live: Live, now: number): Live {
  const round = currentRound(comp, live);
  if (!round) return live;
  const secs = live.isBonus && round.bonusTime > 0 ? round.bonusTime : timeFor(round, currentQuestion(comp, live));
  return bump(live, { scene: 'question', phase: 'open', timer: startTimer(secs, now) });
}

/** Set a team's marks for this question (replaces earlier marks, so it can be corrected). */
export function setMarks(comp: Competition, live: Live, teamId: string, marks: number, now: number): Live {
  const round = currentRound(comp, live);
  if (!round) return live;
  const cap = live.isBonus ? round.bonus : pointsFor(round, currentQuestion(comp, live));
  const value = Math.max(0, Math.min(cap, Math.round(marks)));
  const prev = live.marks[teamId] ?? 0;
  const correctTeams = value > 0 ? Array.from(new Set([...live.correctTeams, teamId])) : live.correctTeams.filter((t) => t !== teamId);
  return bump(live, { ...withAward(live, teamId, value - prev, now), marks: { ...live.marks, [teamId]: value }, correctTeams });
}

/** Directed question answered: award and reveal in one step. */
export function awardDirected(comp: Competition, live: Live, marks: number, now: number): Live {
  if (!live.directedTo) return live;
  return reveal(setMarks(comp, live, live.directedTo, marks, now));
}

/** Directed answer was wrong — pass to the next team as a bonus (or reveal when no passes are left). */
export function passBonus(comp: Competition, live: Live, now: number): Live {
  const round = currentRound(comp, live);
  const from = live.directedTo;
  if (!round || !from) return live;
  const lockedOut = [...live.lockedOut, from];
  if (!canPass(comp, live)) return reveal(bump(live, { lockedOut }));
  const next = nextTeam(comp, from, lockedOut)!;
  return bump(live, {
    directedTo: next,
    isBonus: true,
    passes: live.passes + 1,
    bonusSeq: live.bonusSeq + 1,
    bonusFrom: from,
    lockedOut,
    phase: round.bonusTime > 0 ? 'open' : 'reading',
    timer: startTimer(round.bonusTime, now),
  });
}

export function setDirected(live: Live, teamId: string): Live {
  return bump(live, { directedTo: teamId });
}

// ── clock-driven transitions (host calls this on every tick) ────────────────
export function tick(comp: Competition, live: Live, now: number): Live {
  const left = remainingMs(live.timer, now);
  if (left === null || left > 0 || live.timer?.paused !== null) return live;
  const round = currentRound(comp, live);
  if (!round) return live;
  if (round.type === 'mcq' && live.phase === 'open') return lockAnswers(live);
  if (round.type === 'rapid' && live.phase === 'open') return rapidEnd(comp, live);
  if (round.type === 'buzzer' && live.phase === 'open') return bump(live, { phase: 'reading', timer: { ...live.timer!, endsAt: null, paused: 0 } });
  // buzzed answer window / theory thinking time: freeze at 0 and let the host judge.
  return bump(live, { timer: { ...live.timer!, endsAt: null, paused: 0 } });
}

// ── whole-show resets ───────────────────────────────────────────────────────
export function resetScores(comp: Competition, live: Live): Live {
  return bump(live, { scores: Object.fromEntries(comp.teams.map((t) => [t.id, 0])), awards: [], rapidCursor: {} });
}
