'use client';

import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, FileUp, ImagePlus, ListPlus, Plus, Trash2, Upload, X } from 'lucide-react';
import { uid } from '@/lib/defaults';
import { compressImage, parseQuestionImport } from '@/lib/storage';
import { CHOICES, type BankQuestion, type Question } from '@/lib/types';
import { hasMath, MathText } from '../MathText';

export const move = <T,>(arr: T[], i: number, d: number) => {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

export function ImagePick({ value, onChange, size = 320, label }: { value?: string; onChange: (v: string | undefined) => void; size?: number; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="s-img">
      {value ? (
        <>
          <img src={value} alt="" />
          <button className="h-icon" onClick={() => onChange(undefined)} title="Remove image">
            <X size={13} />
          </button>
        </>
      ) : (
        <button className="h-icon" onClick={() => ref.current?.click()} title={label}>
          <ImagePlus size={15} />
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            onChange(await compressImage(f, size));
          } catch (err) {
            alert((err as Error).message);
          }
        }}
      />
    </div>
  );
}

type Q = Question & Partial<Pick<BankQuestion, 'usedAt'>>;

// ── maths toolbar: inserts into whichever question field was focused last ──
const MATH_KEYS: { label: string; insert: string; caret?: number; title: string }[] = [
  { label: 'x²', insert: '^2', title: 'Squared (type ^ then the power)' },
  { label: 'xⁿ', insert: '^{}', caret: 2, title: 'Power, e.g. x^{n+1}' },
  { label: 'x₂', insert: '_2', title: 'Subscript, e.g. H_2O' },
  { label: '√', insert: 'sqrt()', caret: 5, title: 'Square root, e.g. sqrt(16)' },
  { label: '½', insert: 'frac{}{}', caret: 5, title: 'Fraction, e.g. frac{3}{4}' },
  { label: 'π', insert: 'π', title: 'Pi' },
  { label: '×', insert: '×', title: 'Times' },
  { label: '÷', insert: '÷', title: 'Divide' },
  { label: '±', insert: '±', title: 'Plus or minus' },
  { label: '≤', insert: '≤', title: 'Less than or equal' },
  { label: '≥', insert: '≥', title: 'Greater than or equal' },
  { label: '≠', insert: '≠', title: 'Not equal' },
  { label: '≈', insert: '≈', title: 'Approximately' },
  { label: '°', insert: '°', title: 'Degrees' },
  { label: 'θ', insert: 'θ', title: 'Theta' },
  { label: '∞', insert: '∞', title: 'Infinity' },
];

function insertAtCaret(el: HTMLInputElement | HTMLTextAreaElement, text: string, caret = text.length) {
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? start;
  const value = el.value.slice(0, start) + text + el.value.slice(end);
  // Use the native setter so React's onChange sees the edit.
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  const pos = start + caret;
  requestAnimationFrame(() => {
    el.focus();
    el.setSelectionRange(pos, pos);
  });
}

function MathBar({ target }: { target: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null> }) {
  return (
    <div className="s-mathbar" title="Click a field first, then a symbol">
      <span className="h-muted">Maths:</span>
      {MATH_KEYS.map((k) => (
        <button
          key={k.label}
          type="button"
          title={k.title}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const el = target.current;
            if (el && document.contains(el)) insertAtCaret(el, k.insert, k.caret);
          }}
        >
          {k.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Editable list of questions. `mcq` forces A–D options with a letter answer;
 * otherwise options are optional per question (handy in banks, so a question
 * can serve either a multiple-choice or an open round).
 */
export function QuestionList<T extends Q>({
  questions,
  onChange,
  mcq,
  pointsPh,
  timePh,
  showTime = true,
  flash,
}: {
  questions: T[];
  onChange: (fn: (qs: T[]) => T[]) => void;
  mcq?: boolean;
  pointsPh?: number;
  timePh?: number;
  showTime?: boolean;
  flash: (m: string) => void;
}) {
  const [importing, setImporting] = useState(false);
  const [paste, setPaste] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const lastField = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const setQ = (id: string, patch: Partial<Question>) => onChange((qs) => qs.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  const num = (v: string) => Math.max(0, Number(v) || 0);

  const doImport = (text: string) => {
    const res = parseQuestionImport(text);
    const qs = res.rounds?.flatMap((x) => x.questions) ?? res.competition?.rounds.flatMap((x) => x.questions) ?? [];
    if (!qs.length) return flash(res.error ?? 'No questions found in that text.');
    onChange((cur) => [...cur, ...(qs.map((q) => ({ ...q, id: uid() })) as T[])]);
    flash(`Imported ${qs.length} question${qs.length === 1 ? '' : 's'}`);
    setPaste('');
    setImporting(false);
  };

  return (
    <>
      {questions.length > 0 && <MathBar target={lastField} />}
      <div
        className="s-qs"
        onFocus={(e) => {
          const el = e.target as HTMLElement;
          if (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type === 'text')) lastField.current = el;
        }}
      >
        {questions.map((q, qi) => {
          const hasOpts = mcq || !!q.options;
          return (
            <div key={q.id} className="s-q">
              <span className="h-num">{qi + 1}</span>
              <div className="h-grow h-stack">
                <textarea className="h-input" rows={2} value={q.text} placeholder="Question text" onChange={(e) => setQ(q.id, { text: e.target.value })} />
                {hasMath(q.text) && (
                  <div className="s-mathprev">
                    <MathText text={q.text} />
                  </div>
                )}
                {hasOpts && (
                  <div className="s-opts">
                    {CHOICES.map((c) => (
                      <label key={c} className={q.answer === c ? 'right' : ''}>
                        <b onClick={() => setQ(q.id, { answer: c })} title="Mark as the correct option">
                          {c}
                        </b>
                        <input className="h-input" value={q.options?.[c] ?? ''} onChange={(e) => setQ(q.id, { options: { ...q.options, [c]: e.target.value } })} />
                      </label>
                    ))}
                  </div>
                )}
                <div className="h-row wrap">
                  {mcq ? (
                    <span className="h-muted">Correct option: click its letter (now {q.answer || '—'})</span>
                  ) : (
                    <input className="h-input h-grow" value={q.answer} placeholder={hasOpts ? 'Answer — click a letter, or type the answer' : 'Model answer (shown on reveal)'} onChange={(e) => setQ(q.id, { answer: e.target.value })} />
                  )}
                  {!mcq && (
                    <button
                      className="h-btn ghost sm"
                      onClick={() => setQ(q.id, { options: q.options ? undefined : { A: '', B: '', C: '', D: '' } })}
                      title={q.options ? 'Remove the A–D options' : 'Add A–D options so this question can be used in a multiple-choice round'}
                    >
                      {q.options ? 'Remove options' : '+ A–D options'}
                    </button>
                  )}
                  <label className="s-mini">
                    pts
                    <input className="h-input num" type="number" value={q.points ?? ''} placeholder={pointsPh !== undefined ? String(pointsPh) : '—'} onChange={(e) => setQ(q.id, { points: e.target.value === '' ? undefined : num(e.target.value) })} />
                  </label>
                  {showTime && (
                    <label className="s-mini">
                      sec
                      <input className="h-input num" type="number" value={q.time ?? ''} placeholder={timePh !== undefined ? String(timePh) : '—'} onChange={(e) => setQ(q.id, { time: e.target.value === '' ? undefined : num(e.target.value) })} />
                    </label>
                  )}
                  <ImagePick value={q.image} onChange={(image) => setQ(q.id, { image })} size={640} label="Add a picture" />
                  {q.usedAt && (
                    <span className="h-chip dim" title={new Date(q.usedAt).toLocaleString()}>
                      used
                    </span>
                  )}
                </div>
                <input
                  className="h-input s-notes"
                  value={q.notes ?? ''}
                  placeholder="Presenter notes — pronunciation, accepted alternatives, extra facts (only on the presenter tablet)"
                  onChange={(e) => setQ(q.id, { notes: e.target.value || undefined })}
                />
              </div>
              <div className="h-stack nogap">
                <button className="h-icon" onClick={() => onChange((qs) => move(qs, qi, -1))} title="Move up">
                  <ArrowUp size={13} />
                </button>
                <button className="h-icon" onClick={() => onChange((qs) => move(qs, qi, 1))} title="Move down">
                  <ArrowDown size={13} />
                </button>
                <button className="h-icon" onClick={() => onChange((qs) => qs.filter((y) => y.id !== q.id))} title="Delete question">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="h-row wrap">
        <button className="h-btn sm" onClick={() => onChange((qs) => [...qs, { id: uid(), text: '', answer: mcq ? 'A' : '', options: mcq ? { A: '', B: '', C: '', D: '' } : undefined } as T])}>
          <Plus size={14} /> Add question
        </button>
        <button className="h-btn ghost sm" onClick={() => setImporting(!importing)}>
          <FileUp size={14} /> Bulk import
        </button>
        {questions.length > 0 && (
          <button className="h-btn ghost sm warn" onClick={() => confirm('Delete every question here?') && onChange(() => [])}>
            Clear all
          </button>
        )}
      </div>
      {importing && (
        <div className="s-import">
          <p className="h-muted">
            Paste CSV rows — <code>question, answer, A, B, C, D</code> (options only for multiple choice) — or a JSON list of questions. You can also load a JSON file from the old IJA
            quiz.
          </p>
          <textarea className="h-input" rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'What is 2+2?, B, 3, 4, 5, 6\nCapital of Nigeria?, Abuja'} />
          <div className="h-row">
            <button className="h-btn sm" disabled={!paste.trim()} onClick={() => doImport(paste)}>
              <ListPlus size={14} /> Import pasted text
            </button>
            <button className="h-btn ghost sm" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Choose file (.csv / .json)
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.json,.txt,text/csv,application/json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) doImport(await f.text());
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}
