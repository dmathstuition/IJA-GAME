'use client';

import { AnimatePresence, motion } from 'motion/react';
import type { Competition, Live } from '@/lib/types';
import { Backdrop, SkewCtx, Stage } from './parts';
import { Bug, LowerThird, SCENES, Ticker } from './scenes';
import './display.css';

/** The whole broadcast graphic for one Live state. Used by /display and by the host preview. */
export function DisplayView({ comp, live, skew = 0, preview, overlay }: { comp: Competition; live: Live; skew?: number; preview?: boolean; overlay?: React.ReactNode }) {
  const Scene = SCENES[live.scene] ?? SCENES.hold;
  const key = live.scene === 'question' || live.scene === 'round' ? `${live.scene}-${live.roundIdx}` : live.scene;
  const showBug = !['welcome', 'hold', 'champion'].includes(live.scene);
  const showLower = live.scene === 'question' && comp.teams.length > 0;
  const lite = comp.settings?.motion === 'lite';
  return (
    <SkewCtx.Provider value={skew}>
      <Stage theme={comp.theme} preview={preview} lite={lite}>
        <Backdrop calm={lite || live.scene === 'hold'} />
        <AnimatePresence>{showBug && <Bug key="bug" comp={comp} live={live} />}</AnimatePresence>
        <AnimatePresence mode="wait">
          <motion.div key={key} className="sd-scene" initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} exit={lite ? { opacity: 0 } : { opacity: 0, scale: 0.94, filter: 'blur(12px)' }} transition={{ duration: lite ? 0.25 : 0.45, ease: [0.16, 1, 0.3, 1] }}>
            <Scene comp={comp} live={live} />
          </motion.div>
        </AnimatePresence>
        <AnimatePresence>{showLower && <LowerThird key="lower" comp={comp} live={live} />}</AnimatePresence>
        <AnimatePresence>{live.ticker && live.scene !== 'champion' && <Ticker key="ticker" text={live.ticker} />}</AnimatePresence>
        {overlay}
      </Stage>
    </SkewCtx.Provider>
  );
}
