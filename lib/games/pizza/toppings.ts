// The toppings and the hungry friends of Pizza Pals. Pure data, no React.

export type ToppingId = 'corn' | 'egg' | 'fish' | 'ham' | 'nut' | 'mushroom' | 'olive' | 'pepper' | 'tomato' | 'pineapple'

export interface Topping {
  id: ToppingId
  /** The word on the ticket (singular, short). */
  word: string
  /** Spoken for "count the …" and for amounts above one. */
  plural: string
  emoji: string
  /** Short, sound-it-out words: the only ones the reading levels put on a ticket. */
  decodable: boolean
}

export const TOPPINGS: Topping[] = [
  { id: 'corn', word: 'corn', plural: 'corn', emoji: '🌽', decodable: true },
  { id: 'egg', word: 'egg', plural: 'eggs', emoji: '🥚', decodable: true },
  { id: 'fish', word: 'fish', plural: 'fish', emoji: '🐟', decodable: true },
  { id: 'ham', word: 'ham', plural: 'hams', emoji: '🥓', decodable: true },
  { id: 'nut', word: 'nut', plural: 'nuts', emoji: '🌰', decodable: true },
  { id: 'mushroom', word: 'mushroom', plural: 'mushrooms', emoji: '🍄', decodable: false },
  { id: 'olive', word: 'olive', plural: 'olives', emoji: '🫒', decodable: false },
  { id: 'pepper', word: 'pepper', plural: 'peppers', emoji: '🫑', decodable: false },
  { id: 'tomato', word: 'tomato', plural: 'tomatoes', emoji: '🍅', decodable: false },
  { id: 'pineapple', word: 'pineapple', plural: 'pineapples', emoji: '🍍', decodable: false },
]

export const TOPPING: Record<ToppingId, Topping> = Object.fromEntries(TOPPINGS.map(t => [t.id, t])) as Record<ToppingId, Topping>

/** The hungry friends: an animal and the colour of the circle behind it. */
export interface Friend { emoji: string; tint: string }

export const FRIENDS: Friend[] = [
  { emoji: '🐼', tint: 'bg-emerald-200' },
  { emoji: '🐻', tint: 'bg-sky-200' },
  { emoji: '🐸', tint: 'bg-pink-200' },
  { emoji: '🐷', tint: 'bg-lime-200' },
  { emoji: '🐵', tint: 'bg-violet-200' },
  { emoji: '🦁', tint: 'bg-teal-200' },
  { emoji: '🐰', tint: 'bg-amber-200' },
  { emoji: '🐨', tint: 'bg-orange-200' },
  { emoji: '🐯', tint: 'bg-indigo-200' },
  { emoji: '🐮', tint: 'bg-cyan-200' },
  { emoji: '🐔', tint: 'bg-fuchsia-200' },
  { emoji: '🐧', tint: 'bg-yellow-200' },
  { emoji: '🦒', tint: 'bg-rose-200' },
  { emoji: '🐙', tint: 'bg-emerald-200' },
]
