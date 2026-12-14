import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "page-markdown";
import { pageToMarkdown as trialCapture } from "page-markdown/trial";

const documentOf = body => parseHTML("<html><head></head><body><main>" + body + "</main></body></html>").document;
const prose = "<p>" + "The annual survey compared journey times from several destinations. ".repeat(12) + "</p>";
const header = "<tr><th>Station</th><th>Time</th><th>Cost</th></tr>";
const row = (name, i) => "<tr><td>" + name + " station number " + i +
  " on the northern line</td><td>08:00</td><td>" + (i + 5) + "</td></tr>";
const rows = Array.from({ length: 24 }, (_, i) => row("West", i));
const grid = records => "<table>" + header + records.join("") + "</table>";
const small = grid([row("East", 1), row("East", 2)]);
// Pin the extracted candidate independently of changes to Readability's
// scoring. The ordinary 40% fallback cannot detect these losses.
const keep = html => ({ readability: { serializer: () => html } });

test("a short retained table cannot mask a missing reference table", () => {
  const doc = documentOf(prose + small + grid(rows));
  const before = doc.toString();
  const options = keep(prose + small);
  const result = pageToMarkdown(doc, options);
  assert.equal(result.extraction.fallbackReason, "extracted_missing_data_table");
  assert.equal(result.markdown.match(/West station number/g)?.length, 24);
  assert.equal(result.markdown.match(/East station number/g)?.length, 2);
  assert.equal(doc.toString(), before);
  assert.equal(trialCapture(doc, { ...options, diagnostics: "trial" }).markdown, result.markdown);
  assert.equal(pageToMarkdown(doc, { ...options, minExtractShare: 0 }).extraction.method, "readability");
});

test("a retained header and both ends do not conceal missing middle records", () => {
  const doc = documentOf(prose + grid(rows));
  const result = pageToMarkdown(doc, keep(prose + grid([...rows.slice(0, 2), ...rows.slice(-2)])));
  assert.equal(result.extraction.fallbackReason, "extracted_missing_data_table");
  const records = result.markdown.split("\n").filter(line => line.startsWith("| West station"));
  assert.deepEqual(records, rows.map((_, i) => "| West station number " + i +
    " on the northern line | 08:00 | " + (i + 5) + " |"));
});

test("dropping surrounding text or a single row does not pull the entire page back in", () => {
  const notes = "<div>" + "An unrelated paragraph in the discussion below the article. ".repeat(36) + "</div>";
  const doc = documentOf(prose + grid(rows) + notes);
  for (const records of [rows, rows.slice(1)]) {
    const retained = grid(records).replaceAll("West station", "<b>West</b> station");
    const result = pageToMarkdown(doc, keep(prose + retained));
    assert.equal(result.extraction.method, "readability");
    assert.doesNotMatch(result.markdown, /unrelated paragraph/);
  }
});
