'use client';

// ─────────────────────────────────────────────────────────────────────────────
//  Presenter tablet: the quiz master's script. Shows the question in big type,
//  the answer, the pronunciation/notes, who holds the floor, the clock, the
//  scores and what comes next. Read-only: a separate operator runs the show.
//  It joins the displays' secret room, so it must stay private.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Maximize, Mic } from 'lucide-react';
import { cueLabel, cuesOf } from '@/lib/cues';
import { normalizeCompetition, ROUND_LABEL } from '@/lib/defaults';
import { currentQuestion, currentRound, pointsFor, remainingMs } from '@/lib/engine';
import { fmtClock, useNow } from '@/lib/hooks';
import { loadRoom } from '@/lib/storage';
import { ViewerLink, type LinkStatus } from '@/lib/sync';
import { CHOICES, type Competition, type Live, type Round } from '@/lib/types';
import { MathText } from '../MathText';
import './podium.css';

const SCENE_NAME: Record<Live['scene'], string> = {
  welcome: 'Welcome',
  teams: 'All teams',
  round: 'Round title',
  question: 'Question',
  scores: 'Leaderboard',
  champion: 'Champion',
  break: 'Break',
  hold: 'Hold',
  camera: 'Camera',
  countdown: 'Countdown',
  intro: 'Walk-on',
  sponsors: 'Sponsors',
  highlights: 'Highlights',
};

function rules(round: Round): string {
  switch (round.type) {
    case 'buzzer':
      return `Questions are open to all. The first school to buzz answers for ${round.points} points${round.penalty ? `; a wrong answer loses ${round.penalty}` : ''}.${round.bonusOn ? ` A wrong answer passes to the next school as a bonus for ${round.bonus}.` : ''}`;
    case 'mcq':
      return `Every school chooses A, B, C or D within ${round.time} seconds. Each correct answer earns ${round.points} points.`;
    case 'rapid':
      return `Each school gets ${round.time} seconds to answer as many questions as possible, ${round.points} points each.`;
    case 'theory':
      return round.theoryMode === 'all'
        ? `Every school writes an answer within ${round.time} seconds, marked out of ${round.points}.`
        : `Each question goes to one school for up to ${round.points} marks.${round.bonusOn ? ` Unanswered questions pass on as a bonus for ${round.bonus}.` : ''}`;
  }
}

/** What the presenter could say on screens that aren't a question. */
function script(comp: Competition, live: Live): { head: string; lines: string[] } {
  const round = currentRound(comp, live);
  const ranked = [...comp.teams].sort((a, b) => (live.scores[b.id] ?? 0) - (live.scores[a.id] ?? 0));
  switch (live.scene) {
    case 'countdown':
      return { head: live.countdownLabel, lines: ['Audience settling in. Music is playing.'] };
    case 'welcome':
      return {
        head: comp.title,
        lines: [
          `Good day, ladies and gentlemen, and welcome to ${comp.title}${comp.subtitle ? ` — ${comp.subtitle}` : ''}.`,
          comp.organizer ? `Organised by ${comp.organizer}.` : '',
          comp.sponsors ? `Proudly supported by ${comp.sponsors}.` : '',
        ].filter(Boolean),
      };
    case 'intro': {
      const t = comp.teams.find((x) => x.id === live.introTeam);
      if (!t) return { head: 'Walk-on', lines: [] };
      const names = t.roster?.length
        ? t.roster.map((m) => `${m.name}${m.role ? ` (${m.role})` : ''}`)
        : (t.members ?? '')
            .split(/[,\n]/)
            .map((s) => s.trim())
            .filter(Boolean);
      return { head: t.name, lines: [`Please welcome… ${t.name}!`, t.tagline ?? '', names.length ? `Representing them: ${names.join(', ')}.` : ''].filter(Boolean) };
    }
    case 'teams':
      return { head: 'Our contestants', lines: [`Today's schools: ${comp.teams.map((t) => t.name).join(', ')}.`] };
    case 'round':
      return round ? { head: round.title, lines: [ROUND_LABEL[round.type], rules(round), `${round.questions.length} questions in this round.`] } : { head: 'Round', lines: [] };
    case 'scores':
      return { head: 'The scores', lines: ranked.map((t, i) => `${i + 1}. ${t.name} — ${live.scores[t.id] ?? 0}`) };
    case 'break':
      return { head: live.breakLabel, lines: ['We are on a break. Remind the audience when we return.'] };
    case 'champion':
      return { head: ranked[0] ? `${ranked[0].name} — champions!` : 'Champions', lines: ranked.map((t, i) => `${i + 1}. ${t.name} — ${live.scores[t.id] ?? 0}`) };
    case 'highlights':
      return { head: 'Highlights of the day', lines: ['Fastest buzz, best accuracy and top scorers are on screen.'] };
    case 'sponsors':
      return { head: 'Our sponsors', lines: comp.sponsors ? [`Thank you to ${comp.sponsors}.`] : [] };
    default:
      return { head: SCENE_NAME[live.scene], lines: [] };
  }
}

export default function PresenterApp() {
  const params = useSearchParams();
  const [comp, setComp] = useState<Competition | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [status, setStatus] = useState<LinkStatus>('connecting');
  const [skew, setSkew] = useState(0);
  const [room, setRoom] = useState('');
  const revRef = useRef(0);
  const now = useNow(200) + skew;

  useEffect(() => {
    const code = (params.get('room') || loadRoom().code).toUpperCase();
    const key = params.get('key') || undefined;
    setRoom(code);
    const link = new ViewerLink(
      { room: code, key, who: 'display', online: !!key },
      (m) => {
        setSkew(m.now - Date.now());
        if (m.t === 'config') setComp(normalizeCompetition(m.cfg));
        else if (m.t === 'live' && m.live.rev >= revRef.current) {
          revRef.current = m.live.rev;
          setLive(m.live);
        }
      },
      setStatus,
    );
    return () => link.close();
  }, [params]);

  if (!comp || !live) {
    return (
      <div className="p-app p-center">
        <Mic size={48} color="#35d7ff" />
        <h2>Presenter — waiting for the host…</h2>
        <p>
          Room {room || '·····'} · {status === 'online' ? 'online' : status === 'offline-only' ? 'same computer only' : status === 'error' ? 'online link failed' : 'connecting…'}
        </p>
      </div>
    );
  }

  const round = currentRound(comp, live);
  const q = currentQuestion(comp, live);
  const team = (id: string | null) => comp.teams.find((t) => t.id === id);
  const holder = team(live.buzzedTeam) ?? (round?.type === 'theory' ? team(live.directedTo) : undefined) ?? (live.rapid ? team(live.rapid.teamId) : undefined);
  const left = remainingMs(live.timer, now);
  const cues = cuesOf(comp);
  const nextCue = cues[live.cueIdx + 1];
  const ranked = [...comp.teams].sort((a, b) => (live.scores[b.id] ?? 0) - (live.scores[a.id] ?? 0));
  const onQuestion = live.scene === 'question' && round && q;
  const sc = script(comp, live);
  const nextQ = round?.questions[live.qIdx + 1];

  return (
    <div className="pr-app">
      <div className="pr-top">
        <Mic size={18} color="#35d7ff" />
        <b>{comp.title}</b>
        <span className="pr-pill live">On screen: {SCENE_NAME[live.scene]}</span>
        {round && (
          <span className="pr-pill">
            {round.title} · Q{live.qIdx + 1}/{round.questions.length}
          </span>
        )}
        {live.isBonus && <span className="pr-pill gold">Bonus</span>}
        {left !== null && <span className={`pr-clock${left < 5000 ? ' urgent' : ''}`}>{fmtClock(left)}</span>}
      </div>

      <div className="pr-body">
        <div className="pr-card">
          {onQuestion ? (
            <>
              <div className="pr-label">
                Question {live.qIdx + 1} · {pointsFor(round, q)} pts · {live.phase === 'idle' ? 'not on screen yet' : live.phase === 'revealed' ? 'answer revealed' : live.phase}
              </div>
              <div className="pr-q">
                <MathText text={q.text} />
              </div>
              {q.options && (
                <div className="pr-opts">
                  {CHOICES.filter((c) => q.options?.[c]).map((c) => (
                    <div key={c} className={round.type === 'mcq' && q.answer === c ? 'ok' : ''}>
                      <b>{c}</b>
                      <MathText text={q.options?.[c] ?? ''} />
                    </div>
                  ))}
                </div>
              )}
              <div className="pr-ans">
                Answer: <MathText text={round.type === 'mcq' && q.options?.[q.answer as 'A'] ? `${q.answer} — ${q.options[q.answer as 'A']}` : q.answer} />
              </div>
              {q.notes && <div className="pr-notes">{q.notes}</div>}
            </>
          ) : (
            <>
              <div className="pr-label">Script · {SCENE_NAME[live.scene]}</div>
              <div className="pr-big">{sc.head}</div>
              <div className="pr-cue">
                {sc.lines.map((l, i) => (
                  <p key={i}>{l}</p>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="pr-side">
          {holder && (
            <div className="pr-hold" style={{ ['--tc' as string]: holder.color }}>
              <div>
                <small>{live.isBonus ? 'Bonus to' : round?.type === 'rapid' ? 'Rapid fire' : live.buzzedTeam ? 'Answering' : 'Question for'}</small>
                <b>{holder.name}</b>
              </div>
            </div>
          )}
          <div className="pr-card">
            <div className="pr-label">Scores</div>
            <div className="pr-board">
              {ranked.map((t, i) => (
                <div key={t.id} style={{ ['--tc' as string]: t.color }}>
                  <em>{i + 1}</em>
                  <i />
                  <span>{t.short}</span>
                  <b>{live.scores[t.id] ?? 0}</b>
                </div>
              ))}
            </div>
          </div>
          <div className="pr-card pr-next">
            <div className="pr-label">Coming up</div>
            {onQuestion && nextQ && (
              <p>
                Next question: <b>{nextQ.text.length > 90 ? `${nextQ.text.slice(0, 90)}…` : nextQ.text}</b>
              </p>
            )}
            {nextCue ? (
              <p>
                Next step: <b>{cueLabel(comp, nextCue)}</b>
              </p>
            ) : (
              <p>End of the running order.</p>
            )}
          </div>
        </div>
      </div>

      <div className="pr-foot">
        <span>Read-only script. The operator runs the screens from the host console. Keep this link private — it shows the answers.</span>
        <button onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}>
          <Maximize size={14} /> Full screen
        </button>
      </div>
    </div>
  );
}
