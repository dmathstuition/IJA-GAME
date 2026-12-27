// ─────────────────────────────────────────────────────────────────────────────
//  Transport. Two links run side by side:
//   • LOCAL  — BroadcastChannel between windows of the same browser. Zero
//              latency, needs no internet: host + projector on one laptop.
//   • ONLINE — Supabase Realtime broadcast (no database tables). Lets phones
//              (team buzzers) and screens on other devices join.
//  Displays get the full show on a SECRET topic (room + key). Phones only get
//  a sanitised PadState on the public room topic — never the answers.
// ─────────────────────────────────────────────────────────────────────────────
'use client';

import { useEffect, useState } from 'react';
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { Choice, Competition, Live, PadState } from './types';
import { currentQuestion, currentRound } from './engine';

export type MediaMsg = { t: 'media'; id: string; mime: string; i: number; n: number; data: string; now: number };
export type HostMsg = { t: 'config'; cfg: Competition; now: number } | { t: 'live'; live: Live; now: number } | MediaMsg;
export type PadMsg = { t: 'pad'; pad: PadState; now: number };
export type ClientMsg =
  | { t: 'hello'; who: 'display' | 'pad' }
  | { t: 'buzz'; teamId: string }
  | { t: 'answer'; teamId: string; choice: Choice }
  | { t: 'key'; key: string }
  | { t: 'media?'; id: string };
type AnyMsg = HostMsg | PadMsg | ClientMsg;

export type LinkStatus = 'offline-only' | 'connecting' | 'online' | 'error';

let client: SupabaseClient | null | undefined;
function supabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  client = url && anon ? createClient(url, anon, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 30 } } }) : null;
  return client;
}
export const onlineAvailable = () => !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/**
 * Why the online link is failing:
 *  • 'no-internet' — this device can't reach the web at all;
 *  • 'server-down' — the internet works but the Supabase project doesn't answer
 *    (a free project is paused after about a week without use, or it was deleted);
 *  • 'refused'     — the server answers but Realtime won't let us join.
 */
export type LinkProblem = 'no-internet' | 'server-down' | 'refused';
export async function diagnoseLink(): Promise<LinkProblem> {
  const ping = async (url: string, headers?: Record<string, string>) => {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 8000);
      await fetch(url, { cache: 'no-store', headers, signal: ctl.signal });
      clearTimeout(t);
      return true; // any HTTP answer (even 401) means the host is reachable
    } catch {
      return false;
    }
  };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'no-internet';
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (base && anon && (await ping(`${base}/auth/v1/health`, { apikey: anon }))) return 'refused';
  return (await ping(`/manifest.webmanifest?ping=${Date.now()}`)) ? 'server-down' : 'no-internet';
}

/** Diagnoses the online link while it is failing (re-checked every 20 s). */
export function useLinkProblem(status: LinkStatus): LinkProblem | null {
  const [problem, setProblem] = useState<LinkProblem | null>(null);
  useEffect(() => {
    if (status !== 'error') return setProblem(null);
    let alive = true;
    const run = () => diagnoseLink().then((p) => alive && setProblem(p));
    run();
    const id = setInterval(run, 20_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [status]);
  return problem;
}

/** A Supabase broadcast topic that queues sends until it is subscribed. */
class Topic {
  private ch: RealtimeChannel;
  private ready = false;
  private pending = new Map<string, AnyMsg>();
  constructor(sb: SupabaseClient, name: string, onMsg: (m: AnyMsg) => void, onStatus: (ok: boolean | null) => void, onReady: () => void) {
    this.ch = sb.channel(name, { config: { broadcast: { self: false, ack: false } } });
    this.ch.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload as AnyMsg));
    this.ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        this.ready = true;
        onStatus(true);
        for (const m of this.pending.values()) this.ch.send({ type: 'broadcast', event: 'm', payload: m });
        this.pending.clear();
        onReady();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        this.ready = false;
        onStatus(false);
      } else if (status === 'CLOSED') {
        this.ready = false;
      }
    });
  }
  send(m: AnyMsg) {
    // Keep only the newest message of each type while connecting.
    if (!this.ready) return void this.pending.set(m.t === 'media' ? `media:${m.id}:${m.i}` : m.t, m);
    this.ch.send({ type: 'broadcast', event: 'm', payload: m });
  }
  close() {
    this.ch.unsubscribe();
  }
}

const localName = (room: string) => `showdown:${room}`;

// ── host side ────────────────────────────────────────────────────────────────
export class HostLink {
  private bc: BroadcastChannel | null = null;
  private secret: Topic | null = null;
  private pub: Topic | null = null;
  private last: { cfg?: HostMsg; live?: HostMsg; pad?: PadMsg } = {};

  constructor(room: { code: string; key: string }, onClient: (m: ClientMsg) => void, onStatus: (s: LinkStatus) => void) {
    const handle = (m: AnyMsg) => {
      if (m.t === 'hello') {
        if (m.who === 'display') this.resendDisplay();
        else if (this.last.pad) this.pub?.send(this.last.pad), this.bc?.postMessage(this.last.pad);
        return;
      }
      if (m.t === 'buzz' || m.t === 'answer' || m.t === 'key' || m.t === 'media?') onClient(m);
    };
    if (typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(localName(room.code));
      this.bc.onmessage = (e) => handle(e.data as AnyMsg);
    }
    const sb = supabase();
    if (!sb) {
      onStatus('offline-only');
      return;
    }
    onStatus('connecting');
    let ok = 0;
    const status = (s: boolean | null) => onStatus(s === false ? 'error' : ++ok >= 2 ? 'online' : 'connecting');
    this.secret = new Topic(sb, `sd:${room.code}:${room.key}`, handle, status, () => this.resendDisplay());
    this.pub = new Topic(sb, `sd:${room.code}`, handle, status, () => this.last.pad && this.pub?.send(this.last.pad));
  }

  private resendDisplay() {
    for (const m of [this.last.cfg, this.last.live]) if (m) this.bc?.postMessage(m), this.secret?.send(m);
  }

  publishConfig(cfg: Competition) {
    this.last.cfg = { t: 'config', cfg, now: Date.now() };
    this.bc?.postMessage(this.last.cfg);
    this.secret?.send(this.last.cfg);
  }
  publishLive(live: Live) {
    this.last.live = { t: 'live', live, now: Date.now() };
    this.bc?.postMessage(this.last.live);
    this.secret?.send(this.last.live);
  }
  /** Media chunks go only to displays (local + secret topic), never to phones. */
  sendMedia(m: MediaMsg) {
    this.bc?.postMessage(m);
    this.secret?.send(m);
  }
  publishPad(pad: PadState) {
    this.last.pad = { t: 'pad', pad, now: Date.now() };
    this.bc?.postMessage(this.last.pad);
    this.pub?.send(this.last.pad);
  }
  close() {
    this.bc?.close();
    this.secret?.close();
    this.pub?.close();
  }
}

// ── viewer side (display / buzzer pad) ───────────────────────────────────────
export class ViewerLink {
  private bc: BroadcastChannel | null = null;
  private topic: Topic | null = null;

  constructor(
    opts: { room: string; key?: string; who: 'display' | 'pad'; online: boolean },
    onHost: (m: HostMsg | PadMsg) => void,
    onStatus: (s: LinkStatus) => void,
  ) {
    const handle = (m: AnyMsg) => {
      if (m.t === 'config' || m.t === 'live' || m.t === 'pad' || m.t === 'media') onHost(m);
    };
    if (typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(localName(opts.room));
      this.bc.onmessage = (e) => handle(e.data as AnyMsg);
      this.bc.postMessage({ t: 'hello', who: opts.who } satisfies ClientMsg);
    }
    const sb = opts.online ? supabase() : null;
    if (!sb) {
      onStatus('offline-only');
      return;
    }
    onStatus('connecting');
    const name = opts.who === 'display' && opts.key ? `sd:${opts.room}:${opts.key}` : `sd:${opts.room}`;
    this.topic = new Topic(sb, name, handle, (ok) => onStatus(ok === false ? 'error' : 'online'), () => this.topic?.send({ t: 'hello', who: opts.who }));
  }

  send(m: ClientMsg) {
    this.bc?.postMessage(m);
    this.topic?.send(m);
  }
  close() {
    this.bc?.close();
    this.topic?.close();
  }
}

// ── what phones are allowed to see ───────────────────────────────────────────
export function toPadState(comp: Competition, live: Live): PadState {
  const round = currentRound(comp, live);
  const q = currentQuestion(comp, live);
  const showing = live.scene === 'question' && live.phase !== 'idle';
  return {
    rev: live.rev,
    title: comp.title,
    teams: comp.teams.map(({ id, name, short, color }) => ({ id, name, short, color })),
    roundType: round?.type ?? null,
    phase: live.phase,
    scene: live.scene,
    qNumber: live.qIdx + 1,
    options: showing && round?.type === 'mcq' && q?.options ? q.options : null,
    buzzedTeam: live.buzzedTeam,
    lockedOut: live.lockedOut,
    answered: Object.keys(live.answers),
    directedTo: live.directedTo,
    isBonus: live.isBonus,
    scores: live.scores,
    correctTeams: live.phase === 'revealed' ? live.correctTeams : [],
    buzzLog: live.buzzLog ?? [],
    timer: live.timer,
    rapidTeam: live.rapid?.teamId ?? null,
    lastAward: live.awards.length ? (({ teamId, delta, id }) => ({ teamId, delta, id }))(live.awards[live.awards.length - 1]) : null,
  };
}
