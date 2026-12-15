import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

const doc = html => parseHTML("<html><head><title>Protocol</title></head><body>" + html + "</body></html>").document;
const heading = '<h3 id="name-age"><a href="#section-2.1" class="section-number">2.1. </a>' +
  '<a href="#name-age" class="section-name"><em>Age</em> field</a></h3>';
const prose = "<p>" + "This protocol defines how caches handle messages from a server. ".repeat(12) + "</p>";

test("a numbered note remains in its section without promoting hidden or unrelated asides", () => {
  const aside = (id, text, attr = "") => '<aside id="' + id + '" ' + attr + '><p id="' + id +
    '.1"><strong>Note:</strong> ' + text + '<a href="#' + id + '.1">¶</a></p></aside>';
  const input = doc('<article>' + prose.repeat(3) + '<section id="section-2.1">' + heading +
    aside("section-2.1-2", "Retain the earlier instructions.") +
    aside("section-2.1-3", "Hidden text", "hidden") + aside("other", "Unrelated text") +
    prose + '</section></article>');
  const { markdown } = pageToMarkdown(input);
  assert.match(markdown, /Retain the earlier instructions/);
  assert.doesNotMatch(markdown, /Hidden text|Unrelated text/);
  assert.equal(markdown, trial(input, { diagnostics: "trial" }).markdown);
});

test("a numbered section retains a captioned field registry without keeping site headers", () => {
  const registry = '<table><caption>Registered fields</caption>' +
    '<thead><tr><th>Field</th><th>Status</th></tr></thead><tbody>' +
    '<tr><td>Age</td><td>Permanent</td></tr><tr><td>Expires</td><td>Legacy</td></tr></tbody></table>';
  const input = doc('<article>' + prose.repeat(3) + '<div id="site-header"><p>Top menu</p></div>' +
    '<div><section id="section-2.1">' + heading + '<p>Field registry follows.</p>' +
    '<div id="custom.header.registry">' + registry + '</div></section></div>' + prose + '</article>');
  const { markdown } = pageToMarkdown(input);
  assert.match(markdown, /\| Age \| Permanent \|/);
  assert.doesNotMatch(markdown, /Top menu/);
  assert.equal(markdown, trial(input, { diagnostics: "trial" }).markdown);
  assert.ok(input.getElementById("custom.header.registry"));
});

test("numbered heading links keep their section number and inline title", () => {
  const input = doc('<section id="section-2.1">' + heading + '</section>' +
    '<h2 id="other">Second<a href="#other">Direct link</a></h2>');
  const result = pageToMarkdown(input, { extract: "full" });
  assert.match(result.markdown, /### 2\.1\. _Age_ field/);
  assert.match(result.markdown, /## Second/);
  assert.doesNotMatch(result.markdown, /Direct link|#section-|#name-age/);
  assert.equal(input.querySelectorAll("a").length, 3);
});

test("a numbered section about headers survives with its grammar and trial parity", () => {
  const input = doc('<article><h1>Protocol</h1>' + prose.repeat(3) +
    '<div id="header.fields"><section id="section-2.1">' + heading +
    '<p>Field syntax follows here.</p><div id="section-2.1-2"><pre class="lang-abnf">Age = 1*DIGIT</pre>' +
    '<a class="pilcrow" href="#section-2.1-2">¶</a></div>' +
    '<div id="section-2.1-3" hidden><pre>hidden syntax</pre><a class="pilcrow" href="#section-2.1-3">¶</a></div>' +
    '<pre class="lang-abnf">Value = 1*DIGIT</pre>' + prose +
    '</section></div><div id="site-header"><p>Unrelated menu</p></div></article>');
  const result = pageToMarkdown(input);
  assert.equal(result.extraction.method, "readability");
  assert.match(result.markdown, /### 2\.1\. _Age_ field/);
  assert.match(result.markdown, /```abnf\nAge = 1\*DIGIT\n```/);
  assert.match(result.markdown, /```abnf\nValue = 1\*DIGIT\n```/);
  assert.doesNotMatch(result.markdown, /Unrelated menu|hidden syntax/);
  assert.equal(result.markdown, trial(input, { diagnostics: "trial" }).markdown);
  assert.ok(input.getElementById("header.fields"));
});
