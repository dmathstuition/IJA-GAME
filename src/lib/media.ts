// ─────────────────────────────────────────────────────────────────────────────
//  Media store for big files (contestant photos, sponsor slides, music).
//  They live in IndexedDB — not in the competition JSON — so setups stay small
//  enough to sync. The competition only holds references: "media:<id>".
//  Displays on the same browser read IndexedDB directly; remote displays ask
//  the host for a file once and cache it in their own IndexedDB.
// ─────────────────────────────────────────────────────────────────────────────
'use client';

import { useEffect, useState } from 'react';
import { uid } from './defaults';

const DB = 'showdown-media';
const STORE = 'files';
export const isMediaRef = (s?: string): s is string => !!s && s.startsWith('media:');
const idOf = (ref: string) => ref.slice(6);

let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}
function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const req = run(d.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

export async function putMedia(blob: Blob, id = uid() + uid()): Promise<string> {
  await tx('readwrite', (s) => s.put(blob, id));
  urls.delete(id);
  return `media:${id}`;
}
export const getMedia = (ref: string): Promise<Blob | undefined> => tx<Blob | undefined>('readonly', (s) => s.get(idOf(ref))).catch(() => undefined);
export const deleteMedia = (ref: string) => tx('readwrite', (s) => s.delete(idOf(ref))).catch(() => {});

// ── object-URL cache + "ask the host" hook ──────────────────────────────────
const urls = new Map<string, string>();
const waiting = new Map<string, Set<() => void>>();
let requester: ((id: string) => void) | null = null;
const asked = new Map<string, number>(); // id → when we last asked the host

/** Displays register how to ask the host for a missing file. */
export function setMediaRequester(fn: ((id: string) => void) | null) {
  requester = fn;
  asked.clear();
}

function notify(id: string) {
  waiting.get(id)?.forEach((f) => f());
}

async function resolveUrl(ref: string): Promise<string | null> {
  const id = idOf(ref);
  const hit = urls.get(id);
  if (hit) return hit;
  const blob = await getMedia(ref);
  if (blob) {
    const u = URL.createObjectURL(blob);
    urls.set(id, u);
    return u;
  }
  if (requester && Date.now() - (asked.get(id) ?? 0) > 20_000) {
    asked.set(id, Date.now());
    requester(id);
  }
  return null;
}

/** Make sure every listed file is here, asking the host for any that are missing. */
export function prefetchMedia(refs: string[]) {
  for (const r of refs) if (isMediaRef(r)) void resolveUrl(r);
}

/** URL for a media reference or a plain data/http URL. Undefined while loading or missing. */
export function useMediaUrl(ref?: string): string | undefined {
  const [url, setUrl] = useState<string | undefined>(() => (ref && !isMediaRef(ref) ? ref : ref ? urls.get(idOf(ref)) : undefined));
  useEffect(() => {
    if (!ref) return setUrl(undefined);
    if (!isMediaRef(ref)) return setUrl(ref);
    let alive = true;
    const id = idOf(ref);
    const load = () => resolveUrl(ref).then((u) => alive && setUrl(u ?? undefined));
    load();
    const set = waiting.get(id) ?? new Set();
    set.add(load);
    waiting.set(id, set);
    return () => {
      alive = false;
      set.delete(load);
    };
  }, [ref]);
  return url;
}

// ── chunked transfer (host → remote display) ────────────────────────────────
export const CHUNK = 96_000; // base64 chars per message, well under broadcast limits

export async function blobToChunks(blob: Blob): Promise<string[]> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  const b64 = btoa(bin);
  const out: string[] = [];
  for (let i = 0; i < b64.length; i += CHUNK) out.push(b64.slice(i, i + CHUNK));
  return out.length ? out : [''];
}

const incoming = new Map<string, { parts: string[]; got: number }>();
/** Viewer side: collect chunks; when complete, store and wake anything waiting for it. */
export async function receiveChunk(m: { id: string; mime: string; i: number; n: number; data: string }) {
  let rec = incoming.get(m.id);
  if (!rec) incoming.set(m.id, (rec = { parts: new Array(m.n), got: 0 }));
  if (rec.parts[m.i] === undefined) (rec.parts[m.i] = m.data), rec.got++;
  if (rec.got < m.n) return;
  incoming.delete(m.id);
  const bin = atob(rec.parts.join(''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  await putMedia(new Blob([bytes], { type: m.mime }), m.id);
  notify(m.id);
}

/** Every media reference a competition uses (so a remote display can pre-fetch). */
export function mediaRefs(c: { teams: { photo?: string; roster?: { photo?: string }[] }[]; slides?: { image: string }[]; music?: Record<string, { ref: string } | undefined> }): string[] {
  const out = new Set<string>();
  for (const t of c.teams) {
    if (isMediaRef(t.photo)) out.add(t.photo);
    for (const m of t.roster ?? []) if (isMediaRef(m.photo)) out.add(m.photo);
  }
  for (const s of c.slides ?? []) if (isMediaRef(s.image)) out.add(s.image);
  for (const m of Object.values(c.music ?? {})) if (m && isMediaRef(m.ref)) out.add(m.ref);
  return [...out];
}

/** Store an image file as a compressed JPEG/PNG blob. */
export function compressImageBlob(file: File, maxSize: number, quality = 0.84): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const png = file.type === 'image/png';
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process that image.'))), png ? 'image/png' : 'image/jpeg', quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file is not a readable image.'));
    };
    img.src = url;
  });
}
