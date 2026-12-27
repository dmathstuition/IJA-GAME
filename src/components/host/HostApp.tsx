'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BookMarked, Copy, Download, ExternalLink, MonitorPlay, Radio, RefreshCw, Settings2, Smartphone, Undo2, Volume2, VolumeX } from 'lucide-react';
import { buzz, currentRound, setMuted, submitAnswer, syncTeams, tick } from '@/lib/engine';
import { freshLive } from '@/lib/defaults';
import { blobToChunks, getMedia } from '@/lib/media';
import { loadBanks, loadCompetition, loadLive, loadRoom, newRoom, saveBanks, saveCompetition, saveLive, type Room } from '@/lib/storage';
import { HostLink, onlineAvailable, toPadState, useLinkProblem, type ClientMsg, type LinkStatus } from '@/lib/sync';
import type { Bank, Competition, Live } from '@/lib/types';
import { useInstallPrompt } from '../Pwa';
import { BankManager } from './Banks';
import { LiveConsole } from './LiveConsole';
import { Setup } from './Setup';
import './host.css';

export type Apply = (fn: (live: Live, now: number) => Live, opts?: { undoable?: boolean }) => void;

export default function HostApp() {
  const install = useInstallPrompt();
  const [comp, setComp] = useState<Competition | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [tab, setTab] = useState<'live' | 'setup' | 'banks'>('live');
  const [banks, setBanks] = useState<Bank[] | null>(null);
  const [status, setStatus] = useState<LinkStatus>('connecting');
  const linkProblem = useLinkProblem(status);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [undoCount, setUndoCount] = useState(0);

  const compRef = useRef<Competition | null>(null);
  const liveRef = useRef<Live | null>(null);
  const undoStack = useRef<Live[]>([]);
  const linkRef = useRef<HostLink | null>(null);

  // ── boot from this browser's storage ──
  useEffect(() => {
    const c = loadCompetition();
    const l = syncTeams(c, loadLive(c));
    compRef.current = c;
    liveRef.current = l;
    setComp(c);
    setLive(l);
    setRoom(loadRoom());
    setBanks(loadBanks());
  }, []);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2200);
  }, []);

  /** The single way the show state changes. */
  const apply: Apply = useCallback((fn, opts) => {
    const cur = liveRef.current;
    if (!cur) return;
    const next = fn(cur, Date.now());
    if (next === cur) return;
    if (opts?.undoable !== false) {
      undoStack.current = [...undoStack.current.slice(-59), cur];
      setUndoCount(undoStack.current.length);
    }
    liveRef.current = next;
    setLive(next);
  }, []);

  const undo = useCallback(() => {
    const prev = undoStack.current.pop();
    const cur = liveRef.current;
    if (!prev || !cur) return;
    setUndoCount(undoStack.current.length);
    // Keep revisions moving forward so displays accept the restored state.
    const restored = { ...prev, rev: cur.rev + 1, timer: prev.timer && prev.timer.endsAt !== null ? { ...prev.timer, endsAt: null, paused: Math.max(0, prev.timer.endsAt - Date.now()) } : prev.timer };
    liveRef.current = restored;
    setLive(restored);
    flash('Undone');
  }, [flash]);

  const updateComp = useCallback((fn: (c: Competition) => Competition) => {
    const cur = compRef.current;
    if (!cur) return;
    const next = fn(cur);
    compRef.current = next;
    setComp(next);
    const l = liveRef.current;
    if (l) {
      const synced = syncTeams(next, l);
      if (synced !== l) (liveRef.current = synced), setLive(synced);
    }
  }, []);

  const updateBanks = useCallback((fn: (b: Bank[]) => Bank[]) => setBanks((b) => fn(b ?? [])), []);

  useEffect(() => {
    if (!banks) return;
    const t = setTimeout(() => {
      const err = saveBanks(banks);
      if (err) setSaveError(err);
    }, 400);
    return () => clearTimeout(t);
  }, [banks]);

  const resetShow = useCallback(() => {
    const c = compRef.current;
    const cur = liveRef.current;
    if (!c || !cur) return;
    undoStack.current = [...undoStack.current.slice(-59), cur];
    setUndoCount(undoStack.current.length);
    const fresh = { ...freshLive(c), rev: cur.rev + 1, muted: cur.muted, cam: cur.cam };
    liveRef.current = fresh;
    setLive(fresh);
  }, []);

  // ── incoming buzzes / answers / keys ──
  const handleTeamKey = useCallback(
    (key: string) => {
      const c = compRef.current;
      const l = liveRef.current;
      if (!c || !l) return false;
      const team = c.teams.find((t) => t.key && t.key.toLowerCase() === key);
      if (!team) return false;
      if (currentRound(c, l)?.type !== 'buzzer' || (l.phase !== 'open' && l.phase !== 'buzzed')) return false;
      // While someone answers, a late press only goes into the photo finish.
      apply((x, now) => buzz(c, x, team.id, now), { undoable: l.phase === 'open' });
      return true;
    },
    [apply],
  );

  // ── media for remote displays: one file at a time, chunks paced for the realtime link ──
  const mediaQueue = useRef<string[]>([]);
  const mediaBusy = useRef(false);
  const serveMedia = useCallback(async (id: string) => {
    if (!/^[a-z0-9]{1,40}$/i.test(id) || mediaQueue.current.includes(id)) return;
    mediaQueue.current.push(id);
    if (mediaBusy.current) return;
    mediaBusy.current = true;
    while (mediaQueue.current.length) {
      const next = mediaQueue.current[0];
      const blob = await getMedia(`media:${next}`);
      if (blob) {
        const parts = await blobToChunks(blob);
        for (let i = 0; i < parts.length; i++) {
          linkRef.current?.sendMedia({ t: 'media', id: next, mime: blob.type, i, n: parts.length, data: parts[i], now: Date.now() });
          await new Promise((r) => setTimeout(r, 120));
        }
      }
      mediaQueue.current.shift();
    }
    mediaBusy.current = false;
  }, []);

  const onClient = useCallback(
    (m: ClientMsg) => {
      const c = compRef.current;
      const l = liveRef.current;
      if (!c || !l) return;
      if (m.t === 'key') return void handleTeamKey(m.key);
      if (m.t === 'hello') return;
      if (m.t === 'media?') return void serveMedia(m.id);
      if (!c.teams.some((t) => t.id === m.teamId)) return;
      const type = currentRound(c, l)?.type;
      if (m.t === 'buzz' && type === 'buzzer') apply((x, now) => buzz(c, x, m.teamId, now));
      if (m.t === 'answer' && type === 'mcq') apply((x, now) => submitAnswer(x, m.teamId, m.choice, now));
    },
    [apply, handleTeamKey, serveMedia],
  );
  const onClientRef = useRef(onClient);
  onClientRef.current = onClient;

  // ── transport ──
  useEffect(() => {
    if (!room) return;
    const link = new HostLink(room, (m) => onClientRef.current(m), setStatus);
    linkRef.current = link;
    if (compRef.current) link.publishConfig(compRef.current);
    if (liveRef.current) link.publishLive(liveRef.current);
    if (compRef.current && liveRef.current) link.publishPad(toPadState(compRef.current, liveRef.current));
    return () => {
      link.close();
      linkRef.current = null;
    };
  }, [room]);

  useEffect(() => {
    if (!comp) return;
    // Debounced: setup edits fire on every keystroke and configs can carry images.
    const t = setTimeout(() => {
      setSaveError(saveCompetition(comp));
      linkRef.current?.publishConfig(comp);
      if (liveRef.current) linkRef.current?.publishPad(toPadState(comp, liveRef.current));
    }, 350);
    return () => clearTimeout(t);
  }, [comp]);

  useEffect(() => {
    if (!live) return;
    const err = saveLive(live);
    if (err) setSaveError(err);
    linkRef.current?.publishLive(live);
    if (compRef.current) linkRef.current?.publishPad(toPadState(compRef.current, live));
  }, [live]);

  // ── the clock: expire timers ──
  useEffect(() => {
    const id = setInterval(() => {
      const c = compRef.current;
      if (c) apply((l, now) => tick(c, l, now), { undoable: false });
    }, 150);
    return () => clearInterval(id);
  }, [apply]);

  if (!comp || !live || !room || !banks) return <div className="h-boot">Loading Showdown…</div>;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const online = onlineAvailable();
  const remoteDisplay = `${origin}/display?room=${room.code}&key=${room.key}`;
  const buzzerLink = `${origin}/buzz?room=${room.code}`;
  const copy = (text: string, what: string) => {
    navigator.clipboard?.writeText(text).then(
      () => flash(`${what} copied`),
      () => window.prompt(`Copy the ${what.toLowerCase()}:`, text),
    );
  };

  return (
    <div className="h-app">
      <header className="h-top">
        <Link href="/" className="h-brand">
          <Radio size={20} /> SHOWDOWN
        </Link>
        <div className="h-tabs">
          <button className={tab === 'live' ? 'on' : ''} onClick={() => setTab('live')}>
            <MonitorPlay size={16} /> Live control
          </button>
          <button className={tab === 'setup' ? 'on' : ''} onClick={() => setTab('setup')}>
            <Settings2 size={16} /> Setup
          </button>
          <button className={tab === 'banks' ? 'on' : ''} onClick={() => setTab('banks')}>
            <BookMarked size={16} /> Question bank
          </button>
        </div>
        <div className="h-room" title="Room code — phones join with this">
          <span>Room</span>
          <b>{room.code}</b>
          <i className={`h-dot ${status}`} title={status === 'offline-only' ? 'Local only (no internet link configured)' : status} />
        </div>
        <div className="h-top-actions">
          {install && (
            <button className="h-btn ghost" onClick={install} title="Install Showdown as an app — it then opens even with no internet at the venue">
              <Download size={16} /> Install app
            </button>
          )}
          <button className="h-btn" onClick={() => window.open(`/display?room=${room.code}`, 'showdown-display', 'popup,width=1280,height=720')} title="Open the audience display in a new window (drag it to the projector)">
            <ExternalLink size={16} /> Open display
          </button>
          <button className="h-btn" disabled={!online} onClick={() => copy(buzzerLink, 'Buzzer link')} title={online ? 'Link for team phones' : 'Online buzzers need Supabase keys in the environment'}>
            <Smartphone size={16} /> Buzzer link
          </button>
          <button className="h-btn" disabled={!online} onClick={() => copy(remoteDisplay, 'Remote display link')} title={online ? 'Display link for another computer/TV — keep it private' : 'Needs Supabase keys in the environment'}>
            <Copy size={16} /> Remote display
          </button>
          <button
            className="h-btn ghost"
            onClick={() => {
              if (confirm('Make a new room code? Phones and remote displays will need the new links.')) setRoom(newRoom());
            }}
            title="New room code"
          >
            <RefreshCw size={16} />
          </button>
          <button className={`h-btn ghost${live.muted ? ' warn' : ''}`} onClick={() => apply((l) => setMuted(l, !l.muted), { undoable: false })} title={live.muted ? 'Sound is muted on the display' : 'Mute display sound'}>
            {live.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button className="h-btn ghost" disabled={!undoCount} onClick={undo} title="Undo (Ctrl+Z)">
            <Undo2 size={16} />
          </button>
        </div>
      </header>

      {saveError && <div className="h-banner bad">{saveError}</div>}
      {status === 'error' && (
        <div className="h-banner bad">
          {linkProblem === 'server-down' ? (
            <>
              Phones and remote displays can&apos;t connect: the online server (your Supabase project) isn&apos;t responding. Free Supabase projects pause after about a week
              without use. Open <b>supabase.com/dashboard</b>, choose the project and click <b>Restore project</b>, then wait a couple of minutes. Keyboard buzzers
              and the display on this laptop keep working meanwhile.
            </>
          ) : linkProblem === 'refused' ? (
            <>
              Phones can&apos;t join: the Supabase server answers but Realtime refused the room. In the Supabase dashboard, check that Realtime is enabled and that
              public channels are allowed (Realtime → Settings).
            </>
          ) : linkProblem === 'no-internet' ? (
            <>This laptop is offline, so phones can&apos;t connect. Keyboard buzzers and the display on this laptop still work.</>
          ) : (
            <>The online link is down — checking why…</>
          )}
        </div>
      )}

      {tab === 'live' && (
        <LiveConsole comp={comp} live={live} apply={apply} undo={undo} resetShow={resetShow} onTeamKey={handleTeamKey} streamLink={online ? `${remoteDisplay}&overlay=1` : null}
          copy={copy}
          screens={{
            presenter: `${origin}/presenter?room=${room.code}&key=${room.key}`,
            podium: (short) => `${origin}/podium?room=${room.code}&team=${encodeURIComponent(short)}`,
            online,
          }}
        />
      )}
      {tab === 'setup' && <Setup comp={comp} updateComp={updateComp} banks={banks} updateBanks={updateBanks} flash={flash} />}
      {tab === 'banks' && <BankManager banks={banks} updateBanks={updateBanks} flash={flash} />}

      {toast && <div className="h-toast">{toast}</div>}
    </div>
  );
}
