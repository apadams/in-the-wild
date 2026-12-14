# In the Wild

A one-screen, top-down, 8-bit-style survival game about a warrior cat.

Your cat survived a plane crash in the forest. Gather sticks and moss, build a den before the bear
gets in your way, and stay safe inside it to win.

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
| Left / Right on the title screen | Pick your cat's name |
| Space on the title screen | Start (or continue a saved game) |

## How to play

1. On the title screen, pick a name: **Meowskers**, **Whipskers**, or **Cutie Pants**. Press Space.
2. Walk up to a **tree** and press Space to pick up a **stick**. Walk up to a **bush** and press Space
   to pick up **moss**. Your cat can carry 3 things at a time (the boxes at the top left).
3. Walk to the **den site** (the dirt circle) and press Space to add what you carry. The top right
   shows what the next part needs. Build all four parts in order:

   | Part | Needs |
   | --- | --- |
   | Base | 2 sticks, 1 moss |
   | Walls | 3 sticks |
   | Roof | 1 stick, 2 moss |
   | Entrance | 2 sticks, 1 moss |

4. Every so often a **bear** wanders in and walks toward your cat. If it bumps you, you drop
   everything you're carrying and get pushed back. Swipe it with **J** or **Z**: each swipe pushes it
   back, and after 3 swipes it runs away. It comes back later.
5. When the entrance is done, your cat goes inside the den, where it is safe. You win!

The game is made for kids: nobody gets hurt, there's no health bar, and nothing scary happens.

## Saving

Progress saves by itself in your browser's local storage under the key `inthewild.save.v1`: the
cat's name, what it carries, where it stands, and how much of the den is built. Close the page and
open `index.html` again to pick up where you left off.

The **Reset** button in the bottom-right corner erases the saved game and goes back to the title
screen.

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
| `js/art.js` | Palette, pixel font, and every sprite: the cat, bear, plane, trees, bushes, den stages |
| `js/game.js` | The map, rules, cat and bear behavior, saving, and drawing each screen |
| `js/main.js` | Screen scaling, keyboard, the game loop, and the Reset button |

## Version 2 ideas (not built yet)

- Armor that blocks one hit from the bear
- Health hearts
- More than one bear at a time
- An animated plane-crash intro
