// ─────────────────────────────────────────────────────────────────────────────
//  Running order ("cue list"). The operator plans the show as a list of steps
//  and presses GO to run the next one, like a stage manager calling cues.
// ─────────────────────────────────────────────────────────────────────────────
import { selectRound, setIntro, setScene, startBreak, startCountdown } from './engine';
import { ROUND_LABEL } from './defaults';
import type { Competition, Cue, CueKind, Live } from './types';

export const CUE_KINDS: { kind: CueKind; label: string }[] = [
  { kind: 'countdown', label: 'Countdown' },
  { kind: 'welcome', label: 'Welcome' },
  { kind: 'walkons', label: 'Walk-on intros' },
  { kind: 'teams', label: 'All teams' },
  { kind: 'round', label: 'Round' },
  { kind: 'scores', label: 'Leaderboard' },
  { kind: 'break', label: 'Break' },
  { kind: 'sponsors', label: 'Sponsor slides' },
  { kind: 'camera', label: 'Camera' },
  { kind: 'highlights', label: 'Highlights' },
  { kind: 'champion', label: 'Champion' },
  { kind: 'hold', label: 'Hold' },
];

/** A sensible running order built from the rounds. Ids are stable so the live position survives re-renders. */
export function autoCues(comp: Competition): Cue[] {
  const cues: Cue[] = [
    { id: 'auto-countdown', kind: 'countdown', minutes: 10 },
    { id: 'auto-welcome', kind: 'welcome' },
  ];
  if (comp.teams.length) cues.push({ id: 'auto-walkons', kind: 'walkons' });
  const half = comp.rounds.length >= 3 ? Math.ceil(comp.rounds.length / 2) : -1;
  comp.rounds.forEach((r, i) => {
    cues.push({ id: `auto-round-${r.id}`, kind: 'round', roundId: r.id });
    cues.push({ id: `auto-scores-${r.id}`, kind: 'scores' });
    if (i + 1 === half) {
      cues.push({ id: 'auto-break', kind: 'break', minutes: 10, label: 'Half-time break' });
      if (comp.slides.length) cues.push({ id: 'auto-sponsors', kind: 'sponsors' });
    }
  });
  cues.push({ id: 'auto-highlights', kind: 'highlights' }, { id: 'auto-champion', kind: 'champion' });
  return cues;
}

/** The running order in use: the organiser's own, or the automatic one. */
export const cuesOf = (comp: Competition): Cue[] => (comp.cues?.length ? comp.cues : autoCues(comp));

export function cueLabel(comp: Competition, cue: Cue): string {
  switch (cue.kind) {
    case 'round': {
      const i = comp.rounds.findIndex((r) => r.id === cue.roundId);
      const r = comp.rounds[i];
      return r ? r.title : 'Round (missing)';
    }
    case 'countdown':
      return cue.minutes ? `Countdown · ${cue.minutes} min` : 'Countdown';
    case 'break':
      return `${cue.label || 'Break'}${cue.minutes ? ` · ${cue.minutes} min` : ''}`;
    default:
      return CUE_KINDS.find((k) => k.kind === cue.kind)?.label ?? cue.kind;
  }
}

/** Short detail line, e.g. the round type. */
export function cueDetail(comp: Competition, cue: Cue): string {
  if (cue.kind === 'round') {
    const r = comp.rounds.find((x) => x.id === cue.roundId);
    return r ? `${ROUND_LABEL[r.type]} · ${r.questions.length} Q` : '';
  }
  if (cue.kind === 'walkons') return `${comp.teams.length} schools · Space for the next`;
  return cue.kind !== 'break' && cue.kind !== 'countdown' ? (cue.label ?? '') : '';
}

/** Runs cue number `i`. */
export function runCue(comp: Competition, live: Live, i: number, now: number): Live {
  const cue = cuesOf(comp)[i];
  if (!cue) return live;
  let next: Live;
  switch (cue.kind) {
    case 'countdown':
      next = startCountdown(live, cue.label || live.countdownLabel, cue.minutes ? now + cue.minutes * 60_000 : live.countdownEndsAt);
      break;
    case 'walkons':
      next = setIntro(live, comp.teams[0]?.id ?? null);
      break;
    case 'round': {
      const r = comp.rounds.findIndex((x) => x.id === cue.roundId);
      next = r >= 0 ? setScene(selectRound(comp, live, r), 'round') : live;
      break;
    }
    case 'break':
      next = startBreak(live, cue.label || live.breakLabel, cue.minutes ?? 0, now);
      break;
    case 'teams':
      next = setScene(live, 'teams');
      break;
    default:
      next = setScene(live, cue.kind);
  }
  return { ...next, rev: Math.max(next.rev, live.rev + 1), cueIdx: i };
}
