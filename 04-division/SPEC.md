# 04-division: Zoe Divides

The user's spec, verbatim (2026-12-29):

> We want to extend Zoe's games so that it can also include a division game. Can you make one based on the multiply game?

So it works like Zoe Multiplies (`01-times-table/SPEC.md`), as that game was
on this date, except for what's below.

## Clarifications

Answers to questions asked before building (2026-12-29):

- **Problems:** the times tables backwards. Every problem comes out even,
  e.g. 56 ÷ 7 = 8; there are no remainders. The 10×10 grid divides by 1–10,
  with answers 1–10; the 15×15 (advanced) grid goes to 15 for both.
- **Coins:** the same as Zoe Multiplies. Every step the speed score gets
  below the coin mark pays 5 coins (0.03 s over 4 s, 0.02 s over 3 s, and
  0.01 s from 3 s down), and every 25th right answer pays 1. Going from 5 s
  to 2.5 s pays about 665 coins, once for each grid.

## The same as Zoe Multiplies

- Answers check themselves as they're typed. There is no Enter key.
- Each problem scores the average of its last 3 tries. Wrong, missing, or
  slower than 5 s counts as 5 s. Red, orange, yellow, and white cover 5 s
  down to 3 s; under 3 s a cell turns green, with a royal trumpet.
- The speed score is the geomean of every problem on the grid. A new record
  gets a cheer and an animal zipping across.
- Problems are picked at random, weighted by the square of their score, and
  never the same one twice in a row.
- Play never ends. 🏠 exits, ⏸️ pauses, and "Hold to clear scores" starts
  over without paying the same coins twice.

## Different from Zoe Multiplies

- **The grid:** rows are the number to divide by, and columns are the
  answer. 56 ÷ 7 is in row 7, column 8, and 56 ÷ 8 is in row 8, column 7.
- **The outline:** a problem's cell is outlined only once she has answered.
  Outlining it while she's thinking, as Zoe Multiplies does, would give the
  answer away, since it's the label at the top of the column.
- **Its own scores:** times, records, and coins are kept apart from Zoe
  Multiplies. Clearing one game's scores leaves the other's alone.

## Implementation notes

- **Launcher tile:** ➗ "Zoe Divides", "Divide fast!".
- **Code:** `game.js` and `index.html` began as copies of Zoe Multiplies'.
  They aren't shared, so a change to one game's rules doesn't reach the
  other; make it in both if it's meant for both.
- **Phones:** the grid shrinks to fit beside the keypad, and its labels are
  hidden when the cells are too small for them (under 14px).
- **Saved data:** under `zoe-games:04-division`, with the same fields as Zoe
  Multiplies, but the keys of `times` are written like the problem: '56/7'.
  Coins are earned under `04-division`.
