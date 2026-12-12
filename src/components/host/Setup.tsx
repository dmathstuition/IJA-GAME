"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookMarked,
  Download,
  Gift,
  Library,
  Music,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import {
  DEFAULT_SETTINGS,
  newRound,
  newTeam,
  ROUND_LABEL,
  sampleCompetition,
  uid,
} from "@/lib/defaults";
import { downloadJson, parseQuestionImport, slug } from "@/lib/storage";
import { THEMES } from "@/lib/theme";
import type {
  Bank,
  Competition,
  Round,
  RoundType,
  ShowSettings,
  Team,
  ThemeId,
} from "@/lib/types";
import {
  AddFromBank,
  addToBank,
  bankToRoundQuestion,
  newBank,
  SaveToBank,
  type UpdateBanks,
} from "./Banks";
import { ImagePick, move, QuestionList } from "./QuestionList";
import {
  backupWithMedia,
  MusicSlides,
  restoreMedia,
  TeamRoster,
} from "./ShowMedia";

type Props = {
  comp: Competition;
  updateComp: (fn: (c: Competition) => Competition) => void;
  banks: Bank[];
  updateBanks: UpdateBanks;
  flash: (m: string) => void;
};

const num = (v: string) => Math.max(0, Number(v) || 0);

export function Setup({ comp, updateComp, banks, updateBanks, flash }: Props) {
  const set = (patch: Partial<Competition>) =>
    updateComp((c) => ({ ...c, ...patch }));
  const setS = (patch: Partial<ShowSettings>) =>
    updateComp((c) => ({ ...c, settings: { ...c.settings, ...patch } }));
  const setTeam = (id: string, patch: Partial<Team>) =>
    updateComp((c) => ({
      ...c,
      teams: c.teams.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  const setRound = (id: string, fn: (r: Round) => Round) =>
    updateComp((c) => ({
      ...c,
      rounds: c.rounds.map((r) => (r.id === id ? fn(r) : r)),
    }));
  const [open, setOpen] = useState<string | null>(comp.rounds[0]?.id ?? null);
  const backupRef = useRef<HTMLInputElement>(null);
  const [rosterOpen, setRosterOpen] = useState<string | null>(null);
  const st = comp.settings;

  const importBackup = async (file: File) => {
    const text = await file.text();
    const res = parseQuestionImport(text);
    if (res.competition) {
      if (!confirm("Replace the whole competition with this backup?")) return;
      let files = 0;
      try {
        files = await restoreMedia(JSON.parse(text));
      } catch {}
      updateComp(() => res.competition!);
      flash(
        files
          ? `Backup loaded with ${files} photo/music file${files === 1 ? "" : "s"}`
          : "Backup loaded",
      );
    } else
      flash(
        res.error ??
          "That file is not a full competition backup — import questions inside a round instead.",
      );
  };

  return (
    <div className="s-wrap">
      {/* ── competition ── */}
      <section className="h-card">
        <h3>Competition</h3>
        <div className="s-grid">
          <label>
            Title
            <input
              className="h-input"
              value={comp.title}
              onChange={(e) => set({ title: e.target.value })}
            />
          </label>
          <label>
            Subtitle
            <input
              className="h-input"
              value={comp.subtitle}
              onChange={(e) => set({ subtitle: e.target.value })}
              placeholder="e.g. 2026 Inter-School Championship"
            />
          </label>
          <label>
            Organiser
            <input
              className="h-input"
              value={comp.organizer}
              onChange={(e) => set({ organizer: e.target.value })}
            />
          </label>
          <label>
            Sponsors (comma separated)
            <input
              className="h-input"
              value={comp.sponsors}
              onChange={(e) => set({ sponsors: e.target.value })}
            />
          </label>
        </div>
        <div className="s-row">
          <div>
            <div className="s-lbl">Logo</div>
            <ImagePick
              value={comp.logo}
              onChange={(logo) => set({ logo })}
              size={400}
              label="Upload logo"
            />
          </div>
          <div>
            <div className="s-lbl">Stage theme</div>
            <div className="s-themes">
              {(Object.keys(THEMES) as ThemeId[]).map((id) => {
                const t = THEMES[id];
                return (
                  <button
                    key={id}
                    className={`s-theme${comp.theme === id ? " on" : ""}`}
                    onClick={() => set({ theme: id })}
                    style={{
                      background: `radial-gradient(circle at 50% 20%, ${t.bg2}, ${t.bg1})`,
                    }}
                  >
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

      {/* ── show settings ── */}
      <section className="h-card">
        <h3>
          <Settings2 size={15} /> Show settings
        </h3>
        <div className="s-settings">
          <div className="s-set-group">
            <div className="s-lbl">Rules</div>
            <label className="s-mini">
              Answer time after a buzz (s)
              <input
                className="h-input num"
                type="number"
                min={3}
                value={st.answerSecs}
                onChange={(e) =>
                  setS({ answerSecs: Math.max(3, num(e.target.value)) })
                }
              />
            </label>
            <Toggle
              on={st.allowNegative}
              set={(allowNegative) => setS({ allowNegative })}
              label="Penalties can take scores below zero"
            />
          </div>
          <div className="s-set-group">
            <div className="s-lbl">Sound</div>
            <Toggle
              on={st.sound}
              set={(sound) => setS({ sound })}
              label="Sound effects"
            />
            <label className={`s-mini${st.sound ? "" : " off"}`}>
              Volume
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={st.volume}
                disabled={!st.sound}
                onChange={(e) => setS({ volume: Number(e.target.value) })}
              />
              <small className="h-muted">{Math.round(st.volume * 100)}%</small>
            </label>
            <Toggle
              on={st.ticks}
              set={(ticks) => setS({ ticks })}
              label="Countdown ticks (last 5 seconds)"
              disabled={!st.sound}
            />
          </div>
          <div className="s-set-group">
            <div className="s-lbl">Animation</div>
            <div className="s-seg">
              <button
                className={st.motion === "full" ? "on" : ""}
                onClick={() => setS({ motion: "full" })}
              >
                Full motion
              </button>
              <button
                className={st.motion === "lite" ? "on" : ""}
                onClick={() => setS({ motion: "lite" })}
                title="Calmer background, fewer particles — for older laptops / projectors"
              >
                Lite
              </button>
            </div>
            <Toggle
              on={st.buzzFlash}
              set={(buzzFlash) => setS({ buzzFlash })}
              label="Full-screen flash when a team buzzes"
            />
            <Toggle
              on={st.bonusFlash}
              set={(bonusFlash) => setS({ bonusFlash })}
              label="“BONUS → next team” pass animation"
            />
            <Toggle
              on={st.fireworks}
              set={(fireworks) => setS({ fireworks })}
              label="Fireworks & confetti for the champion"
            />
            <Toggle
              on={st.fullNames}
              set={(fullNames) => setS({ fullNames })}
              label="School names (not just codes) on the score strip"
            />
          </div>
        </div>
      </section>

      {/* ── teams ── */}
      <section className="h-card">
        <h3>
          Teams / schools{" "}
          <small className="h-muted">{comp.teams.length} of 12</small>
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
            <div key={t.id} className="s-team-wrap">
              <div className="s-team">
                <input
                  type="color"
                  value={t.color}
                  onChange={(e) => setTeam(t.id, { color: e.target.value })}
                />
                <ImagePick
                  value={t.logo}
                  onChange={(logo) => setTeam(t.id, { logo })}
                  label="Upload school logo"
                />
                <input
                  className="h-input"
                  value={t.short}
                  maxLength={5}
                  onChange={(e) =>
                    setTeam(t.id, { short: e.target.value.toUpperCase() })
                  }
                />
                <input
                  className="h-input"
                  value={t.name}
                  onChange={(e) => setTeam(t.id, { name: e.target.value })}
                />
                <input
                  className="h-input"
                  value={t.members ?? ""}
                  onChange={(e) => setTeam(t.id, { members: e.target.value })}
                  placeholder="Names of contestants"
                />
                <input
                  className="h-input"
                  value={t.key}
                  maxLength={1}
                  onChange={(e) =>
                    setTeam(t.id, { key: e.target.value.toLowerCase() })
                  }
                />
                <div className="h-row nogap">
                  <button
                    className={`h-icon${rosterOpen === t.id ? " on" : ""}`}
                    onClick={() =>
                      setRosterOpen(rosterOpen === t.id ? null : t.id)
                    }
                    title="Contestants, photos & tagline for the walk-on intro"
                  >
                    <UserRound size={13} />
                    {(t.roster?.length ?? 0) > 0 && (
                      <small>{t.roster!.length}</small>
                    )}
                  </button>
                  <button
                    className="h-icon"
                    onClick={() =>
                      updateComp((c) => ({ ...c, teams: move(c.teams, i, -1) }))
                    }
                    title="Move up"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    className="h-icon"
                    onClick={() =>
                      updateComp((c) => ({ ...c, teams: move(c.teams, i, 1) }))
                    }
                    title="Move down"
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    className="h-icon"
                    onClick={() =>
                      confirm(`Remove ${t.name}?`) &&
                      updateComp((c) => ({
                        ...c,
                        teams: c.teams.filter((x) => x.id !== t.id),
                      }))
                    }
                    title="Remove team"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              {rosterOpen === t.id && (
                <TeamRoster
                  team={t}
                  setTeam={(patch) => setTeam(t.id, patch)}
                />
              )}
            </div>
          ))}
        </div>
        <button
          className="h-btn sm"
          disabled={comp.teams.length >= 12}
          onClick={() =>
            updateComp((c) => ({
              ...c,
              teams: [...c.teams, newTeam(c.teams.length)],
            }))
          }
        >
          <Plus size={14} /> Add team
        </button>
      </section>

      {/* ── music & sponsor slides ── */}
      <section className="h-card">
        <h3>
          <Music size={15} /> Music & sponsor slides
        </h3>
        <MusicSlides comp={comp} updateComp={updateComp} setS={setS} />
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
            moveBy={(d) =>
              updateComp((c) => ({ ...c, rounds: move(c.rounds, i, d) }))
            }
            remove={() =>
              confirm(
                `Delete "${r.title}" and its ${r.questions.length} questions?`,
              ) &&
              updateComp((c) => ({
                ...c,
                rounds: c.rounds.filter((x) => x.id !== r.id),
              }))
            }
            banks={banks}
            updateBanks={updateBanks}
            teamCount={comp.teams.length}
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
                const r = newRound(
                  type,
                  `Round ${comp.rounds.length + 1} — ${ROUND_LABEL[type]}`,
                );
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
        <p className="h-muted">
          Everything is saved in this browser automatically. Export a backup
          file before the event, and to move the competition to another laptop.
          Question banks have their own export on the Question bank tab.
        </p>
        <div className="h-row wrap">
          <button
            className="h-btn sm"
            onClick={async () =>
              downloadJson(
                `${slug(comp.title) || "showdown"}-backup.json`,
                await backupWithMedia(comp),
              )
            }
            title="Includes photos, slides and music"
          >
            <Download size={14} /> Export backup
          </button>
          <button
            className="h-btn ghost sm"
            onClick={() => backupRef.current?.click()}
          >
            <Upload size={14} /> Import backup
          </button>
          <button
            className="h-btn ghost sm"
            onClick={() =>
              confirm(
                "Load the demo competition? Your current setup will be replaced.",
              ) && updateComp(() => sampleCompetition())
            }
          >
            <RotateCcw size={14} /> Load demo
          </button>
          <button
            className="h-btn ghost sm warn"
            onClick={() =>
              confirm(
                "Start a blank competition? Your current setup will be replaced (question banks are kept).",
              ) &&
              updateComp((c) => ({
                title: "My Quiz Competition",
                subtitle: "",
                organizer: "",
                sponsors: "",
                theme: "royal",
                teams: [newTeam(0), newTeam(1), newTeam(2)],
                rounds: [],
                settings: { ...DEFAULT_SETTINGS, ...c.settings },
                music: c.music,
                slides: c.slides,
              }))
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
              e.target.value = "";
              if (f) importBackup(f);
            }}
          />
        </div>
      </section>
    </div>
  );
}

function Toggle({
  on,
  set,
  label,
  disabled,
}: {
  on: boolean;
  set: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <label className={`s-toggle${disabled ? " off" : ""}`}>
      <input
        type="checkbox"
        checked={on}
        disabled={disabled}
        onChange={(e) => set(e.target.checked)}
      />
      <i aria-hidden />
      <span>{label}</span>
    </label>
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
  banks,
  updateBanks,
  teamCount,
  flash,
}: {
  round: Round;
  index: number;
  open: boolean;
  toggle: () => void;
  update: (fn: (r: Round) => Round) => void;
  moveBy: (d: number) => void;
  remove: () => void;
  banks: Bank[];
  updateBanks: UpdateBanks;
  teamCount: number;
  flash: (m: string) => void;
}) {
  const [dialog, setDialog] = useState<"add" | "save" | null>(null);
  const isMcq = r.type === "mcq";
  const bonusable =
    r.type === "buzzer" || (r.type === "theory" && r.theoryMode === "directed");
  const maxPasses = Math.max(1, teamCount - 1);

  return (
    <div className={`s-round${open ? " open" : ""}`}>
      <div className="s-round-head" onClick={toggle}>
        <span className="h-num">{index + 1}</span>
        <b className="h-grow">{r.title}</b>
        {bonusable && r.bonusOn && (
          <span
            className="h-chip"
            title="Wrong answers pass to the next team as a bonus"
          >
            <Gift size={11} /> bonus
          </span>
        )}
        <span className="h-chip dim">{ROUND_LABEL[r.type]}</span>
        <span className="h-muted">{r.questions.length} questions</span>
        <div className="h-row nogap" onClick={(e) => e.stopPropagation()}>
          <button className="h-icon" onClick={() => moveBy(-1)} title="Move up">
            <ArrowUp size={13} />
          </button>
          <button
            className="h-icon"
            onClick={() => moveBy(1)}
            title="Move down"
          >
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
              <input
                className="h-input"
                value={r.title}
                onChange={(e) =>
                  update((x) => ({ ...x, title: e.target.value }))
                }
              />
            </label>
            <label>
              Type
              <select
                className="h-input"
                value={r.type}
                onChange={(e) =>
                  update((x) => ({ ...x, type: e.target.value as RoundType }))
                }
              >
                {(Object.keys(ROUND_LABEL) as RoundType[]).map((t) => (
                  <option key={t} value={t}>
                    {ROUND_LABEL[t]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {r.type === "theory" ? "Max marks" : "Points"}
              <input
                className="h-input"
                type="number"
                value={r.points}
                onChange={(e) =>
                  update((x) => ({ ...x, points: num(e.target.value) }))
                }
              />
            </label>
            <label>
              {r.type === "rapid"
                ? "Turn length (s)"
                : r.type === "buzzer"
                  ? "Buzz window (s)"
                  : r.type === "mcq"
                    ? "Answer time (s)"
                    : "Thinking time (s)"}
              <input
                className="h-input"
                type="number"
                value={r.time}
                onChange={(e) =>
                  update((x) => ({ ...x, time: num(e.target.value) }))
                }
              />
            </label>
            {r.type === "buzzer" && (
              <label>
                Wrong-buzz penalty
                <input
                  className="h-input"
                  type="number"
                  value={r.penalty}
                  onChange={(e) =>
                    update((x) => ({ ...x, penalty: num(e.target.value) }))
                  }
                />
              </label>
            )}
            {r.type === "theory" && (
              <label>
                Mode
                <select
                  className="h-input"
                  value={r.theoryMode}
                  onChange={(e) =>
                    update((x) => ({
                      ...x,
                      theoryMode: e.target.value as Round["theoryMode"],
                    }))
                  }
                >
                  <option value="directed">One team per question</option>
                  <option value="all">All teams answer</option>
                </select>
              </label>
            )}
          </div>

          {bonusable && (
            <div className={`s-bonus${r.bonusOn ? " on" : ""}`}>
              <Toggle
                on={r.bonusOn}
                set={(bonusOn) => update((x) => ({ ...x, bonusOn }))}
                label={
                  r.type === "buzzer"
                    ? "Bonus pass-over — a wrong answer goes to the next team as a bonus (instead of re-opening the buzzers)"
                    : "Bonus pass-over — a wrong answer is passed to the next team as a bonus"
                }
              />
              {r.bonusOn && (
                <div className="h-row wrap">
                  <label className="s-mini">
                    Bonus marks
                    <input
                      className="h-input num"
                      type="number"
                      value={r.bonus}
                      onChange={(e) =>
                        update((x) => ({ ...x, bonus: num(e.target.value) }))
                      }
                    />
                  </label>
                  <label className="s-mini">
                    Bonus time (s)
                    <input
                      className="h-input num"
                      type="number"
                      value={r.bonusTime}
                      title="0 = no clock"
                      onChange={(e) =>
                        update((x) => ({
                          ...x,
                          bonusTime: num(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label className="s-mini">
                    Pass to
                    <select
                      className="h-input"
                      value={Math.min(r.bonusPasses, maxPasses)}
                      onChange={(e) =>
                        update((x) => ({
                          ...x,
                          bonusPasses: Number(e.target.value),
                        }))
                      }
                    >
                      {Array.from({ length: maxPasses }, (_, i) => i + 1).map(
                        (n) => (
                          <option key={n} value={n}>
                            {n === 1
                              ? "the next team only"
                              : n === maxPasses
                                ? `every other team (${n})`
                                : `up to ${n} teams`}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <span className="h-muted">
                    No penalty on a bonus attempt. Bonus goes round in team
                    order.
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="h-row wrap s-bankbar">
            <Library size={15} />
            <span className="h-muted h-grow">Question bank</span>
            <button className="h-btn ghost sm" onClick={() => setDialog("add")}>
              <Plus size={14} /> Add from bank…
            </button>
            <button
              className="h-btn ghost sm"
              disabled={!r.questions.length}
              onClick={() => setDialog("save")}
            >
              <BookMarked size={14} /> Save to bank…
            </button>
          </div>

          <QuestionList
            questions={r.questions}
            onChange={(fn) =>
              update((x) => ({ ...x, questions: fn(x.questions) }))
            }
            mcq={isMcq}
            pointsPh={r.points}
            timePh={r.time}
            showTime={r.type !== "rapid"}
            flash={flash}
          />

          {dialog === "add" && (
            <AddFromBank
              banks={banks}
              mcq={isMcq}
              roundTitle={r.title}
              close={() => setDialog(null)}
              onAdd={(bankId, picked) => {
                const ids = new Set(picked.map((q) => q.id));
                const now = Date.now();
                update((x) => ({
                  ...x,
                  questions: [
                    ...x.questions,
                    ...picked.map((q) => {
                      const c = bankToRoundQuestion(q);
                      return isMcq && !c.options
                        ? {
                            ...c,
                            options: { A: "", B: "", C: "", D: "" },
                            answer: "A",
                          }
                        : c;
                    }),
                  ],
                }));
                updateBanks((all) =>
                  all.map((b) =>
                    b.id === bankId
                      ? {
                          ...b,
                          questions: b.questions.map((q) =>
                            ids.has(q.id) ? { ...q, usedAt: now } : q,
                          ),
                        }
                      : b,
                  ),
                );
                flash(
                  `Added ${picked.length} question${picked.length === 1 ? "" : "s"} from the bank`,
                );
              }}
            />
          )}
          {dialog === "save" && (
            <SaveToBank
              banks={banks}
              count={r.questions.length}
              defaultName={
                r.title.replace(/^Round \d+\s*[—-]\s*/, "") || r.title
              }
              close={() => setDialog(null)}
              onSave={(target) => {
                const qs = r.questions.map((q) => ({ ...q, id: uid() }));
                if ("name" in target) {
                  const b = newBank(target.name, qs);
                  updateBanks((all) => [...all, b]);
                  flash(`Saved ${qs.length} questions to new bank “${b.name}”`);
                } else {
                  const b = banks.find((x) => x.id === target.bankId);
                  if (!b) return;
                  const res = addToBank(b, qs);
                  updateBanks((all) =>
                    all.map((x) => (x.id === b.id ? res.bank : x)),
                  );
                  const skipped = qs.length - res.added;
                  flash(
                    `Saved ${res.added} to “${b.name}”${skipped ? ` — ${skipped} already there` : ""}`,
                  );
                }
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
