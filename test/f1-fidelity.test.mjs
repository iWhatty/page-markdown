import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "page-markdown";

const prose = "<p>Before you continue, make sure the information you supplied on your application is accurate. You can review it again before sending the form.</p>";
function capture(content, options = {}) {
  const doc = parseHTML('<html><head><title>Field guide</title></head><body><main><div class="content">' + content + '</div></main></body></html>').document;
  return pageToMarkdown(doc, { url: "https://example.org/guide", ...options }).markdown;
}

const contents = '<a href="#current">Skip contents</a>' +
  '<nav><h2>Other chapters</h2><ol><li><a href="/one">First chapter</a></li><li>Current</li><li><a href="/three">Third chapter</a></li></ol></nav>';
const instructions = '<div id="current"><h1>Current</h1>' + prose.repeat(5) +
  '<ol><li>Check your documents</li><li><a href="/file">Send the form</a></li></ol></div>';

test("readable skips a bypassed guide menu but keeps the actual ordered steps", () => {
  const guide = contents + instructions;
  const readable = capture(guide);
  assert.doesNotMatch(readable, /Skip contents|Other chapters|First chapter|Third chapter/);
  assert.match(readable, /Current[\s\S]*1\. +Check your documents\s+2\. +\[Send the form\]\(https:\/\/example.org\/file\)/);
  assert.match(capture(guide, { extract: "full" }), /Skip contents[\s\S]*First chapter/);
});

test("navigation to a section is not a skip link", () => {
  const guide = contents.replace("Skip contents", "Read the current chapter") + instructions;
  assert.match(capture(guide), /Read the current chapter/);
});

test("linked exceptions in a single-paragraph note stay with their instructions", () => {
  const note = '<div role="note">\n<p>Check the <a href="/exceptions">alternative application requirements for existing customers</a>.</p>\n</div>';
  const readable = capture(prose.repeat(3) + note + '<div hidden role="note"><p>Retired notice</p></div>' + prose.repeat(3));
  assert.match(readable, /alternative application requirements for existing customers\]\(https:\/\/example.org\/exceptions\)/);
  assert.doesNotMatch(readable, /Retired notice/);
});

function product(label) {
  const cards = ["12", "23", "34"].map(value => '<li><article><a href="/' + value + '"><img src="/item.jpg" alt="Example"></a>' +
    '<h3><a href="/' + value + '">Option ' + value + '</a></h3><p>$' + value + '</p></article></li>').join("");
  return '<article><h1>Field guide</h1><p>$42</p>' +
    '<div role="alert"><strong>Warning!</strong> The displayed amount does not include delivery.</div>' +
    prose.repeat(5) + '<h2>' + label + '</h2><ul>' + cards + '</ul></article>';
}

test("readable retains the displayed price and its warning but drops the browsing history cards", () => {
  const page = product("Products you recently viewed");
  const readable = capture(page);
  assert.match(readable, /\$42[\s\S]*does not include delivery/);
  assert.doesNotMatch(readable, /recently viewed|\$12|\$23|\$34/);
  assert.match(capture(page, { extract: "full" }), /recently viewed[\s\S]*\$34/);
});

test("a dismissible alert inside an article stays out of the readable text", () => {
  const toast = '<div role="alert"><strong>Success!</strong> Cart updated.<button>Close</button></div>';
  const readable = capture('<article>' + prose.repeat(3) + toast + prose.repeat(3) + '</article>');
  assert.match(readable, /Before you continue/);
  assert.doesNotMatch(readable, /Cart updated/);
});

test("the same price cards remain when they describe available options", () => {
  assert.match(capture(product("Available options")), /\$42[\s\S]*\$12[\s\S]*\$23[\s\S]*\$34/);
});
