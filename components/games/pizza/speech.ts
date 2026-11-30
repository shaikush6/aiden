// What the friends say, composed only from registered lines (lib/games/lines/pizza.ts) and number words.
import { lineClip, say } from '@/lib/reading-quest/audio';
import { numberName } from '@/lib/number-land/words';
import { LINES } from '@/lib/games/lines/pizza';
import { PHRASE_MAX, levelSpec, orderPhrase, type Order, type OrderLine } from '@/lib/games/pizza/orders';
import type { Issue } from '@/lib/games/pizza/pizza';
import { TOPPING, type ToppingId } from '@/lib/games/pizza/toppings';

export type Part = Parameters<typeof say>[number];

export const numberClip = (n: number) => lineClip(numberName(n), 'word');

const GREETINGS = [LINES.hello, LINES.rumble, LINES.knock];

/** The friend's hello: the shop's welcome for the first one, a funny hello for the rest. */
export function greetingParts(idx: number, flavor: number): Part[] {
  return [idx === 0 ? LINES.welcome : GREETINGS[(idx + flavor) % GREETINGS.length]];
}

/** The order: spoken in full on levels 1 and 2; from level 3 the friend hands over the ticket to read. */
export function orderParts(order: Order, level: number): Part[] {
  const spec = levelSpec(level);
  if (spec.ticket === 'sum') return [LINES.addTicket];
  if (!spec.speakOrder) return [LINES.readTicket];
  const parts: Part[] = [LINES.iWouldLike];
  order.lines.forEach((l, i) => {
    if (i > 0) parts.push(LINES.and);
    parts.push(orderPhrase(l.topping, l.n));
  });
  parts.push(LINES.please);
  return parts;
}

/** One ticket line read aloud (tap the line): "four fish", or "two plus three tomatoes". */
export function lineParts(line: OrderLine): Part[] {
  if (line.a !== undefined && line.b !== undefined) return [numberClip(line.a), LINES.plus, orderPhrase(line.topping, line.b)];
  return [orderPhrase(line.topping, line.n)];
}

/** An amount of a topping: "five tomatoes", or for more than five, "seven" + "tomatoes". */
export function amountParts(topping: ToppingId, n: number): Part[] {
  if (n >= 1 && n <= PHRASE_MAX) return [orderPhrase(topping, n)];
  return [numberClip(n), TOPPING[topping].plural];
}

/** The hint after a wrong bell, and the guide-strip line that goes with it. */
export function hintParts(issue: Issue): { text: string; parts: Part[] } {
  if (issue.kind === 'extra') return { text: LINES.notOrdered, parts: [LINES.notOrdered] };
  const tail = issue.kind === 'over' ? LINES.tooMany : LINES.notEnough;
  return { text: tail, parts: [LINES.countThe, TOPPING[issue.topping].plural, tail] };
}

export const REACTIONS = [LINES.yum, LINES.delicious, LINES.dance, LINES.best];
