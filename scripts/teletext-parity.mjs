// Replay the After Hours fixtures through GridCore's own implementation so the
// Rust port in src/teletext.rs can be compared cell for cell.
//
//   node scripts/teletext-parity.mjs            # writes /tmp/gridcore-p<page>.json
//   UVCORE_TELETEXT_FIXTURES=fixtures/teletext cargo run --quiet -- --page 301 > /tmp/rust-p301.json
//
// Then compare the two JSON dumps: scene and subject must be identical and the
// header must match the `reference_header` placements in the fixture.
import { readFileSync, writeFileSync } from "node:fs";

// GridCore is the canonical implementation; point at its built bundle rather
// than reinstalling it here. Override with GRIDCORE_ENTRY when the checkout
// lives somewhere else.
const entry =
  process.env.GRIDCORE_ENTRY ??
  new URL("../../uCode/packages/gridcore/dist/index.js", import.meta.url).href;
const {
  createBuffer,
  drawMosaicLine,
  drawMosaicRectangle,
  fillMosaicRegion,
  paintMosaicDot,
  stampMosaic,
} = await import(entry);

const root = process.env.UVCORE_TELETEXT_FIXTURES ?? "fixtures/teletext";
const pages = (process.env.UVCORE_TELETEXT_PAGES ?? "300,301,302,303,304,305")
  .split(",")
  .map(Number);

for (const page of pages) {
  const fixture = JSON.parse(readFileSync(`${root}/p${page}.json`, "utf8"));
  const layers = {};
  for (const id of ["scene", "subject"]) {
    const buffer = createBuffer(fixture.columns, fixture.rows);
    for (const step of fixture[id]?.primitives ?? []) {
      const point = (pair) => ({ x: pair[0], y: pair[1] });
      const paint = { colour: step.colour ?? 7, erase: Boolean(step.erase) };
      switch (step.op) {
        case "dot":
          paintMosaicDot(buffer, step.at[0], step.at[1], paint);
          break;
        case "line":
          drawMosaicLine(buffer, point(step.from), point(step.to), paint);
          break;
        case "rect":
          drawMosaicRectangle(buffer, point(step.from), point(step.to), paint, Boolean(step.filled));
          break;
        case "fill":
          fillMosaicRegion(buffer, point(step.at), paint);
          break;
        case "stamp": {
          const width = Math.max(0, ...step.rows.map((row) => row.length));
          // Pad every row to the stamp width: GridCore indexes pixels as
          // y * width + x, so a ragged flatten would shift the motif.
          const pixels = step.rows.flatMap((row) =>
            Array.from({ length: width }, (_, index) => row[index] === "#"),
          );
          stampMosaic(buffer, point(step.at), { width, height: step.rows.length, pixels }, paint);
          break;
        }
        case "text":
          [...step.value].forEach((character, offset) => {
            if (character !== " ") {
              buffer[step.y][step.x + offset] = { char: character, fg: step.fg ?? 7, bg: 0 };
            }
          });
          break;
        default:
          throw new Error(`unknown op ${step.op}`);
      }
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

