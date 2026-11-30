// Math shields: the mothership shows a sum and three answer pods. Pure, seedable, testable.
//   add10     zones 1-2: add to 10
//   addsub20  zones 3-4: add and subtract to 20
//   doubles   zone 5: doubles (6 + 6)
//   times     zone 6: early times tables (×2, ×5, ×10)
// heat 0..2 moves inside the tier (3 first-try answers in a row → up, 2 misses in a row → down).
import type { Question } from './types.ts';

export type MathTier = 'add10' | 'addsub20' | 'doubles' | 'times';
export type Heat = 0 | 1 | 2;

const ADD10_MAX = [5, 8, 10];
const ADDSUB_MAX = [10, 15, 20];
const DOUBLE_MAX = [5, 8, 10];

const int = (rng: () => number, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

function core(tier: MathTier, heat: Heat, rng: () => number): Pick<Question, 'a' | 'b' | 'op' | 'answer'> {
  switch (tier) {
    case 'add10': {
      const max = ADD10_MAX[heat];
      const a = int(rng, 1, max - 1);
      const b = int(rng, 1, max - a);
      return { a, b, op: '+', answer: a + b };
    }
    case 'addsub20': {
      const max = ADDSUB_MAX[heat];
      if (rng() < 0.5) {
        const a = int(rng, 1, max - 1);
        const b = int(rng, 1, max - a);
        return { a, b, op: '+', answer: a + b };
      }
      const a = int(rng, 2, max);
      const b = int(rng, 1, a - 1);
      return { a, b, op: '-', answer: a - b };
    }
    case 'doubles': {
      const n = int(rng, 1, DOUBLE_MAX[heat]);
      return { a: n, b: n, op: '+', answer: n + n };
    }
    case 'times': {
      const tables = heat === 0 ? [2, 10] : [2, 5, 10];
      const table = tables[int(rng, 0, tables.length - 1)];
      const n = int(rng, 1, heat === 2 ? 10 : 5);
      return { a: n, b: table, op: '×', answer: n * table };
    }
  }
}

/** Two wrong answers that are close enough to make him think (never negative, never the answer). */
function distractors(q: Pick<Question, 'b' | 'op' | 'answer'>, rng: () => number): number[] {
  const steps = q.op === '×' ? [q.b, -q.b, 1, -1] : [1, -1, 2, -2];
  const cands = steps.map(s => q.answer + s).filter(v => v >= 0 && v <= 100 && v !== q.answer);
  // shuffle, then take the first two distinct
  for (let i = cands.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cands[i], cands[j]] = [cands[j], cands[i]];
  }
  const out: number[] = [];
  for (const c of cands) if (!out.includes(c)) out.push(c);
  let extra = q.answer + 3;
  while (out.length < 2) { if (!out.includes(extra) && extra !== q.answer) out.push(extra); extra++; }
  return out.slice(0, 2);
}

/** A new question. `easy` forces the smallest numbers (after two misses in a row); `avoid` prevents a repeat. */
export function makeQuestion(tier: MathTier, heat: Heat, rng: () => number = Math.random, avoid?: Question | null, easy = false): Question {
  let base = core(tier, easy ? 0 : heat, rng);
  for (let i = 0; i < 8 && avoid && base.a === avoid.a && base.b === avoid.b && base.op === avoid.op; i++) {
    base = core(tier, easy ? 0 : heat, rng);
  }
  const options = [base.answer, ...distractors(base, rng)];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { ...base, options };
}

/** The sum as it is written on the mothership, e.g. "7 + 5". */
export function questionText(q: Question): string {
  return `${q.a} ${q.op} ${q.b}`;
}

/** True when a question follows its tier's rules (used by the validator). */
export function fitsTier(q: Question, tier: MathTier): boolean {
  const ok = (q.op === '+' ? q.a + q.b : q.op === '-' ? q.a - q.b : q.a * q.b) === q.answer;
  if (!ok || q.answer < 0) return false;
  switch (tier) {
    case 'add10': return q.op === '+' && q.answer <= 10 && q.a >= 1 && q.b >= 1;
    case 'addsub20': return (q.op === '+' || q.op === '-') && q.a <= 20 && q.answer <= 20 && q.b >= 1;
    case 'doubles': return q.op === '+' && q.a === q.b && q.a <= 10;
    case 'times': return q.op === '×' && [2, 5, 10].includes(q.b) && q.a >= 1 && q.a <= 10;
  }
}
