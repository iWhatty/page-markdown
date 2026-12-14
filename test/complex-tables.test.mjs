import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "page-markdown";
import { pageToMarkdown as trialCapture } from "page-markdown/trial";

const title = '<tr><th colspan="3"><a href="https://example.org/grid">Temperatures</a></th></tr>';
const headers = "<tr><th>Site</th><th>High</th><th>Low</th></tr>";
const values = "<tr><td>A</td><td>18</td><td>6</td></tr><tr><td>B</td><td>23</td><td>8</td></tr>";
const documentOf = html => parseHTML("<html><head></head><body><main>" + html + "</main></body></html>").document;
const grid = rows => pageToMarkdown(documentOf("<table>" + rows + "</table>"), { extract: "full" }).markdown;

test("a full-width title and a caption precede the grid headed by the actual column labels", () => {
  const md = grid("<caption>Daily report</caption>" + title + headers + values);
  assert.equal(md, [
    "Daily report", "", "[Temperatures](https://example.org/grid)", "",
    "| Site | High | Low |", "| --- | --- | --- |", "| A | 18 | 6 |", "| B | 23 | 8 |",
  ].join("\n"));
});

test("a single spanning label stays inside a grid without a following column header", () => {
  assert.match(grid(title + values), /^\| \[Temperatures\]/);
  assert.match(grid(title.replace('colspan="3"', 'colspan="2"') + headers + values), /^\| \[Temperatures\]/);
});

// Make the loss deterministic without relying on a particular Readability
// release choosing the same candidate. About half the text remains.
const prose = "<p>" + "The field survey measured morning and afternoon temperatures. ".repeat(16) + "</p>";
const rows = Array.from({ length: 20 }, (_, i) =>
  "<tr><td>Site number " + i + " on the coastal mountain trail</td><td>" + (30 + i) + "</td><td>" + i + "</td></tr>"
).join("");
const table = "<table>" + title + headers + rows + "</table>";
const options = { readability: { serializer: () => prose } };

test("a lost reference grid can trigger main-content recovery above the ordinary share threshold", () => {
  const doc = documentOf(prose + table);
  const result = pageToMarkdown(doc, options);
  assert.equal(result.extraction.fallbackReason, "extracted_missing_data_table");
  assert.equal(result.extraction.method, "main_content");
  const lines = result.markdown.split("\n").filter(line => line.startsWith("|"));
  assert.equal(lines.length, 22);
  assert.equal(lines[0], "| Site | High | Low |");
  for (let i = 0; i < 20; i++) {
    assert.equal(lines[i + 2], `| Site number ${i} on the coastal mountain trail | ${30 + i} | ${i} |`);
  }
  assert.equal(trialCapture(doc, { ...options, diagnostics: "trial" }).markdown, result.markdown);
  assert.equal(pageToMarkdown(doc, { ...options, minExtractShare: 0 }).extraction.method, "readability");
});

test("lost layout, presentation and headerless tables do not override article selection", () => {
  for (const markup of [
    table.replace("<table>", '<table role="presentation">'),
    table.replace(headers, ""),
    "<table><tr><td>" + table + "</td></tr></table>",
    "<table>" + headers + "<tr><td>" + "x".repeat(850) + "</td><td>7</td><td>4</td></tr></table>",
  ]) {
    assert.equal(pageToMarkdown(documentOf(prose + markup), options).extraction.method, "readability");
  }
});
