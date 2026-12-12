// Local persistence + JSON backup/import. Everything lives in this browser —
// no accounts, no server — so a show survives refreshes and works offline.
import type { Bank, Choice, Competition, Live, Question, Round } from './types';
import { CHOICES } from './types';
import { freshLive, newRound, normalizeCompetition, sampleCompetition, uid } from './defaults';

const K = { comp: 'showdown.competition.v1', live: 'showdown.live.v1', room: 'showdown.room.v1', banks: 'showdown.banks.v1' };

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Returns an error message when the browser refuses to save (e.g. storage full). */
function write(key: string, value: unknown): string | null {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return null;
  } catch (e) {
    const full = e instanceof DOMException && /quota/i.test(e.name + e.message);
    return full ? 'Browser storage is full — remove some images or export a backup.' : 'Could not save to this browser.';
  }
}

export function loadCompetition(): Competition {
  const saved = read<Competition>(K.comp);
  return saved ? normalizeCompetition(saved) : sampleCompetition();
}

// ── question banks (kept separately so they survive across competitions) ──
export const loadBanks = (): Bank[] => read<Bank[]>(K.banks) ?? [];
export const saveBanks = (b: Bank[]) => write(K.banks, b);
export const saveCompetition = (c: Competition) => write(K.comp, c);

export function loadLive(comp: Competition): Live {
  const saved = read<Live>(K.live);
  return saved ? { ...freshLive(comp), ...saved } : freshLive(comp);
}
export const saveLive = (l: Live) => write(K.live, l);

export interface Room {
  code: string;
  key: string;
}
export function loadRoom(): Room {
  const saved = read<Room>(K.room);
  if (saved?.code && saved.key) return saved;
  const room = { code: roomCode(), key: uid() + uid() };
  write(K.room, room);
  return room;
}
export function newRoom(): Room {
  const room = { code: roomCode(), key: uid() + uid() };
  write(K.room, room);
  return room;
}
function roomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

// ── backup ───────────────────────────────────────────────────────────────────
export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'showdown';
}

// ── question import ──────────────────────────────────────────────────────────
type Loose = Record<string, unknown>;

function toQuestion(raw: Loose): Question | null {
  const text = String(raw.text ?? raw.question ?? raw.q ?? '').trim();
  if (!text) return null;
  let options: Question['options'];
  const opts = raw.options ?? raw.choices;
  if (Array.isArray(opts)) {
    options = {};
    opts.slice(0, 4).forEach((o, i) => (options![CHOICES[i]] = String(o)));
  } else if (opts && typeof opts === 'object') {
    options = {};
    for (const c of CHOICES) {
      const v = (opts as Loose)[c] ?? (opts as Loose)[c.toLowerCase()];
      if (v !== undefined && v !== '') options[c] = String(v);
    }
  }
  let answer = String(raw.answer ?? raw.correct ?? raw.ans ?? '').trim();
  if (options && /^[a-d]$/i.test(answer)) answer = answer.toUpperCase();
  const time = Number(raw.time ?? raw.timeLimit ?? raw.seconds);
  const points = Number(raw.points ?? raw.marks);
  return {
    id: uid(),
    text,
    options: options && Object.keys(options).length ? options : undefined,
    answer,
    ...(Number.isFinite(time) && time > 0 ? { time } : {}),
    ...(Number.isFinite(points) && points > 0 ? { points } : {}),
  };
}

/**
 * Accepts: a list of questions; `{ questions: [...] }`; the original IJA game
 * format `{ sections: [{ name, questions }] }`; or a full Showdown backup.
 * Returns rounds to append (MCQ when questions carry options, buzzer otherwise).
 */
export function parseQuestionImport(text: string): { rounds?: Round[]; competition?: Competition; error?: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return parseCsv(text);
  }
  if (data && typeof data === 'object' && !Array.isArray(data) && Array.isArray((data as Loose).teams) && Array.isArray((data as Loose).rounds)) {
    return { competition: normalizeCompetition(data as Competition) };
  }
  const sections: { name: string; questions: unknown[] }[] = [];
  if (Array.isArray(data)) sections.push({ name: 'Imported questions', questions: data });
  else if (data && typeof data === 'object') {
    const d = data as Loose;
    if (Array.isArray(d.sections)) {
      for (const s of d.sections as Loose[]) sections.push({ name: String(s.name ?? s.title ?? 'Section'), questions: (s.questions as unknown[]) ?? [] });
    } else if (Array.isArray(d.questions)) sections.push({ name: String(d.name ?? d.title ?? 'Imported questions'), questions: d.questions as unknown[] });
  }
  const rounds = sections
    .map((s) => {
      const qs = s.questions.map((r) => toQuestion(r as Loose)).filter(Boolean) as Question[];
      const isMcq = qs.length > 0 && qs.every((q) => q.options && /^[A-D]$/.test(q.answer));
      const round = newRound(isMcq ? 'mcq' : 'buzzer', s.name);
      round.questions = qs;
      return round;
    })
    .filter((r) => r.questions.length);
  return rounds.length ? { rounds } : { error: 'No questions found. Paste a JSON list of questions or CSV rows.' };
}

/** CSV: question, answer[, A, B, C, D] — one per line. */
function parseCsv(text: string): { rounds?: Round[]; error?: string } {
  const rows = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map(splitCsvLine);
  const body = rows[0] && /question/i.test(rows[0][0] ?? '') ? rows.slice(1) : rows;
  const qs: Question[] = [];
  for (const r of body) {
    if (!r[0]) continue;
    const options: Partial<Record<Choice, string>> = {};
    r.slice(2, 6).forEach((v, i) => v && (options[CHOICES[i]] = v));
    const hasOpts = Object.keys(options).length >= 2;
    qs.push({ id: uid(), text: r[0], answer: hasOpts ? (r[1] ?? '').toUpperCase() : r[1] ?? '', options: hasOpts ? options : undefined });
  }
  if (!qs.length) return { error: 'Could not read that file. Use JSON, or CSV rows of: question, answer, A, B, C, D' };
  const isMcq = qs.every((q) => q.options && /^[A-D]$/.test(q.answer));
  const round = newRound(isMcq ? 'mcq' : 'buzzer', 'Imported questions');
  round.questions = qs;
  return { rounds: [round] };
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') (cur += '"'), i++;
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') out.push(cur.trim()), (cur = '');
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

// ── images ───────────────────────────────────────────────────────────────────
/** Downscale an uploaded image to a compact data URL (keeps storage + sync light). */
export function compressImage(file: File, maxSize = 320, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      // PNG keeps logo transparency; photos go to JPEG for size.
      const png = file.type === 'image/png' || file.type === 'image/svg+xml';
      resolve(canvas.toDataURL(png ? 'image/png' : 'image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file is not a readable image.'));
    };
    img.src = url;
  });
}
