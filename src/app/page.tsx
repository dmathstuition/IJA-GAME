import Link from 'next/link';
import { BookOpen, Flame, ListChecks, MonitorPlay, Radio, Settings2, Smartphone, Sparkles, Trophy, WifiOff, Zap } from 'lucide-react';
import './landing.css';

const ROUNDS = [
  { icon: Zap, title: 'Buzzer round', text: 'First team to buzz answers. Wrong buzz? Penalty, lock-out, buzzers re-open for the rest.' },
  { icon: ListChecks, title: 'Multiple choice', text: 'Every team locks in A–D on a phone or with the quizmaster. Big reveal, automatic scoring.' },
  { icon: Flame, title: 'Rapid fire', text: 'One team in the hot seat against the clock. Tap correct / wrong, the next question flies in.' },
  { icon: BookOpen, title: 'Theory / on-stage', text: 'Directed questions with pass-over bonus, or every team marked out of the maximum.' },
];

const FEATURES = [
  { icon: Sparkles, title: 'Broadcast graphics', text: 'Light beams, a live score bar, team-colour buzz takeovers, a leaderboard race, fireworks for the champion.' },
  { icon: WifiOff, title: 'Works offline', text: 'One laptop and a projector is enough. Host and display talk to each other directly, with no internet needed.' },
  { icon: Smartphone, title: 'Phone buzzers', text: 'When there is internet, teams buzz and answer from their phones with just a room code.' },
  { icon: Trophy, title: 'Free, no sign-up', text: 'Nothing to install and no account. Everything is saved in your browser, and you can export a backup file.' },
];

export default function Home() {
  return (
    <div className="l-page">
      <div className="l-beams" aria-hidden />
      <header className="l-nav">
        <div className="l-logo">
          <Radio size={22} /> SHOWDOWN
        </div>
        <Link href="/host" className="l-btn sm">
          Open host console
        </Link>
      </header>

      <section className="l-hero">
        <div className="l-kicker">Free · offline-ready · no sign-up</div>
        <h1>
          Run your quiz competition
          <br />
          <span>like it&apos;s on TV.</span>
        </h1>
        <p>
          Showdown is a live quiz engine for inter-school and inter-house competitions. It runs buzzer, multiple-choice, rapid-fire and theory rounds, and shows them on a cinematic
          audience display.
        </p>
        <div className="l-cta">
          <Link href="/host" className="l-btn">
            <Settings2 size={18} /> Start hosting
          </Link>
          <Link href="/buzz" className="l-btn ghost">
            <Smartphone size={18} /> Join as a team
          </Link>
        </div>
        <div className="l-stage" aria-hidden>
          <div className="l-stage-title">Grand Quiz Showdown</div>
          <div className="l-stage-q">Which planet is known as the Red Planet?</div>
          <div className="l-stage-opts">
            <span>A · Venus</span>
            <span>B · Jupiter</span>
            <span className="ok">C · Mars</span>
            <span>D · Mercury</span>
          </div>
          <div className="l-stage-bar">
            {['IJA', 'KCL', 'QSS', 'FGC'].map((t, i) => (
              <span key={t} style={{ ['--c' as string]: ['#ff3b5c', '#2f80ff', '#ffb400', '#12c97a'][i] }}>
                {t} <b>{[40, 30, 50, 20][i]}</b>
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="l-section">
        <h2>Three screens, one show</h2>
        <div className="l-cards">
          <Link href="/host" className="l-card">
            <Settings2 size={28} />
            <b>Host console</b>
            <span>Set up schools, rounds and questions. Then run the show with one big button and keyboard shortcuts.</span>
          </Link>
          <Link href="/display" className="l-card">
            <MonitorPlay size={28} />
            <b>Audience display</b>
            <span>Open it from the host console and drag it onto the projector. Full-screen 1080p graphics and sound.</span>
          </Link>
          <Link href="/buzz" className="l-card">
            <Smartphone size={28} />
            <b>Team buzzer</b>
            <span>Teams open it on a phone, enter the room code and pick their school. Or use the laptop keyboard as buzzers.</span>
          </Link>
        </div>
      </section>

      <section className="l-section">
        <h2>Every round format</h2>
        <div className="l-grid">
          {ROUNDS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="l-feature">
              <Icon size={22} />
              <b>{title}</b>
              <span>{text}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="l-section">
        <h2>Built for the hall</h2>
        <div className="l-grid">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="l-feature">
              <Icon size={22} />
              <b>{title}</b>
              <span>{text}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="l-section l-steps">
        <h2>On the day</h2>
        <ol>
          <li>
            Open the <b>host console</b> on your laptop and check your teams and questions under <b>Setup</b>.
          </li>
          <li>
            Connect the projector and click <b>Open display</b>. Drag that window onto the projector and click it once to go full-screen with sound.
          </li>
          <li>
            Teams buzz on the laptop keys (1, 2, 3…), or on their phones with the room code.
          </li>
          <li>
            Press <b>Space</b> to move the show along. Use <b>C</b> / <b>X</b> to judge answers and <b>Ctrl+Z</b> to undo a mistake.
          </li>
        </ol>
      </section>

      <footer className="l-foot">Showdown · free quiz competition engine</footer>
    </div>
  );
}
