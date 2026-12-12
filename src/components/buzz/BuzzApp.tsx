'use client';

import { MathText } from '../MathText';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Lock, LogOut, Radio, WifiOff } from 'lucide-react';
import { onlineAvailable, useLinkProblem, ViewerLink, type LinkProblem, type LinkStatus } from '@/lib/sync';
import { CHOICES, type Choice, type PadState } from '@/lib/types';
import './buzz.css';

const teamKey = (room: string) => `showdown.pad.team.${room}`;

const padProblem = (p: LinkProblem | null) =>
  p === 'no-internet'
    ? 'This phone is offline. Check Wi-Fi or mobile data.'
    : p === 'server-down'
      ? "The quiz's online server isn't responding. Please tell the organiser."
      : p === 'refused'
        ? 'The quiz server refused the connection. Please tell the organiser.'
        : 'Cannot reach the quiz — checking why…';

export default function BuzzApp() {
  const params = useSearchParams();
  const router = useRouter();
  const room = (params.get('room') ?? '').toUpperCase();
  const [code, setCode] = useState('');
  const [pad, setPad] = useState<PadState | null>(null);
  const [status, setStatus] = useState<LinkStatus>('connecting');
  const problem = useLinkProblem(status);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [sent, setSent] = useState<{ kind: 'buzz' | Choice; q: string } | null>(null);
  const link = useRef<ViewerLink | null>(null);
  const rev = useRef(0);

  useEffect(() => {
    if (!room) return;
    try {
      setTeamId(localStorage.getItem(teamKey(room)));
    } catch {}
    const l = new ViewerLink(
      { room, who: 'pad', online: true },
      (m) => {
        if (m.t === 'pad' && m.pad.rev >= rev.current) {
          rev.current = m.pad.rev;
          setPad(m.pad);
        }
      },
      setStatus,
    );
    link.current = l;
    return () => l.close();
  }, [room]);

  // Buzz the phone when a bonus is passed to this team.
  const bonusHolder = pad?.isBonus ? (pad.roundType === 'buzzer' ? pad.buzzedTeam : pad.directedTo) : null;
  useEffect(() => {
    if (bonusHolder && bonusHolder === teamId) navigator.vibrate?.([90, 60, 90, 60, 220]);
  }, [bonusHolder, teamId]);

  const pick = (id: string | null) => {
    setTeamId(id);
    try {
      if (id) localStorage.setItem(teamKey(room), id);
      else localStorage.removeItem(teamKey(room));
    } catch {}
  };

  // ── no room yet: join screen ──
  if (!room) {
    return (
      <div className="b-app b-center">
        <Radio size={48} color="#35d7ff" />
        <h1>Join a quiz</h1>
        <p>Enter the room code shown on the host&apos;s screen.</p>
        <form
          className="b-join"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) router.push(`/buzz?room=${code.trim().toUpperCase()}`);
          }}
        >
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={5} placeholder="ROOM" autoFocus autoCapitalize="characters" />
          <button>Join</button>
        </form>
        {!onlineAvailable() && <p className="b-warn">Online buzzers aren&apos;t configured on this server.</p>}
      </div>
    );
  }

  if (!pad) {
    return (
      <div className="b-app b-center">
        <div className="b-spinner" />
        <h2>Connecting to room {room}…</h2>
        <p>{status === 'error' ? padProblem(problem) : status === 'offline-only' ? 'This server has no online link configured.' : 'Waiting for the host console.'}</p>
      </div>
    );
  }

  const team = pad.teams.find((t) => t.id === teamId);

  // ── choose team ──
  if (!team) {
    return (
      <div className="b-app">
        <header className="b-head">
          <b>{pad.title}</b>
          <span>Room {room}</span>
        </header>
        <h2 className="b-title">Which team are you?</h2>
        <div className="b-teams">
          {pad.teams.map((t) => (
            <button key={t.id} style={{ ['--tc' as string]: t.color }} onClick={() => pick(t.id)}>
              <b>{t.short}</b>
              <span>{t.name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const qTag = `${pad.roundType}-${pad.qNumber}-${pad.scene}`;
  const iAnswered = pad.answered.includes(team.id);
  const lockedOut = pad.lockedOut.includes(team.id);
  const someoneBuzzed = pad.teams.find((t) => t.id === pad.buzzedTeam);
  const mySent = sent && sent.q === qTag ? sent : null;
  const canBuzz = pad.roundType === 'buzzer' && pad.phase === 'open' && !lockedOut && !pad.buzzedTeam;
  const canAnswer = pad.roundType === 'mcq' && pad.phase === 'open' && !!pad.options && !iAnswered;

  const doBuzz = () => {
    if (!canBuzz) return;
    navigator.vibrate?.(120);
    link.current?.send({ t: 'buzz', teamId: team.id });
    setSent({ kind: 'buzz', q: qTag });
  };
  const doAnswer = (c: Choice) => {
    if (!canAnswer) return;
    navigator.vibrate?.(60);
    link.current?.send({ t: 'answer', teamId: team.id, choice: c });
    setSent({ kind: c, q: qTag });
  };

  let body: React.ReactNode;
  if (pad.roundType === 'buzzer' && pad.scene === 'question') {
    const mine = pad.buzzedTeam === team.id;
    body = (
      <div className="b-center grow">
        <motion.button className={`b-buzz${canBuzz ? ' live' : ''}${mine ? ' mine' : ''}${mine && pad.isBonus ? ' bonus' : ''}`} whileTap={canBuzz ? { scale: 0.92 } : undefined} onPointerDown={doBuzz} disabled={!canBuzz} style={{ ['--tc' as string]: team.color }}>
          {mine ? (pad.isBonus ? 'BONUS!' : "YOU'RE ON!") : 'BUZZ'}
        </motion.button>
        <p className="b-state">
          {mine
            ? pad.isBonus
              ? 'Passed to you as a bonus — answer now!'
              : 'Answer now!'
            : someoneBuzzed
              ? pad.isBonus
                ? `Bonus to ${someoneBuzzed.short}`
                : `${someoneBuzzed.short} buzzed first`
              : lockedOut
                ? 'Locked out for this question'
                : pad.phase === 'open'
                  ? mySent
                    ? 'Sent…'
                    : 'Buzzers are open — hit it!'
                  : pad.phase === 'revealed'
                    ? 'Answer revealed'
                    : 'Wait for the buzzers to open'}
        </p>
      </div>
    );
  } else if (pad.roundType === 'mcq' && pad.scene === 'question' && pad.options) {
    const myChoice = mySent && mySent.kind !== 'buzz' ? mySent.kind : null;
    body = (
      <div className="b-stack grow">
        <p className="b-state">
          {iAnswered ? (
            <>
              <Lock size={16} /> Locked in{myChoice ? `: ${myChoice}` : ''}
            </>
          ) : pad.phase === 'open' ? (
            `Question ${pad.qNumber} — choose your answer`
          ) : pad.phase === 'reading' ? (
            'Get ready…'
          ) : (
            'Answers closed'
          )}
        </p>
        <div className="b-opts">
          {CHOICES.filter((c) => pad.options?.[c]).map((c) => (
            <motion.button key={c} whileTap={canAnswer ? { scale: 0.95 } : undefined} disabled={!canAnswer} className={myChoice === c ? 'on' : ''} onClick={() => doAnswer(c)}>
              <b>{c}</b>
              <span>
                <MathText text={pad.options![c]!} />
              </span>
              {myChoice === c && <Check size={22} />}
            </motion.button>
          ))}
        </div>
      </div>
    );
  } else {
    const forMe = pad.directedTo === team.id && pad.scene === 'question';
    body = (
      <div className="b-center grow">
        <AnimatePresence mode="wait">
          <motion.div key={forMe ? 'me' : pad.scene} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="b-center">
            <div className="b-big" style={forMe ? { color: team.color } : undefined}>
              {forMe ? (pad.roundType === 'rapid' ? "You're in the hot seat!" : pad.isBonus ? '🎁 Bonus — passed to you!' : 'This question is for you!') : pad.scene === 'question' ? 'Listen to the quizmaster' : pad.scene === 'champion' ? '🏆 Results are in!' : pad.scene === 'break' ? 'Short break' : 'Watch the big screen'}
            </div>
            <p className="b-state">{pad.roundType === 'buzzer' || pad.roundType === 'mcq' ? 'Your buttons appear here when it is time.' : 'Answer out loud for this round.'}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="b-app" style={{ ['--tc' as string]: team.color }}>
      <header className="b-head">
        <div className="b-me">
          <i />
          <b>{team.short}</b>
          <span>{team.name}</span>
        </div>
        <div className="b-score">{pad.scores[team.id] ?? 0}</div>
        <button className="b-out" onClick={() => pick(null)} title="Change team">
          <LogOut size={16} />
        </button>
      </header>
      {status === 'error' && (
        <div className="b-warn">
          <WifiOff size={14} /> {problem === 'no-internet' || !problem ? 'Connection lost — reconnecting…' : padProblem(problem)}
        </div>
      )}
      {body}
    </div>
  );
}
