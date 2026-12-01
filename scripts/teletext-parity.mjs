// Replay the After Hours fixtures through GridCore's own implementation so the
// Rust port in src/teletext.rs can be compared cell for cell.
//
//   node scripts/teletext-parity.mjs            # writes /tmp/gridcore-p<page>.json
//   UVCORE_TELETEXT_FIXTURES=fixtures/teletext cargo run --quiet -- --page 301 > /tmp/rust-p301.json
//
// Then compare the two JSON dumps: scene and subject must be identical and the
// header must match the `reference_header` placements in the fixture.
import { readFileSync, writeFileSync } from "node:fs";
import { createBuffer, drawMosaicLine } from "@udos/gridcore";

const root = process.env.UVCORE_TELETEXT_FIXTURES ?? "fixtures/teletext";

for (const page of [301, 302]) {
  const fixture = JSON.parse(readFileSync(`${root}/p${page}.json`, "utf8"));
  const layers = {};
  for (const id of ["scene", "subject"]) {
    const buffer = createBuffer(fixture.columns, fixture.rows);
    const layer = fixture[id] ?? {};
    for (const line of layer.lines ?? []) {
      drawMosaicLine(
        buffer,
        { x: line.from[0], y: line.from[1] },
        { x: line.to[0], y: line.to[1] },
        { colour: line.colour },
      );
    }
    for (const text of layer.text ?? []) {
      [...text.value].forEach((character, offset) => {
        if (character !== " ") {
          buffer[text.y][text.x + offset] = { char: character, fg: text.fg ?? 7, bg: 0 };
        }
      });
    }
    const cells = [];
    buffer.forEach((row, y) => row.forEach((cell, x) => {
      if (cell.char === " " && !cell.mosaic) return;
      cells.push({ x, y, char: cell.char, fg: cell.fg, bg: cell.bg, mosaic: Boolean(cell.mosaic) });
    }));
    layers[id] = cells;
  }
  writeFileSync(`/tmp/gridcore-p${page}.json`, JSON.stringify(layers));
  console.log(`p${page}`, Object.entries(layers).map(([id, cells]) => `${id}:${cells.length}`).join(" "));
}
