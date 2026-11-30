# Brief for every game builder (read this first)

You are building or overhauling ONE game in the 🎮 GAMES tab of "Aiden", a learning web app for a 5-year-old
(bilingual English/Hebrew, reads simple English words, adds/subtracts to 20, numbers to 100, early times tables).
He plays on an iPad (touch, landscape) and a MacBook (trackpad + keyboard). The parent wants it "fun, special,
easy to play, varied, professional".

Repo: /Users/shai-shalomhadad/Projects/aiden (Next.js 16, React 19, TypeScript, Tailwind 4, framer-motion).

## Read first
- `docs/games-design.md`: the design (section 1 is the design system everyone follows; your game has its own
  section in 2 or 3; section 4.3 is the acceptance checklist).
- `lib/games/types.ts`: the contract (GameDef, GameProps, ShellApi, RoundResult).
- `components/games/GameShell.tsx`: the frame your game plays in. It already provides the full-screen stage, the
  HUD (exit, pips/time bar, score, repeat, pause), the title screen with the level picker, the pause sheet, the
  exit question, the results screen, saving, stickers and the spoken results. DO NOT re-implement any of that.
- `components/games/hooks.ts`: useTimers, useGameLoop, useKeys, useHeldKeys, useStageSize, fitScale,
  useReducedMotion, useIdleHint, useDrag (+ DRAG_LIFT, nearestSlot), seededRandom.
- `lib/sfx.ts`: correct, wrong, pop, combo, fanfare, count, tick, whoosh, bounce, thud, sparkle, place, noteAt.
- `components/reading-quest/ui.tsx`: ChoiceCard, BigButton, useAnswer (right → praise, miss 1 → retry,
  miss 2 → reveal), and `components/reading-quest/Juice.tsx`.
- Look at `components/number-land/Arcade.tsx` and the shell for the visual style (dark arcade stage, chunky
  rounded-3xl buttons with an 8 px bottom "press" border, font-black, big emoji).

## Your game component
- File: `components/games/<id>/index.tsx`, default export `function Game({ level, paused, api, onFinish }: GameProps)`.
  It plays ONE round and calls `onFinish({ score, stars, headline })` exactly once (stars 1..3; a finished round is
  always at least 1 star; headline is short, positive, upper case, e.g. "BRIDGE BUILT!").
- It fills its parent (`h-full w-full`). It must not scroll while playing. Use `useStageSize` and scale to fit.
- While playing, keep the HUD updated: `api.setProgress(done, total)` (or `api.setTimeLeft(f)` for timed games),
  `api.setScore(n)`, `api.celebrate(firstTry)` on each right answer, `api.burst(x, y)` at the point of success,
  `api.setInstruction(text, speak?)` for the guide strip (text must be one of your LINES; pass `speak` if the
  spoken version includes number clips). Action games may call `api.setGuideVisible(false)` during play.
- Respect `paused`: freeze your loop, timers and countdowns while it is true (useGameLoop already does).
- Levels: `level` is 1..N (N is in the registry; see `lib/games/registry.ts`). Also adapt inside a round
  (3 first-try in a row → a bit harder, 2 misses in a row → easier), as described in design §1.7.

## Speech (strict)
- Speak only with `say(...)` from `@/lib/reading-quest/audio` (Kit's voice, Frankie or Todd). Never `speakText`.
- Every sentence you pass to `say()` must be a value in `LINES` or `EXTRA` in `lib/games/lines/<id>.ts` (you own
  that file; keep `pitch`, it is the title-screen line). EXTRA is for finite generated lists (e.g. one line per
  item). Write numbers as words in lines, never digits. No `/` or `[` characters. Never write "says X" or "say X"
  where X is a plain word. Keep lines short and friendly.
- Spoken numbers: `say(LINES.findThis, lineClip(numberName(n), 'word'))` with `numberName` from
  `@/lib/number-land/words` (0 to 100 are already allowlisted as words).
- Reading Quest words (with pictures) are allowlisted too: `LEVELS` from `@/lib/reading-quest/catalog` (each
  level has a `bank` of ParsedWord with `emoji`), spoken with `wordClip(word)`; letter sounds with
  `phonemeClips(phoneme)` (real recordings). Use these instead of inventing word audio.
- Praise: `api.celebrate` + sfx for every right answer; speak praise at most every second time (useAnswer's built-in
  praise is fine for choice-style steps). Voice must never block play; action games speak only between rounds.

## Rules (from the design, non-negotiable)
- Touch AND mouse AND keyboard. Pointer Events only; targets at least 64 × 64 px; every drag has a tap-tap
  alternative; arrows/Space/Enter/number keys as in design §1.8. Drag previews drawn 40 px above the finger.
- Nothing smaller than text-base (16 px) and anything the child needs is much bigger. No hover-only info.
- No red, no ✗, no "game over", no failure screen: a miss wobbles (amber), a second miss shows the answer.
- Rounds last 1 to 3 minutes. Original game: no copying a commercial game's characters, names or look.
- Emoji, SVG, CSS, framer-motion or <canvas> only. No downloaded assets.
- Memory discipline: every rAF, timer, listener and audio is cleaned up on unmount (use the hooks). Per-frame
  positions live in refs/canvas/transforms, not React state.
- Put pure game logic (generators, solvers, physics step) in `lib/games/<id>/` so it can be tested without React.
  Export `validate<Name>(): string[]` from `lib/games/<id>/validate.ts` returning problems (e.g. every generated
  puzzle is solvable and has one answer, lines have no digits). It will be wired into `npm run quest:check`.

## Files you may touch
- Create/edit: `components/games/<id>/**`, `lib/games/<id>/**`, `lib/games/lines/<id>.ts`.
- Read anything. Do NOT edit any other file (not the shell, hooks, registry, lines.ts, allowlist, progress, page,
  other games, or the original space components). Other builders are working in parallel. If you need a shared
  change, describe it in your final report instead.

## Checking your work
- `npx tsc --noEmit` and `npx eslint components/games/<id> lib/games/<id> lib/games/lines/<id>.ts`. Errors in
  other builders' files may show up while they work: ignore those, fix yours.
- Test pure logic with a quick script: `node --experimental-strip-types --no-warnings your-script.ts` (put scratch
  scripts outside the repo or delete them).
- Do NOT start the dev server, open a browser, run `npm run build`, commit or push.

## Final report (your reply)
Files created; how it plays (touch, mouse, keyboard); what each level adds; number of lines; what you verified;
known limitations; any shared change you need.
