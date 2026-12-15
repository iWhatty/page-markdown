import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERSION } from "page-markdown";
import { parseHTML } from "linkedom";
import { pageToMarkdown as trialCapture } from "page-markdown/trial";
import { capturePage, captureSelection } from "./browser.mjs";
import { captureSaved } from "./saved.mjs";

const url = "https://example.org/reports/today";
const html = '<html><head><title>Agenda</title></head><body><aside>Elsewhere</aside>' +
  '<main><h1>Minutes</h1><p>See <a href="./notes">notes</a>.</p></main></body></html>';
const { document } = parseHTML(html);
Object.defineProperty(document, "URL", { value: url });
const original = document.toString();
const expected = "# Minutes\n\nSee [notes](https://example.org/reports/notes).";

const page = capturePage(document);
const manifest = JSON.parse(readFileSync("node_modules/page-markdown/package.json", "utf8"));
assert.equal(VERSION, manifest.version);
assert.equal(page.version, manifest.version);
assert.equal(page.metadata.url, url);
assert.equal(page.metadata.title, "Agenda");
assert.ok(page.markdown.includes(expected));
assert.ok(page.fullPageMarkdown.includes("Elsewhere"));
if (page.extraction.fallbackReason) assert.ok(page.warnings.length);
assert.equal(page.diagnostics, undefined);

const selection = captureSelection(document.querySelector("main"));
assert.equal(selection.markdown, expected);
assert.equal(selection.metadata.title, "Agenda");
assert.equal(selection.extraction.method, "full_page");
assert.equal(selection.extraction.fallbackReason, undefined);
assert.equal(document.toString(), original);

const saved = captureSaved(html, url);
assert.equal(saved.markdown, page.fullPageMarkdown);
const alternate = "<html><body><noscript><p>Alternate article</p></noscript></body></html>";
assert.equal(captureSaved(alternate, url).markdown, "");
const recovered = captureSaved(alternate, url, true);
assert.equal(recovered.markdown, "Alternate article");
assert.equal(recovered.extraction.staticFallbackUsed, true);
assert.equal(captureSaved(alternate, url).extraction.emptyOutput, true);
assert.ok(recovered.warnings.some(message => message.includes("noscript")));

const trial = trialCapture(document, { diagnostics: "trial" });
assert.equal(trial.version, manifest.version);
assert.equal(trial.diagnostics.schema, "page-markdown.trial.v1");
assert.equal(trial.markdown, page.markdown);
