# Showdown — live quiz competition engine

Free, broadcast-style quiz competitions for schools: buzzer, multiple-choice, rapid-fire and theory rounds. It comes with a cinematic audience display, a host console and phone buzzers. There are no accounts and no database.

| Page         | What it is                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------- |
| `/`          | Landing page                                                                                |
| `/host`      | Host console. **Setup** (branding, schools, rounds, questions, backup) and **Live control** |
| `/display`   | Audience display: a fixed 1920×1080 stage scaled to any projector, with animation and sound |
| `/buzz`      | Team buzzer for phones: room code → pick school → BUZZ / A–D                                |
| `/podium`    | Podium screen for each school's desk: name, live score, position, lights up on buzz         |
| `/presenter` | Presenter tablet: question, answer, pronunciation notes, scores and what's next (private)   |

## Running an event

1. Open `/host` on the laptop. Under **Setup**, enter your title, logo, theme, schools (with logos and colours) and rounds. Add questions by typing them, by pasting CSV (`question, answer, A, B, C, D`) or JSON, or by loading the old IJA game JSON.
2. Click **Export backup** and keep the file safe.
3. Connect the projector and click **Open display**. Drag the window to the projector and click it once: that turns on sound and full-screen.
4. Run the show:
   - **Space** does the next obvious step (show question → open buzzers / start answering → lock → reveal → next).
   - **C** / **X** mark an answer correct / wrong.
   - **R** reveals the answer.
   - **← / →** move between questions.
   - **G** runs the next step of the running order; **F** shows the buzz photo finish.
   - **Ctrl+Z** undoes the last action.
   - School keys (1, 2, 3… by default) are keyboard buzzers. They work in the host window and in the display window.

### Round types

- **Buzzer**: the first school to buzz answers within the answer time (10 seconds by default). A wrong answer costs the penalty and locks that school out. Then either the buzzers re-open for everyone else, or, with **bonus pass-over** on, the question goes straight to the next school as a bonus.
- **Multiple choice**: every school locks in A–D, from a phone or by the host tapping for them. On reveal, the correct option lights up, shows who picked what, and scores automatically.
- **Rapid fire**: one school sits in the hot seat against the clock. Questions come from a shared pool, and each turn continues where the last one stopped.
- **Theory / on-stage**: either _one school per question_ (with optional bonus pass-over) or _all schools_ (each school is marked out of the maximum).

### Bonus pass-over (optional, per round)

Turn it on for a buzzer round or a one-school-per-question theory round. Set the bonus marks, the bonus clock (0 means no clock) and how far a question may travel: the next school only, up to N schools, or every other school. Passes go round in team order and skip schools already out. Bonus attempts are never penalised. When a question is passed, the display plays a full-screen **BONUS!** animation (missed school ✕ → arrows → next school), the next school's phone shows a gold **BONUS!** and vibrates, and the console shows how many passes are left.

### Question banks

The **Question bank** tab keeps question sets per subject or section (Mathematics, Current Affairs, Junior Science…). They are saved in the browser and shared by every competition, so starting a new competition does not lose them.

- In any round, use **Save to bank…** to keep its questions. Duplicates (same text) are skipped.
- Use **Add from bank…** to pull questions in: tick them, select all, or pick N at random. Questions you add are marked _used_, and you can hide used ones so the next event gets fresh questions. **Reset “used”** clears the marks.
- Import a CSV/JSON file or an old competition backup straight into new banks. **Export all** saves every bank to one file.

### Show settings

Under **Setup → Show settings** you can change:

- The answer time after a buzz, and whether penalties can take a score below zero.
- Sound on or off, the volume, and the countdown ticks.
- **Full** or **Lite** motion. Lite gives a calmer background, no particles and quicker transitions, for older laptops and projectors.
- Each big effect on or off: the buzz flash, the bonus animation, champion fireworks, and full school names on the score strip.

## Live camera and live streaming (optional)

**Camera on the projector.** Plug a camera into the computer that runs the display. This can be a USB webcam, an HDMI capture card from a video camera, or a phone running a phone-as-webcam app. Then use the **Live camera & streaming** card on the host console:

- **Off**: no camera.
- **Corner**: the camera appears in a box over the normal graphics. You can pick the corner and the size, S, M or L. The box covers part of the graphics, so move it as needed.
- **Full + question**: the camera fills the screen, so the audience sees the contestants. The question, its options, the timer and the status sit in a panel at the bottom, with the scores below. This works for every round type, including the buzz, wrong-answer and bonus animations.
- **Camera only**: a full-screen camera scene with a LIVE caption (e.g. "Live from the main hall") and the scores. Use it between rounds.

The browser asks once for camera permission on the display computer. Move the mouse on the display to show a small picker in the bottom-left corner. Use it to choose the camera and to mirror the picture.

**Live streaming (YouTube, Facebook…) with OBS.** Click **Copy streaming overlay link (OBS)** and add it in OBS as a _Browser source_ at 1920×1080, above your camera source. The overlay is transparent wherever the camera should show (with Full + question or Camera only) and solid for full-screen graphics such as the leaderboard and the champion screen. For the Corner layout, size a second camera source in OBS to fit the box. The overlay link carries the secret display key, so keep it private. It needs the online keys below.

## Show polish

- **Countdown to show start**: on the Live tab, under _Show opening & music_, set a countdown in minutes or to a time of day (for example 10:00). The display shows flipping digits, the school logos and your sponsors while guests arrive. Space goes to the welcome screen.
- **Walk-on intros**: in Setup, click the person button next to a school to add a team photo, a tagline and up to six contestants, each with a photo and a role. On the Live tab, tap a school under _Walk-on intros_; Space moves on to the next school, and after the last one it shows all the teams. A school with no contestants gets a big "Let's hear it for…" instead.
- **Music**: upload four looping tracks in Setup → _Music & sponsor slides_:
  - Opening plays on the countdown and welcome screens.
  - Walk-on plays on the school intros.
  - Break plays on breaks, sponsor slides and hold.
  - Champion plays on the winner screen (after the drum roll) and on highlights.

  Music fades between screens and stays silent during questions. The host can switch it off live, and the display's mute button silences it too.

- **Sponsor slides**: upload adverts (up to 20) with optional captions. The _Sponsors_ screen plays them as a slideshow, and every screen shows the same slide at the same time.
- **Highlights**: at the end, the _Highlights_ screen awards cards for:
  - top scorers
  - fastest fingers (the quickest buzz)
  - sharpest shooters (best accuracy)
  - buzzer masters
  - best round
  - bonus hunters
  - rapid-fire record

  Stats are collected automatically as you play.

- **Maths**: in questions and options, type `x^2`, `x_1`, `sqrt(16)`, `√2` or `frac{1}{2}` to get proper powers, subscripts, roots and fractions. The toolbar above the questions inserts them for you, and a preview shows under the question.
- **Install as an app**: on Chrome or Edge, click **Install app** on the host console (or use the install icon in the address bar). After the first visit, the host, display and buzzer pages open even with no internet at the venue.

Photos, slides and music are stored in the browser (IndexedDB), not in the setup itself, so the setup stays small enough to sync. A remote display downloads each file from the host once, the first time it needs it, then keeps it. **Export backup** includes them, so you can move a full show to another laptop.

## Staging like a TV show

- **Running order and GO**: the show is a list of steps (countdown, welcome, walk-ons, each round, leaderboards, a break, highlights, champion). Press **GO** (or **G**) on the Live tab to run the next one. The list marks the step that is LIVE and the one that is NEXT, and you can click any step to jump to it. It is built automatically from your rounds. Under **Setup → Running order** you can customise it, adding breaks, sponsor slides or camera shots.
- **Branded transitions**: a logo sweep in your theme colours covers every change of screen, so the cut is hidden. Turn it off under Show settings.
- **Buzz photo finish**: when two or more schools buzz, the display shows the buzz order and reaction times to the hundredth of a second ("Won by 15 hundredths!") shortly after the points land. **F** shows or hides it, and the button in the Buzzers card does the same.
- **Podium screens**: open `/podium` on a tablet or phone on each school's desk, using the links under **Presenter & podium screens**. Each one shows the school's code, name, live score and position. It pulses when the buzzers open, flashes in the school's colour when they buzz, goes red when they're locked out, and goes green with "+20" when they score. Double-tap for full screen; the screen stays awake.
- **Presenter tablet**: `/presenter` gives the quiz master the question in large type, the answer, your **presenter notes** (pronunciation, accepted alternatives, extra facts, typed under each question), who is answering, the clock, scores and what comes next. On other screens it shows a script (welcome lines, school names and contestants, round rules). It shows the answers, so keep the link private.

## Offline and online

- **Offline (one laptop)**: the host and display windows talk over `BroadcastChannel`. No internet is needed. Everything is saved in the browser's `localStorage`.
- **Online (phones and other screens)**: set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Only Supabase **Realtime broadcast** is used: there are no tables and no auth.
  - Phones join the public room topic and only ever receive a sanitised state, never the answers.
  - **Remote display** links carry a secret key and get the full show. Keep them private.
  - Anyone with the room code can open the buzzer page and pick any school, so share the code only with the contestants.
  - Keep logos and question pictures small: they are part of the setup, which is re-sent to remote displays whenever it changes. Photos, slides and music are sent separately, once.

The host console is the single source of truth. Every change bumps a revision number, and viewers apply the newest one. Timers are sent as absolute end times and corrected for clock skew.

## Develop

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build
```

Built with Next.js 15 (App Router), React 19, `motion` for animation, `lucide-react` for icons, WebAudio for synthesised sound effects, and an optional service worker (`public/sw.js`) for offline use.

## Code map

```
src/lib/types.ts         domain model (Competition, Live, PadState)
src/lib/engine.ts        pure state transitions for every round type
src/lib/cues.ts          running order (automatic list, labels, GO)
src/lib/sync.ts          BroadcastChannel + Supabase Realtime transport
src/lib/storage.ts       localStorage, backup, CSV/JSON question import, image compression
src/lib/sound.ts         synthesised SFX
src/lib/media.ts         IndexedDB store for photos, slides and music, plus chunked transfer to remote displays
src/components/MathText.tsx  powers, roots and fractions in question text
src/components/display/  the broadcast graphics (scenes, lower third, effects, live camera)
src/components/host/     host console (live control, setup, question banks)
src/components/buzz/     phone buzzer
src/components/podium/   podium screens and the presenter tablet
```
