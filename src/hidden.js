// Optional last stage: remove characters that hide text from people but not
// from models (tag characters, variation-selector runs, invisible operators,
// reserved tag-plane code points), found by text-sanctifier's run finder. Legitimate sequences are kept: the
// England, Scotland and Wales flags and lone presentation selectors after
// pictographs or in keycaps. This also applies inside fenced code.
import { removeHiddenRuns } from "text-sanctifier/hidden";

const NOTES = {
  tag: "Hidden tag-character text removed",
  variation_selector: "Variation selector runs removed",
  invisible_operator: "Invisible operator runs removed",
  reserved_tag_plane: "Reserved tag-plane runs removed",
};

/**
 * @param {string} text
 * @returns {{ text: string, runs: import("./types.js").HiddenRun[] }}
 */
export function removeHiddenText(text) {
  // Clean each retained span before joining so removal cannot form a new
  // character from previously separate UTF-16 surrogate halves.
  const { text: clean, runs } = removeHiddenRuns(String(text ?? ""));
  return { text: clean, runs };
}

/**
 * One omission per kind of run: `count` runs, `chars` code points.
 * @param {ReadonlyArray<Pick<import("./types.js").HiddenRun, "kind"|"count">>} runs
 * @returns {import("./types.js").HiddenTextOmission[]}
 */
export function hiddenTextOmissions(runs) {
  const byKind = new Map();
  for (const run of runs) {
    const entry = byKind.get(run.kind) || { kind: `hidden_${run.kind}`, count: 0, chars: 0, note: NOTES[run.kind] };
    entry.count += 1;
    entry.chars += run.count;
    byKind.set(run.kind, entry);
  }
  return Array.from(byKind.values());
}
