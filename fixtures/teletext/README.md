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

## Render and check

```bash
cargo run --quiet -- --page 301 > /tmp/rust-p301.json   # engine export
node scripts/teletext-parity.mjs                        # GridCore reference
```

The export is the same shape the approvals matrix downloads: `version`, `task`,
`runner`, `page`, `columns`, `rows`, `mosaic`, `layers[]`.

## Verified 1 December 2026

- `cargo test` → 28 lib tests, 11 of them new for this module.
- Header: reflow matches `reference_header` character for character and colour
  for colour on both pages (`engine_header_matches_the_matrix`).
- Scene and subject: the Rust rasteriser is **cell for cell identical** to
  GridCore's own `drawMosaicLine`/text replay — P301 84 scene + 10 subject, P302
  46 scene + 60 subject cells, no differences.

## Known gaps

- P302's map is a text sketch and its subject outline reads as a diagram rather
  than a dragon; the browser baseline asks for a distinct head, eye and wing.
- The 40 × 24 decoder-compatible edition needs its own reflow with room for
  control codes.
- P300 and P303–P305 are not fixtures yet, and the Pixel Editor handoff and
  Reader wiring are later steps in `docs/AFTER_HOURS_TELETEXT.md`.
