// Each account gets $15 to spend on the paid AI features (the voice, Mimi, and story writing).
// Costs are worked out on the server from what each request actually used, at OpenAI's list prices.
// Spending is kept in millionths of a dollar so it adds up exactly.
import { kvDel, kvGet, kvIncr, kvSet } from './kv.ts'

export const QUOTA_USD = 15
const MICRO = 1_000_000

/** OpenAI list prices in dollars per million tokens (checked December 2026). */
export const PRICES = {
  tts: { textIn: 0.6, audioOut: 20, textOut: 2.4 },           // gpt-realtime-2.1-mini
  chat: { in: 0.1, out: 0.5 },                                // gpt-6-luna
}

const spentKey = (u: string) => `aiden:spent:${u}`
const quotaKey = (u: string) => `aiden:quota:${u}`

/** This account's budget: $15, unless the admin topped it up. */
export async function quotaUsd(username: string): Promise<number> {
  const custom = Number(await kvGet(quotaKey(username)))
  return custom > 0 ? custom : QUOTA_USD
}

/** Admin: set this account's budget (in dollars). */
export async function setQuotaUsd(username: string, usd: number): Promise<void> {
  const value = Math.round(Math.min(1000, Math.max(0, usd)) * 100) / 100
  if (value === QUOTA_USD) await kvDel(quotaKey(username))
  else await kvSet(quotaKey(username), String(value))
}

/** Admin: forget what this account has spent, so the whole budget is available again. */
export async function resetSpent(username: string): Promise<void> {
  await kvDel(spentKey(username))
}

/** Admin: remove every money record of an account that is being deleted. */
export async function forgetMoney(username: string): Promise<void> {
  await Promise.all([kvDel(spentKey(username)), kvDel(quotaKey(username))])
}

export async function spentUsd(username: string): Promise<number> {
  return Number((await kvGet(spentKey(username))) ?? 0) / MICRO
}

export async function remainingUsd(username: string): Promise<number> {
  const [quota, spent] = await Promise.all([quotaUsd(username), spentUsd(username)])
  return Math.max(0, quota - spent)
}

/** Add a cost to this account. Returns what is left. */
export async function charge(username: string, usd: number): Promise<number> {
  if (!(usd > 0)) return remainingUsd(username)
  const [total, quota] = await Promise.all([kvIncr(spentKey(username), usd * MICRO), quotaUsd(username)])
  return Math.max(0, quota - total / MICRO)
}

// ---------- what each kind of request costs ----------

/** Token counts that the Realtime API reports for one spoken line. */
export interface SpeechTokens {
  textIn: number
  audioOut: number
  textOut: number
}

/**
 * Speech: charged from the token counts OpenAI reports. If a response comes back without them, the cost is
 * estimated instead: the audio is 24 kHz 16-bit mono WAV (48,000 bytes a second), at about 1,250 audio
 * tokens a minute (the old speech model's rate, an assumption for the new one), and the text in is the words
 * plus the voice instructions, about 4 characters a token.
 */
export function ttsCost(tokens: SpeechTokens | null, audioBytes: number, textChars: number): number {
  const t = tokens ?? { textIn: textChars / 4, audioOut: (audioBytes / 48_000 / 60) * 1250, textOut: 0 }
  return (t.textIn * PRICES.tts.textIn + t.audioOut * PRICES.tts.audioOut + t.textOut * PRICES.tts.textOut) / MICRO
}

/**
 * ElevenLabs: one credit per character. Credits come with the monthly plan (Creator: about 131,000 for $22),
 * so a character costs about $0.00017.
 */
export const ELEVEN_USD_PER_CHAR = 0.00017
export function elevenCost(chars: number): number {
  return chars * ELEVEN_USD_PER_CHAR
}

export function chatCost(promptTokens: number, completionTokens: number): number {
  return (promptTokens * PRICES.chat.in + completionTokens * PRICES.chat.out) / MICRO
}

/**
 * Mimi is an ElevenLabs voice agent, billed by the minute (voice and the model behind her together).
 * About 10 cents a minute on the Pro plan; rounded up so the budget errs on the safe side.
 */
export const MIMI_USD_PER_MINUTE = 0.12

/** Charged when a Mimi session starts (her first minute), so a session is never free even if the minute pings never arrive. */
export const MIMI_START_USD = MIMI_USD_PER_MINUTE
