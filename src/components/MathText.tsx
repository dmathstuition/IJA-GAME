/**
 * Lightweight maths formatting for question text — no LaTeX engine needed.
 *   x^2   x^{n+1}   H_2O   x_{max}   sqrt(2)   sqrt{x+1}   frac{1}{2}   √9
 * Blanks like "____" and ordinary text are left alone.
 */
import type { ReactNode } from 'react';

const MATHY = /[\^_]|sqrt|frac|√/;
export const hasMath = (s: string) => MATHY.test(s);

/** Read a {…} or (…) group starting at s[i]; returns [inner, indexAfter] or null. */
function group(s: string, i: number): [string, number] | null {
  const open = s[i];
  const close = open === '{' ? '}' : open === '(' ? ')' : null;
  if (!close) return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === open) depth++;
    else if (s[j] === close && --depth === 0) return [s.slice(i + 1, j), j + 1];
  }
  return null;
}

/** The argument of ^ or _: a group, a (signed) number, or one letter. */
function arg(s: string, i: number): [string, number] | null {
  const g = s[i] === '{' || s[i] === '(' ? group(s, i) : null;
  if (g) return g;
  const m = /^-?\d+(\.\d+)?|^[A-Za-z]/.exec(s.slice(i));
  return m ? [m[0], i + m[0].length] : null;
}

function parse(s: string, key = 'm'): ReactNode[] {
  const out: ReactNode[] = [];
  let buf = '';
  let k = 0;
  const flush = () => {
    if (buf) out.push(buf), (buf = '');
  };
  for (let i = 0; i < s.length; ) {
    const ch = s[i];
    const prev = s[i - 1] ?? ' ';
    // superscript / subscript: only right after a letter, digit or bracket, and never in "____" blanks
    if ((ch === '^' || ch === '_') && /[\p{L}\p{N})\]}]/u.test(prev) && s[i + 1] !== ch) {
      const a = arg(s, i + 1);
      if (a) {
        flush();
        const inner = parse(a[0], `${key}${k}`);
        out.push(ch === '^' ? <sup key={`${key}${k++}`}>{inner}</sup> : <sub key={`${key}${k++}`}>{inner}</sub>);
        i = a[1];
        continue;
      }
    }
    // sqrt(…) / sqrt{…} / √(…) / √x
    const sq = s.startsWith('sqrt', i) && (s[i + 4] === '(' || s[i + 4] === '{') ? 4 : ch === '√' ? 1 : 0;
    if (sq) {
      const a = s[i + sq] === '(' || s[i + sq] === '{' ? group(s, i + sq) : arg(s, i + sq);
      if (a) {
        flush();
        out.push(
          <span key={`${key}${k++}`} className="mx-sqrt">
            <span className="mx-rad">√</span>
            <span className="mx-under">{parse(a[0], `${key}${k}`)}</span>
          </span>,
        );
        i = a[1];
        continue;
      }
    }
    // frac{a}{b}  (also \frac)
    const fr = s.startsWith('\\frac{', i) ? 5 : s.startsWith('frac{', i) ? 4 : 0;
    if (fr) {
      const num = group(s, i + fr);
      const den = num && s[num[1]] === '{' ? group(s, num[1]) : null;
      if (num && den) {
        flush();
        out.push(
          <span key={`${key}${k++}`} className="mx-frac">
            <span>{parse(num[0], `${key}${k}n`)}</span>
            <span>{parse(den[0], `${key}${k}d`)}</span>
          </span>,
        );
        i = den[1];
        continue;
      }
    }
    buf += ch;
    i++;
  }
  flush();
  return out;
}

export function MathText({ text }: { text: string }) {
  if (!text || !hasMath(text)) return <>{text}</>;
  // One wrapper element, so flex containers treat the formula as a single run of text.
  return <span className="mx">{parse(text)}</span>;
}
