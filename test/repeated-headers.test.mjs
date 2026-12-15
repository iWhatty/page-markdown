import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { htmlToMarkdown, pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

const grid = '<table><caption>Measurements</caption><tbody>' +
  '<tr><td id="blank">&nbsp;</td><th id="a" headers="blank">North</th><th id="b" headers="blank">East</th></tr>' +
  '<tr><th id="m" headers="blank">Mass (kg)</th><td headers="a m">1</td><td headers="b m">2</td></tr>' +
  '<tr><td></td><th id="c" headers="blank">South</th><th id="d" headers="blank">West</th></tr>' +
  '<tr><th id="n" headers="blank">Mass (kg)</th><td headers="n c">3</td><td headers="d n">4</td></tr>' +
  '<tr><th id="v" headers="blank">Volume (L)</th><td headers="v c">5</td><td headers="v d">6</td></tr>' +
  '</tbody></table>';

test("a change of explicit column headers starts a new grid for its readings", () => {
  const doc = parseHTML("<html><head></head><body>" + grid + "</body></html>").document;
  const before = doc.toString();
  const expected = [
    "Measurements", "", "|  | North | East |", "| --- | --- | --- |", "| Mass (kg) | 1 | 2 |",
    "", "|  | South | West |", "| --- | --- | --- |", "| Mass (kg) | 3 | 4 |", "| Volume (L) | 5 | 6 |",
  ].join("\n");
  assert.equal(htmlToMarkdown(grid), expected);
  assert.equal(pageToMarkdown(doc, { extract: "full" }).markdown, expected);
  assert.equal(trial(doc, { extract: "full", diagnostics: "trial" }).markdown, expected);
  assert.equal(doc.toString(), before);
});

test("ambiguous row, column and span references leave the original rows together", () => {
  for (const html of [
    grid.replace('headers="v d"', 'headers="v b"'),
    grid.replace('headers="v d"', 'headers="n d"'),
    grid.replace('headers="v d"', 'headers="v d group"'),
    grid.replace('headers="v d"', ""),
    grid.replace('id="d"', 'scope="row" id="d"'),
    grid.replace('id="c"', 'rowspan="2" id="c"'),
    grid.replace('id="n"', 'colspan="2" id="n"'),
    grid.replace('id="d"', 'id="b"').replace('headers="d n"', 'headers="b n"').replace('headers="v d"', 'headers="v b"'),
  ]) {
    const md = htmlToMarkdown(html);
    assert.equal(md.match(/^\| --- /gm)?.length, 1);
    assert.match(md, /South .* West/);
    assert.match(md, /Volume .* 5 .* 6/);
  }
});
