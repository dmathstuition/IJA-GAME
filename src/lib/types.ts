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
  /** Only on the presenter's tablet: pronunciation, extra facts, accepted alternatives. */
  notes?: string;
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
  /** Marks for a bonus (passed-over) answer. */
  bonus: number;
  /** Theory: 'directed' = one team per question (optional pass-over bonus); 'all' = every team is marked. */
  theoryMode: 'directed' | 'all';
  /**
   * Bonus pass-over. Buzzer: a wrong answer goes straight to the next team as a
   * bonus instead of re-opening the buzzers. Directed theory: a wrong answer is
   * passed on to the next team. Off = no bonus.
   */
  bonusOn: boolean;
  /** Seconds the bonus team gets (0 = no clock). */
  bonusTime: number;
  /** How many teams a question may be passed to (1 = next team only). */
  bonusPasses: number;
  questions: Question[];
}

export interface Team {
  id: string;
  name: string;
  /** Three/four-letter broadcast code, e.g. "IJA". */
  short: string;
  color: string;
  logo?: string;
  /** Contestant names as free text (older setups). `roster` takes over when filled in. */
  members?: string;
  /** Contestants, with optional photos, for the walk-on intro. */
  roster?: Member[];
  /** Team / school photo for the walk-on intro (media reference). */
  photo?: string;
  /** Short line for the walk-on intro, e.g. "Defending champions". */
  tagline?: string;
  /** Keyboard key that buzzes this team in offline mode. */
  key: string;
}

export interface Member {
  id: string;
  name: string;
  /** e.g. "Captain", "SS2". */
  role?: string;
  /** Media reference ("media:<id>") or data URL. */
  photo?: string;
}

/** Where each uploaded track plays. */
export type MusicSlot = 'intro' | 'walkon' | 'break' | 'champion';
export interface MusicTrack {
  /** Media reference ("media:<id>"). */
  ref: string;
  name: string;
}

export interface SponsorSlide {
  id: string;
  /** Media reference ("media:<id>"). */
  image: string;
  caption?: string;
}

/** Show-wide presentation & rules options. */
export interface ShowSettings {
  /** Seconds a team gets to answer after winning the buzz. */
  answerSecs: number;
  /** Let wrong-buzz penalties take a score below zero. */
  allowNegative: boolean;
  sound: boolean;
  /** 0–1 master volume. */
  volume: number;
  /** Countdown ticks in the last five seconds. */
  ticks: boolean;
  /** 'full' = every effect; 'lite' = calmer backdrop and faster transitions for slow laptops. */
  motion: 'full' | 'lite';
  /** Full-screen team-colour takeover when a team buzzes. */
  buzzFlash: boolean;
  /** Animated "BONUS → next team" pass graphic. */
  bonusFlash: boolean;
  /** Fireworks & confetti on the champion screen. */
  fireworks: boolean;
  /** Show school names (not just codes) on the scoreboard strip. */
  fullNames: boolean;
  /** 0–1 volume for uploaded music (separate from sound effects). */
  musicVolume: number;
  /** Seconds each sponsor slide stays up. */
  slideSecs: number;
  /** Branded logo sweep between screens. */
  stinger: boolean;
  /** Show the buzz "photo finish" (order and times) after a buzzer question is won. */
  photoFinish: boolean;
}

/** A saved set of questions (a subject / section) kept across competitions. */
export interface Bank {
  id: string;
  name: string;
  questions: BankQuestion[];
  updatedAt: number;
}
export interface BankQuestion extends Question {
  /** When it was last pulled into a competition. */
  usedAt?: number;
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
  settings: ShowSettings;
  /** Uploaded music, by where it plays. */
  music: Partial<Record<MusicSlot, MusicTrack>>;
  /** Sponsor adverts shown between rounds and during breaks. */
  slides: SponsorSlide[];
  /** The running order. Empty = build it automatically from the rounds. */
  cues: Cue[];
}

/** One step of the running order; GO runs the next one. */
export type CueKind = 'countdown' | 'welcome' | 'walkons' | 'teams' | 'round' | 'scores' | 'break' | 'sponsors' | 'camera' | 'highlights' | 'champion' | 'hold';
export interface Cue {
  id: string;
  kind: CueKind;
  /** For 'round'. */
  roundId?: string;
  /** Minutes for 'countdown' and 'break' (0 = no clock). */
  minutes?: number;
  /** Title for 'break' / 'countdown', or a note for the operator. */
  label?: string;
}

/** One school's buzz in the current race, in ms after the buzzers opened. */
export interface BuzzTime {
  teamId: string;
  ms: number;
}

export type Scene =
  | 'welcome'
  | 'teams'
  | 'round'
  | 'question'
  | 'scores'
  | 'champion'
  | 'break'
  | 'hold'
  | 'camera'
  | 'countdown'
  | 'intro'
  | 'sponsors'
  | 'highlights';

/** Running numbers for the end-of-show highlights. Keys are team ids. */
export interface ShowStats {
  /** roundIdx → team → points scored in that round. */
  roundPts: Record<string, Record<string, number>>;
  /** Answers judged right / attempted. */
  right: Record<string, number>;
  tries: Record<string, number>;
  /** Buzzes won (first to buzz). */
  buzzWins: Record<string, number>;
  /** Fastest buzz after the buzzers opened. */
  fastest: { teamId: string; ms: number; roundIdx: number; qIdx: number } | null;
  bonusWins: Record<string, number>;
  /** Most correct answers in one rapid-fire turn. */
  rapidBest: { teamId: string; n: number } | null;
}

/** Live camera on the audience display (for showing contestants / live streams). */
export interface CamState {
  /** off; corner = picture-in-picture over the graphics; full = camera fills the screen with the question as a lower panel. */
  layout: 'off' | 'corner' | 'full';
  corner: 'tl' | 'tr' | 'bl' | 'br';
  size: 's' | 'm' | 'l';
  /** Caption on the camera, e.g. "Live from the hall". */
  caption: string;
}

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
  /** Increments each time a question is passed on as a bonus. */
  bonusSeq: number;
  /** Team the bonus was passed from (for the pass animation). */
  bonusFrom: string | null;
  /** Bonus passes used on the current question. */
  passes: number;
  cam: CamState;
  /** When the buzzers last opened (for reaction times). */
  openedAt: number | null;
  /** School being introduced on the 'intro' scene. */
  introTeam: string | null;
  /** Pre-show countdown target and title. */
  countdownEndsAt: number | null;
  countdownLabel: string;
  /** Uploaded music on/off (the display picks the track from the scene). */
  music: boolean;
  stats: ShowStats;
  /** Every buzz in the current race (winner and the ones just behind), for the photo finish. */
  buzzLog: BuzzTime[];
  /** When the photo finish was put on screen (host clock); null = hidden. */
  photoFinishAt: number | null;
  /** Position in the running order (-1 = not started). */
  cueIdx: number;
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
  isBonus: boolean;
  scores: Record<string, number>;
  /** Teams judged right, once the answer is revealed. */
  correctTeams: string[];
  buzzLog: BuzzTime[];
  /** The answer clock (no content, just time). */
  timer: Timer | null;
  /** Team whose rapid-fire turn is running. */
  rapidTeam: string | null;
  /** Points each team got on the last judged answer, for the podium "+20". */
  lastAward: { teamId: string; delta: number; id: string } | null;
}
