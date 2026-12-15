import test from "node:test";
import assert from "node:assert/strict";
import { htmlToMarkdown } from "../src/index.js";

test("negative measurements remain directly readable in Markdown tables", () => {
  const rows = ["-5", "-0.002 kg", "-7.50", "-1.3%", "-5 °C", "+8.4", "−5",
    "\\-7", "<code>-8</code>", "- pending", "-5|4"];
  const html = "<table><tr><th>Trial</th><th>Reading</th></tr>" +
    rows.map((value, i) => "<tr><td>" + i + "</td><td>" + value + "</td></tr>").join("") + "</table>";
  assert.deepEqual(htmlToMarkdown(html).split("\n").slice(2), [
    "| 0 | -5 |", "| 1 | -0.002 kg |", "| 2 | -7.50 |", "| 3 | -1.3% |",
    "| 4 | -5 °C |", "| 5 | +8.4 |", "| 6 | −5 |", "| 7 | \\\\-7 |",
    "| 8 | `-8` |", "| 9 | \\- pending |", "| 10 | \\-5\\|4 |",
  ]);
  assert.equal(htmlToMarkdown("<p>- title</p>"), "\\- title");
});
