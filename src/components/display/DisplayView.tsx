'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { DEFAULT_CAM } from '@/lib/defaults';
import type { Competition, Live } from '@/lib/types';
import { CameraFill, CameraPip, CameraQuestion, CameraScene, CamCtx, isCamFull, type CamSource } from './camera';
import { Backdrop, SkewCtx, Stage, useHostNow } from './parts';
import { CountdownScene, HighlightsScene, IntroScene, PhotoFinish, photoFinishVisible, SponsorsScene, Stinger } from './extras';
import { Bug, LowerThird, SCENES, Ticker } from './scenes';
import './display.css';

type P = { comp: Competition; live: Live };

function pickScene(live: Live): (p: P) => React.ReactNode {
  if (live.scene === 'camera') return CameraScene;
  if (live.scene === 'countdown') return CountdownScene;
  if (live.scene === 'intro') return IntroScene;
  if (live.scene === 'sponsors') return SponsorsScene;
  if (live.scene === 'highlights') return HighlightsScene;
  if (live.scene === 'question' && live.cam?.layout === 'full') return CameraQuestion;
  return SCENES[live.scene as keyof typeof SCENES] ?? SCENES.hold;
}

/**
 * The whole broadcast graphic for one Live state. Used by /display and by the host preview.
 * `cam` says where the camera picture comes from (see CamSource); `overlay` makes the page
 * transparent wherever the camera should show, for streaming apps such as OBS.
 */
export function DisplayView({
  comp,
  live: incoming,
  skew = 0,
  preview,
  overlay,
  cam = { kind: 'placeholder' },
}: {
  comp: Competition;
  live: Live;
  skew?: number;
  preview?: boolean;
  overlay?: React.ReactNode;
  cam?: CamSource;
}) {
  // Branded sweep over each change of screen. The old screen is held until the
  // sweep covers it, so the audience never sees the cut.
  const stingOn = comp.settings?.stinger !== false && !preview;
  const inKey = sceneKey(incoming);
  const [shownKey, setShownKey] = useState(inKey);
  const [sting, setSting] = useState(0);
  const lastLive = useRef(incoming);
  const holding = stingOn && inKey !== shownKey;
  if (!holding) lastLive.current = incoming;
  const live = holding ? lastLive.current : incoming;
  useEffect(() => {
    if (inKey === shownKey) return;
    if (!stingOn) return void setShownKey(inKey);
    setSting((n) => n + 1);
    const t = setTimeout(() => setShownKey(inKey), 430);
    return () => clearTimeout(t);
  }, [inKey, shownKey, stingOn]);
  useEffect(() => {
    if (!sting) return;
    const t = setTimeout(() => setSting(0), 1300);
    return () => clearTimeout(t);
  }, [sting]);

  const camState = live.cam ?? DEFAULT_CAM;
  const Scene = pickScene(live);
  const camFull = isCamFull(live);
  const key = sceneKey(live);
  const showBug = !['welcome', 'hold', 'champion', 'countdown'].includes(live.scene);
  const showLower = (live.scene === 'question' || live.scene === 'camera') && comp.teams.length > 0;
  const showPip = camState.layout === 'corner' && !camFull;
  const lite = comp.settings?.motion === 'lite';
  const transparent = cam.kind === 'overlay';
  // Under the sweep the cut itself is instant.
  const cut = sting > 0;

  return (
    <SkewCtx.Provider value={skew}>
      <CamCtx.Provider value={cam}>
        <Stage theme={comp.theme} preview={preview} lite={lite} transparent={transparent}>
          {/* In overlay mode the stage itself is see-through, so the graphics bring their own background. */}
          <AnimatePresence initial={false}>
            {!(transparent && camFull) && (
              <motion.div key="bg" className="sd-bg-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
                {transparent && <div className="sd-base" />}
                <Backdrop calm={lite || live.scene === 'hold'} />
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>{camFull && <CameraFill key="camfill" />}</AnimatePresence>
          <AnimatePresence>{showBug && <Bug key="bug" comp={comp} live={live} />}</AnimatePresence>
          <AnimatePresence mode="wait">
            <motion.div
              key={key}
              className="sd-scene"
              initial={{ opacity: 0, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={lite || cut ? { opacity: 0 } : { opacity: 0, scale: 0.94, filter: 'blur(12px)' }}
              transition={{ duration: cut ? 0.05 : lite ? 0.25 : 0.45, ease: [0.16, 1, 0.3, 1] }}
            >
              <Scene comp={comp} live={live} />
            </motion.div>
          </AnimatePresence>
          <AnimatePresence>{showPip && <CameraPip key="pip" cam={camState} raised={showLower} />}</AnimatePresence>
          <AnimatePresence>{showLower && <LowerThird key="lower" comp={comp} live={live} />}</AnimatePresence>
          <AnimatePresence>{live.ticker && live.scene !== 'champion' && <Ticker key="ticker" text={live.ticker} />}</AnimatePresence>
          <PhotoFinishLayer comp={comp} live={live} />
          {sting > 0 && <Stinger key={sting} comp={comp} />}
          {overlay}
        </Stage>
      </CamCtx.Provider>
    </SkewCtx.Provider>
  );
}

function sceneKey(live: Live) {
  const camFull = isCamFull(live);
  return live.scene === 'question' || live.scene === 'round' ? `${live.scene}-${live.roundIdx}-${camFull ? 'cam' : 'gfx'}` : live.scene === 'intro' ? `intro-${live.introTeam}` : live.scene;
}

/** Shows the photo finish while its time window is open (it has its own clock). */
function PhotoFinishLayer({ comp, live }: P) {
  const now = useHostNow(250);
  const on = live.scene === 'question' && photoFinishVisible(live, now);
  return <AnimatePresence>{on && <PhotoFinish key={live.photoFinishAt} comp={comp} live={live} />}</AnimatePresence>;
}
