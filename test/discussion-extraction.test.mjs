import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "page-markdown";
import { pageToMarkdown as trialCapture } from "page-markdown/trial";

const prompt = "How do we preserve the conversation on this page? People have asked for a way to keep the author names, make the links readable and keep the replies in order.";
const opener = '<table><tr><td><h1>Project discussion</h1></td></tr><tr><td>' +
  ('<p>' + prompt + '</p>').repeat(4) + '</td></tr></table>';
const reply = "The author gives an example with several words, a complete sentence, and a concrete suggestion for the project. The main point is to preserve the exact order and all quoted material.";
function thread({ topic = opener, linked = true } = {}) {
  const rows = Array.from({ length: 12 }, (_, i) => {
    const next = linked ? (i + 1) % 12 : i;
    return `<tr id="r${i}"><td><a href="/person/${i}">Person ${i}</a>
      <a href="#r${next}">Jump to reply</a>
      <div class="comment"><p>Answer ${i}. ${reply}</p><blockquote>Quotation ${i}</blockquote></div>
      </td></tr>`;
  });
  return parseHTML(`<html><head><title>Project discussion</title></head><body>
     ${topic}<br><table class="comments"><tbody>${rows.join("")}</tbody></table></body></html>`).document;
}
const url = "https://example.org/topic";

test("keep the opening and peer-linked replies as prose with attribution and quotations in order", () => {
  const doc = thread();
  const before = doc.toString();
  const result = pageToMarkdown(doc, { url });
  assert.equal(result.extraction.method, "main_content");
  assert.equal(result.extraction.fallbackReason, "extracted_small_share_of_page");
  assert.ok(result.markdown.includes(prompt));
  assert.doesNotMatch(result.markdown, /Jump to reply|Comment section not included/);
  assert.deepEqual([...result.markdown.matchAll(/Answer (\d+)/g)].map(m => Number(m[1])), Array.from({ length: 12 }, (_, i) => i));
  assert.match(result.markdown, /\[Person 11\]\(https:\/\/example.org\/person\/11\)[\s\S]*Answer 11[\s\S]*> Quotation 11/);
  assert.equal(trialCapture(doc, { url, diagnostics: "trial" }).markdown, result.markdown);
  assert.equal(doc.toString(), before);
});

test("a standalone article keeps its own prose without its linked comment widget", () => {
  const doc = thread({ topic: "<article>" + opener + "</article>" });
  const result = pageToMarkdown(doc, { url });
  assert.ok(result.markdown.includes(prompt));
  assert.doesNotMatch(result.markdown, /Answer 11/);
  assert.ok(result.omissions.some(entry => entry.kind === "comments"));
});

test("self links do not identify a reply thread", () => {
  const result = pageToMarkdown(thread({ linked: false }), { url });
  assert.doesNotMatch(result.markdown, /Answer 11/);
  assert.ok(result.omissions.some(entry => entry.kind === "comments"));
});

test("full and explicitly share-disabled captures retain their original choices", () => {
  const doc = thread();
  assert.match(pageToMarkdown(doc, { url, extract: "full" }).markdown, /Jump to reply/);
  assert.doesNotMatch(pageToMarkdown(doc, { url, minExtractShare: 0 }).markdown, /Answer 11/);
});
