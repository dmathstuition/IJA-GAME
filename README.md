# Showdown — live quiz competition engine

Free, broadcast-style quiz competitions for schools: buzzer, multiple-choice, rapid-fire and theory rounds. It comes with a cinematic audience display, a host console and phone buzzers. There are no accounts and no database.

| Page       | What it is                                                                                      |
| ---------- | ----------------------------------------------------------------------------------------------- |
| `/`        | Landing page                                                                                    |
| `/host`    | Host console. **Setup** (branding, schools, rounds, questions, backup) and **Live control**     |
| `/display` | Audience display: a fixed 1920×1080 stage scaled to any projector, with animation and sound     |
| `/buzz`    | Team buzzer for phones: room code → pick school → BUZZ / A–D                                    |

## Running an event

1. Open `/host` on the laptop. Under **Setup**, enter your title, logo, theme, schools (with logos and colours) and rounds. Add questions by typing them, by pasting CSV (`question, answer, A, B, C, D`) or JSON, or by loading the old IJA game JSON.
2. Click **Export backup** and keep the file safe.
3. Connect the projector and click **Open display**. Drag the window to the projector and click it once: that turns on sound and full-screen.
4. Run the show:
   - **Space** does the next obvious step (show question → open buzzers / start answering → lock → reveal → next).
   - **C** / **X** mark an answer correct / wrong.
   - **R** reveals the answer.
   - **← / →** move between questions.
   - **Ctrl+Z** undoes the last action.
   - School keys (1, 2, 3… by default) are keyboard buzzers. They work in the host window and in the display window.

### Round types

- **Buzzer**: the first school to buzz answers within 10 seconds. A wrong answer costs the penalty, locks that school out and re-opens the buzzers for everyone else.
- **Multiple choice**: every school locks in A–D, from a phone or by the host tapping for them. On reveal, the correct option lights up, shows who picked what, and scores automatically.
- **Rapid fire**: one school sits in the hot seat against the clock. Questions come from a shared pool, and each turn continues where the last one stopped.
- **Theory / on-stage**: either *directed* (one school per question; a wrong answer passes over as a bonus) or *all schools* (each school is marked out of the maximum).

## Offline and online

- **Offline (one laptop)**: the host and display windows talk over `BroadcastChannel`. No internet is needed. Everything is saved in the browser's `localStorage`.
- **Online (phones and other screens)**: set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Only Supabase **Realtime broadcast** is used: there are no tables and no auth.
  - Phones join the public room topic and only ever receive a sanitised state, never the answers.
  - **Remote display** links carry a secret key and get the full show. Keep them private.
  - Anyone with the room code can open the buzzer page and pick any school, so share the code only with the contestants.
  - Keep pictures small: the whole setup, images included, is re-sent to remote displays whenever it changes.

The host console is the single source of truth. Every change bumps a revision number, and viewers apply the newest one. Timers are sent as absolute end times and corrected for clock skew.

## Develop

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build
```

Built with Next.js 15 (App Router), React 19, `motion` for animation, `lucide-react` for icons, and WebAudio for synthesised sound effects (no audio files).

## Code map

```
src/lib/types.ts         domain model (Competition, Live, PadState)
src/lib/engine.ts        pure state transitions for every round type
src/lib/sync.ts          BroadcastChannel + Supabase Realtime transport
src/lib/storage.ts       localStorage, backup, CSV/JSON question import, image compression
src/lib/sound.ts         synthesised SFX
src/components/display/  the broadcast graphics (scenes, lower third, effects)
src/components/host/     host console (live control + setup)
src/components/buzz/     phone buzzer
```
