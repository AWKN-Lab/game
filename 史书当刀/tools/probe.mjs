import { SHORT_SPEC, LONG_SPEC, layoutSheet } from '../dist/core/layout.js';
import { buildPage } from '../dist/core/page.js';
import { PRESETS, runOfPreset } from '../dist/core/presets.js';

const measure = (text, size) =>
    Array.from(text).reduce((acc, ch) => acc + (ch.charCodeAt(0) < 128 ? size * 0.52 : size), 0);

for (const preset of PRESETS) {
  const page = buildPage({ cells: runOfPreset(preset.id).cells, name: { name: '沈砚', source: 'input' } });
  for (const spec of [SHORT_SPEC, LONG_SPEC]) {
    const l = layoutSheet(page, measure, spec);
    const lastRow = l.rows.at(-1);
    const lastClosing = l.closingLines.at(-1);
    console.log(
      preset.id.padEnd(8),
      `H=${spec.height}`.padEnd(9),
      `overflow=${l.overflow}`.padEnd(14),
      `rowBottom=${Math.round((lastRow?.y ?? 0) + (lastRow?.h ?? 0))}`.padEnd(14),
      `barsTitle=${Math.round(l.barsTitle.y)}`.padEnd(14),
      `score=${Math.round(l.scoreValue.y)}`.padEnd(10),
      `closingEnd=${Math.round((lastClosing?.y ?? l.closingLabel.y))}`.padEnd(14),
      `sign=${Math.round(l.signature.y)}`,
    );
  }
}
