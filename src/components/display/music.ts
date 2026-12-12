'use client';

import { useEffect, useRef } from 'react';
import { useMediaUrl } from '@/lib/media';
import type { Competition, Live, MusicSlot } from '@/lib/types';

/** Which of the uploaded tracks belongs under the current scene (null = silence). */
export function musicSlotFor(comp: Competition, live: Live): MusicSlot | null {
  const has = (s: MusicSlot) => !!comp.music?.[s];
  switch (live.scene) {
    case 'countdown':
    case 'welcome':
      return has('intro') ? 'intro' : has('break') ? 'break' : null;
    case 'intro':
      return has('walkon') ? 'walkon' : has('intro') ? 'intro' : null;
    case 'break':
    case 'sponsors':
    case 'hold':
      return has('break') ? 'break' : null;
    case 'champion':
      return has('champion') ? 'champion' : null;
    case 'highlights':
      return has('champion') ? 'champion' : has('break') ? 'break' : null;
    default:
      return null;
  }
}

const FADE_MS = 800;

/**
 * Background music on the display. Tracks loop, fade in and out between scenes,
 * and stay quiet while a question is on screen. The champion track waits for the
 * drum-roll to finish.
 */
export function useMusic(comp: Competition | null, live: Live | null, enabled: boolean) {
  const slot = comp && live ? musicSlotFor(comp, live) : null;
  const ref = slot && comp ? comp.music[slot]?.ref : undefined;
  const url = useMediaUrl(ref);
  const on = enabled && !!live?.music && !live?.muted && !!url;
  const volume = Math.max(0, Math.min(1, comp?.settings.musicVolume ?? 0.6));
  const delay = slot === 'champion' && live?.scene === 'champion' ? 3000 : 0;

  const audio = useRef<HTMLAudioElement | null>(null);
  const fade = useRef<number | null>(null);

  // Fades the current element to `to`; resolves when done.
  const fadeTo = (to: number) =>
    new Promise<void>((resolve) => {
      const a = audio.current;
      if (fade.current) cancelAnimationFrame(fade.current);
      if (!a) return resolve();
      const from = a.volume;
      const t0 = performance.now();
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / FADE_MS);
        a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
        if (k < 1) fade.current = requestAnimationFrame(step);
        else (fade.current = null), resolve();
      };
      fade.current = requestAnimationFrame(step);
    });

  useEffect(() => {
    const want = on ? url! : null;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    (async () => {
      if (audio.current && !audio.current.paused) await fadeTo(0);
      if (cancelled) return;
      audio.current?.pause();
      if (!want) return;
      timer = setTimeout(async () => {
        if (cancelled) return;
        const a = audio.current ?? (audio.current = new Audio());
        a.loop = true;
        if (a.src !== want) a.src = want;
        a.currentTime = 0;
        a.volume = 0;
        try {
          await a.play();
        } catch {
          return; // autoplay blocked until the operator clicks "go live"
        }
        if (!cancelled) await fadeTo(volume);
      }, delay);
    })();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, url, delay]);

  useEffect(() => {
    if (on && audio.current && !fade.current && !audio.current.paused) audio.current.volume = volume;
  }, [volume, on]);

  useEffect(
    () => () => {
      audio.current?.pause();
      audio.current = null;
    },
    [],
  );
}
