'use client';

import { useMemo, useRef, useState } from 'react';
import { BookMarked, Copy, Dices, Download, FolderPlus, Plus, RotateCcw, Search, Trash2, Upload, X } from 'lucide-react';
import { uid } from '@/lib/defaults';
import { downloadJson, parseQuestionImport } from '@/lib/storage';
import { CHOICES, type Bank, type BankQuestion, type Question } from '@/lib/types';
import { QuestionList } from './QuestionList';

export type UpdateBanks = (fn: (b: Bank[]) => Bank[]) => void;

const hasOptions = (q: Question) => !!q.options && CHOICES.filter((c) => q.options?.[c]).length >= 2;
const strip = ({ usedAt: _u, ...q }: BankQuestion): Question => ({ ...q, id: uid() });
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export function newBank(name: string, questions: BankQuestion[] = []): Bank {
  return { id: uid(), name: name.trim() || 'Untitled bank', questions, updatedAt: Date.now() };
}

/** Add questions to a bank, skipping ones whose text is already in it. Returns how many were added. */
export function addToBank(bank: Bank, qs: Question[]): { bank: Bank; added: number } {
  const seen = new Set(bank.questions.map((q) => norm(q.text)));
  const fresh = qs.filter((q) => q.text.trim() && !seen.has(norm(q.text))).map((q) => ({ ...q, id: uid() }));
  return { bank: { ...bank, questions: [...bank.questions, ...fresh], updatedAt: Date.now() }, added: fresh.length };
}

// ═════════════════════════════════════════════════════════════════════════════
//  Question bank tab
// ═════════════════════════════════════════════════════════════════════════════
export function BankManager({ banks, updateBanks, flash }: { banks: Bank[]; updateBanks: UpdateBanks; flash: (m: string) => void }) {
  const [sel, setSel] = useState<string | null>(banks[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const bank = banks.find((b) => b.id === sel) ?? banks[0];
  const setBank = (id: string, fn: (b: Bank) => Bank) => updateBanks((all) => all.map((b) => (b.id === id ? { ...fn(b), updatedAt: Date.now() } : b)));

  const create = () => {
    const name = prompt('Name of the new bank (e.g. Mathematics, Current Affairs, Junior Science):');
    if (name === null) return;
    const b = newBank(name);
    updateBanks((all) => [...all, b]);
    setSel(b.id);
  };

  const importFile = async (file: File) => {
    const text = await file.text();
    try {
      const data = JSON.parse(text);
      if (data && Array.isArray(data.banks)) {
        const incoming = (data.banks as Bank[]).filter((b) => b && Array.isArray(b.questions)).map((b) => ({ ...newBank(b.name, b.questions), id: uid() }));
        updateBanks((all) => [...all, ...incoming]);
        return flash(`Imported ${incoming.length} bank${incoming.length === 1 ? '' : 's'}`);
      }
    } catch {
      /* not a banks export — fall through to question import */
    }
    const res = parseQuestionImport(text);
    const sections = res.competition?.rounds ?? res.rounds ?? [];
    const made = sections.filter((r) => r.questions.length).map((r) => newBank(sections.length > 1 ? r.title : file.name.replace(/\.[^.]+$/, ''), r.questions));
    if (!made.length) return flash(res.error ?? 'No questions found in that file.');
    updateBanks((all) => [...all, ...made]);
    setSel(made[0].id);
    flash(`Created ${made.length} bank${made.length === 1 ? '' : 's'} from ${file.name}`);
  };

  const total = banks.reduce((n, b) => n + b.questions.length, 0);
  const shown = bank && query.trim() ? bank.questions.filter((q) => norm(q.text + ' ' + q.answer).includes(norm(query))) : null;

  return (
    <div className="k-wrap">
      <aside className="h-card k-side">
        <h3>
          <BookMarked size={15} /> Question banks <small className="h-muted">{total} questions</small>
        </h3>
        <p className="h-muted">Banks are saved in this browser and shared by every competition. Keep one per subject or section, then pull questions into rounds.</p>
        <div className="h-list">
          {banks.map((b) => (
            <button key={b.id} className={`h-round${bank?.id === b.id ? ' on' : ''}`} onClick={() => setSel(b.id)}>
              <span className="h-grow">
                <b>{b.name}</b>
                <small>
                  {b.questions.length} questions · {b.questions.filter((q) => !q.usedAt).length} unused
                </small>
              </span>
            </button>
          ))}
          {!banks.length && <p className="h-muted">No banks yet.</p>}
        </div>
        <div className="h-row wrap">
          <button className="h-btn sm" onClick={create}>
            <FolderPlus size={14} /> New bank
          </button>
          <button className="h-btn ghost sm" onClick={() => fileRef.current?.click()} title="Import a banks backup, a CSV/JSON question file, or a Showdown competition backup">
            <Upload size={14} /> Import
          </button>
          <button className="h-btn ghost sm" disabled={!banks.length} onClick={() => downloadJson('showdown-question-banks.json', { banks })}>
            <Download size={14} /> Export all
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv,.txt,application/json,text/csv"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) importFile(f);
            }}
          />
        </div>
      </aside>

      <section className="h-card k-main">
        {bank ? (
          <>
            <div className="h-row wrap">
              <input className="h-input k-name" value={bank.name} onChange={(e) => setBank(bank.id, (b) => ({ ...b, name: e.target.value }))} aria-label="Bank name" />
              <div className="k-search">
                <Search size={14} />
                <input className="h-input" placeholder="Search this bank" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <button className="h-btn ghost sm" onClick={() => setBank(bank.id, (b) => ({ ...b, questions: b.questions.map(({ usedAt: _u, ...q }) => q) }))} title="Mark every question as unused again">
                <RotateCcw size={14} /> Reset “used”
              </button>
              <button
                className="h-btn ghost sm"
                onClick={() => {
                  const copy = newBank(`${bank.name} (copy)`, bank.questions.map((q) => ({ ...q, id: uid() })));
                  updateBanks((all) => [...all, copy]);
                  setSel(copy.id);
                }}
              >
                <Copy size={14} /> Duplicate
              </button>
              <button className="h-btn ghost sm" onClick={() => downloadJson(`${bank.name.replace(/[^\w-]+/g, '-')}-bank.json`, { banks: [bank] })}>
                <Download size={14} /> Export
              </button>
              <button
                className="h-btn ghost sm warn"
                onClick={() => {
                  if (!confirm(`Delete the bank "${bank.name}" and its ${bank.questions.length} questions?`)) return;
                  updateBanks((all) => all.filter((b) => b.id !== bank.id));
                  setSel(null);
                }}
              >
                <Trash2 size={14} /> Delete
              </button>
            </div>
            {shown ? (
              <div className="k-results">
                <p className="h-muted">
                  {shown.length} match{shown.length === 1 ? '' : 'es'} — clear the search to edit.
                </p>
                {shown.map((q) => (
                  <div key={q.id} className="k-pick">
                    <span className="h-grow">{q.text}</span>
                    <small className="h-muted">{q.answer}</small>
                  </div>
                ))}
              </div>
            ) : (
              <QuestionList questions={bank.questions} onChange={(fn) => setBank(bank.id, (b) => ({ ...b, questions: fn(b.questions) }))} flash={flash} />
            )}
          </>
        ) : (
          <div className="h-empty">
            Create a bank for each subject or section — e.g. <b>Mathematics</b>, <b>Physics</b>, <b>Current Affairs</b> — and reuse the questions in any competition.
            <div style={{ marginTop: 14 }}>
              <button className="h-btn" onClick={create}>
                <Plus size={16} /> Create your first bank
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  Dialogs used from a round in Setup
// ═════════════════════════════════════════════════════════════════════════════
function Modal({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  return (
    <div className="h-modal" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="h-modal-box" role="dialog" aria-label={title}>
        <div className="h-row">
          <h3 className="h-grow">{title}</h3>
          <button className="h-icon" onClick={close} aria-label="Close">
            <X size={15} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function AddFromBank({
  banks,
  mcq,
  roundTitle,
  onAdd,
  close,
}: {
  banks: Bank[];
  mcq: boolean;
  roundTitle: string;
  onAdd: (bankId: string, picked: BankQuestion[]) => void;
  close: () => void;
}) {
  const [bankId, setBankId] = useState(banks[0]?.id ?? '');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [count, setCount] = useState(5);
  const [hideUsed, setHideUsed] = useState(true);
  const bank = banks.find((b) => b.id === bankId);
  const list = useMemo(() => (bank?.questions ?? []).filter((q) => !hideUsed || !q.usedAt), [bank, hideUsed]);
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const random = () => {
    const pool = list.filter((q) => !mcq || hasOptions(q));
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, count);
    setPicked(new Set(shuffled.map((q) => q.id)));
  };

  if (!banks.length) {
    return (
      <Modal title="Add questions from a bank" close={close}>
        <p className="h-muted">You have no question banks yet. Open the Question bank tab to create one, or save this round’s questions to a bank.</p>
      </Modal>
    );
  }

  return (
    <Modal title={`Add questions to “${roundTitle}”`} close={close}>
      <div className="h-row wrap">
        <select
          className="h-input k-select"
          value={bankId}
          onChange={(e) => {
            setBankId(e.target.value);
            setPicked(new Set());
          }}
        >
          {banks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} ({b.questions.length})
            </option>
          ))}
        </select>
        <label className="s-check">
          <input type="checkbox" checked={hideUsed} onChange={(e) => setHideUsed(e.target.checked)} /> Hide used
        </label>
      </div>
      <div className="h-row wrap">
        <button className="h-btn ghost sm" onClick={() => setPicked(new Set(list.map((q) => q.id)))}>
          Select all ({list.length})
        </button>
        <button className="h-btn ghost sm" onClick={() => setPicked(new Set())}>
          Clear
        </button>
        <span className="h-muted">or pick</span>
        <input className="h-input num" type="number" min={1} value={count} onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))} />
        <button className="h-btn ghost sm" onClick={random}>
          <Dices size={14} /> at random
        </button>
      </div>
      <div className="k-picklist">
        {list.map((q) => (
          <label key={q.id} className={`k-pick${picked.has(q.id) ? ' on' : ''}`}>
            <input type="checkbox" checked={picked.has(q.id)} onChange={() => toggle(q.id)} />
            <span className="h-grow">{q.text || <i className="h-muted">(empty)</i>}</span>
            {mcq && !hasOptions(q) && <span className="h-chip hot" title="This round is multiple choice but the question has no options">no options</span>}
            {hasOptions(q) && !mcq && <span className="h-chip dim">A–D</span>}
            {q.usedAt && <span className="h-chip dim">used</span>}
          </label>
        ))}
        {!list.length && <p className="h-muted">Nothing to show{hideUsed ? ' — every question here has been used. Untick “Hide used”.' : '.'}</p>}
      </div>
      <div className="h-row">
        <span className="h-muted h-grow">Picked questions are copied into the round and marked “used” in the bank.</span>
        <button
          className="h-btn"
          disabled={!picked.size}
          onClick={() => {
            onAdd(bankId, list.filter((q) => picked.has(q.id)));
            close();
          }}
        >
          <Plus size={16} /> Add {picked.size || ''} question{picked.size === 1 ? '' : 's'}
        </button>
      </div>
    </Modal>
  );
}

export function SaveToBank({
  banks,
  count,
  defaultName,
  onSave,
  close,
}: {
  banks: Bank[];
  count: number;
  defaultName: string;
  onSave: (target: { bankId: string } | { name: string }) => void;
  close: () => void;
}) {
  const [target, setTarget] = useState<string>(banks[0]?.id ?? '__new');
  const [name, setName] = useState(defaultName);
  return (
    <Modal title={`Save ${count} question${count === 1 ? '' : 's'} to a bank`} close={close}>
      <div className="h-stack">
        {banks.map((b) => (
          <label key={b.id} className="s-check">
            <input type="radio" name="bank" checked={target === b.id} onChange={() => setTarget(b.id)} /> {b.name} <small className="h-muted">({b.questions.length})</small>
          </label>
        ))}
        <label className="s-check">
          <input type="radio" name="bank" checked={target === '__new'} onChange={() => setTarget('__new')} /> New bank:
          <input className="h-input" value={name} onFocus={() => setTarget('__new')} onChange={(e) => setName(e.target.value)} />
        </label>
      </div>
      <div className="h-row">
        <span className="h-muted h-grow">Questions already in the bank (same text) are skipped.</span>
        <button
          className="h-btn"
          disabled={target === '__new' && !name.trim()}
          onClick={() => {
            onSave(target === '__new' ? { name } : { bankId: target });
            close();
          }}
        >
          <BookMarked size={16} /> Save
        </button>
      </div>
    </Modal>
  );
}

export { strip as bankToRoundQuestion };
