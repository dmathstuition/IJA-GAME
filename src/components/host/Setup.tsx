'use client';

import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Download, FileUp, ImagePlus, Plus, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { newRound, newTeam, ROUND_LABEL, sampleCompetition, uid } from '@/lib/defaults';
import { compressImage, downloadJson, parseQuestionImport, slug } from '@/lib/storage';
import { THEMES } from '@/lib/theme';
import { CHOICES, type Competition, type Question, type Round, type RoundType, type Team, type ThemeId } from '@/lib/types';

type Props = { comp: Competition; updateComp: (fn: (c: Competition) => Competition) => void; flash: (m: string) => void };

const move = <T,>(arr: T[], i: number, d: number) => {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

function ImagePick({ value, onChange, size = 320, label }: { value?: string; onChange: (v: string | undefined) => void; size?: number; label: string }) {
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

export function Setup({ comp, updateComp, flash }: Props) {
  const set = (patch: Partial<Competition>) => updateComp((c) => ({ ...c, ...patch }));
  const setTeam = (id: string, patch: Partial<Team>) => updateComp((c) => ({ ...c, teams: c.teams.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  const setRound = (id: string, fn: (r: Round) => Round) => updateComp((c) => ({ ...c, rounds: c.rounds.map((r) => (r.id === id ? fn(r) : r)) }));
  const [open, setOpen] = useState<string | null>(comp.rounds[0]?.id ?? null);
  const backupRef = useRef<HTMLInputElement>(null);

  const importBackup = async (file: File) => {
    const res = parseQuestionImport(await file.text());
    if (res.competition) {
      if (!confirm('Replace the whole competition with this backup?')) return;
      updateComp(() => res.competition!);
      flash('Backup loaded');
    } else flash(res.error ?? 'That file is not a full competition backup — import questions inside a round instead.');
  };

  return (
    <div className="s-wrap">
      {/* ── competition ── */}
      <section className="h-card">
        <h3>Competition</h3>
        <div className="s-grid">
          <label>
            Title
            <input className="h-input" value={comp.title} onChange={(e) => set({ title: e.target.value })} />
          </label>
          <label>
            Subtitle
            <input className="h-input" value={comp.subtitle} onChange={(e) => set({ subtitle: e.target.value })} placeholder="e.g. 2026 Inter-School Championship" />
          </label>
          <label>
            Organiser
            <input className="h-input" value={comp.organizer} onChange={(e) => set({ organizer: e.target.value })} />
          </label>
          <label>
            Sponsors (comma separated)
            <input className="h-input" value={comp.sponsors} onChange={(e) => set({ sponsors: e.target.value })} />
          </label>
        </div>
        <div className="s-row">
          <div>
            <div className="s-lbl">Logo</div>
            <ImagePick value={comp.logo} onChange={(logo) => set({ logo })} size={400} label="Upload logo" />
          </div>
          <div>
            <div className="s-lbl">Stage theme</div>
            <div className="s-themes">
              {(Object.keys(THEMES) as ThemeId[]).map((id) => {
                const t = THEMES[id];
                return (
                  <button key={id} className={`s-theme${comp.theme === id ? ' on' : ''}`} onClick={() => set({ theme: id })} style={{ background: `radial-gradient(circle at 50% 20%, ${t.bg2}, ${t.bg1})` }}>
                    <i style={{ background: t.accent }} />
                    <i style={{ background: t.accent2 }} />
                    <span>{t.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ── teams ── */}
      <section className="h-card">
        <h3>
          Teams / schools <small className="h-muted">{comp.teams.length} of 12</small>
        </h3>
        <div className="s-teams">
          <div className="s-team head">
            <span>Colour</span>
            <span>Logo</span>
            <span>Code</span>
            <span>School / team name</span>
            <span>Members (optional)</span>
            <span title="Keyboard buzzer key">Key</span>
            <span />
          </div>
          {comp.teams.map((t, i) => (
            <div key={t.id} className="s-team">
              <input type="color" value={t.color} onChange={(e) => setTeam(t.id, { color: e.target.value })} />
              <ImagePick value={t.logo} onChange={(logo) => setTeam(t.id, { logo })} label="Upload school logo" />
              <input className="h-input" value={t.short} maxLength={5} onChange={(e) => setTeam(t.id, { short: e.target.value.toUpperCase() })} />
              <input className="h-input" value={t.name} onChange={(e) => setTeam(t.id, { name: e.target.value })} />
              <input className="h-input" value={t.members ?? ''} onChange={(e) => setTeam(t.id, { members: e.target.value })} placeholder="Names of contestants" />
              <input className="h-input" value={t.key} maxLength={1} onChange={(e) => setTeam(t.id, { key: e.target.value.toLowerCase() })} />
              <div className="h-row nogap">
                <button className="h-icon" onClick={() => updateComp((c) => ({ ...c, teams: move(c.teams, i, -1) }))} title="Move up">
                  <ArrowUp size={13} />
                </button>
                <button className="h-icon" onClick={() => updateComp((c) => ({ ...c, teams: move(c.teams, i, 1) }))} title="Move down">
                  <ArrowDown size={13} />
                </button>
                <button className="h-icon" onClick={() => confirm(`Remove ${t.name}?`) && updateComp((c) => ({ ...c, teams: c.teams.filter((x) => x.id !== t.id) }))} title="Remove team">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
        <button className="h-btn sm" disabled={comp.teams.length >= 12} onClick={() => updateComp((c) => ({ ...c, teams: [...c.teams, newTeam(c.teams.length)] }))}>
          <Plus size={14} /> Add team
        </button>
      </section>

      {/* ── rounds ── */}
      <section className="h-card">
        <h3>Rounds & questions</h3>
        {comp.rounds.map((r, i) => (
          <RoundEditor
            key={r.id}
            round={r}
            index={i}
            open={open === r.id}
            toggle={() => setOpen(open === r.id ? null : r.id)}
            update={(fn) => setRound(r.id, fn)}
            moveBy={(d) => updateComp((c) => ({ ...c, rounds: move(c.rounds, i, d) }))}
            remove={() => confirm(`Delete "${r.title}" and its ${r.questions.length} questions?`) && updateComp((c) => ({ ...c, rounds: c.rounds.filter((x) => x.id !== r.id) }))}
            flash={flash}
          />
        ))}
        <div className="h-row wrap">
          <span className="h-muted">Add a round:</span>
          {(Object.keys(ROUND_LABEL) as RoundType[]).map((type) => (
            <button
              key={type}
              className="h-btn ghost sm"
              onClick={() => {
                const r = newRound(type, `Round ${comp.rounds.length + 1} — ${ROUND_LABEL[type]}`);
                updateComp((c) => ({ ...c, rounds: [...c.rounds, r] }));
                setOpen(r.id);
              }}
            >
              <Plus size={14} /> {ROUND_LABEL[type]}
            </button>
          ))}
        </div>
      </section>

      {/* ── backup ── */}
      <section className="h-card">
        <h3>Backup</h3>
        <p className="h-muted">Everything is saved in this browser automatically. Export a backup file before the event, and to move the competition to another laptop.</p>
        <div className="h-row wrap">
          <button className="h-btn sm" onClick={() => downloadJson(`${slug(comp.title) || 'showdown'}-backup.json`, comp)}>
            <Download size={14} /> Export backup
          </button>
          <button className="h-btn ghost sm" onClick={() => backupRef.current?.click()}>
            <Upload size={14} /> Import backup
          </button>
          <button className="h-btn ghost sm" onClick={() => confirm('Load the demo competition? Your current setup will be replaced.') && updateComp(() => sampleCompetition())}>
            <RotateCcw size={14} /> Load demo
          </button>
          <button
            className="h-btn ghost sm warn"
            onClick={() =>
              confirm('Start a blank competition? Your current setup will be replaced.') &&
              updateComp(() => ({ title: 'My Quiz Competition', subtitle: '', organizer: '', sponsors: '', theme: 'royal', teams: [newTeam(0), newTeam(1), newTeam(2)], rounds: [] }))
            }
          >
            Start blank
          </button>
          <input
            ref={backupRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) importBackup(f);
            }}
          />
        </div>
      </section>
    </div>
  );
}

// ── one round ────────────────────────────────────────────────────────────────
function RoundEditor({
  round: r,
  index,
  open,
  toggle,
  update,
  moveBy,
  remove,
  flash,
}: {
  round: Round;
  index: number;
  open: boolean;
  toggle: () => void;
  update: (fn: (r: Round) => Round) => void;
  moveBy: (d: number) => void;
  remove: () => void;
  flash: (m: string) => void;
}) {
  const [importing, setImporting] = useState(false);
  const [paste, setPaste] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const setQ = (id: string, patch: Partial<Question>) => update((x) => ({ ...x, questions: x.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) }));
  const num = (v: string) => Math.max(0, Number(v) || 0);
  const isMcq = r.type === 'mcq';

  const doImport = (text: string) => {
    const res = parseQuestionImport(text);
    const qs = res.rounds?.flatMap((x) => x.questions) ?? [];
    if (!qs.length) return flash(res.error ?? 'No questions found in that text.');
    update((x) => ({ ...x, questions: [...x.questions, ...qs.map((q) => ({ ...q, id: uid() }))] }));
    flash(`Imported ${qs.length} question${qs.length === 1 ? '' : 's'}`);
    setPaste('');
    setImporting(false);
  };

  return (
    <div className={`s-round${open ? ' open' : ''}`}>
      <div className="s-round-head" onClick={toggle}>
        <span className="h-num">{index + 1}</span>
        <b className="h-grow">{r.title}</b>
        <span className="h-chip dim">{ROUND_LABEL[r.type]}</span>
        <span className="h-muted">{r.questions.length} questions</span>
        <div className="h-row nogap" onClick={(e) => e.stopPropagation()}>
          <button className="h-icon" onClick={() => moveBy(-1)} title="Move up">
            <ArrowUp size={13} />
          </button>
          <button className="h-icon" onClick={() => moveBy(1)} title="Move down">
            <ArrowDown size={13} />
          </button>
          <button className="h-icon" onClick={remove} title="Delete round">
            <Trash2 size={13} />
          </button>
        </div>
      </div>
      {open && (
        <div className="s-round-body">
          <div className="s-grid five">
            <label className="span2">
              Title
              <input className="h-input" value={r.title} onChange={(e) => update((x) => ({ ...x, title: e.target.value }))} />
            </label>
            <label>
              Type
              <select className="h-input" value={r.type} onChange={(e) => update((x) => ({ ...x, type: e.target.value as RoundType }))}>
                {(Object.keys(ROUND_LABEL) as RoundType[]).map((t) => (
                  <option key={t} value={t}>
                    {ROUND_LABEL[t]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {r.type === 'theory' ? 'Max marks' : 'Points'}
              <input className="h-input" type="number" value={r.points} onChange={(e) => update((x) => ({ ...x, points: num(e.target.value) }))} />
            </label>
            <label>
              {r.type === 'rapid' ? 'Turn length (s)' : r.type === 'buzzer' ? 'Buzz window (s)' : r.type === 'mcq' ? 'Answer time (s)' : 'Thinking time (s)'}
              <input className="h-input" type="number" value={r.time} onChange={(e) => update((x) => ({ ...x, time: num(e.target.value) }))} />
            </label>
            {r.type === 'buzzer' && (
              <label>
                Wrong-buzz penalty
                <input className="h-input" type="number" value={r.penalty} onChange={(e) => update((x) => ({ ...x, penalty: num(e.target.value) }))} />
              </label>
            )}
            {r.type === 'theory' && (
              <>
                <label>
                  Mode
                  <select className="h-input" value={r.theoryMode} onChange={(e) => update((x) => ({ ...x, theoryMode: e.target.value as Round['theoryMode'] }))}>
                    <option value="directed">Directed + bonus</option>
                    <option value="all">All teams answer</option>
                  </select>
                </label>
                {r.theoryMode === 'directed' && (
                  <label>
                    Bonus marks
                    <input className="h-input" type="number" value={r.bonus} onChange={(e) => update((x) => ({ ...x, bonus: num(e.target.value) }))} />
                  </label>
                )}
              </>
            )}
          </div>

          <div className="s-qs">
            {r.questions.map((q, qi) => (
              <div key={q.id} className="s-q">
                <span className="h-num">{qi + 1}</span>
                <div className="h-grow h-stack">
                  <textarea className="h-input" rows={2} value={q.text} placeholder="Question text" onChange={(e) => setQ(q.id, { text: e.target.value })} />
                  {(isMcq || q.options) && (
                    <div className="s-opts">
                      {CHOICES.map((c) => (
                        <label key={c} className={isMcq && q.answer === c ? 'right' : ''}>
                          <b
                            onClick={() => isMcq && setQ(q.id, { answer: c })}
                            title={isMcq ? 'Mark as correct' : undefined}
                          >
                            {c}
                          </b>
                          <input className="h-input" value={q.options?.[c] ?? ''} onChange={(e) => setQ(q.id, { options: { ...q.options, [c]: e.target.value } })} />
                        </label>
                      ))}
                    </div>
                  )}
                  <div className="h-row wrap">
                    {isMcq ? (
                      <span className="h-muted">Correct option: click its letter (now {q.answer || '—'})</span>
                    ) : (
                      <input className="h-input h-grow" value={q.answer} placeholder="Model answer (shown on reveal)" onChange={(e) => setQ(q.id, { answer: e.target.value })} />
                    )}
                    <label className="s-mini">
                      pts
                      <input className="h-input num" type="number" value={q.points ?? ''} placeholder={String(r.points)} onChange={(e) => setQ(q.id, { points: e.target.value === '' ? undefined : num(e.target.value) })} />
                    </label>
                    {r.type !== 'rapid' && (
                      <label className="s-mini">
                        sec
                        <input className="h-input num" type="number" value={q.time ?? ''} placeholder={String(r.time)} onChange={(e) => setQ(q.id, { time: e.target.value === '' ? undefined : num(e.target.value) })} />
                      </label>
                    )}
                    <ImagePick value={q.image} onChange={(image) => setQ(q.id, { image })} size={640} label="Add a picture" />
                  </div>
                </div>
                <div className="h-stack nogap">
                  <button className="h-icon" onClick={() => update((x) => ({ ...x, questions: move(x.questions, qi, -1) }))} title="Move up">
                    <ArrowUp size={13} />
                  </button>
                  <button className="h-icon" onClick={() => update((x) => ({ ...x, questions: move(x.questions, qi, 1) }))} title="Move down">
                    <ArrowDown size={13} />
                  </button>
                  <button className="h-icon" onClick={() => update((x) => ({ ...x, questions: x.questions.filter((y) => y.id !== q.id) }))} title="Delete question">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="h-row wrap">
            <button className="h-btn sm" onClick={() => update((x) => ({ ...x, questions: [...x.questions, { id: uid(), text: '', answer: isMcq ? 'A' : '', options: isMcq ? { A: '', B: '', C: '', D: '' } : undefined }] }))}>
              <Plus size={14} /> Add question
            </button>
            <button className="h-btn ghost sm" onClick={() => setImporting(!importing)}>
              <FileUp size={14} /> Bulk import
            </button>
            {r.questions.length > 0 && (
              <button className="h-btn ghost sm warn" onClick={() => confirm('Delete every question in this round?') && update((x) => ({ ...x, questions: [] }))}>
                Clear all
              </button>
            )}
          </div>
          {importing && (
            <div className="s-import">
              <p className="h-muted">
                Paste CSV rows — <code>question, answer, A, B, C, D</code> (options only for multiple choice) — or a JSON list of questions. You can also load a JSON file
                from the old IJA quiz.
              </p>
              <textarea className="h-input" rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'What is 2+2?, B, 3, 4, 5, 6\nCapital of Nigeria?, Abuja'} />
              <div className="h-row">
                <button className="h-btn sm" disabled={!paste.trim()} onClick={() => doImport(paste)}>
                  Import pasted text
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
        </div>
      )}
    </div>
  );
}
