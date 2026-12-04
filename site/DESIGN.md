# deepkoi site: design note

## Direction: zen pond

The page is a hanging scroll read from top to bottom. Washi paper, sumi ink,
one vermilion seal colour, a lot of empty space. Equality is shown as two
ripples: values that match make one calm set of rings, values that differ make
rings that cross and interfere. Dark mode is the same pond at night, lit by
the moon.

## Type

- Display: Shippori Mincho (500, 700, 800). A Japanese Mincho with good Latin
  glyphs, used large and with tight leading for headlines and numerals.
- Text: Zen Kaku Gothic New (400, 500, 700). Calm humanist gothic that also
  covers the Japanese page, so no extra font is loaded there.
- Code: Fragment Mono (400).
- Kanji numerals (一 二 三 ...) mark the sections in a vertical rail, set in
  Shippori Mincho with vertical writing mode.

## Palette

| role | light (washi) | dark (moonlit pond) |
| --- | --- | --- |
| paper | #F3EDE0 | #0C1316 |
| paper, raised | #EAE2D1 | #121D21 |
| ink | #1D1C1A | #ECE6D6 (moon) |
| ink, soft | #5B574F | #A3ACA5 |
| hairline | ink at 14% | moon at 12% |
| vermilion seal | #C8361D | #E2553C |
| pond | #2E5652 | #7FB3A6 |
| gold leaf | #A8843A | #D7B46A |

Paper gets a fibre texture from an SVG turbulence filter, never a gradient
mesh. Ink strokes use a displacement filter so edges look brushed.

## Grid

A 12 column grid inside 76rem, with a 5rem left rail that holds the section
numeral and a vertical label. Prose sits in a 38rem measure. Sections breathe
with 9rem to 12rem of vertical space and are separated by a brush stroke that
draws itself when it scrolls into view. Below 760px the rail folds above the
heading and the grid becomes one column.

## Hero

A full viewport pond. A canvas draws two koi, one kohaku (white and
vermilion) and one sumi (ink black), circling each other inside a large
brushed enso. The headline sits to the left in Mincho, with a vertical
"structuredClone" line and a vermilion seal stamp reading 深鯉. The install
command is a paper slip with a seal that stamps when copied.

## Motion

Slow and quiet: 600ms to 8s, sine easing, nothing bounces. Brush strokes draw
with stroke-dashoffset, sections fade up 12px. With reduced motion the koi
rest in place, ripples do not run, strokes appear drawn.

## Signature interactions

1. Koi that notice you: the hero koi swim on their own orbit, drift toward
   the pointer, and dart away when you tap the water, which drops a ripple.
2. Ripple verdict: in the playground, the left and right values each send out
   rings. Equal values merge into one calm set; different values pull apart
   and their rings interfere, and the first difference is written below like
   a brush annotation.
3. Seal stamps: copying the install command or any example presses a
   vermilion seal onto the slip. The theme switch is a moon that waxes into
   night.

## Components

- Features: seven stones, a vertical sequence of numbered entries that
  alternate sides of the grid, each with a small ink drawing.
- Why: a ledger with vermilion brush marks for wrong answers.
- API: a scroll with hanging tags as tabs.
- How to: four questions set like koans, each with a paper slip of code.
- Benchmarks: brush stroke bars over ruled paper.
- FAQ: ruled list with Mincho questions.
- Close: the moon over the pond with a leaping koi.
