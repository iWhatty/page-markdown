import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { htmlToMarkdown, pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

const top = '<th rowspan="2">Lot</th><th scope="colgroup" colspan="2">Mass</th>';
const leaves = '<th scope="col">Gross (kg)</th><th scope="col">Net (g)</th>';
const grid = (first, second) => '<table><caption>Inventory</caption><thead><tr>' + first +
  '</tr><tr>' + second + '</tr></thead><tbody><tr><td>Finch</td><td>2</td><td>1000</td></tr></tbody></table>';

test("a declared column group keeps each reading under its metric and unit", () => {
  const html = grid(top, leaves);
  const doc = parseHTML("<html><head></head><body>" + html + "</body></html>").document;
  const before = doc.toString();
  const expected = [
    "Inventory", "", "| Lot | Mass Gross (kg) | Mass Net (g) |",
    "| --- | --- | --- |", "| Finch | 2 | 1000 |",
  ].join("\n");
  assert.equal(htmlToMarkdown(html), expected);
  assert.equal(pageToMarkdown(doc, { extract: "full" }).markdown, expected);
  assert.equal(trial(doc, { extract: "full", diagnostics: "trial" }).markdown, expected);
  assert.equal(doc.toString(), before);
});

test("repeated leaf names keep their groups beside an intervening row span", () => {
  const group = name => '<th scope="colgroup" colspan="2">' + name + '</th>';
  const html = grid(group("Inbound") + '<th rowspan="0">Lot</th>' + group("Outbound"), leaves + leaves)
    .replace("<td>Finch</td>", "<td>4</td><td>3000</td><td>Finch</td>");
  assert.equal(htmlToMarkdown(html), [
    "Inventory", "",
    "| Inbound Gross (kg) | Inbound Net (g) | Lot | Outbound Gross (kg) | Outbound Net (g) |",
    "| --- | --- | --- | --- | --- |",
    "| 4 | 3000 | Finch | 2 | 1000 |",
  ].join("\n"));
});

test("implicit, conflicting and incomplete groupings retain both original header rows", () => {
  for (const html of [
    grid(top.replace(' scope="colgroup"', ""), leaves),
    grid(top, leaves.replace("Gross (kg)", "Net (g)")),
    grid(top, leaves.replace('scope="col"', 'scope="row"')),
    grid(top, leaves.replace("Gross (kg)", "")),
    grid(top, '<th>Net (g)</th>'),
    grid(top, '<th colspan="2">Net (g)</th>'),
    grid(top, leaves).replace("<td>2", '<td headers="other">2'),
    grid(top, leaves).replace("</thead>", "<tr><th>Another tier</th></tr></thead>"),
  ]) {
    const markdown = htmlToMarkdown(html);
    assert.match(markdown, /^\| Lot \| Mass \| Mass \|$/m);
    assert.match(markdown, /Net \(g\)/);
    assert.match(markdown, /\| Finch \| 2 \| 1000 \|$/);
  }
});
