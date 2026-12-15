import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

const prose = "<p>" + "The grid illustrates how row labels stay associated with their readings. ".repeat(9) + "</p>";
const sample = '<table><caption>Station records</caption><tr><th>Station</th><th>Value</th></tr>' +
  '<tr><th rowspan="2">West</th><td>20</td></tr><tr><td>35</td></tr></table>';
function fixture(asides) {
  return parseHTML("<html><head><title>Table tutorial</title></head><body><main><h1>Table tutorial</h1>" +
    prose + asides + prose + "</main></body></html>").document;
}

test("tutorial tables and their separate source examples survive article extraction", () => {
  const doc = fixture('<aside class="box-example"><header>Example</header><div>' + sample + '</div></aside>' +
    '<aside class="example"><h3>Source</h3><pre><code>&lt;th rowspan="2"&gt;West&lt;/th&gt;</code></pre></aside>');
  const before = doc.toString();
  const { markdown } = pageToMarkdown(doc);
  assert.match(markdown, /Station records/);
  assert.match(markdown, /\| West \| 20 \|\n\| West \| 35 \|/);
  assert.match(markdown, /```\n<th rowspan="2">West<\/th>\n```/);
  assert.equal(markdown, trial(doc, { diagnostics: "trial" }).markdown);
  assert.equal(doc.toString(), before);
});

test("hidden, promotional and interactive asides are not promoted as examples", () => {
  for (const [attributes, extra] of [
    ['class="example" hidden', ""], ['class="example" aria-hidden="true"', ""],
    ['class="example promo"', ""], ['class="example" id="related"', ""],
    ['class="example"', "<button>Buy</button>"], ['class="example"', '<a href="/store">Buy</a>'],
    ['class="other"', ""],
  ]) {
    const doc = fixture("<aside " + attributes + "><header>Record</header>" + sample + extra + "</aside>");
    assert.doesNotMatch(pageToMarkdown(doc).markdown, /Station records|West/);
  }
});
