import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseHTML } from "linkedom";
import { pageToMarkdown, VERSION } from "../src/index.js";
import { pageToMarkdown as trialCapture } from "../src/trial.js";

test("the exported version and both capture results match the release manifest", () => {
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const { document } = parseHTML("<html><body><p>Example</p></body></html>");
  assert.equal(VERSION, version);
  assert.equal(pageToMarkdown(document).version, version);
  assert.equal(trialCapture(document, { diagnostics: "trial" }).version, version);
});
