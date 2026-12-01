# After Hours teletext fixtures

P301 and P302 are the compatibility fixtures for the uCode Teletext library
round. They carry the reference metadata and the art primitives the uCore
approvals matrix draws today, so the uCodePlus engine can be held against it
before the matrix changes hands.

## What a fixture holds

| Field | Meaning |
| --- | --- |
| `masthead` | The six row-1 fields; `src/teletext.rs` reflows them into the After Hours slots (selector 1, service 6, page 22, title 27, status 51, clock right-aligned through 80). |
| `masthead_colours` | Per-slot colours, kept as data so a page can restyle. |
| `reference_header` | Row-1 placements the matrix writes today. Used by the parity test. |
| `scene`, `subject` | Art primitives: `lines` are mosaic-dot segments, `text` is cells at a zero-based position. |
| `provenance` | Where the placement came from and what is still missing, so a run can be reproduced. |

Geometry is fixed: 80 × 24 cells, 2 × 3 mosaics, layer ids `header`, `scene`,
`subject`.

## The six pages

| Page | Title | Scene | Subject |
| --- | --- | --- | --- |
| P300 | INDEX | Cyan banner with a knocked-out bolt, one rule | Title list with yellow numbers and a `>>` marker on the dungeon |
| P301 | FREE FLIGHT | Stepped cyan Earth | Placeholder astronaut |
| P302 | WRONG DOOR | Text map: explorer, canine, doorway, dragon | Red outline portrait |
| P303 | NIGHT SHIFT | C64-ish border bands, six gantries, ladders, exit | `EXIT` and `GAP` labels |
| P304 | INSERT COIN | Perspective frames and diagonals to the white gate | Twelve cyan depth fragments, `PUSH START` |
| P305 | HIGH SCORES | Yellow cup, handles, stem, base | Aligned table, HEX at 999999, `P300 RETURN TO INDEX` |

## Render and check

```bash
cargo run --quiet -- --page 303 > /tmp/p303.json   # engine export
node scripts/teletext-parity.mjs                   # GridCore reference dump
python3 scripts/teletext-preview.py                # text previews for review
```

The export is the same shape the approvals matrix downloads: `version`, `task`,
`runner`, `page`, `columns`, `rows`, `mosaic`, `layers[]`. `scripts/teletext-preview.py`
writes `p<page>-{header,scene,subject,all}.txt` so a reviewer can check each layer
alone and then the composite without a browser.

## Verified 1 December 2026

- `cargo test` → 31 lib tests, 14 of them new for this module.
- Header: reflow matches `reference_header` character for character and colour for
  colour on all six pages (`engine_header_matches_the_matrix`).
- Scene and subject: the Rust rasteriser is **cell for cell identical** to GridCore's
  own `drawMosaicLine` / `drawMosaicRectangle` / `fillMosaicRegion` / `stampMosaic`
  replay, for every page:

  | Page | Scene cells | Subject cells |
  | --- | --- | --- |
  | P300 | 231 | 90 |
  | P301 | 84 | 10 |
  | P302 | 46 | 198 |
  | P303 | 933 | 7 |
  | P304 | 429 | 36 |
  | P305 | 112 | 76 |

  The comparison caught one real bug while it was being written: the harness
  flattened ragged stamp rows without padding, which shifted the P300 knockout by a
  dot. GridCore indexes stamp pixels as `y * width + x`, so rows must be padded.

## The 40-column decoder edition

`uvcore --page 303 --broadcast` renders a decoder-compatible 40 × 24 edition:

- **Column 1 is reserved** for a control code and is empty on every row, which a
  test asserts for all six pages.
- The masthead reflows into the decoder slots — page 2, service 6, title 18, clock
  31 right-aligned through 40 — so row 1 reads
  ` 305 AFTER HOURS HIGH SCORES    00:13/08`. The day prefix is dropped rather
  than truncated mid-value.
- Art is resampled to every second cell column, because 160 dots of master artwork
  cannot fit 80 dots of transmission.

Measured `all` cells per edition (master in brackets):

| Page | 40-column | 80-column |
| --- | --- | --- |
| P300 | 182 | 321 art + 44 header |
| P301 | 77 | 94 + 44 |
| P302 | 145 | 244 + 44 |
| P303 | 485 | 940 + 44 |
| P304 | 278 | 465 + 44 |
| P305 | 135 | 188 + 44 |

**This is a format proof, not final 40-column art.** Halving the horizontal grid
costs edge detail wherever art spans the full width: P303's right border survives
only as fragments, P300's banner loses a quarter of its width, and text placed
right of column 40 disappears. Those three pages need their own 40-column
compositions before a broadcast edition is publishable. P301 and P305 are closest
to usable as they stand.

## Known gaps

- P302's dragon is a first pass: a solid head with a knocked-out eye, yellow horns and
  a wing outline. It reads as a head in the text preview; the thumbnail judgement still
  needs the browser, and the jaw and teeth are suggested rather than drawn.
- P303's robot is six dots tall with no limbs, and the border is four palette bands
  rather than a full C64 frame.
- P304's depth comes from two nested frames plus fragments; a denser lattice would
  need more vertical dots than 72 allow.
- P300's wordmark is a bolt knockout, not a lettered logotype.
- The 40-column editions of P300, P303 and P304 are resampled rather than composed
  and need their own art direction before publication.
- The Pixel Editor handoff and Reader wiring are later steps in
  `docs/AFTER_HOURS_TELETEXT.md`.
