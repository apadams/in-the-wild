# In the Wild

A one-screen, top-down, 8-bit-style survival game about a warrior cat.

Your cat survived a plane crash in the forest. Gather sticks and moss, build a den while bears,
wolves and rabid rabbits get in your way, and stay safe inside it to win.

## How to run it

1. Download or clone this repository.
2. Double-click `index.html`.

That's it. The game runs straight from the file in any modern browser (Chrome, Edge, Firefox,
Safari). No install, no server, no internet connection.

The picture scales up in whole steps so the pixels stay sharp: 3x in a normal browser window on a
1366x768 screen, 4x in full screen there, and 6x in full screen on a 1920x1080 screen. Press F11
(or your browser's full-screen key) for the biggest view.

## Controls

| Key | What it does |
| --- | --- |
| Arrow keys or W A S D | Walk |
| Space | Gather from a tree or bush, or build at the den |
| J or Z | Claw swipe |
| E | Eat a berry: get 1 heart back |
| Left / Right on the title screen | Pick your cat's name |
| Up / Down (or W / S) on the title screen | Pick the level: Easy, Normal or Hard (Up is harder) |
| G on the title screen | Turn gore on or off |
| Space on the title screen | Start (or continue a saved game) |
| Space during the crash intro | Skip the intro |
| Space on the win screen | Keep playing in the forest |
| J or Z on the win screen | Back to the title for a new game |
| Space at the finished den | Go inside and rest |
| Any arrow key (or Space) while resting | Walk back out of the den |

## How to play

1. On the title screen, pick a name: **Meowskers**, **Whipskers**, or **Cutie Pants** (Left/Right).
   Under it, pick the difficulty with Up/Down and switch gore with G. Press Space.
2. Watch the plane fly over, sputter, and land in the clearing with a big puff of smoke. Your cat
   climbs out. (Press Space to skip this. It only plays when you start a new game.)
3. Walk up to a **tree** and press Space to pick up a **stick**. Walk up to a **bush** and press Space
   to pick up **moss** and a **berry**. Your cat can carry 3 sticks and moss at a time, plus 3 berries
   (see the inventory bar at the bottom left).
4. Walk to the **den site** (the dirt circle) and press Space to add what you carry. The top right
   shows what the next part needs. Build all four parts in order:

   | Part | Needs |
   | --- | --- |
   | Base | 2 sticks, 1 moss |
   | Walls | 3 sticks |
   | Roof | 1 stick, 2 moss |
   | Entrance | 2 sticks, 1 moss |

5. Watch out for visitors (see below). Swipe them with **J** or **Z**.
6. When the entrance is done, the ground rumbles and the forest's **zombie boss** comes (see Levels
   and zombie bosses below). Swipe it until its green bar is empty.
7. Beat the boss to clear the level and move on to the next forest, where you build a new den.
8. Beat the third zombie and you win! Press Space to keep playing in the forest, or J to go back to
   the title.

### Hearts and armor

- Your cat has **3 hearts** (top left, under the name). Next to them is the **armor** icon.
- The iron armor **blocks the first hit completely**: no heart lost, nothing dropped. Then it shows
  as cracked (darker, with a crack line), and hits cost hearts.
- After any hit the cat flashes for about 1.5 seconds and can't be hit again.
- At 0 hearts the cat **faints**: it lies down with stars spinning, then wakes up next to the plane
  with full hearts. The den stays built; whatever it was carrying is lost.
- **Finishing the den fixes the armor.** After that, rest inside the den (Space at the den): you get
  1 heart back every 3 seconds, and the armor is fixed after 3 seconds.

### Berries, the inventory and running out (Phase 3)

- **Berries heal.** Every bush picking gives 1 moss and 1 red berry (if there is room). Press **E**
  to eat a berry and get **1 heart** back. At full hearts the berry is saved for later.
- **Inventory bar** (bottom left): stick count, moss count, three dots for how full the paws are
  (sticks and moss share 3 spaces), and the berry pouch (up to 3). "E:EAT" blinks when a berry
  would help. The bar goes see-through when the cat walks behind it.
- Bears knock loose your sticks and moss, but **not your berries**. Fainting also keeps the berries;
  only the sticks and moss are lost.
- **Trees and bushes run out.** Each one can be picked **3 times**. It looks thinner after a picking
  and **bare** when it is empty. About **60 seconds** after its last picking it grows back full, so
  the den can always be finished.

### Bears, wolves and rabid rabbits

| | Bear | Wolf | Rabid rabbit |
| --- | --- | --- | --- |
| Looks | Big and brown | Smaller, gray, pointy ears, bushy tail | Small and white, long ears, red eyes, foamy mouth |
| Speed | Slow | 1.5x as fast as a bear | Dashes at more than 2x a wolf's speed, in short zig-zag hops |
| Swipes to scare it off | 3 | 1 | 1 |
| A touch costs | 1 heart (or cracks the armor) | 1 heart (or cracks the armor) | 1 heart (or cracks the armor) |
| Makes you drop your stuff? | Yes | No | No |
| When they show up | 1 bear from the start, a 2nd after the walls, a 3rd after the roof | In pairs, after the base | One at a time: from the start on Hard, after the base on Normal, after the walls on Easy |

- The **rabid rabbit** (an idea from the game's youngest designer) dashes toward the cat for a moment,
  turned a little to one side, stops, then dashes turned to the other side. Its direction is fixed for
  the whole dash, so step out of the way while it stops, then swipe it once.

- Wolves walk in from the edge of the screen and **howl first**: a "!" bounces over each one for
  about 1 second before they start chasing, so there is time to get ready.
- Scared-off bears and wolves come back later.
- There are **never more than 4** bears, wolves and rabbits on screen at once (5 on Hard). Visitors
  also arrive at least 8 seconds apart (11 on Easy, 6 on Hard), so it never piles up all at once.
- Nobody can get into the den. While your cat rests inside, everyone runs off and nobody new comes.

The game is made for kids: fainting is just a dizzy nap, and nothing scary happens. With gore on
(see below), the claws leave a few red pixels on the animals.

### Levels and zombie bosses (Phase 5)

There are three forests. Each one has a main enemy, and its boss is a big **zombie** version of that
enemy: green, stitched up, with red eyes, twice the size. The top bar shows which level you are on
(LV1, LV2, LV3).

| Level | Forest | Main enemy | Others | Boss |
| --- | --- | --- | --- | --- |
| 1 | Bear Woods (the crash site, daytime) | Bears | Wolves after the base, rabbits as before | Zombie Bear |
| 2 | Wolf Ridge (dusk) | Wolves, from the start and more often | One bear after the walls, rabbits one part later than level 1 | Zombie Wolf |
| 3 | Rabbit Hollow (night) | Rabid rabbits, from the start, two at a time | One bear after the roof, wolves after the walls | Zombie Rabbit |

How a level goes:

- Build the den as usual. When the entrance is done, everything else runs off, a warning says what
  is coming, and the ground rumbles. A few seconds later the zombie walks in.
- During the boss fight nobody else comes. The boss's name and a green bar show at the top right.
- Each swipe takes one notch off the bar. The zombie sometimes stops, shakes with a green **!**, and
  then lunges in a straight line: that is the moment to step aside. Its touch works like any other
  (the armor blocks one, then hearts).
- If you go into the den or faint, the zombie runs off. It comes back about 4 seconds after you are
  out again, with the same number of swipes left.
- The Zombie Wolf howls before it charges. The Zombie Rabbit dashes and stops like a rabid rabbit
  and does not lunge.
- Beat it and a "LEVEL CLEAR" screen shows what comes next. Press Space to go on. The new forest
  starts fresh (no den, every tree and bush full, empty paws, full hearts, armor fixed). Your berries,
  name, difficulty, gore setting and faint count come with you.
- Beating the Zombie Rabbit on level 3 shows the win screen.

Swipes to beat each zombie:

| | Easy | Normal | Hard |
| --- | --- | --- | --- |
| Zombie Bear | 6 | 8 | 10 |
| Zombie Wolf | 5 | 6 | 8 |
| Zombie Rabbit | 5 | 6 | 8 |

With gore on, the zombies get the same red splats as other animals. With gore off, they don't.

### Difficulty (Phase 4)

Pick the difficulty on the title screen with Up/Down. It shows next to the cat's name during the
game and is saved. You can change it any time from the title screen (reload the page to get there).

| | Easy | Normal | Hard |
| --- | --- | --- | --- |
| Time between visitors | 11 s | 8 s | 6 s |
| Enemy speed | 80% | 100% | 120% |
| Safe time after a hit | 2.2 s | 1.5 s | 1.2 s |
| Most on screen | 4 | 4 | 5 |
| Scared-off bear comes back after | 24-34 s | 18-26 s | 14-20 s |
| Next wolf pair after | 32-42 s | 24-32 s | 18-24 s |
| Next rabid rabbit after | 45-60 s | 30-40 s | 16-24 s |
| Rabbits start | After the walls | After the base | From the start |

Normal is the same as before Phase 4 (plus the rabbits).

### Faint counter (Phase 4)

The little dizzy star next to the hearts counts how many times the cat has **fainted** this game. It
is saved, shows on the win screen with the level, and goes back to 0 when you start a new game.

### Gore (Phase 4)

Gore is **on** to start with. When the cat's claws hit a bear, wolf or rabbit, a few red pixels fly off
and fade within about a second. An animal that gets scared off leaves a small red mark on the ground
that fades in a few seconds, and the rabid rabbit has a bit of red at its mouth. The cat never shows
any: bumps still just cost hearts, and fainting is still the dizzy stars. Press **G** on the title
screen to turn gore off (or back on). The setting is saved.

## Saving

Progress saves by itself in your browser's local storage under the key `inthewild.save.v5`: the
cat's name, which level (forest) you are on, whether its boss is beaten and how many swipes it has
taken, the difficulty, the gore setting, the faint count, what it carries, its berries, where it stands, how much of the den is built, its hearts,
whether the armor is cracked, and which trees and bushes have been picked (with their grow-back
timers). Close the page and open `index.html` again to pick up where you left off (the crash intro
doesn't play again).

An older save is moved over to `inthewild.save.v5` the first time the game loads, instead of being
thrown away. Every older save starts on level 1 (Bear Woods). A save whose den was already finished
(including a won Phase 4 game) gets the Zombie Bear when you continue. A Phase 4 save
(`inthewild.save.v4`) keeps everything else. Saves from before Phase 4 also start on Normal with gore on and 0 faints. A Phase 3 save
(`inthewild.save.v3`) keeps everything else; a Phase 2 save (`inthewild.save.v2`) keeps everything and starts with an empty berry
pouch and every tree and bush full; a Phase 1 save (`inthewild.save.v1`) also gets full hearts and
the armor in one piece.

The **Reset** button in the bottom-right corner erases the saved game (all five keys) and goes back
to the title screen.

Saves belong to the browser on that computer. A different browser starts fresh.

## How it's made

- Plain HTML, CSS and JavaScript with classic `<script>` tags. No build step, no npm, no modules,
  no network calls, and no image files.
- All art is drawn in code as pixel arrays using one 16-color palette, then drawn to a `<canvas>`
  with `imageSmoothingEnabled = false`.
- The screen is 320x180 pixels, made of 16x16 tiles, and never scrolls.

| File | What's in it |
| --- | --- |
| `index.html` | The page: the game canvas and the Reset button |
| `style.css` | Centers the game and styles the Reset button |
| `js/art.js` | Palette, pixel font, and every sprite: the cat (and its cracked armor), bear, wolf, rabid rabbit, plane, trees and bushes (full, thin, bare), berries, den stages, hearts, the dizzy star |
| `js/game.js` | The map, rules, crash intro, cat, bear, wolf and rabbit behavior, levels, saving, and drawing each screen |
| `js/main.js` | Screen scaling, keyboard, the game loop, and the Reset button |

Want to tune how hard it is? The numbers are at the top of `js/game.js`: the `DIFFICULTY` table (one
row per level: time between visitors, return times, enemy speed, safe time after a hit, most on
screen, when rabbits start), `MAX_HEARTS`, the speeds in `KINDS`, the rabbit's `RABBIT_DASH_SECS`,
`RABBIT_REST_SECS` and `RABBIT_ZIG`, the gore numbers (`GORE_SPLATS_HIT`, `GORE_SPLATS_DEFEAT`,
`GORE_SPLAT_SECS`, `GORE_MARK_SECS`), and for Phase 3 `BERRY_HEAL`, `MAX_BERRIES`, `MAX_ITEMS`,
`PICKINGS` and `REGROW_SECS`.

## Version 2 (done)

- [x] Animated plane-crash intro
- [x] Health hearts
- [x] Armor that blocks one hit
- [x] More than one bear at a time
- [x] Wolves (new enemy)

## Phase 3 (done)

- [x] Healing: eat berries from bushes with E
- [x] Inventory bar with sticks, moss and berries
- [x] Trees and bushes run out and grow back

## Phase 4 (done)

- [x] Faint counter
- [x] Easy, Normal and Hard levels
- [x] Rabid rabbits (new enemy)
- [x] A little gore, with an on/off switch

## Phase 5 (done)

- [x] Three levels (Bear Woods, Wolf Ridge, Rabbit Hollow), each with its own main enemy
- [x] A zombie boss at the end of each level (Zombie Bear, Zombie Wolf, Zombie Rabbit)
- [x] Level clear screen; save v5 moves older saves over
