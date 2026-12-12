// ─────────────────────────────────────────────────────────────────────────────
//  Showdown domain model.
//  `Competition` is the organiser's setup (saved locally, exported as JSON).
//  `Live` is the running show — owned by the host console and mirrored to every
//  display / buzzer pad. Everything is plain JSON so it can be broadcast as-is.
// ─────────────────────────────────────────────────────────────────────────────

export type Choice = 'A' | 'B' | 'C' | 'D';
export const CHOICES: Choice[] = ['A', 'B', 'C', 'D'];

export type RoundType = 'buzzer' | 'mcq' | 'rapid' | 'theory';

export type ThemeId = 'royal' | 'neon' | 'emerald' | 'crimson';

export interface Question {
  id: string;
  text: string;
  /** Optional illustration (compressed data URL). */
  image?: string;
  /** Multiple-choice options. Required for MCQ rounds, optional elsewhere. */
  options?: Partial<Record<Choice, string>>;
  /** For MCQ: the correct letter. Otherwise: the model answer shown on reveal. */
  answer: string;
  /** Overrides the round's points for this question. */
  points?: number;
  /** Overrides the round's timer (seconds) for this question. */
  time?: number;
}

export interface Round {
  id: string;
  type: RoundType;
  title: string;
  /** Points per correct answer (theory: maximum marks). */
  points: number;
  /** Points deducted for a wrong buzz (buzzer round). */
  penalty: number;
  /** Seconds: buzz/answer window (buzzer), answer time (mcq), turn length (rapid), thinking time (theory). */
  time: number;
  /** Theory: marks for a bonus (passed-over) answer. */
  bonus: number;
  /** Theory: 'directed' = one team per question with pass-over bonus; 'all' = every team is marked. */
  theoryMode: 'directed' | 'all';
  questions: Question[];
}

export interface Team {
  id: string;
  name: string;
  /** Three/four-letter broadcast code, e.g. "IJA". */
  short: string;
  color: string;
  logo?: string;
  members?: string;
  /** Keyboard key that buzzes this team in offline mode. */
  key: string;
}

export interface Competition {
  title: string;
  subtitle: string;
  organizer: string;
  /** Comma-separated sponsor names for the marquee. */
  sponsors: string;
  logo?: string;
  theme: ThemeId;
  teams: Team[];
  rounds: Round[];
}

export type Scene = 'welcome' | 'teams' | 'round' | 'question' | 'scores' | 'champion' | 'break' | 'hold';

/** Question lifecycle. Not every round type uses every phase. */
export type Phase =
  | 'idle' // question loaded, not shown yet
  | 'reading' // question on screen, nothing armed
  | 'open' // buzzers armed / answers being taken / rapid clock running
  | 'buzzed' // buzzer: a team holds the floor
  | 'locked' // mcq: answers closed, awaiting reveal
  | 'revealed'; // answer shown, points settled

export interface Timer {
  /** Total length of this timer in ms (for drawing the ring). */
  total: number;
  /** Absolute end time (host clock) while running. */
  endsAt: number | null;
  /** Remaining ms while paused. */
  paused: number | null;
}

export interface Award {
  id: string;
  teamId: string;
  delta: number;
  at: number;
}

export interface Live {
  rev: number;
  scene: Scene;
  roundIdx: number;
  qIdx: number;
  phase: Phase;
  timer: Timer | null;
  scores: Record<string, number>;

  // ── buzzer ──
  buzzOrder: string[]; // teams in the order they buzzed this question
  buzzedTeam: string | null; // team currently answering
  lockedOut: string[]; // teams that already answered wrongly

  // ── mcq ──
  answers: Record<string, { choice: Choice; at: number }>;
  correctTeams: string[]; // settled on reveal (mcq / theory-all)

  // ── theory ──
  directedTo: string | null;
  isBonus: boolean;
  marks: Record<string, number>; // marks given this question

  // ── rapid fire ──
  rapid: { teamId: string; correct: number; wrong: number; running: boolean } | null;
  rapidCursor: Record<string, number>; // round id → next question index

  // ── presentation ──
  ticker: string;
  breakLabel: string;
  breakEndsAt: number | null;
  muted: boolean;
  awards: Award[]; // recent score changes (for +points animations)
  /** Increments on each buzz so displays can replay the buzz flash. */
  buzzSeq: number;
}

/** What phones receive — never contains answers. */
export interface PadState {
  rev: number;
  title: string;
  teams: Pick<Team, 'id' | 'name' | 'short' | 'color'>[];
  roundType: RoundType | null;
  phase: Phase;
  scene: Scene;
  qNumber: number;
  options: Partial<Record<Choice, string>> | null;
  buzzedTeam: string | null;
  lockedOut: string[];
  answered: string[];
  directedTo: string | null;
  scores: Record<string, number>;
}
