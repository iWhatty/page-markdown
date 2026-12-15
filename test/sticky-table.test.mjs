import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

const prose = "<p>" + "Density measurements depend on pressure and temperature. ".repeat(16) + "</p>";
const grid = (name, attr = "") => '<table class="sortable sticky-header" ' + attr + '>' +
  '<tr><th>Sample</th><th>Density<br>(kg/m<sup>3</sup>)</th></tr>' +
  '<tr><td>' + name + '</td><td>1,170</td></tr></table>';

test("sticky column headers retain labelled measurements without reviving page headers", () => {
  const doc = parseHTML("<html><head></head><body><article>" + prose.repeat(2) +
    '<div class="sticky-header">Site banner</div><h2>Gases</h2>' + grid("Vapour") +
    grid("Layout", 'role="presentation"') + grid("Hidden", "hidden") +
    grid("Menu", 'aria-hidden="true"') + prose + "</article></body></html>").document;
  const before = doc.toString();
  const { markdown } = pageToMarkdown(doc);
  assert.match(markdown, /\| Sample \| Density \(kg\/m³\) \|\n\| --- \| --- \|\n\| Vapour \| 1,170 \|/);
  assert.doesNotMatch(markdown, /Site banner|Layout|Hidden|Menu/);
  assert.equal(markdown, trial(doc, { diagnostics: "trial" }).markdown);
  assert.equal(doc.toString(), before);
});
