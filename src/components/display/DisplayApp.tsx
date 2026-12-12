'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Camera, MonitorPlay, Wifi } from 'lucide-react';
import { currentRound, remainingMs } from '@/lib/engine';
import { normalizeCompetition } from '@/lib/defaults';
import { mediaRefs, prefetchMedia, receiveChunk, setMediaRequester } from '@/lib/media';
import { setVolume, sfx, unlockAudio } from '@/lib/sound';
import { loadRoom } from '@/lib/storage';
import { useLinkProblem, ViewerLink, type LinkStatus } from '@/lib/sync';
import type { Competition, Live } from '@/lib/types';
import type { CamSource } from './camera';
import { DisplayView } from './DisplayView';
import { useMusic } from './music';

const CAM_KEY = 'showdown.cam.v1';
type CamPrefs = { deviceId: string; mirror: boolean };
const loadCamPrefs = (): CamPrefs => {
  try {
    return { deviceId: '', mirror: false, ...JSON.parse(localStorage.getItem(CAM_KEY) || '{}') };
  } catch {
    return { deviceId: '', mirror: false };
  }
};

/** Opens this computer's camera while `active`, and lists the cameras available. */
function useCamera(active: boolean, deviceId: string) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const refreshDevices = useCallback(() => {
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((d) => setDevices(d.filter((x) => x.kind === 'videoinput')))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!active) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser cannot use a camera here (the page must be on https or localhost).');
      return;
    }
    let cancelled = false;
    let st: MediaStream | null = null;
    const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
    navigator.mediaDevices
      .getUserMedia({ audio: false, video: deviceId ? { ...size, deviceId: { exact: deviceId } } : size })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        st = s;
        setStream(s);
        setError(null);
        refreshDevices();
      })
      .catch((e: DOMException) => {
        if (cancelled) return;
        setError(
          e.name === 'NotAllowedError'
            ? 'Camera permission is blocked — allow the camera for this site in the address bar, then reload.'
            : e.name === 'NotFoundError' || e.name === 'OverconstrainedError'
              ? 'No camera found. Plug one in (USB webcam, capture card or a phone-as-webcam app) and pick it bottom-left.'
              : e.name === 'NotReadableError'
                ? 'The camera is busy in another app (Zoom, OBS…). Close it there, then pick it again.'
                : e.message,
        );
        refreshDevices();
      });
    return () => {
      cancelled = true;
      st?.getTracks().forEach((t) => t.stop());
      setStream(null);
    };
  }, [active, deviceId, refreshDevices]);
  return { stream, error, devices };
}

/** Plays the show's sound effects by diffing consecutive Live states. */
function useShowSounds(comp: Competition | null, live: Live | null, enabled: boolean, skew: number) {
  const prev = useRef<Live | null>(null);
  const liveRef = useRef(live);
  liveRef.current = live;
  const ticksRef = useRef(true);
  ticksRef.current = comp?.settings.ticks ?? true;
  const soundOn = enabled && (comp?.settings.sound ?? true);

  useEffect(() => {
    if (comp) setVolume(comp.settings.volume);
  }, [comp]);

  useEffect(() => {
    const before = prev.current;
    prev.current = live;
    if (!soundOn || !comp || !live || !before || live.muted) return;
    const round = currentRound(comp, live);
    const sameQ = before.roundIdx === live.roundIdx && before.qIdx === live.qIdx;

    if (live.scene !== before.scene) {
      if (live.scene === 'round') sfx.sting();
      else if (live.scene === 'champion') {
        sfx.drumroll(2.6);
        setTimeout(() => liveRef.current?.scene === 'champion' && !liveRef.current.muted && sfx.fanfare(), 2700);
      } else sfx.whoosh();
    } else if (live.scene === 'question' && !sameQ && round?.type !== 'rapid') sfx.whoosh();

    const passed = sameQ && live.bonusSeq > before.bonusSeq;
    if (live.buzzSeq > before.buzzSeq) sfx.buzz();
    else if (sameQ && live.lockedOut.length > before.lockedOut.length) sfx.wrong();
    if (passed) setTimeout(() => liveRef.current && !liveRef.current.muted && sfx.bonus(), 520);

    if (live.rapid && before.rapid && live.rapid.teamId === before.rapid.teamId) {
      if (live.rapid.correct > before.rapid.correct) sfx.points();
      if (live.rapid.wrong > before.rapid.wrong) sfx.wrong();
    }

    if (live.phase === 'open' && before.phase !== 'open' && before.phase !== 'buzzed' && !passed) sfx.reveal();
    if (live.phase === 'revealed' && before.phase !== 'revealed' && round?.type !== 'rapid') {
      if (live.correctTeams.length) sfx.correct();
      else sfx.reveal();
    } else if (live.phase === 'revealed' && live.correctTeams.length > before.correctTeams.length) sfx.correct();
  }, [comp, live, soundOn]);

  // Countdown ticks for the last five seconds, and a horn at zero.
  useEffect(() => {
    if (!soundOn) return;
    let lastSec = -1;
    let lastEnd: number | null = null;
    const id = setInterval(() => {
      const l = liveRef.current;
      const t = l?.timer;
      if (!l || l.muted || !t || t.endsAt === null) return void (lastSec = -1);
      if (t.endsAt !== lastEnd) (lastEnd = t.endsAt), (lastSec = -1);
      const left = remainingMs(t, Date.now() + skew) ?? 0;
      const sec = Math.ceil(left / 1000);
      if (sec === lastSec) return;
      const first = lastSec === -1;
      lastSec = sec;
      if (first && sec > 0) return;
      if (sec === 0) sfx.timeUp();
      else if (sec <= 5 && ticksRef.current) sfx.tickUrgent();
    }, 80);
    return () => clearInterval(id);
  }, [soundOn, skew]);
}

export default function DisplayApp() {
  const params = useSearchParams();
  const preview = params.get('preview') === '1';
  // Streaming overlay (OBS browser source): transparent where the camera goes, no click-to-start.
  const overlayMode = params.get('overlay') === '1';
  const [room, setRoom] = useState<string>('');
  const [comp, setComp] = useState<Competition | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [skew, setSkew] = useState(0);
  const [status, setStatus] = useState<LinkStatus>('connecting');
  const linkProblem = useLinkProblem(status);
  const [started, setStarted] = useState(preview || overlayMode);
  const [camPrefs, setCamPrefs] = useState<CamPrefs>({ deviceId: '', mirror: false });
  const [mouseAt, setMouseAt] = useState(0);
  const linkRef = useRef<ViewerLink | null>(null);
  const revRef = useRef(0);
  const skewRef = useRef<number | null>(null);

  useEffect(() => {
    const code = (params.get('room') || loadRoom().code).toUpperCase();
    const key = params.get('key') || undefined;
    setRoom(code);
    const link = new ViewerLink(
      { room: code, key, who: 'display', online: !!key },
      (m) => {
        const s = m.now - Date.now();
        if (skewRef.current === null || Math.abs(s - skewRef.current) > 400) (skewRef.current = s), setSkew(s);
        if (m.t === 'config') {
          const c = normalizeCompetition(m.cfg);
          setComp(c);
          prefetchMedia(mediaRefs(c));
        } else if (m.t === 'media') void receiveChunk(m);
        else if (m.t === 'live' && m.live.rev >= revRef.current) {
          revRef.current = m.live.rev;
          setLive(m.live);
        }
      },
      setStatus,
    );
    linkRef.current = link;
    // Remote displays fetch photos, slides and music from the host the first time they need them.
    setMediaRequester((id) => link.send({ t: 'media?', id }));
    return () => {
      setMediaRequester(null);
      link.close();
    };
  }, [params]);

  // Keyboard buzzers: forward key presses to the host console.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key.length === 1) linkRef.current?.send({ t: 'key', key: e.key.toLowerCase() });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useShowSounds(comp, live, started && !preview, skew);
  useMusic(comp, live, started && !preview);

  // ── camera ──
  useEffect(() => setCamPrefs(loadCamPrefs()), []);
  const saveCamPrefs = (p: CamPrefs) => {
    setCamPrefs(p);
    try {
      localStorage.setItem(CAM_KEY, JSON.stringify(p));
    } catch {}
  };
  const camWanted = !!live && (live.scene === 'camera' || (!!live.cam && live.cam.layout !== 'off'));
  const camera = useCamera(camWanted && !preview && !overlayMode && started, camPrefs.deviceId);
  const camSource: CamSource = overlayMode ? { kind: 'overlay' } : preview ? { kind: 'placeholder' } : { kind: 'stream', stream: camera.stream, mirror: camPrefs.mirror, error: camera.error };
  useEffect(() => {
    let last = 0;
    const onMove = () => {
      const n = Date.now();
      if (n - last > 1000) (last = n), setMouseAt(n);
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);
  const [, force] = useState(0);
  useEffect(() => {
    if (!mouseAt) return;
    const t = setTimeout(() => force((n) => n + 1), 3200);
    return () => clearTimeout(t);
  }, [mouseAt]);
  const showCamCtl = camWanted && !preview && !overlayMode && started && (Date.now() - mouseAt < 3000 || !!camera.error);

  useEffect(() => {
    if (!overlayMode) return;
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    unlockAudio(); // OBS allows audio without a click; browsers simply ignore this.
  }, [overlayMode]);

  const start = () => {
    unlockAudio();
    document.documentElement.requestFullscreen?.().catch(() => {});
    setStarted(true);
  };

  if (!comp || !live) {
    return (
      <div className="sd-start" style={{ cursor: 'default' }}>
        <div>
          <MonitorPlay size={64} color="#35d7ff" />
          <b>Waiting for the host…</b>
          <span>
            Room <strong style={{ color: '#ffc83d', letterSpacing: 3 }}>{room || '·····'}</strong> ·{' '}
            {status === 'offline-only' ? 'local link (same computer)' : status === 'online' ? 'online' : status === 'error' ? (linkProblem === 'server-down' ? "the online server isn't responding — the organiser needs to restore the Supabase project" : linkProblem === 'refused' ? 'the online server refused the room' : linkProblem === 'no-internet' ? 'this computer is offline' : 'online link failed') : 'connecting…'}
          </span>
          <p style={{ color: '#7d87b5', fontSize: 15, maxWidth: 520, margin: '18px auto 0' }}>Open the host console in another window of this browser, or use the remote display link it gives you.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <DisplayView
        comp={comp}
        live={live}
        skew={skew}
        preview={preview}
        cam={camSource}
        overlay={
          status === 'error' ? (
            <div className="sd-wait">
              <Wifi size={22} /> Reconnecting…
            </div>
          ) : null
        }
      />
      {showCamCtl && (
        <div className="sd-camctl" onMouseMove={(e) => e.stopPropagation()}>
          <Camera size={16} />
          <select value={camPrefs.deviceId} onChange={(e) => saveCamPrefs({ ...camPrefs, deviceId: e.target.value })}>
            <option value="">Default camera</option>
            {camera.devices.map((d, i) => (
              <option key={d.deviceId || i} value={d.deviceId}>
                {d.label || `Camera ${i + 1}`}
              </option>
            ))}
          </select>
          <label>
            <input type="checkbox" checked={camPrefs.mirror} onChange={(e) => saveCamPrefs({ ...camPrefs, mirror: e.target.checked })} /> Mirror
          </label>
        </div>
      )}
      {!started && (
        <div className="sd-start" onClick={start}>
          <div>
            <MonitorPlay size={72} color="#35d7ff" />
            <b>Click to go live</b>
            <span>Turns on sound and full-screen. Put this window on the projector.</span>
          </div>
        </div>
      )}
    </>
  );
}
