// Everything Pizza Pals says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
import { allOrderPhrases } from '../pizza/orders.ts'
import { TOPPINGS } from '../pizza/toppings.ts'

export const LINES = {
  pitch: 'Make pizzas for hungry friends! Read the order and add the toppings.',
  // A friend walks in.
  welcome: 'Welcome to the pizza shop!',
  hello: 'Hello, chef!',
  rumble: 'Hi! My tummy is rumbling!',
  knock: 'Knock knock! Pizza time!',
  // The order: "I would like" + phrase [+ "and" + phrase] + "please!"
  iWouldLike: 'I would like',
  and: 'and',
  please: 'please!',
  plus: 'plus',
  readTicket: 'Here is my ticket. Can you read it?',
  addTicket: 'Here is my ticket. Can you add it up?',
  tapTicket: 'Tap my ticket to hear it.',
  ringBell: 'Ring the bell when it is ready.',
  // Guide strip.
  cook: 'Add the toppings, then ring the bell!',
  readCook: 'Read the ticket, add the toppings, then ring the bell!',
  // Something is off.
  countThe: 'Hmm, count the',
  tooMany: 'Too many! Take one off.',
  notEnough: 'Not enough yet. Add more.',
  notOrdered: 'Oops! That is not on my ticket.',
  full: 'The pizza is full!',
  watch: 'Watch this.',
  // Happy friends.
  yum: 'Yum! Thank you!',
  delicious: 'Delicious! Here are your coins.',
  dance: 'Mmm! My tummy is doing a happy dance!',
  best: 'Best pizza in the whole world!',
  closed: 'The shop is closed. Great cooking!',
} as const

/** Extra lines built from data (still a fixed, finite list): "three mushrooms" and "mushrooms". */
export const EXTRA: string[] = [...allOrderPhrases(), ...new Set(TOPPINGS.map(t => t.plural))]
