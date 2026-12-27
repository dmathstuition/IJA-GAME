import type { CamState, Competition, Live, Question, Round, RoundType, ShowSettings, ShowStats, Team } from './types';
import { TEAM_COLORS } from './theme';

export const uid = () => Math.random().toString(36).slice(2, 10);

export const ROUND_LABEL: Record<RoundType, string> = {
  buzzer: 'Buzzer Round',
  mcq: 'Multiple Choice',
  rapid: 'Rapid Fire',
  theory: 'Theory Round',
};

export const DEFAULT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'q', 'w'];

export function newTeam(i: number, name?: string, short?: string): Team {
  return {
    id: uid(),
    name: name ?? `Team ${i + 1}`,
    short: short ?? `T${i + 1}`,
    color: TEAM_COLORS[i % TEAM_COLORS.length],
    key: DEFAULT_KEYS[i] ?? '',
    members: '',
  };
}

export function newRound(type: RoundType, title?: string): Round {
  const base = { buzzer: [20, 10, 10], mcq: [10, 0, 20], rapid: [10, 0, 60], theory: [20, 0, 90] }[type];
  return {
    id: uid(),
    type,
    title: title ?? ROUND_LABEL[type],
    points: base[0],
    penalty: base[1],
    time: base[2],
    bonus: Math.round(base[0] / 2),
    theoryMode: 'directed',
    bonusOn: type === 'theory',
    bonusTime: type === 'theory' ? 30 : 10,
    bonusPasses: 1,
    questions: [],
  };
}

export const DEFAULT_CAM: CamState = { layout: 'off', corner: 'br', size: 'm', caption: '' };

export const DEFAULT_SETTINGS: ShowSettings = {
  answerSecs: 10,
  allowNegative: true,
  sound: true,
  volume: 0.8,
  ticks: true,
  motion: 'full',
  buzzFlash: true,
  bonusFlash: true,
  fireworks: true,
  fullNames: true,
  musicVolume: 0.6,
  slideSecs: 8,
  stinger: true,
  photoFinish: true,
};

export const emptyStats = (): ShowStats => ({ roundPts: {}, right: {}, tries: {}, buzzWins: {}, fastest: null, bonusWins: {}, rapidBest: null });

/** Fill in fields added after a competition was saved (older backups / storage). */
export function normalizeCompetition(input: Competition): Competition {
  // Backups embed their media files under `_media`; those go to the media store, never into the setup.
  const { _media, ...c } = input as Competition & { _media?: unknown };
  void _media;
  return {
    ...c,
    settings: { ...DEFAULT_SETTINGS, ...(c.settings ?? {}) },
    music: c.music ?? {},
    slides: c.slides ?? [],
    cues: c.cues ?? [],
    rounds: (c.rounds ?? []).map((r) => ({
      ...newRound(r.type),
      ...r,
      bonusOn: r.bonusOn ?? r.type === 'theory',
      bonusTime: r.bonusTime ?? (r.type === 'theory' ? 30 : 10),
      bonusPasses: r.bonusPasses ?? 1,
    })),
    teams: c.teams ?? [],
  };
}

const q = (text: string, answer: string, options?: Question['options']): Question => ({ id: uid(), text, answer, options });

/** A ready-to-run demo so the app is playable the moment it opens. */
export function sampleCompetition(): Competition {
  const teams = [
    newTeam(0, 'Infant Jesus Academy', 'IJA'),
    newTeam(1, 'Kings College', 'KCL'),
    newTeam(2, 'Queens Science School', 'QSS'),
    newTeam(3, 'Federal Government College', 'FGC'),
  ];

  const mcq = newRound('mcq', 'Round 1 — Multiple Choice');
  mcq.questions = [
    q('What is the chemical symbol for gold?', 'B', { A: 'Gd', B: 'Au', C: 'Ag', D: 'Go' }),
    q('Which planet is known as the Red Planet?', 'C', { A: 'Venus', B: 'Jupiter', C: 'Mars', D: 'Mercury' }),
    q('What is the value of 7 × 8?', 'A', { A: '56', B: '54', C: '64', D: '48' }),
    q('Which organ pumps blood around the human body?', 'D', { A: 'Lungs', B: 'Liver', C: 'Kidney', D: 'Heart' }),
    q('What is the SI unit of force?', 'B', { A: 'Joule', B: 'Newton', C: 'Watt', D: 'Pascal' }),
  ];

  const buzzer = newRound('buzzer', 'Round 2 — Buzzer Round');
  buzzer.questions = [
    q('What gas do plants absorb from the atmosphere for photosynthesis?', 'Carbon dioxide (CO₂)'),
    q('What is the square root of 144?', '12'),
    q('Who proposed the three laws of motion?', 'Sir Isaac Newton'),
    q('What is the hardest natural substance on Earth?', 'Diamond'),
    q('How many sides does a hexagon have?', '6'),
  ];

  const rapid = newRound('rapid', 'Round 3 — Rapid Fire');
  rapid.questions = [
    q('2 + 2 × 2', '6'),
    q('Boiling point of water in °C', '100'),
    q('Largest ocean on Earth', 'Pacific Ocean'),
    q('Number of continents', '7'),
    q('H₂O is commonly called…', 'Water'),
    q('Speed of light is about 300,000 km per…', 'Second'),
    q('15% of 200', '30'),
    q('Capital of Nigeria', 'Abuja'),
    q('Freezing point of water in °F', '32'),
    q('The powerhouse of the cell', 'Mitochondrion'),
    q('3 cubed', '27'),
    q('Closest star to Earth', 'The Sun'),
  ];

  const theory = newRound('theory', 'Round 4 — Theory & Problem Solving');
  theory.questions = [
    q('A car travels 150 km in 2.5 hours. Calculate its average speed, showing your working.', '60 km/h  (150 ÷ 2.5)'),
    q('Explain why the sky appears blue during the day.', 'Rayleigh scattering — shorter blue wavelengths are scattered more by air molecules.'),
    q('Solve for x: 3x − 7 = 2x + 5.', 'x = 12'),
  ];

  return {
    title: 'Grand Quiz Showdown',
    subtitle: '2026 Inter-School Championship',
    organizer: 'D-Maths Ed-Tech Hub',
    sponsors: 'Your Sponsor, Partner Brand, Media Partner',
    theme: 'royal',
    teams,
    rounds: [mcq, buzzer, rapid, theory],
    settings: { ...DEFAULT_SETTINGS },
    music: {},
    slides: [],
    cues: [],
  };
}

export function freshLive(comp: Competition): Live {
  return {
    rev: 1,
    scene: 'welcome',
    roundIdx: 0,
    qIdx: 0,
    phase: 'idle',
    timer: null,
    scores: Object.fromEntries(comp.teams.map((t) => [t.id, 0])),
    buzzOrder: [],
    buzzedTeam: null,
    lockedOut: [],
    answers: {},
    correctTeams: [],
    directedTo: null,
    isBonus: false,
    marks: {},
    rapid: null,
    rapidCursor: {},
    ticker: '',
    breakLabel: "We'll be right back",
    breakEndsAt: null,
    muted: false,
    awards: [],
    buzzSeq: 0,
    bonusSeq: 0,
    bonusFrom: null,
    passes: 0,
    cam: { ...DEFAULT_CAM },
    openedAt: null,
    introTeam: null,
    countdownEndsAt: null,
    countdownLabel: 'The show starts in',
    music: true,
    stats: emptyStats(),
    buzzLog: [],
    photoFinishAt: null,
    cueIdx: -1,
  };
}
