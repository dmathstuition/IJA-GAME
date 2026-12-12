import type { ThemeId } from './types';

export interface Theme {
  id: ThemeId;
  name: string;
  bg1: string; // deepest background
  bg2: string; // lifted background
  accent: string; // primary highlight (titles, timer)
  accent2: string; // secondary highlight (beams, edges)
  glow: string; // panel edge glow
}

export const THEMES: Record<ThemeId, Theme> = {
  royal: { id: 'royal', name: 'Royal Gold', bg1: '#030720', bg2: '#0c1d63', accent: '#ffc83d', accent2: '#35d7ff', glow: '#4d7bff' },
  neon: { id: 'neon', name: 'Neon Arena', bg1: '#0b0020', bg2: '#2c0a63', accent: '#ff3bd4', accent2: '#00f0ff', glow: '#a855f7' },
  emerald: { id: 'emerald', name: 'Emerald Cup', bg1: '#00140a', bg2: '#004126', accent: '#ffd23f', accent2: '#3dffa2', glow: '#16c77a' },
  crimson: { id: 'crimson', name: 'Crimson Finals', bg1: '#160004', bg2: '#560014', accent: '#ffcc33', accent2: '#ff6b5a', glow: '#ff2d55' },
};

/** CSS custom properties for a theme, to spread onto a root element's style. */
export function themeVars(id: ThemeId): Record<string, string> {
  const t = THEMES[id] ?? THEMES.royal;
  return {
    '--bg1': t.bg1,
    '--bg2': t.bg2,
    '--accent': t.accent,
    '--accent2': t.accent2,
    '--glow': t.glow,
  };
}

export const TEAM_COLORS = ['#ff3b5c', '#2f80ff', '#ffb400', '#12c97a', '#a855f7', '#ff7a1a', '#00c2d1', '#f43fbe', '#8bc34a', '#e5e7eb', '#ff5a36', '#6366f1'];
