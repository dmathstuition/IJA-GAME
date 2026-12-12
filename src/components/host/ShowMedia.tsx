'use client';

import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Music, Pause, Play, Plus, Trash2, Upload, X } from 'lucide-react';
import { uid } from '@/lib/defaults';
import { compressImageBlob, deleteMedia, getMedia, isMediaRef, mediaRefs, putMedia, useMediaUrl } from '@/lib/media';
import type { Competition, Member, MusicSlot, ShowSettings, SponsorSlide, Team } from '@/lib/types';
import { move } from './QuestionList';

// ─────────────────────────────────────────────────────────────────────────────
//  Photos, music and sponsor slides. Files are kept in this browser's media
//  store (IndexedDB); the competition only holds "media:<id>" references.
// ─────────────────────────────────────────────────────────────────────────────

/** Image picker that stores the picture in the media store. */
export function MediaPick({ value, onChange, size = 360, label, wide }: { value?: string; onChange: (v: string | undefined) => void; size?: number; label: string; wide?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const url = useMediaUrl(value);
  const [busy, setBusy] = useState(false);
  return (
    <div className={`s-media${wide ? ' wide' : ''}`}>
      {value ? (
        <>
          {url ? <img src={url} alt="" /> : <span className="s-media-ph">…</span>}
          <button
            className="h-icon"
            onClick={() => {
              if (isMediaRef(value)) void deleteMedia(value);
              onChange(undefined);
            }}
            title="Remove picture"
          >
            <X size={13} />
          </button>
        </>
      ) : (
        <button className="s-media-add" disabled={busy} onClick={() => ref.current?.click()} title={label}>
          <ImagePlus size={wide ? 22 : 16} />
          {wide && <span>{busy ? 'Saving…' : label}</span>}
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
          setBusy(true);
          try {
            onChange(await putMedia(await compressImageBlob(f, size)));
          } catch (err) {
            alert((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

// ── contestants for one school ──────────────────────────────────────────────
export function TeamRoster({ team, setTeam }: { team: Team; setTeam: (patch: Partial<Team>) => void }) {
  const roster = team.roster ?? [];
  const setRoster = (r: Member[]) => setTeam({ roster: r });
  const setM = (id: string, patch: Partial<Member>) => setRoster(roster.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const seed = () =>
    (team.members ?? '')
      .split(/[,\n;]+/)
      .map((n) => n.trim())
      .filter(Boolean)
      .map((name) => ({ id: uid(), name }));
  return (
    <div className="s-roster" style={{ ['--tc' as string]: team.color }}>
      <div className="s-roster-side">
        <div className="s-lbl">Team photo (walk-on)</div>
        <MediaPick value={team.photo} onChange={(photo) => setTeam({ photo })} size={1000} label="Add team photo" wide />
        <label className="s-mini col">
          Tagline / motto
          <input className="h-input" value={team.tagline ?? ''} maxLength={80} onChange={(e) => setTeam({ tagline: e.target.value })} placeholder="e.g. Knowledge is power" />
        </label>
      </div>
      <div className="s-roster-list">
        <div className="s-lbl">Contestants (shown on the walk-on intro, up to 6)</div>
        {roster.map((m, i) => (
          <div key={m.id} className="s-member">
            <MediaPick value={m.photo} onChange={(photo) => setM(m.id, { photo })} size={360} label="Add photo" />
            <input className="h-input" value={m.name} onChange={(e) => setM(m.id, { name: e.target.value })} placeholder="Full name" />
            <input className="h-input" value={m.role ?? ''} onChange={(e) => setM(m.id, { role: e.target.value })} placeholder="Role, e.g. Captain · SS2" />
            <div className="h-row nogap">
              <button className="h-icon" onClick={() => setRoster(move(roster, i, -1))} title="Move up">
                <ArrowUp size={13} />
              </button>
              <button
                className="h-icon"
                onClick={() => {
                  if (isMediaRef(m.photo)) void deleteMedia(m.photo);
                  setRoster(roster.filter((x) => x.id !== m.id));
                }}
                title="Remove"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
        <div className="h-row wrap">
          <button className="h-btn ghost sm" disabled={roster.length >= 6} onClick={() => setRoster([...roster, { id: uid(), name: '' }])}>
            <Plus size={14} /> Add contestant
          </button>
          {!roster.length && team.members?.trim() && (
            <button className="h-btn ghost sm" onClick={() => setRoster(seed().slice(0, 6))}>
              Use the names typed above
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── music slots ─────────────────────────────────────────────────────────────
const SLOTS: { id: MusicSlot; label: string; hint: string }[] = [
  { id: 'intro', label: 'Opening', hint: 'Countdown & welcome screens' },
  { id: 'walkon', label: 'Walk-on', hint: 'School intros' },
  { id: 'break', label: 'Break', hint: 'Breaks, sponsor slides, hold' },
  { id: 'champion', label: 'Champion', hint: 'Winner & highlights' },
];

function MusicSlotRow({ slot, track, set }: { slot: (typeof SLOTS)[number]; track?: { ref: string; name: string }; set: (t: { ref: string; name: string } | undefined) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const url = useMediaUrl(track?.ref);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const toggle = () => {
    if (!url) return;
    if (!audio.current) {
      audio.current = new Audio();
      audio.current.onended = () => setPlaying(false);
    }
    const a = audio.current;
    if (playing) a.pause(), setPlaying(false);
    else {
      if (a.src !== url) a.src = url;
      a.play().then(() => setPlaying(true), () => setPlaying(false));
    }
  };
  return (
    <div className="s-music">
      <div className="s-music-k">
        <Music size={15} />
        <div>
          <b>{slot.label}</b>
          <small>{slot.hint}</small>
        </div>
      </div>
      {track ? (
        <div className="s-music-v">
          <button className="h-icon" onClick={toggle} disabled={!url} title={playing ? 'Stop preview' : 'Preview'}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <span className="s-music-name" title={track.name}>
            {track.name}
          </span>
          <button
            className="h-icon"
            onClick={() => {
              audio.current?.pause();
              setPlaying(false);
              void deleteMedia(track.ref);
              set(undefined);
            }}
            title="Remove track"
          >
            <Trash2 size={13} />
          </button>
        </div>
      ) : (
        <button className="h-btn ghost sm" disabled={busy} onClick={() => ref.current?.click()}>
          <Upload size={14} /> {busy ? 'Saving…' : 'Upload'}
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="audio/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          if (f.size > 15 * 1024 * 1024) return alert('Please use a track under 15 MB (an MP3 of a few minutes is plenty — it loops).');
          setBusy(true);
          try {
            set({ ref: await putMedia(f), name: f.name.replace(/\.[a-z0-9]+$/i, '') });
          } catch (err) {
            alert((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function SlideRow({ slide, i, count, update, remove, shift }: { slide: SponsorSlide; i: number; count: number; update: (p: Partial<SponsorSlide>) => void; remove: () => void; shift: (d: number) => void }) {
  const url = useMediaUrl(slide.image);
  return (
    <div className="s-slide">
      <span className="h-num">{i + 1}</span>
      <div className="s-slide-img">{url ? <img src={url} alt="" /> : '…'}</div>
      <input className="h-input" value={slide.caption ?? ''} onChange={(e) => update({ caption: e.target.value })} placeholder="Caption (optional)" />
      <div className="h-row nogap">
        <button className="h-icon" disabled={i === 0} onClick={() => shift(-1)} title="Earlier">
          <ArrowUp size={13} />
        </button>
        <button className="h-icon" disabled={i === count - 1} onClick={() => shift(1)} title="Later">
          <ArrowDown size={13} />
        </button>
        <button className="h-icon" onClick={remove} title="Remove slide">
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

export function MusicSlides({ comp, updateComp, setS }: { comp: Competition; updateComp: (fn: (c: Competition) => Competition) => void; setS: (p: Partial<ShowSettings>) => void }) {
  const slidesRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const st = comp.settings;
  const setSlides = (fn: (s: SponsorSlide[]) => SponsorSlide[]) => updateComp((c) => ({ ...c, slides: fn(c.slides) }));
  return (
    <div className="s-ms">
      <div>
        <div className="s-lbl">Background music (loops on the display; the host can switch it off live)</div>
        {SLOTS.map((s) => (
          <MusicSlotRow key={s.id} slot={s} track={comp.music[s.id]} set={(t) => updateComp((c) => ({ ...c, music: { ...c.music, [s.id]: t } }))} />
        ))}
        <label className="s-mini">
          Music volume
          <input type="range" min={0} max={1} step={0.05} value={st.musicVolume} onChange={(e) => setS({ musicVolume: Number(e.target.value) })} />
          <small className="h-muted">{Math.round(st.musicVolume * 100)}%</small>
        </label>
      </div>
      <div>
        <div className="s-lbl">Sponsor slides / adverts (shown on the Sponsors screen) — {comp.slides.length} of 20</div>
        {comp.slides.map((s, i) => (
          <SlideRow
            key={s.id}
            slide={s}
            i={i}
            count={comp.slides.length}
            update={(p) => setSlides((all) => all.map((x) => (x.id === s.id ? { ...x, ...p } : x)))}
            remove={() => {
              void deleteMedia(s.image);
              setSlides((all) => all.filter((x) => x.id !== s.id));
            }}
            shift={(d) => setSlides((all) => move(all, i, d))}
          />
        ))}
        <div className="h-row wrap">
          <button className="h-btn ghost sm" disabled={busy || comp.slides.length >= 20} onClick={() => slidesRef.current?.click()}>
            <ImagePlus size={14} /> {busy ? 'Saving…' : 'Add slides'}
          </button>
          <label className="s-mini">
            Seconds per slide
            <input className="h-input num" type="number" min={3} max={60} value={st.slideSecs} onChange={(e) => setS({ slideSecs: Math.min(60, Math.max(3, Number(e.target.value) || 8)) })} />
          </label>
        </div>
        <input
          ref={slidesRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={async (e) => {
            const files = [...(e.target.files ?? [])].slice(0, 20 - comp.slides.length);
            e.target.value = '';
            if (!files.length) return;
            setBusy(true);
            try {
              const added: SponsorSlide[] = [];
              for (const f of files) added.push({ id: uid(), image: await putMedia(await compressImageBlob(f, 1600, 0.86)) });
              setSlides((all) => [...all, ...added]);
            } catch (err) {
              alert((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        />
      </div>
    </div>
  );
}

// ── backups carry their media ───────────────────────────────────────────────
const toDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });

/** The competition plus every photo, slide and track it uses, as data URLs. */
export async function backupWithMedia(comp: Competition): Promise<Competition & { _media?: Record<string, string> }> {
  const media: Record<string, string> = {};
  for (const ref of mediaRefs(comp)) {
    const b = await getMedia(ref);
    if (b) media[ref.slice(6)] = await toDataUrl(b);
  }
  return Object.keys(media).length ? { ...comp, _media: media } : comp;
}

/** Puts a backup's embedded files back into the media store. Returns how many were restored. */
export async function restoreMedia(raw: unknown): Promise<number> {
  const media = (raw as { _media?: Record<string, string> })?._media;
  if (!media || typeof media !== 'object') return 0;
  let n = 0;
  for (const [id, dataUrl] of Object.entries(media)) {
    if (!/^[a-z0-9]{1,40}$/i.test(id) || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) continue;
    const blob = await (await fetch(dataUrl)).blob();
    await putMedia(blob, id);
    n++;
  }
  return n;
}
