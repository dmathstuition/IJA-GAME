'use client';

import { ArrowDown, ArrowUp, RotateCcw, Trash2, Wand2 } from 'lucide-react';
import { autoCues, CUE_KINDS, cueLabel, cuesOf } from '@/lib/cues';
import { uid } from '@/lib/defaults';
import type { Competition, Cue, CueKind } from '@/lib/types';
import { move } from './QuestionList';

type Props = { comp: Competition; updateComp: (fn: (c: Competition) => Competition) => void };

/** Plan the show as a list of steps. Empty = automatic (built from the rounds). */
export function RunningOrderEditor({ comp, updateComp }: Props) {
  const custom = comp.cues.length > 0;
  const cues = cuesOf(comp);
  const setCues = (fn: (c: Cue[]) => Cue[]) => updateComp((c) => ({ ...c, cues: fn(c.cues.length ? c.cues : autoCues(c).map((x) => ({ ...x, id: uid() }))) }));
  const setCue = (id: string, patch: Partial<Cue>) => setCues((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  if (!custom) {
    return (
      <div className="h-stack">
        <p className="h-muted">
          Automatic: countdown, welcome, walk-ons, each round followed by the leaderboard, a half-time break, highlights and the champion. Customise it to add breaks, sponsor slides or camera shots
          where you want them.
        </p>
        <ol className="s-cues auto">
          {cues.map((c, i) => (
            <li key={c.id}>
              <span className="h-num">{i + 1}</span> {cueLabel(comp, c)}
            </li>
          ))}
        </ol>
        <div className="h-row">
          <button className="h-btn sm" onClick={() => setCues((c) => c)}>
            <Wand2 size={14} /> Customise the running order
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-stack">
      <ol className="s-cues">
        {cues.map((c, i) => (
          <li key={c.id} className="s-cue">
            <span className="h-num">{i + 1}</span>
            <select
              className="h-input"
              value={c.kind}
              onChange={(e) => setCue(c.id, { kind: e.target.value as CueKind, roundId: e.target.value === 'round' ? (c.roundId ?? comp.rounds[0]?.id) : c.roundId })}
            >
              {CUE_KINDS.map((k) => (
                <option key={k.kind} value={k.kind}>
                  {k.label}
                </option>
              ))}
            </select>
            {c.kind === 'round' && (
              <select className="h-input h-grow" value={c.roundId ?? ''} onChange={(e) => setCue(c.id, { roundId: e.target.value })}>
                {!comp.rounds.some((r) => r.id === c.roundId) && <option value="">— pick a round —</option>}
                {comp.rounds.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            )}
            {(c.kind === 'break' || c.kind === 'countdown') && (
              <>
                <input
                  className="h-input h-grow"
                  value={c.label ?? ''}
                  placeholder={c.kind === 'break' ? "We'll be right back" : 'The show starts in'}
                  onChange={(e) => setCue(c.id, { label: e.target.value })}
                />
                <label className="s-mini">
                  min
                  <input className="h-input num" type="number" min={0} value={c.minutes ?? 0} onChange={(e) => setCue(c.id, { minutes: Math.max(0, Number(e.target.value) || 0) })} />
                </label>
              </>
            )}
            {c.kind !== 'round' && c.kind !== 'break' && c.kind !== 'countdown' && (
              <input className="h-input h-grow" value={c.label ?? ''} placeholder="Note for the operator (optional)" onChange={(e) => setCue(c.id, { label: e.target.value })} />
            )}
            <button className="h-icon" onClick={() => setCues((cs) => move(cs, i, -1))} title="Move up">
              <ArrowUp size={13} />
            </button>
            <button className="h-icon" onClick={() => setCues((cs) => move(cs, i, 1))} title="Move down">
              <ArrowDown size={13} />
            </button>
            <button className="h-icon warn" onClick={() => setCues((cs) => cs.filter((x) => x.id !== c.id))} title="Remove">
              <Trash2 size={13} />
            </button>
          </li>
        ))}
      </ol>
      <div className="h-row wrap">
        <select
          className="h-input"
          value=""
          onChange={(e) => {
            const kind = e.target.value as CueKind;
            if (!kind) return;
            setCues((cs) => [...cs, { id: uid(), kind, roundId: kind === 'round' ? comp.rounds[0]?.id : undefined, minutes: kind === 'break' ? 10 : kind === 'countdown' ? 5 : undefined }]);
          }}
        >
          <option value="">+ Add a step…</option>
          {CUE_KINDS.map((k) => (
            <option key={k.kind} value={k.kind}>
              {k.label}
            </option>
          ))}
        </select>
        <button className="h-btn ghost sm" onClick={() => confirm('Go back to the automatic running order?') && updateComp((c) => ({ ...c, cues: [] }))}>
          <RotateCcw size={14} /> Back to automatic
        </button>
        <span className="h-muted">Tip: put a Sponsor slides step during breaks and a Camera step before each round.</span>
      </div>
    </div>
  );
}
