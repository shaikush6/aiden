# Aiden GAMES: design document

Status: design only, nothing implemented. Written after reading the current code (file references are given so each finding can be checked).

Player: a 5-year-old, bilingual English/Hebrew, knows his letters, reads simple English words, adds and subtracts to 20, counts to 100, starting times tables. Devices: iPad (touch, landscape) and MacBook (trackpad + keyboard).

Contents

1. Design direction and design system for the 🎮 GAMES tab
2. Overhaul plan for the 8 existing games
3. Eight new games, ranked
4. Build order and shared components

---

## 1. Design direction and design system

### 1.1 The idea in one line

**"The Playground": one bright room where every game is a toy on a shelf, and every toy opens full screen, talks first, and is playable within three seconds without reading.**

Three rules decide every detail below:

1. **Talk, show, then play.** Each game opens with one spoken sentence and a moving demo of the one gesture it needs. No written instructions are ever required.
2. **Nothing is small.** The smallest thing he can touch is 64 px. The existing games break this constantly (16 px badges, 32 px stars, 9 px labels).
3. **Never a dead end.** No "game over", no red crosses, no "keep practicing". A miss wobbles, a second miss gets help, and every round ends with at least one star.

### 1.2 Decisions I am making (and two for the parent)

Made:

- Games run **full screen** (`fixed inset-0`), covering the app header and tab bar. Today the games sit in a 340 to 670 px box in the middle of a scrolling page with the tab bar one stray tap away. Full screen is the single biggest quality jump available.
- All game speech goes through the allow-listed `say()` path (Frankie/Todd), not `speakText()` with string templates. The existing space games build sentences like `` `Tap all the ${t}s!` `` (`RocketCount.tsx:123`); those become fixed registered lines plus number-word clips.
- One score rule everywhere: **higher is better**, 0 to 3 stars per round, always at least 1 star for finishing.

For the parent to confirm (recommendation first):

- **Tab bar.** There are already 8 tabs and each is `flex-1`; a ninth makes them cramped on a phone. Recommendation: **🎮 GAMES replaces 🧠 BRAIN** in the bar and Brain Games becomes one game ("Brain Quiz") inside the hub. Alternative: add a ninth tab. Engineer note: the tab id `prep` may be stored in the admin `hiddenTabs` config (`lib/app-config`), so keep `prep` as a valid id that redirects to `games`.
- **Space games.** Recommendation: they appear in the hub's SPACE shelf **and** stay reachable from the Space tab, using the same card and the same components (one registry, two entry points).

### 1.3 Visual language

**Palette.** One dark "arcade" base for chrome, one saturated colour per shelf. All are existing Tailwind colours, so no new tokens are needed beyond the names.

| Token | Use | Value |
|---|---|---|
| `stage-base` | hub and game background | `from-slate-900 via-indigo-950 to-violet-950` (the Math Arcade look, `Arcade.tsx:45`) |
| `shelf-action` | action/aim/timing games | `from-rose-400 to-orange-500` |
| `shelf-think` | logic/memory/coding | `from-sky-400 to-indigo-500` |
| `shelf-make` | build/draw/cook | `from-emerald-400 to-teal-500` |
| `shelf-space` | the space games | `from-violet-500 to-fuchsia-600` |
| `gold` | stars, best scores, new-best ribbon | `yellow-300` on `yellow-950` text |
| `good` | right answer | `emerald-400`, ring `emerald-300` |
| `oops` | miss (never red) | `amber-300` wobble; no red, no ✗ |
| `ink` | text on dark | `white`, secondary `white/70` |

Light games (pizza, bridge, garden) paint their own bright scene inside the stage; the chrome around them stays dark so every game feels like the same console.

**Type.** Nunito is already loaded (`app/layout.tsx`). Use weight 900 only (`font-black`) in games.

| Role | Size | Notes |
|---|---|---|
| Game numerals / letters in play | `text-5xl` to `text-7xl` | the thing he must read |
| Titles, results headline | `text-4xl` | |
| Buttons | `text-2xl` | |
| HUD numbers | `text-2xl` | |
| Smallest allowed text | `text-base` (16 px) | parent-facing only; nothing a child needs is this small |

Banned: `text-xs`, `text-[9px]`, `text-[10px]`, `text-sm` for anything in a game. (Current count in the space games alone: more than 20 uses.)

**Shape.** Chunky and soft, matching `BigButton`/`ChoiceCard` (`reading-quest/ui.tsx`): `rounded-3xl`, 4 px border, **8 px bottom border** as the "press" edge, drop shadow. Pressing moves the element down 4 px and shrinks the bottom border (a physical button). Cards `rounded-[2rem]`.

**Motion.**

| Event | Motion | Duration |
|---|---|---|
| Press | scale 0.94 + 4 px down | 80 ms |
| Appear | spring up from 20 px, stagger 60 ms | 250 ms |
| Right | pop 1 → 1.18 → 1, 8-particle burst, star flies to HUD | 500 ms |
| Miss | horizontal wobble ±10 px, amber flash | 400 ms |
| Idle hint | soft pulse on the next useful thing, only after 6 s idle | loop |
| Screen change | slide 40 px + fade | 250 ms |

Rule: idle hints are the **only** thing allowed to pulse. Today the next star in Star Connect pulses permanently, which plays the game for him. Honour `prefers-reduced-motion` (drop bursts and idle bobbing).

### 1.4 The hub

Information architecture: **shelves by how a game feels, not by school subject.** A 5-year-old chooses "the shooting one" or "the cooking one", not "math".

```
┌────────────────────────────────────────────────────────────────────┐
│ 🎮 GAMES                              ⭐ 47   📒 12/40   🔊        │
├────────────────────────────────────────────────────────────────────┤
│ ┌──────────────── TODAY'S GAME ───────────────┐  ┌───────────────┐ │
│ │ 🦫   BEAVER BRIDGE            🎁 bonus star │  │ 📒 STICKERS   │ │
│ │      (big animated art)        [ ▶ PLAY ]   │  │ 🦫 🤖 🍕 ░ ░ ░ │ │
│ └─────────────────────────────────────────────┘  └───────────────┘ │
│ ⚡ ACTION                                                          │
│ [🚀 Galaxy  ] [☄️ Rocket ] [🎣 Lagoon ] [⛳ Marble ] [🥁 Beat   ]  │
│ 🧩 THINK                                                           │
│ [🤖 Robo    ] [🥕 Garden ] [🧠 Memory ] [📏 Sorter ] [❓ Quiz   ]  │
│ 🎨 MAKE                                                            │
│ [🦫 Bridge  ] [🍕 Pizza  ] [🐌 Trails ] [⭐ Stars  ] [🪐 Orbits ]  │
│ 🧪 LAB:  [🌍 Day & Night]                                          │
└────────────────────────────────────────────────────────────────────┘
```

- **Shelves**: ⚡ ACTION, 🧩 THINK, 🎨 MAKE, plus the single-item 🧪 LAB. Each shelf is one row; on iPad landscape 5 cards fit, on a phone the row becomes a 2-column grid. No horizontal scrolling carousels (a 5-year-old loses things that scroll sideways).
- **Game card** (min 180 × 200 px):

```
┌──────────────────┐
│ NEW        🏆 120│   NEW badge (yellow pill) top-left, best score top-right
│                  │
│       🦫         │   emoji or small SVG scene, gently bobbing, 72 px+
│                  │
│  BEAVER BRIDGE   │   title, text-xl, max 2 words per line
│   ⭐ ⭐ ☆        │   best stars at the current level
└──────────────────┘
```

  - Whole card is the button. Tap = go to the game's title screen, which speaks the pitch. No separate "PLAY ▶" pill inside the card (the current `GameCard` has both, which reads as two targets).
  - No subtitle text on the card. The pitch is spoken on the title screen.
  - Keyboard: arrow keys move a visible focus ring between cards, Enter/Space opens.
- **NEW badge**: shown until the game has been played 2 times (`plays < 2`). Not date-based, so it works whenever he first sees it.
- **Today's game**: chosen deterministically from the date (hash of `YYYY-MM-DD`) among the 5 least-played games. Finishing one round of it gives one bonus star and marks it done (card shows ✅). One per day; no streak counter, no punishment for missing a day.
- **Totals**: ⭐ total stars (sum over games) and 📒 sticker count in the hub header.
- **Sticker book**: a panel listing every game's 3 stickers; unearned ones are grey silhouettes. Tapping an earned sticker makes it bounce and says the game's name.
- **Hub voice**: on first open of the day, one line: "Pick a game!". Nothing else auto-speaks in the hub.

### 1.5 Shared in-game chrome (`GameShell`)

Every game is rendered inside one shell so pause, sound, exit, progress and results behave identically.

```
┌────────────────────────────────────────────────────────────────────┐
│ [✖]  🦫 BEAVER BRIDGE     ● ● ● ○ ○ ○     ⭐ 4      [🔊] [⏸]      │  64 px HUD
├────────────────────────────────────────────────────────────────────┤
│                                                                    │
│                            STAGE                                   │
│          (fills the rest; games never scroll while playing)        │
│                                                                    │
├────────────────────────────────────────────────────────────────────┤
│  🦊 "Fill the gap!"                               (optional tray)  │  guide strip
└────────────────────────────────────────────────────────────────────┘
```

- **✖ exit** (top-left, 64 px): during a round asks one picture question, "Stop playing?" with two big buttons 🏠 / ▶. Outside a round it leaves at once. Progress so far is saved either way (the Arcade already does save-on-exit, `Arcade.tsx:131`).
- **Progress pips** (centre): one per step in the round, max 10. Timed games show a shrinking bar instead.
- **⭐ score** (right): target of the flying-star animation (reuse `useJuice`).
- **🔊 repeat**: replays the current instruction. Key `R`.
- **⏸ pause**: freezes the loop and audio, shows a big ▶. Key `Esc` or `P`. The shell also pauses automatically on `visibilitychange` and window `blur`.
- **Sound**: reuse the existing `SoundSwitches compact` (voice / music) inside the pause sheet rather than adding another toggle to the HUD.
- **Guide strip**: Kit the fox (`Guide` from `reading-quest/ui.tsx`) with the current instruction. Action games on canvas hide the strip during play and show Kit only on title, pause and results.

Screens every game has, provided by the shell:

1. **Title**: big art, game name, level picker if any (max 5 big numbered buttons with stars under each; locked ones show 🔒), a **demo loop** (a ghost hand performing the one gesture), and one huge ▶ button. Speaks the pitch line. Space/Enter starts.
2. **Play**.
3. **Results**:

```
              🦫
        ⭐   ⭐   ☆          stars pop in one by one (sfx.count pitch rising)
       BRIDGE BUILT!
     score 8      🏆 best 9   ("NEW BEST!" ribbon when beaten)
   🎁 NEW STICKER  🪵         (only when earned)

   [ 🔁 AGAIN ]   [ ➡ NEXT ]   [ 🏠 ]
```

   - AGAIN is the default focus (Enter). NEXT appears when a harder level is unlocked. Headline copy is always positive and never grades him ("BRIDGE BUILT!", "ALL FED!").
   - Confetti only for 3 stars or a new best, not every time (today every game fires 250 to 300 pieces on every finish).
   - Spoken: one of three lines by star count (see shared lines).

**Rewards.**

- **Stars**: 0 to 3 per round. 1 = finished, 2 = at least 60% first-try, 3 = at least 90% first-try (each game may define its own equivalent, e.g. strokes in golf). Best stars per level are kept.
- **Stickers**: 3 per game: 🥉 first finished round, 🥈 three stars on any level, 🥇 three stars on the top level. Emoji-based, shown in the sticker book.
- **Trophies**: no separate system. The 🥇 sticker is the trophy. (One reward currency he can count is better than three he cannot.)

### 1.6 Feedback and juice standard

| Moment | Visual | Sound (`lib/sfx.ts`) | Voice |
|---|---|---|---|
| Any tap on a live thing | press motion | `pop` | none |
| Right | pop + burst + flying star | `correct` | random praise (existing `KIT_PRAISE`), at most every 2nd time |
| 3 / 5 / 7 streak | "COMBO" banner (`useJuice`) | `combo` | none |
| Miss 1 | amber wobble | `wrong` (already soft) | random retry (`KIT_RETRY`) |
| Miss 2 | the answer glows / demonstrates itself | none | "Watch this." then the game shows it |
| Level up inside a round | banner ⬆️ | `fanfare` | "Level up!" |
| Round end | results screen | `fanfare` | results line |

- Voice must never block play. Action games speak only between rounds.
- Do not queue praise: if speech is still running, skip the new praise line.
- New sfx needed (same `note()` synth, add to `lib/sfx.ts`): `tick` (timer/step), `whoosh` (launch, noise burst), `bounce`, `thud` (soft low), `sparkle` (sticker), `place` (snap into a slot), plus `noteAt(freq, when)` for the rhythm game.

### 1.7 Difficulty and adaptivity standard

Every game uses the same small model so the engineer writes it once (`useAdaptive`).

- Each game has **levels 1..N** (N ≤ 6). The highest unlocked level is saved. A level unlocks when the previous one is finished with 2+ stars.
- Inside a round a hidden **heat** value moves within the level's range: 3 first-try successes in a row → slightly harder (more items, faster, bigger numbers); 2 misses in a row → easier, and the next item is a guaranteed-easy one. This mirrors the Arcade's `TIER_UP`/`TIER_DOWN`.
- **Help ladder**, identical everywhere: 6 s idle → pulse hint; miss 1 → retry; miss 2 → show the answer and move on without a first-try star (`useAnswer` already implements this for choice games).
- **Round length**: 60 to 150 seconds or 5 to 10 steps. Timers, where they exist, never end in failure: time running out just ends the round with what he scored.
- **Starting level** for a new game is 1 for everyone, but level 1 must be finishable in under a minute by this child so he reaches his real level in two or three rounds.

### 1.8 Input model (every game must pass this checklist)

Pointer:

- Use Pointer Events only (`pointerdown/move/up/cancel`), never separate mouse and touch handlers. Act on `pointerdown` for action games, on click for menus.
- Stage has `touch-action: none; user-select: none; -webkit-touch-callout: none` and blocks the context menu. Use `setPointerCapture` for drags.
- Minimum target 64 × 64 px with 12 px gaps. If the art is smaller, the hit area is still 64 px (transparent padding or an invisible SVG stroke).
- **Every drag has a tap alternative**: tap the thing (it lifts and glows), tap the place. Both work at all times. Dragged items are drawn 40 px **above** the finger so the finger does not hide them.
- Drops snap to the nearest valid slot within 48 px. A bad drop glides the item home; it never vanishes.
- No hover-only information. Hover may add a highlight, nothing more.
- No double-tap, long-press, pinch or two-finger gestures.

Keyboard (laptop):

| Key | Meaning everywhere |
|---|---|
| Arrow keys | move the character / move the focus ring |
| Space or Enter | the main action (pick, place, shoot, go) |
| 1 to 9 | choose the nth option when options are shown in a row |
| Backspace | undo the last placement where undo exists |
| R | repeat the instruction |
| Esc or P | pause |

- A visible 4 px yellow focus ring whenever the keyboard was the last input; hide it after a pointer event.
- Key listeners are attached on mount of the play screen and removed on unmount; keys are cleared on `blur` (the blaster already does this, `laser-blaster/index.tsx:167`).

Layout:

- Stage is designed on a 16:10 logical grid and scaled to fit (letterboxed). Canvas games use a logical 800 × 500 space and cap device-pixel-ratio at 2.
- Phone portrait (≥ 320 px wide): HUD collapses to ✖, score, ⏸; trays move under the stage; DOM games reflow to fewer columns; canvas games letterbox. Nothing may overflow horizontally.
- Use `100dvh`, not `100vh` (iPad Safari toolbar).

### 1.9 Technical standard

- **Registry** `lib/games/registry.ts`: one `GameDef` per game: `{ id, title, emoji, shelf, tint, levels, stickers, lines, load: () => import(...) }`. The hub, the Space tab, the sticker book and the allow-list all read from it.
- **Lines** `lib/games/lines.ts`: every sentence below, exported as `gamesScripts()` and merged in `lib/reading-quest/allowlist.ts` next to `numberLandScripts()` (voiced with `asKit`/`asNarrator`). Number words are already allow-listed (`NUMBER_TEXT`, kind `word`); compose "Find" + number clip with `say(a, b)` rather than interpolating text. Run the existing allow-list validators after adding lines.
- **Save** in `ProfileData` (`lib/profile/merge.ts`), merged like everything else (only grows):

```ts
export interface GameStat { best: number; stars: Record<number, number>; level: number; plays: number }
export interface GamesSave {
  v: 1
  stats: Record<string, GameStat>      // by game id; stars = best stars per level
  stickers: string[]                   // "bridge:1", "bridge:2" ...
  daily: { day: string; done: boolean } // YYYY-MM-DD
}
// merge: stats field-wise max, stickers union, daily: later day wins, same day → done = a || b
```

  Add `parseGames`, `mergeGames`, a case in `lib/profile/validate.ts`, and the local store (same external-store pattern as `number-land/progress.ts`). Galaxy Command keeps its existing `blaster` save; the hub reads its best score from there.
- **Loop discipline**: one `useGameLoop(step)` hook owns `requestAnimationFrame`: clamps `dt` to 50 ms, stops on pause/hidden/unmount. Game logic is a pure `step(state, dt, input)` function with no React in it, so it can be tested headlessly (the embedded preview browser throttles rAF, see project memory). Positions that change every frame are written to refs/transforms or canvas, **not** to React state (RocketCount currently calls `setAsteroids` 60 times a second).
- **Timers**: one `useTimers()` hook returning `after(ms, fn)`; all pending timers are cleared on unmount. Several existing games leak `setTimeout`s (listed in section 2).
- **Particles**: one shared `<Burst>` layer (single canvas, max 120 particles) instead of a `react-confetti` instance per game. Keep `react-confetti` only on the results screen.

### 1.10 Shared spoken lines (all games)

```
Pick a game!
Today's game!
Ready? Go!
Watch this.
Level up!
You finished! One star!
Great playing! Two stars!
Wow! Three stars!
New best score!
You won a new sticker!
Stop playing?
```

Praise and retry reuse the existing `KIT_PRAISE` / `KIT_RETRY` / narrator sets.

---

## 2. Overhaul plan for the existing games

Common problems found in all seven space games (fix once through `GameShell`):

- Played inside a small box on a scrolling page: stage widths are capped at `max-w-xs` (320 px), `max-w-[340px]`, `max-w-md` or `max-w-2xl` even on an iPad.
- Back button is a tiny text link (`text-sm`, "← BACK"); no pause; no repeat-instruction button.
- Instructions are written paragraphs he cannot read ("A voice will say a number. Tap all the asteroids with that number!").
- No `sfx` at all outside Galaxy Command; feedback is text ("✗ TRY AGAIN!" in red, "Wrong star!").
- No keyboard support outside Galaxy Command.
- Nothing is saved (only Galaxy Command has a save); no best score, no stars.
- Each game mounts its own `react-confetti` and its own window-resize listener.
- Sentences are built with string templates and sent through `speakText`.

Priority key: **M** = must, **S** = should, **N** = nice.

### 2.1 Galaxy Command (canvas shooter, `components/space/laser-blaster/`)

The best game in the app: real engine, zones, bosses, weapons, save. It needs polish and access, not a rewrite.

Problems found

- Canvas is capped at `max-w-2xl` (672 px) on a 1180 px iPad.
- Touch steering puts the ship exactly under the finger (`engine.ts:210`), so his hand hides the ship and what is in front of it.
- Shooting needs a held finger or held Space. Holding Space while steering with arrows is a lot for a 5-year-old.
- Menu has two pickers before play with unreadable labels: zone names at `text-[9px]`, weapon descriptions at `text-[10px]`, key help at `text-xs`.
- HUD: hearts `text-lg`, weapon buttons 48 px with a 9 px key badge, pause/mute 44 px.
- Name mismatch: the card says GALAXY COMMAND, the menu says LASER BLASTER.
- Losing all hearts is a real game over (`mode = 'gameover'`); copy is kind, but he loses the zone.
- Zero learning content.
- No auto-pause when the tab is hidden.

Changes

- **M** Run in `GameShell` full screen; scale the canvas to fit, DPR capped at 2.
- **M** Touch: ship flies **90 px to the right of / ahead of the finger** (or relative drag: ship moves by the finger's delta). Auto-fire is ON by default for touch and keyboard; Space becomes "super shot" (the charged weapon). A setting in pause turns auto-fire off for older players.
- **M** Replace the menu with a **mission map**: six planets on a path, stars under each, the next one pulsing after idle, one big LAUNCH button that defaults to the next unfinished zone. Weapon choice moves into the game (already possible with 1 to 4) and to a row of 64 px buttons under the canvas.
- **M** HUD at standard sizes: hearts 28 px+, 64 px weapon/pause buttons, drop the key badges on touch devices.
- **M** No game over: at zero hearts the ship "recharges" (2 s bubble, hearts refill to 3, score multiplier resets) once per zone; a second wipe ends the zone with 1 star and "Great flying!" instead of failing it.
- **S** **Math shields on bosses**: the mothership shows a sum (e.g. `7 + 5`) and three shield pods with answers. Shooting the right pod drops the shield for 6 s; a wrong pod just boings. Sums scale by zone: zone 1 to 2 add to 10, 3 to 4 add/subtract to 20, 5 doubles, 6 early times tables (×2, ×5, ×10). This puts his strongest subject inside his favourite genre without stopping the action.
- **S** Adaptive spawn: two wipes in the same zone → `spawnEvery` +15%, enemy speed −10% for the next attempt (silent).
- **S** Auto-pause on `visibilitychange`.
- **N** Zone intro lines spoken (see below), one planet fact on the zone-clear screen pulled from `lib/solar-data.ts` `FUN_FACTS`.

Lines: "Blast off, Captain!", "Zone clear! Great flying!", "New blaster unlocked!", "Shields up! Shoot the right answer!", "Recharging! Keep going!", "You saved the whole galaxy!".

### 2.2 Rocket Count (`RocketCount.tsx`)

Problems found

- **Scoring bug**: `score` goes up once per asteroid tapped (2 to 3 per round, `handleTap`), but the end screen says `You scored {score} / 10` and grades on `score >= 8`. He can "score 24 / 10".
- Far too easy for him: recognising single digits 1 to 9. He adds to 20.
- Moving targets are 56 px (`w-14`) and spawn at random positions, so they overlap and hide each other.
- Play field is a fixed 340 px high box.
- `setAsteroids([...])` runs every animation frame: seven framer-motion buttons re-render 60 times a second.
- The 500 ms wobble `setTimeout` is not cleared on unmount.
- End copy includes "KEEP PRACTICING! 💪".
- Called Rocket Count but there is no rocket.

Changes

- **M** Fix scoring: one point per round cleared on the first try; results use the standard stars.
- **M** Make it a maths game at his level. The target is still a spoken number, but the rocks carry **expressions**:
  - L1: numerals to 20 ("Find 14").
  - L2: dots/ten-frames and numerals mixed.
  - L3: sums to 10 (`3+4`, `5+2`, `7` all match "seven").
  - L4: sums and differences to 20.
  - L5: doubles and ×2/×5/×10 facts.
- **M** Targets 88 px, 6 on screen, spawned with a minimum separation and soft collisions so they never overlap; drift speed tied to heat. Move them with transforms via refs (or canvas), not React state.
- **M** Add the rocket: a rocket sits at the bottom; each correct tap fires a beam from the rocket to the rock (`whoosh` + burst) and fills a fuel gauge; a full gauge after 8 rounds launches the rocket (the win moment).
- **S** Keyboard: rocks show a small 1 to 6 label when a keyboard is in use; number keys shoot.
- **S** Wrong tap: the rock shows what it equals for a second (`3+4 = 7`) so a miss teaches.
- **N** Rename to **Rocket Rocks** (optional).

Lines: "Find" + number word; "Find everything that makes" + number word; "Fuel full! Lift off!".

### 2.3 Space Memory (`SpaceMemory.tsx`)

Problems found

- Board is capped at `max-w-xs` (320 px). In the 36-card mode each card is about 45 px with `text-base` emoji.
- 24 and 36 cards are too many for 5; the picker shows "12 / 24 / 36" with `text-xs` labels.
- The emoji set contains near-duplicates that look the same face-up: ⭐ 🌟 💫 🌠, 🌙 🌛, ☄️ 💥.
- Mismatched cards flip back after exactly 1 s with no sound; nothing names the pictures (a missed vocabulary chance).
- Stats are `text-xs` ("FLIPS").
- No keyboard, no save.

Changes

- **M** Full-stage responsive grid; card size is computed from the stage, never below 88 px. Levels: 3×4 (6 pairs), 4×4 (8), 4×5 (10). Remove 24/36.
- **M** Curated, clearly different set: 🚀 🪐 🌙 ☀️ 👽 🛸 🌍 ⭐ 🔭 🛰️ ☄️ 👨‍🚀.
- **M** Each flip plays `pop` and says the picture's name (one word); a match plays `correct` and the pair flies to a shelf at the side; a mismatch stays open 1.4 s on level 1, 1.0 s later.
- **M** Level 1 starts with a 3 s peek at all cards.
- **S** Match modes that add learning, chosen by level: picture ↔ picture (L1 to L2), picture ↔ **word** ("moon" ↔ 🌙, L3), numeral ↔ dots or sum ↔ answer (L4), Hebrew letter ↔ a picture whose Hebrew word starts with it (L5, using words already in the Hebrew curriculum).
- **S** Keyboard: arrows move focus, Space flips.
- **S** Stars from flips: 3 stars ≤ pairs × 2.5, 2 stars ≤ pairs × 4 (the thresholds already in the code, now shown as stars).
- **N** Card backs get a simple SVG pattern per level instead of a dot.

Lines: "Find the pairs!", "Match the picture to the word!", "Match the number!", plus one word per card (12 nouns; add any that are not already in the word bank).

### 2.4 Star Connect (`ConstellationConnect.tsx`)

Problems found

- Star hit areas are 32 px (`w-8 h-8`), the visible dot 20 px, and the number badge is a 16 px circle with 9 px text. He cannot read the numbers the game is about.
- The next star always pulses, so the game is "tap the blinking dot"; no number reading is needed.
- Numbers only go 1 to 8.
- The sky is a fixed `h-72` box in `max-w-md`, and the SVG uses `preserveAspectRatio="none"`, so shapes stretch.
- It never ends: five pictures loop forever, the score is never saved.
- The hint timer's cleanup function is stored in React state (`setHintCleanup`), and the wrong-flash timeout is never cleaned up.
- Only tapping; no drawing. Feedback is red text: "Wrong star! Try 3!".

Changes

- **M** Full-stage sky with a fixed aspect ratio; stars are 64 px targets with 28 px numerals in a readable badge; the picture is laid out so no two stars are closer than 80 px.
- **M** **Draw the line**: after the first star, a glowing rubber-band line follows the finger/mouse from the last star; touching or releasing on the right star locks the segment (`place` sfx, pitch rising per star with `sfx.count`). Tapping stars one by one still works.
- **M** No permanent pulse. Help ladder only (6 s idle → pulse; wrong star → amber wobble + the correct number is spoken).
- **M** A round is 3 pictures, then results. 12 pictures total so it does not repeat within a session (add: house, boat, tree, star, crown, kite, cat face).
- **M** When a picture completes, the outline fills in and morphs into the emoji, and its name is spoken.
- **S** Number modes by level: count by 1s to 10 → by 1s to 20 → by 2s → by 10s to 100 → by 5s → backwards from 20. Level 6: Hebrew alef-bet order (א ב ג …), a nice bilingual use of the same mechanic.
- **S** Keyboard: Tab/arrows move between stars, Space selects; typing the next number also works for counts under 10.
- **N** After the round, the finished pictures stay in a "my sky" gallery on the title screen.

Lines: "Join the stars! Start at one.", "Count by twos!", "Count by fives!", "Count by tens!", "Count backwards!", "Follow the alef-bet!", "You made a" + picture word (12 nouns).

### 2.5 Orbit Builder (`OrbitBuilder.tsx`)

Problems found

- **Likely broken tap targets (verify first)**: the eight orbit rings are full circular `div`s stacked in the same z-layer, smallest first. The biggest ring is on top and covers all the others, so a tap anywhere inside it reports slot 8. Only Neptune can be placed by tapping "its" ring; everything else says "Try again!".
- Rings are 1 px lines: even if hit-testing worked, there is nothing to aim at.
- The target ring glows orange as soon as a planet is picked up (`isTargetSlot`), in both modes, so the answer is given away.
- "FREE" mode is not free; it only adds a NASA ORDER button that solves the puzzle.
- A wrong try drops the planet; he has to pick it up again.
- Stage is `max-w-[340px]`; tray planets are 44 px with 10 px names; mode buttons are `text-xs`.
- `speakText` is called twice in a row on success, so the second line cuts off the first. The 800 ms timeout is not cleaned up.
- Nothing teaches the order; it is a memory test of something he may not know.

Changes

- **M** New layout that fixes targeting and fits landscape: **the Sun is a big half-disc on the left edge, the eight orbits are wide curved lanes** fanning to the right. Each lane is an SVG arc with a 64 px-wide invisible stroke as its hit area, so lanes do not overlap.

```
☀️)  )   )    )      )        )          )            )
     1   2    3      4        5          6            7 ...
  tray:  [🔴 Mars] [🪐 Saturn] [🌍 Earth] [⚪ Mercury]
```

- **M** Drag a planet onto a lane or tap planet then lane. A wrong lane bounces the planet back **into the hand** (still selected), with the retry line. No give-away glow.
- **M** Teach before testing. Levels:
  - L1: 4 inner planets, ghost outlines in the lanes (match the picture).
  - L2: all 8, lanes numbered 1 to 8, and when he picks a planet the guide says its ordinal clue ("Mars is number four.").
  - L3: all 8, no numbers, clue only on the second miss.
- **M** Win moment: lanes turn into full orbits and all planets start circling at different speeds (the existing orbit animation is good; keep it).
- **S** Planets drawn to rough scale classes with their real colours from `lib/solar-data.ts`; names at 16 px+ and spoken on pick-up.
- **S** Remove GUIDED/FREE/NASA ORDER. Add a "🔭 Show me" button on the title screen that plays the full solution as a short demo.
- **N** Keyboard: 1 to 8 places the held planet in that lane; arrows change the held planet.

Lines: "Put the planets in order from the Sun!", eight clue lines ("Mercury is number one. It is closest to the Sun." … "Neptune is number eight. It is the farthest."), "You built the solar system!".

### 2.6 Planet Sorter (`PlanetSorter.tsx`)

Problems found

- **The question cannot be answered from what is on screen.** Size mode draws planets in only three sizes (40/48/56 px): Mercury, Venus, Earth and Mars are identical, and Uranus equals Neptune. Distance mode shows nothing about distance at all. It is a recall test of astronomy facts.
- The intro says "drag planets into slots" but there is no dragging; it is tap-then-tap with a complicated swap rule between tray and slots.
- Planets are 40 to 56 px; names are 9 px.
- It checks the moment the fourth slot is filled and flashes a red "✗ TRY AGAIN!".
- The wrong-answer timeout is not cleaned up.

Changes

- **M** One row, not tray + slots: the planets sit in a row of 64 px+ wells and he **reorders** them (drag left/right with live reflow, or tap two to swap). A big ✔ rocket button checks. Right ones lock with a green ring; wrong ones wobble and stay movable, so he only fixes what is wrong.
- **M** Put the evidence on screen:
  - **Size**: planets drawn to a compressed true scale (e.g. `radius ∝ diameter^0.45`) so all eight differ visibly.
  - **Moons**: each planet shows its moons as dots (cap at 10+, show "many" ring for the giants) → he sorts by counting.
  - **Hot → cold**: a thermometer/colour halo per planet.
  - **Distance**: a small map strip of the solar system is visible on L1 to L2 and hidden on L3.
- **M** Levels: 3 planets → 4 → 5; criteria rotate; direction flips ("biggest first") from L3.
- **S** The instruction icon is a picture strip above the row (small → big dots, ☀️→ far) so the task is readable without words.
- **S** Keyboard: arrows move focus, Space picks/drops, Enter checks.
- **N** After a correct sort, one spoken fact about the extreme planet ("Jupiter is the biggest planet!").

Lines: "Smallest to biggest!", "Biggest to smallest!", "Fewest moons to most moons!", "Hottest to coldest!", "Closest to the Sun first!", "Press the rocket to check!".

### 2.7 Day & Night Lab (`DayNightLab.tsx`)

Problems found

- **It shows the science wrong.** The dark/light shading is a gradient painted on the Earth element that rotates with it (`transform: rotate(angle)`), so the night side spins around the planet instead of staying on the side away from the Sun.
- The day test is `effective < 180`, which is the **lower** half of the disc, while the Sun is drawn on the **right**. Day and night do not line up with the Sun.
- Two different angle tables: icons are drawn from `EARTH_ITEMS` (farm 60°, house 120°, sky 180°) but challenges are judged from `ZONE_ANGLES` (farm 45°, house 90°, sky 135°). A challenge can be "solved" while the icon looks to be on the wrong side.
- A challenge that is already true when it appears is solved by the first pixel of movement.
- Dragging only reads horizontal movement; it is not a rotation gesture.
- The "sky" item (☀️/⭐ stuck on the ground) makes no sense as a place on Earth.
- Earth is 176 px; spin buttons are 56 × 48 px; mode buttons are `text-xs`.

Changes

- **M** Correct model: Sun fixed on the left with rays; the Earth's surface (continents + places) rotates **under a fixed shadow overlay** covering the half away from the Sun. One angle table for drawing and judging; day = the place's current angle is within ±80° of the Sun direction, night = within ±80° of the opposite, the 20° bands are sunrise/sunset.
- **M** Bigger Earth (≥ 320 px on iPad), rotational drag (`atan2` around the centre), 64 px ◀ ▶ buttons, ←/→ keys (15° per press, held = smooth).
- **M** A **window view**: an inset panel shows what the highlighted place sees right now (sun low and orange, sun high, sunset, moon and stars), updating live as he spins. This is the pay-off that makes the idea click.
- **M** Challenges need intent: the place must stay in the target zone for 0.8 s (a ring fills) and each new challenge is generated to be false at the current angle.
- **M** Places: 🏠 home, 🏫 school, 🌾 farm, 🏙️ city. Challenges: morning (sunrise band), lunchtime (noon), sunset, bedtime (night) → 8 challenges, 5 per round.
- **S** Free-spin stays as the title-screen toy (spin before pressing ▶).
- **N** Level 2: two places on opposite sides ("Make it day at home and night in the city"), which leads to the insight that it is always day somewhere.

Lines: "Spin the Earth!", "The Sun lights one side of the Earth. That side has day.", "Make it morning at the farm!", "Make it lunchtime at school!", "Make it sunset in the city!", "Make it bedtime at home!", "Make it night in the city!", "Make it day at home!", "It is always day somewhere!", "You are a space scientist!".

### 2.8 Brain Games (`ExamPrepTab.tsx`, `lib/exam-prep-data.ts`)

Problems found

- It is a written test: questions are up to 30 words of text, answers are text buttons. He depends entirely on read-aloud, and pattern questions are read as "red circle blue circle blank".
- **Answer positions are fixed and guessable.** Options are never shuffled, and the correct answer is the middle one in all six age-6 story-maths questions (`sm-6-1` … `sm-6-6` all have `correctIndex: 1`), and in most others.
- Questions always come in the same order, all of them (6 to 8) per run; 85 questions in total, so it is exhausted in a few sittings.
- The "I'M 5 / I'M 6" choice is component state: it resets on every visit and asks a child to rate himself.
- Nothing is saved: no stars, no record of which categories he finished.
- Category names are long words at `text-sm` ("WORD CONNECTION WIZARD") with "7 questions" in `text-xs`.
- Feedback is a red "💪 TRY AGAIN!" banner; the score screen has one button and fires confetti every time.
- It does not use the app's own kid UI (`useAnswer`, `ChoiceCard`, `Guide`, `useJuice`), so it feels like a different product.
- His name is hard-coded in the question text.

Changes

- **M** Rebuild the screen on the shared primitives: `Guide` (question spoken on appear, 🔊 repeat), `ChoiceCard` answers, `useAnswer` flow, `useJuice` stars, inside `GameShell`. Rename to **Brain Quiz** and list it in the hub's THINK shelf.
- **M** Shuffle question order and answer order at runtime (`correctIndex` remapped after the shuffle).
- **M** Rounds of **5 questions**, then results with stars; stars saved per category.
- **M** Remove the age picker. Each category has level 1 (the age-5 set) and level 2 (the age-6 set); level 2 unlocks at 2+ stars, per the adaptivity standard.
- **M** Show, do not tell. Add an optional `visual` to `PrepQuestion` and render it large above the answers:
  - `{ kind: 'pattern', items: ['🔴','🔵','🔴','🔵'], blank: true }` → a row of big tiles with a "?" tile.
  - `{ kind: 'count', emoji: '🐸', n: 7 }` → objects to count (tap to count with `sfx.count`).
  - `{ kind: 'equation', parts: ['3','+','?','=','7'] }` → number tiles.
  - `{ kind: 'scene', items: ['🐦×8','➡️','🐦×3'] }` → a tiny picture story for word problems.
  - Emoji answers render as 72 px pictures; word answers get a small 🔊 chip that reads that option.
- **S** Generators for the number categories (mystery number, count, compare, next number, story maths with a template bank), so content does not run out and difficulty follows heat. Keep the hand-written language and story questions as they are.
- **S** Short category names with a picture: 🧮 Stories, 🔍 Mystery, 🔷 Patterns, 🔢 Numbers, 🔗 Words, 🕵️ Detective.
- **S** A "🎲 Mix" card: 5 questions from all categories (this is what Today's Game uses).
- **N** Replace the hard-coded name with a neutral "a boy" or the profile name.

Lines: the 85 existing question texts (register them as shared scripts so they play in the Frankie/Todd voice), the six category names, "Brain quiz! Five questions.", and for generated questions a fixed template set composed with number clips ("What number is missing?", "Which is bigger?", "How many are there?", "What comes next?", "What makes" + number + "?").

---

## 3. New games (8, ranked)

Ranking is by delight × learning ÷ build risk. Drop from the bottom.

| # | Game | Genre | Learning | Tech | Effort |
|---|---|---|---|---|---|
| 1 | 🦫 Beaver Bridge | building | number bonds to 20, measuring | DOM + SVG | S–M |
| 2 | 🤖 Robo Route | maze / first coding | sequencing, direction, planning | DOM grid | M |
| 3 | 🍕 Pizza Pals | cooking / shop sim | counting, reading words, adding | DOM | M |
| 4 | 🎣 Letter Lagoon | aiming + spelling | spelling 3–4 letter words, Hebrew words | canvas | M |
| 5 | ⛳ Marble Meadow | physics / aiming | angles, force, spatial planning | canvas | M |
| 6 | 🥕 Garden Grid | logic grid | deduction, rows and columns | DOM | S |
| 7 | 🐌 Snail Trails | tracing / drawing | writing digits and Hebrew letters | SVG | L |
| 8 | 🥁 Beat Parade | rhythm / timing | patterns, counting beats | DOM + WebAudio | M |

All names, characters and looks below are original. The genres are common ones; none copies a specific product.

---

### 3.1 🦫 Beaver Bridge (rank 1)

**Pitch.** Lay the right logs across the river so the animals can walk home.

**Learning goal.** Number bonds and addition to 20 as lengths (the Cuisenaire-rod idea): a gap of 9 is a 4 and a 5. Later: three addends, missing addend, subtraction as "how much is left".

**Core loop.** A river gap of N units is shown with a ruler of N faint cells. A tray holds logs of different lengths, each a different colour with its numeral on it. He places logs into the gap. Fits exactly → the bridge thumps flat, an animal trots across, next river. Too long → the log sticks out past the bank, wobbles and slides back. Too short → the gap that is left pulses and shows its number.

**Controls.**

- Touch/mouse: drag a log into the gap (it snaps to the next free cell), or tap a log to send it there. Tap a placed log to send it back.
- Keyboard: number keys choose a log by its length (0 = ten), Backspace removes the last log, Enter repeats the instruction.

**Round and win.** 6 rivers per round. Win when all six animals are home. Stars from first-try bridges (a bridge is first-try if no log was rejected).

**Difficulty.**

| Level | Gap | Tray | Twist |
|---|---|---|---|
| 1 | 3–6 | 1–5, unlimited | ruler cells visible |
| 2 | 5–10 | 1–9 | cells visible |
| 3 | 8–12 | 1–10 | "use exactly two logs" |
| 4 | 10–20 | 1–10 | cells hidden, total shown as a numeral |
| 5 | 10–20 | limited stock (each log once) | three logs needed |
| 6 | 10–20 | one log is already placed | find the missing part |

Heat moves the gap size inside the level's range.

**On screen.**

```
  sky, hills (CSS gradients)
  🐰 ─────┐  [ 4 ][   5   ]░░░░░░  ┌───── 🏠
  bank    │~~~~~~~ river (animated SVG wave) ~~~│  bank
          └── ruler: 12 cells, numeral "12" on a sign ──┘
  tray:  [1] [ 2 ] [  3  ] [   4   ] [    5    ] ...   (length ∝ value)
```

Logs are rounded SVG rects with bark lines, one fixed colour per length (1 white … 10 orange). Animals are emoji (🐰 🦔 🐿️ 🦆 🐢 🦊). The beaver 🦫 stands on the bank and slaps its tail on success.

**Spoken lines.**

```
Build a bridge! Fill the gap with logs.
The gap is                       (+ number word)
Too long! Try a shorter log.
Almost! You still need           (+ number word)
Use two logs this time.
Use three logs this time.
Find the missing log!
The bridge is ready! Off they go!
All the animals are home!
(result) + number word + "and" + number word + "make" + number word   ← three short clips: "and", "make"
```

**Scoring.** 1 point per bridge, +1 for first try. Stickers: 🪵 🌉 🦫.

**Technical.** DOM + SVG, no loop. State: `{ gap: number, placed: number[], tray: {len: number, left: number}[], phase }`. A pure `generateRiver(level, heat, rng)` guarantees a solution exists with the tray. Log width = `len × unit` where `unit = stageWidth / 24`. Animal crossing is one framer-motion `x` tween.

**Effort.** S–M.

---

### 3.2 🤖 Robo Route (rank 2)

**Pitch.** Give the little robot its moves, press GO, and watch it roll to the battery.

**Learning goal.** Sequencing and planning ahead (first coding), left/right/up/down, counting steps, debugging a plan.

**Core loop.** A grid with a robot, a battery and obstacles. He builds a **program**: a row of arrow tiles. GO runs it step by step (each tile lights up as it runs). Robot reaches the battery → win. Hits a wall or stops short → the robot shrugs, the failing tile turns amber, the program stays so he can fix it.

**Controls.**

- Touch/mouse: tap one of four big arrow buttons to append a tile; tap a tile in the program to remove it; big green ▶ GO; 🧹 clears.
- Keyboard: arrow keys append, Backspace removes the last, Enter/Space runs.
- Level 1 to 2 use "live mode": each arrow moves the robot immediately (so the concept of the grid is learned first); from level 3 the program must be built before GO.

**Round and win.** 5 puzzles per round. Stars: 3 if every puzzle is solved within 2 runs, 2 within 4.

**Difficulty.**

| Level | Grid | New idea |
|---|---|---|
| 1 | 4×3 | live mode, straight lines |
| 2 | 5×4 | live mode, one turn, rocks |
| 3 | 5×4 | plan then GO, ≤ 5 tiles |
| 4 | 6×4 | two turns, collect a ⭐ on the way |
| 5 | 6×5 | **×2 / ×3 repeat tile** (a tile that repeats the next arrow), program slots limited |
| 6 | 7×5 | ice tiles (slide until blocked), keys and doors |

Puzzles come from a hand-authored list per level (12 per level, 5 drawn at random) for quality; each stored with its shortest solution for the hint.

**On screen.**

```
┌──────────── grid (cells ≥ 72 px) ────────────┐   program:
│ 🤖  ·   ·   🪨  ·   ·                        │   [→][→][↓][↓][→]  ░ ░ ░
│ ·   🪨  ·   ·   ·   ·                        │
│ ·   ·   ·   🪨  ·   🔋                       │   [ ↑ ]
└──────────────────────────────────────────────┘ [←][ ↓ ][→]   [ ▶ GO ]  [🧹]
```

Robot is an SVG (rounded body, two eyes that look in the move direction, one wheel) so it can turn and blink; battery 🔋, rocks 🪨, star ⭐, ice 🧊, key 🔑, door 🚪. A dotted trail shows where the robot has been.

**Spoken lines.**

```
Help the robot get to the battery!
Tap the arrows to move the robot.
Now make a plan first. Then press go!
Oops, a rock is in the way. Fix your plan.
Not there yet. Add more steps.
Grab the star on the way!
This tile does the next move again and again.
The ice is slippery!
Battery found! Beep beep!
All charged up!
```

**Scoring.** 2 points per puzzle solved on the first run, 1 otherwise; +1 for matching the shortest solution. Stickers: 🔋 🤖 🧠.

**Technical.** DOM grid (CSS grid), robot absolutely positioned and tweened. State: `{ level: Puzzle, program: Cmd[], pc: number, robot: {x,y,dir}, phase: 'edit'|'run'|'won'|'stuck' }`. `Puzzle = { w, h, cells: string[] /* rows of chars */, maxTiles, best }`. Pure `runProgram(puzzle, program)` returns the list of frames; the UI plays frames with `useTimers` at 350 ms per step. A build-time check script solves every authored puzzle (BFS) so none is impossible, in the style of the existing `validate.ts` files.

**Effort.** M (most of it is authoring 72 puzzles).

---

### 3.3 🍕 Pizza Pals (rank 3)

**Pitch.** Animals order pizzas. Read the ticket, add the toppings, ring the bell!

**Learning goal.** Counting out exact amounts to 10, reading simple food words, small addition ("2 and 1 more"), following a multi-step order.

**Core loop.** A customer appears with an order ticket. He taps toppings from bins; each tap drops one piece onto the pizza (it lands at a random free spot with a `pop`). Tap a piece on the pizza to take it off. He rings the 🔔 bell to serve. Right → the pizza slides into a box, the customer eats, coins clink into a jar. Wrong → the customer points at the ticket line that is off; that line pulses and the count is spoken.

**Controls.**

- Touch/mouse: tap a bin to add one (or drag from bin to pizza); tap a piece to remove; tap the bell.
- Keyboard: 1 to 6 add from bins left to right, Backspace removes the last piece, Enter rings the bell.

**Round and win.** 5 customers per round, no timer on levels 1 to 4. Level 5+ adds a gentle patience bar per customer that only affects the bonus (the customer never leaves).

**Difficulty (the ticket is the lever).**

| Level | Ticket shows | Example |
|---|---|---|
| 1 | pictures with dots | 🍄 ●●● |
| 2 | numeral + picture, 2 lines | `3` 🍄 · `2` 🌽 |
| 3 | numeral + **word**, picture small | `4 corn` |
| 4 | numeral + word only, 3 lines | `2 egg · 5 fish · 1 corn` |
| 5 | a sum | `2 + 3` 🍅 |
| 6 | "one more than / double" spoken only, no ticket | |

Reading words (all short): corn 🌽, egg 🍳, fish 🐟, ham 🥓, nut 🌰, mushroom 🍄, olive 🫒, pepper 🫑, tomato 🍅, cheese 🧀. Levels 3 to 4 use only the decodable ones (corn, egg, fish, ham, nut).

**On screen.**

```
  🐼 customer        ┌─ ticket ─┐
  (speech bubble)    │ 3  🍄    │         🪙 jar: 12
                     │ 2  🌽    │
        ╭──────────╮ └──────────┘
        │  pizza   │  (SVG: crust ring, sauce, cheese blobs; toppings are emoji)
        ╰──────────╯                         [ 🔔 ]
  bins:  [🍄] [🌽] [🫒] [🍅] [🍳] [🐟]      (each ≥ 88 px)
```

A small counter chip appears beside each ticket line as he adds pieces (`2 / 3`) on levels 1 to 3 and is hidden from level 4.

**Spoken lines.** Orders are generated from a table, so the set is finite: counts 1 to 5 × 10 toppings = 50 order phrases of the form "Three mushrooms" (plural table stored with the topping), composed into a sentence with fixed joiners.

```
Welcome to the pizza shop!
I would like                     (+ order phrase [+ "and" + order phrase])
(50 order phrases: "One mushroom" … "Five tomatoes")
please!
Ring the bell when it is ready.
Hmm, count the                   (+ topping plural, 10 words)
Too many! Take one off.
Not enough yet. Add more.
Yum! Thank you!
Delicious! Here are your coins.
The shop is closed. Great cooking!
One more than                    (+ order phrase)     ← level 6
Double                           (+ order phrase)     ← level 6
```

**Scoring.** Coins: 2 per correct pizza first time, 1 after a fix. Coins are the round score. Stickers: 🍕 👨‍🍳 🪙.

**Technical.** DOM. State: `{ order: {topping: Id, n: number}[], onPizza: {id, topping, x, y}[], customer, phase }`. Topping positions come from a precomputed list of 24 slots on the pizza (sunflower spiral) so pieces never overlap. `checkOrder` is a pure count comparison. Cap pieces at 20.

**Effort.** M.

---

### 3.4 🎣 Letter Lagoon (rank 4)

**Pitch.** Fish swim by carrying letters. Catch them in order to spell the word!

**Learning goal.** Spelling and segmenting 3 to 4 letter English words he can already read; letter order; and, in Hebrew mode, spelling short Hebrew words right to left.

**Core loop.** A picture and its empty letter boxes are shown at the top (🐱 `_ _ _`); the word is spoken. Fish drift across the water, each with a letter on its side. He moves a boat and drops the hook; a caught fish with the **next needed letter** flies up into its box and the letter sound plays. A wrong fish wriggles free (no penalty beyond the lost second). When the word is complete it is spoken, the picture dances, next word.

**Controls.**

- Touch: tap anywhere in the water → the boat glides above that x and drops the hook to that depth (one gesture, no dragging needed). Tapping directly on a fish does the same thing.
- Mouse: click, same as touch.
- Keyboard: ←/→ move the boat, Space or ↓ drops the hook; or simply **type the letter** to send the hook to the nearest fish with that letter (a gentle first step into typing).

**Round and win.** 5 words per round. Win when all are spelled. Stars from wrong catches (3 stars ≤ 2 wrong in the round).

**Difficulty.**

| Level | Words | Fish |
|---|---|---|
| 1 | CVC, the word is shown faintly in the boxes (copying) | 4 slow fish, only needed letters + 1 |
| 2 | CVC, boxes empty | 5 fish, 2 distractors |
| 3 | CVC with look-alike distractors (b/d, p/q, m/n) | faster, two depths |
| 4 | 4 letters (frog, ship, star, drum, crab, duck, fish) | digraph fish carry `sh`, `ck` as one fish |
| 5 | **Hebrew**: 2–3 letter words, boxes fill right to left | Hebrew letter fish |
| 6 | no picture, word only spoken | |

Word list (picture + word; take from the Reading Quest bank where possible, since those are already allow-listed): cat 🐱, dog 🐶, sun ☀️, bus 🚌, pig 🐷, hat 🎩, bed 🛏️, fox 🦊, bug 🐛, cup ☕, map 🗺️, hen 🐔, van 🚐, bat 🦇, pen 🖊️, web 🕸️, nut 🌰, box 📦, jam 🍓, log 🪵, frog 🐸, ship 🚢, star ⭐, drum 🥁, crab 🦀, duck 🦆, fish 🐟, bell 🔔. Hebrew words must come from `lib/hebrew-quest/curriculum.ts` (already allow-listed in both Hebrew voices), e.g. דג, גן, יד, אבא, אמא; pick the ones with an obvious emoji.

**On screen.** Canvas: sky band, boat (simple shapes) with a line and hook, layered sine-wave water, bubbles, seaweed swaying. Fish are drawn shapes (ellipse body, triangle tail, eye), each a different colour, with the letter in a white disc on the side at ≥ 40 px font; fish hit radius ≥ 44 px (≥ 88 px across). The picture and letter boxes are DOM above the canvas so the text is crisp and accessible.

**Spoken lines.**

```
Catch the letters to spell the word!
Spell                            (+ the word, kind 'word')
What comes next?
That is not the next letter. Try again.
(letter sounds: existing phoneme clips; Hebrew letters: existing Hebrew sound clips)
You spelled                      (+ the word)
What a catch!
Now let's fish in Hebrew!
```

**Scoring.** 3 points per word minus 1 per wrong catch (minimum 1). Stickers: 🐟 🎣 🐳.

**Technical.** Canvas with `useGameLoop`. State (plain object, not React): `{ boat: {x}, hook: {x, y, state: 'idle'|'down'|'up', fish?: id}, fish: Fish[], word, filled: number }`, `Fish = { id, letter, x, y, vx, wobble, needed: boolean }`. Spawner guarantees that the next needed letter is always on screen or entering within 2 s. Max 7 fish, 40 bubbles (pooled arrays, no per-frame allocation). Pure `step(state, dt, input)`.

**Effort.** M.

---

### 3.5 ⛳ Marble Meadow (rank 5)

**Pitch.** Pull back, let go, and roll the marble into the burrow, bouncing off logs and around ponds.

**Learning goal.** Spatial reasoning: angles and bounces, estimating force, planning a path; counting shots and comparing with a target number ("can you do it in 3?").

**Core loop.** A top-down meadow "hole": a marble, a burrow, walls and obstacles. He pulls back to aim (a dotted preview line shows direction and the first bounce), releases, the marble rolls with friction and bounces. It stops → shoot again from there. In the burrow → a mole pops up cheering, next hole.

**Controls.**

- Touch/mouse: press **anywhere** on the stage and drag; the pull is relative (he does not have to touch the marble). Longer pull = more power, shown by the arrow's length and colour. Release to shoot. Releasing with a tiny pull cancels.
- Keyboard: ←/→ rotate the aim, ↑/↓ change power (5 steps), Space shoots.

**Round and win.** 5 holes per round. No stroke limit; after 6 shots on one hole a "magnet" switches on (the burrow gently pulls the marble within a wide radius) so he always finishes. Stars per round from total shots against the target.

**Difficulty.**

| Level | Holes contain |
|---|---|
| 1 | open field, straight shots, big burrow, full preview line |
| 2 | one wall to go around, or one bank shot |
| 3 | ponds (marble rolls back to the last spot with a splash), preview shows the first bounce only |
| 4 | bumper mushrooms (extra bounce), sand (slows) |
| 5 | moving log gates, **number gates** ("roll through 3, then 5": gates must be passed in counting order) |
| 6 | two-bounce shots, short preview |

**On screen.** Canvas. Grass = flat green with darker mowing stripes; walls = rounded brown logs; pond = blue blob with a moving highlight; burrow = dark ellipse with a soil ring and a flag with the hole number; marble = glassy circle with a swirl and soft shadow; aim arrow + dotted preview; shot counter and target ("🎯 3") in the HUD. Mole 🐹 and confetti-grass burst on sinking.

**Spoken lines.**

```
Roll the marble into the burrow!
Pull back and let go.
So close!
Splash! Try again from here.
Bounce it off the log!
Roll through the numbers in order!
In the burrow!
A hole in one!
You finished the meadow!
```

**Scoring.** Per hole: 3 points at or under target, 2 for target + 1 or + 2, 1 otherwise. Stickers: ⛳ 🍄 🏆.

**Technical.** Canvas with `useGameLoop`. Physics: one circle against axis-aligned and rotated rectangles plus circles; fixed 1/120 s substeps; restitution 0.8; rolling friction as velocity damping; rest when speed < threshold. `Hole = { start, cup, target, walls: Rect[], ponds: Poly[], bumpers: Circle[], gates?: Gate[] }` authored as data (30 holes). The preview line reuses the same collision code for one ray-march. Pure `step`. A dev-only solver that samples shots can confirm each hole is makeable in ≤ target shots.

**Effort.** M (physics is small; level authoring and tuning take the time).

---

### 3.6 🥕 Garden Grid (rank 6)

**Pitch.** Plant the garden so every row and every column has one of each veggie.

**Learning goal.** Logical deduction, elimination, the words row and column, checking work. (A picture Latin square: the classic first logic grid.)

**Core loop.** A 3×3 (later 4×4) garden bed, partly planted. He picks an empty plot, then a veggie. A legal placement plants it with a `place` sound and a little sprout animation. A clash makes the two clashing veggies wobble and the row or column light up, and the plot stays empty. Full grid → the garden blooms, a rabbit hops through.

**Controls.**

- Touch/mouse: tap a plot (it highlights), tap a veggie in the basket; or drag a veggie onto a plot.
- Keyboard: arrows move the plot cursor, 1 to 4 plant, Backspace digs up (only his own plants).

**Round and win.** 3 gardens per round. Stars from clashes (3 stars ≤ 1 clash in the round).

**Difficulty.**

| Level | Grid | Pre-planted | Help |
|---|---|---|---|
| 1 | 3×3 | 6 of 9 | basket greys out veggies that cannot go in the selected plot |
| 2 | 3×3 | 4 of 9 | greying on |
| 3 | 4×4 | 10 of 16 | greying on |
| 4 | 4×4 | 8 of 16 | greying off |
| 5 | 4×4 | 6 of 16 + 2×2 fenced beds must also differ | |
| 6 | 4×4 with **numerals 1–4** instead of veggies, plus fenced beds | |

Idle hint: after 6 s, a plot that has only one possible veggie glows.

**On screen.** A wooden raised bed (brown rounded rect, soil cells ≥ 96 px), veggies 🥕 🍅 🌽 🥦, pre-planted ones have a small stone border so he can tell what is fixed; basket of 3 to 4 veggies at the bottom; row/column highlight bars; 🐰 on completion.

**Spoken lines.**

```
Plant the garden!
Every row needs one of each.
Every column needs one of each.
Look, there is already one in this row.
Look, there is already one in this column.
Each little bed needs one of each too.
Which one is missing here?
The garden is growing!
What a beautiful garden!
```

**Scoring.** 3 points per garden minus clashes (minimum 1). Stickers: 🥕 🌻 🐰.

**Technical.** DOM grid. State: `{ size, given: (V|null)[], cells: (V|null)[], selected: number|null }`. Generator: build a random Latin square by shuffling rows/columns/symbols of a base square, then remove cells while a tiny solver confirms the puzzle stays uniquely solvable by single-candidate steps only (so it never needs guessing). Pure functions `candidates(cells, i)` and `clashes(cells, i, v)`.

**Effort.** S.

---

### 3.7 🐌 Snail Trails (rank 7)

**Pitch.** Help the snail paint numbers and Hebrew letters by following the glowing path.

**Learning goal.** Correct stroke order and direction for digits 0 to 9 and the 22 Hebrew letters (print form), then lowercase English letters; fine motor control; the letter's name and sound.

**Core loop.** A big faint letter is shown. A green dot marks the start of stroke 1 and an arrow shows the direction. He drags the snail along the stroke; a thick rainbow trail is painted behind it. Wandering too far from the path makes the snail stop and look back (the trail stops; nothing is erased) until he returns. End of stroke → sparkle, the next stroke's start dot appears. Letter done → it fills with colour, says its name/sound, and a picture that starts with it pops out.

**Controls.**

- Touch/mouse: press on or near the snail and drag along the path. Tolerance is wide (see levels).
- Keyboard: hold Space and the snail crawls along the current stroke by itself; release to stop (he still watches the correct order and direction). This is the honest limit of keyboard for a tracing game.

**Round and win.** 4 characters per round. Stars from how often he left the path.

**Difficulty.**

| Level | Set | Guide |
|---|---|---|
| 1 | digits 1, 7, 4, 0 and straight Hebrew letters (ו, ר, ד, ן) | full path shown, tolerance 44 px, numbered start dots |
| 2 | all digits | path shown, tolerance 36 px |
| 3 | Hebrew letters group 1 (א–י) | path shown |
| 4 | Hebrew letters group 2 (כ–ת) | path shown |
| 5 | digits + Hebrew, start dots only (path hidden until he strays) | tolerance 32 px |
| 6 | from memory: only the first dot; then "free paint" to write his name | |

**On screen.** SVG. The glyph outline as a wide pale stroke (`stroke-width` ≈ 60, round caps), the painted trail as the same path with `stroke-dasharray`/`stroke-dashoffset` driven by progress and a gradient stroke, the snail 🐌 positioned with `getPointAtLength`, start dot and arrowhead. Writing-lines background like a school notebook. For Hebrew, a small arrow reminds him the next letter goes to the left.

**Spoken lines.**

```
Follow the path with the snail!
Start at the green dot.
Stay on the path.
Next line!
(digit names: existing number words)
(Hebrew letter names and sounds: existing Hebrew clips)
You wrote                        (+ number word / letter name)
Beautiful writing!
Now try it without the path.
```

**Scoring.** Per character: 3 points with 0 to 1 strays, 2 with up to 3, 1 otherwise. Stickers: 🐌 🖍️ ✍️.

**Technical.** SVG, pointer events, no rAF loop (updates on `pointermove`, throttled to one per frame). Data: `Glyph = { id, name, strokes: string[] /* SVG path d, in order, drawn in a 100×100 box */ }` for 32 glyphs. Per stroke, precompute ~60 sample points with `getPointAtLength`; on move, find the nearest sample index within a small forward window (current index … +6) so he can only progress forward along the path; progress = that index. Stray = pointer farther than the tolerance from the current sample.

**Effort.** L. The code is M; **authoring 32 correct stroke paths by hand is the cost and the risk** (wrong stroke order would teach wrong writing). Suggest shipping digits first, Hebrew letters second, and having the parent check the Hebrew stroke order.

---

### 3.8 🥁 Beat Parade (rank 8)

**Pitch.** The animal band is marching. Tap the drum when each note reaches the ring!

**Learning goal.** Steady beat, rhythm patterns (AB, AAB, ABB…), counting in fours, listening. The least academic game here; it earns its place as variety and as pure fun.

**Core loop.** Notes (animal faces) hop along one track toward a hit ring, in time with a simple synthesized tune. He taps the matching drum pad as each note lands in the ring. On time → the animal jumps and its note of the tune plays. Early/late → the note plays softly; missed → the note fades (the tune carries on, nothing stops). Every 8 beats the band takes a step along the parade route.

**Controls.**

- Touch: 1 to 3 big drum pads at the bottom (each ≥ 120 px), multi-touch safe.
- Mouse: click the pads.
- Keyboard: one pad = Space; two pads = F and J; three pads = F, Space, J (also ←, ↓, →).

**Round and win.** One song of 45 to 60 seconds. The parade always reaches the finish; stars come from the share of on-time hits (3 stars ≥ 80%, 2 stars ≥ 50%).

**Difficulty.**

| Level | Pads | Rhythm | Tempo |
|---|---|---|---|
| 1 | 1 | every beat | 70 bpm |
| 2 | 1 | beats and rests (patterns of 4) | 80 |
| 3 | 2 | AB, AAB patterns | 80 |
| 4 | 2 | adds half-beats ("ti-ti") | 90 |
| 5 | 3 | ABC patterns, call-and-response bars (band plays 4, he echoes 4) | 95 |
| 6 | 3 | mixed, 105 bpm | 105 |

Hit window: ±180 ms on level 1, narrowing to ±110 ms on level 6 (generous on purpose). Heat widens the window by 30 ms after 4 misses in a row.

**On screen.**

```
  🐘 🦁 🐵 🐸  → parade route with flags (progress)        ⭐ 23
  ────●────●─────────●────●──────────────◎   ← hit ring (pulses on the beat)
        notes travel right-to-left or left-to-right toward the ring
            [ 🥁 red ]     [ 🔔 yellow ]     [ 🪘 blue ]
```

Notes are coloured discs with an animal face matching the pad colour. A beat counter "1 2 3 4" lights up above the track.

**Spoken lines (only before and after the song; never during).**

```
Tap the drum when the note is in the ring!
Listen first.
Now you!
Two drums this time. Red and yellow!
Three drums!
Your turn to copy the band!
What a parade!
You kept the beat!
```

**Scoring.** On-time hit 2, early/late 1. Stickers: 🥁 🎺 🎉.

**Technical.** DOM for pads/HUD, one canvas (or transformed DOM nodes) for the track. **Timing comes from `AudioContext.currentTime`, not from frame time**: the song is a `Chart = { bpm, notes: { beat: number, pad: 0|1|2, freq: number }[] }`; note x-position = f(noteTime − audioNow); hits are judged against `audioNow` at `pointerdown`/`keydown`. The backing (soft kick on each beat, bass on beat 1) is scheduled 200 ms ahead in small batches from the loop using `sfx.noteAt`. Five charts authored as short pattern strings ("x.x.xx.x") over pentatonic melodies. Needs a one-time latency allowance constant for iPad (start with 40 ms, tune by ear). Stop and disconnect all scheduled nodes on pause/unmount.

**Effort.** M. Risk: audio latency feel on iPad Safari, which is why it is ranked last.

---

## 4. Build order and shared components

### 4.1 Build once, reuse everywhere

Suggested location: `components/games/` and `lib/games/`.

| Piece | What it is | Used by |
|---|---|---|
| `lib/games/registry.ts` | `GameDef[]`: id, title, emoji, shelf, tint, levels, stickers, lazy `load()` | hub, Space tab, sticker book, allow-list |
| `lib/games/lines.ts` + allow-list hook | every spoken line in this document; `gamesScripts()` merged into `lib/reading-quest/allowlist.ts` | all |
| `lib/games/progress.ts` | `GamesSave` external store (localStorage + profile sync), `recordRound(id, level, score, stars)`, sticker and daily logic; `mergeGames`/`parseGames` in `lib/profile/merge.ts`; validator case | all |
| `GameShell` | full-screen frame: HUD, exit confirm, pause (auto on hidden/blur), repeat, guide strip, title screen with level picker and demo slot, results screen | all 16 games |
| `GamesHub` + `GameCard` | shelves, today's game, sticker book, totals | hub, Space tab |
| `useGameLoop(step)` | rAF with dt clamp, pause, cleanup | Galaxy Command, Rocket, Lagoon, Marble, Beat |
| `useTimers()` | `after(ms, fn)` auto-cleared on unmount | all DOM games |
| `useAdaptive(levelDef)` | heat tracking, level unlock, help ladder timing | all |
| `useStage()` | ResizeObserver → stage size and scale for the 16:10 logical grid | all |
| `useKeys(map)` / focus ring | standard key map, add/remove listeners, clear on blur | all |
| `useDragOrTap()` | pointer-capture drag with 40 px lift, snap-to-slot, glide home, and the tap-tap alternative | Bridge, Pizza, Garden, Orbit, Sorter |
| `<Burst>` | single-canvas particle layer (max 120) | all |
| `sfx` additions | `tick`, `whoosh`, `bounce`, `thud`, `sparkle`, `place`, `noteAt` | all |
| Existing, reuse as is | `Guide`, `BigButton`, `ChoiceCard`, `SpeakerButton`, `useAnswer`, `useAlive`, `useJuice`, `SoundSwitches`, `say()` | all |

### 4.2 Recommended order (most delight first)

**Phase 0: foundation (do first, nothing ships without it).**
`GameShell`, registry, `GamesSave` + profile merge, lines + allow-list, the hooks, hub with cards, tab change. Wrap the existing games in the shell unchanged as a first step: full screen, a real exit button, pause and saved scores are already a visible upgrade to all eight.

**Phase 1: the wow moment.**
1. 🦫 **Beaver Bridge** (new, small, at his exact maths level; proves `useDragOrTap`).
2. 🚀 **Galaxy Command** polish: full-size canvas, finger offset, auto-fire, mission map, no game over. His likely favourite gets better on day one.
3. ☄️ **Rocket Count** rebuild (scoring bug, expressions, the rocket).

**Phase 2: fix what is wrong or broken.**
4. 🌍 **Day & Night** (currently teaches the science wrong).
5. 🪐 **Orbit Builder** (tap targets look broken; new lane layout).
6. 📏 **Planet Sorter** (evidence on screen, reorder row).
7. 🧠 **Brain Quiz** (shared primitives, shuffle, visuals, saving).

**Phase 3: new variety.**
8. 🤖 **Robo Route**.
9. 🍕 **Pizza Pals**.
10. 🥕 **Garden Grid** (small; a good filler between bigger ones).
11. 🎣 **Letter Lagoon**.

**Phase 4: polish and stretch.**
12. ⭐ **Star Connect** and 🧠 **Space Memory** overhauls.
13. ⛳ **Marble Meadow**.
14. 🐌 **Snail Trails** (digits first, then Hebrew after the stroke data is checked).
15. 🥁 **Beat Parade** (drop this one first if time runs out).

That order delivers six new games by the end of phase 3 plus Marble Meadow in phase 4, which already meets "at least 6" without the two riskiest games.

### 4.3 Acceptance checklist for every game

- Opens full screen; speaks one line; ▶ starts with tap, click, Space or Enter.
- Playable start to finish with touch only, with mouse only, and with keyboard only (Snail Trails: keyboard = assisted mode).
- No target under 64 px; no text under 16 px; no hover-only affordance.
- Works at 1180 × 820 (iPad landscape), 1440 × 900 (laptop) and 375 × 667 (phone) without horizontal scroll.
- Two misses always lead to help; a round always ends with ≥ 1 star; no red, no ✗, no "game over".
- Round lasts 1 to 3 minutes.
- Leaving mid-round (✖, tab hidden, navigation) leaves no running rAF, timer, listener, audio node or speech; verified by mounting and unmounting 20 times.
- Every spoken sentence is in `lib/games/lines.ts` and passes the allow-list validator.
- Best score, stars, level and stickers survive a reload and merge correctly between two devices.
