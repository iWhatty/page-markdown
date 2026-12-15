import { DOM_GET_ATTRIBUTE, DOM_HAS_ATTRIBUTE, DOM_QUERY_SELECTOR, DOM_QUERY_SELECTOR_ALL, DOM_TEXT_CONTENT } from "./dom.js";
// Stage 4: HTML to Markdown with Turndown plus GitHub-flavoured rules:
// strikethrough, task-list checkboxes and tables. Every data table becomes a
// GFM table, never raw HTML.
import TurndownService from "turndown";

export const TURNDOWN_OPTIONS = Object.freeze({
  headingStyle: "atx",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  emDelimiter: "_",
  strongDelimiter: "**",
  linkStyle: "inlined",
  hr: "---",
});

function linkDestination(node, attr = "href") {
  const href = node[DOM_GET_ATTRIBUTE](attr).replace(/([()])/g, "\\$1");
  const title = (node[DOM_GET_ATTRIBUTE]("title") || "").replace(/\s*\n+\s*/g, " ").replace(/"/g, '\\"');
  return `${href}${title ? ` "${title}"` : ""}`;
}

const squash = (text) => (text || "").replace(/\s+/g, " ").trim();

/** The paragraph after an image and its image-only wrappers. */
function paragraphAfter(img) {
  let node = img;
  while (!node.nextElementSibling && node.parentNode?.nodeType === 1 && !squash(node.parentNode[DOM_TEXT_CONTENT])) node = node.parentNode;
  const next = node.nextElementSibling;
  return next?.nodeName === "P" ? next : null;
}

// Preserve numeric scripts in plain Markdown too. Linked citations and
// complex content keep the normal inline conversion.
const numericScript = Object.freeze({
  filter(node) {
    return (node.nodeName === "SUP" || node.nodeName === "SUB")
      && !node.firstElementChild && /^[\d+−-]+$/.test(node[DOM_TEXT_CONTENT].trim());
  },
  replacement(content, node) {
    const digits = node.nodeName === "SUP" ? "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻" : "₀₁₂₃₄₅₆₇₈₉₊₋₋";
    return node[DOM_TEXT_CONTENT].trim().replace(/[\d+−-]/g, ch => digits["0123456789+−-".indexOf(ch)]);
  },
});

// CSS can stack an underlined numerator over an italic denominator.
// Require both the fraction marker and the exact pair, keeping child rules.
const stackedFraction = Object.freeze({
  filter(node) {
    if (node.nodeName !== "U" && node.nodeName !== "EM" && node.nodeName !== "P") return false;
    // Readability sometimes inserts a paragraph around the denominator.
    const parent = node.nodeName === "EM" && node.parentNode.nodeName === "P" ? node.parentNode.parentNode : node.parentNode;
    if (!(parent?.nodeName === "SPAN" || parent?.nodeName === "DIV")
      || !/(?:^|\s)(?:f|frac|fraction)(?:\s|$)/i.test(parent.className)
      || parent.childNodes.length !== 2 || parent.firstChild.nodeName !== "U") return false;
    const last = parent.lastChild;
    const denominator = last.nodeName === "P" && last.childNodes.length === 1 ? last.firstChild : last;
    return denominator.nodeName === "EM" && Boolean(parent.firstChild[DOM_TEXT_CONTENT].trim() && denominator[DOM_TEXT_CONTENT].trim());
  },
  replacement(content, node) {
    if (node.nodeName === "P") return content;
    return "(" + content.trim() + ")" + (node.nodeName === "U" ? " / " : "");
  },
});

// Use literal code for TeX supplied by math renderers. Executing arbitrary
// commands in a downstream math renderer isn't required for copying a formula.
function mathSource(node) {
  if (node.localName !== "math") return "";
  let source = "";
  if (node[DOM_GET_ATTRIBUTE]("display") === "block" && node.classList.contains("ltx_Math")) {
    source = node[DOM_GET_ATTRIBUTE]("alttext") || "";
  } else {
    const semantics = node.firstElementChild;
    if (semantics?.localName !== "semantics" || semantics.nextElementSibling) return "";
    const annotations = semantics[DOM_QUERY_SELECTOR_ALL]("annotation[encoding='application/x-tex']");
    if (annotations.length !== 1 || annotations[0].firstElementChild || annotations[0].parentNode !== semantics) return "";
    source = annotations[0][DOM_TEXT_CONTENT];
  }
  // LaTeXML splits long commands with a percent and newline.
  if (!source || source.length > 2048) return "";
  const tex = source.replace(/(?<!\\)%\r?\n/g, "").trim();
  return /\\[a-zA-Z]+/.test(tex) && !/[\x00-\x1f\x60<>|$\[\]]/.test(tex) ? tex : "";
}

// Only promote an isolated TeX expression. Leave mixed text, markup and
// possible Markdown/HTML delimiters on the ordinary escaped path.
const displayMath = Object.freeze({
  filter(node) {
    if ((node.nodeName !== "P" && node.nodeName !== "DIV") || node.firstElementChild) return false;
    const text = node[DOM_TEXT_CONTENT].trim();
    const body = text.slice(2, -2);
    // Readability can turn the display wrapper into an unclassed paragraph.
    if (text.startsWith("$$") && text.endsWith("$$") && (node.nodeName === "P" || node.classList.contains("arithmatex"))) {
      // Only simple arithmetic with known operators on this raw-text path.
      return /\\(?:cdot|times|div)\b/.test(body) &&
        /^[a-zA-Z0-9 +*/=(),.^_-]+$/.test(body.replace(/\\(?:cdot|times|div)\b/g, " "));
    }
    if (node.nodeName !== "P" || !(text.startsWith("\\(") && text.endsWith("\\)") || text.startsWith("\\[") && text.endsWith("\\]"))) return false;
    return Boolean(body.trim()) && !/[<>$\x60\[\]]|\\[()]/.test(body);
  },
  replacement(content, node) {
    return "\n\n$$\n" + node[DOM_TEXT_CONTENT].trim().slice(2, -2).trim() + "\n$$\n\n";
  },
});

const mathSourceRule = Object.freeze({
  filter: node => Boolean(mathSource(node)),
  replacement: (content, node) => "`" + mathSource(node) + "`",
});

function gfmInlineRules(turndown) {
  turndown.addRule("pmNumericScript", numericScript);
  turndown.addRule("pmStackedFraction", stackedFraction);
  turndown.addRule("pmDisplayMath", displayMath);
  turndown.addRule("pmMathSource", mathSourceRule);
  // Link text is one line: a link around blocks would otherwise split across lines.
  turndown.addRule("pmInlineLink", {
    filter: (node) => (node.nodeName === "A" && Boolean(node[DOM_GET_ATTRIBUTE]("href")))
      || (node.nodeName === "IMG" && Boolean(node[DOM_GET_ATTRIBUTE]("src"))
        && Boolean(squash(node[DOM_GET_ATTRIBUTE]("alt"))) && squash(node[DOM_GET_ATTRIBUTE]("alt")) === squash(paragraphAfter(node)?.[DOM_TEXT_CONTENT])),
    replacement(content, node) {
      // AP News repeats the image alt as the next paragraph.
      if (node.nodeName === "IMG") return `![](${linkDestination(node, "src")})`;
      if (node[DOM_QUERY_SELECTOR]("h1, h2, h3, h4, h5, h6")) return `\n\n${content}\n\n`;
      return `[${content.trim().replace(/\s*\n+\s*/g, " ")}](${linkDestination(node)})`;
    },
  });
  turndown.addRule("pmHeading", {
    filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
    replacement(content, node) {
      content = content.trim();
      if (!content) return "";
      const link = closest(node, "A");
      if (link?.[DOM_GET_ATTRIBUTE]("href")) content = `[${content.replace(/\s*\n+\s*/g, " ")}](${linkDestination(link)})`;
      return `\n\n${"#".repeat(Number(node.nodeName[1]))} ${content}\n\n`;
    },
  });
  turndown.addRule("pmStrikethrough", {
    filter: ["del", "s", "strike"],
    replacement: (content) => `~~${content}~~`,
  });
  // A checkbox at the start of a list item (directly, or in a label or span).
  turndown.addRule("pmTaskListItem", {
    filter(node) {
      const isCheckbox = (node.nodeName === "INPUT" && String(node[DOM_GET_ATTRIBUTE]("type")).toLowerCase() === "checkbox")
        || node[DOM_GET_ATTRIBUTE]?.("role") === "checkbox";
      if (!isCheckbox) return false;
      const parent = node.parentNode;
      return parent?.nodeName === "LI"
        || (["LABEL", "SPAN"].includes(parent?.nodeName) && parent.parentNode?.nodeName === "LI");
    },
    replacement(content, node) {
      const checked = node.nodeName === "INPUT"
        ? Boolean(node.checked) || node[DOM_HAS_ATTRIBUTE]?.("checked")
        : node[DOM_GET_ATTRIBUTE]("aria-checked") === "true";
      // An ARIA checkbox can wrap the label itself, including links and code.
      return (checked ? "[x] " : "[ ] ") + content;
    },
  });
}

function closest(node, name) {
  for (let parent = node.parentNode; parent; parent = parent.parentNode) {
    if (parent.nodeName === name) return parent;
  }
  return null;
}

function tableRows(table) {
  const rows = [];
  const walk = (node) => {
    for (const child of Array.from(node.childNodes || [])) {
      if (child.nodeName === "TR") rows.push(child);
      else if (["THEAD", "TBODY", "TFOOT"].includes(child.nodeName)) walk(child);
    }
  };
  walk(table);
  return rows;
}

function rowCells(row) {
  return Array.from(row.childNodes || []).filter((node) => node.nodeName === "TD" || node.nodeName === "TH");
}

function spanOf(cell) {
  const span = Number.parseInt(cell[DOM_GET_ATTRIBUTE]?.("colspan") || "1", 10);
  return Number.isFinite(span) && span > 1 ? Math.min(span, 50) : 1;
}

// Each cell's column, and the row-spanned cells that fill the slots before it
// (or at the row's end). A span stops at its row group.
function tableGrid(rows) {
  const columns = new Map();
  const before = new Map();
  const after = new Map();
  let carry = [];
  let group;
  for (const row of rows) {
    if (row.parentNode !== group) carry = [];
    group = row.parentNode;
    let column = 0;
    let slots;
    const take = (gaps) => {
      while (carry[column]?.left > 0 || (gaps && column < carry.length)) {
        const entry = carry[column];
        if (entry?.left > 0) {
          slots.push(entry.cell);
          entry.left -= 1;
        } else slots.push(null);
        column += 1;
      }
    };
    for (const cell of rowCells(row)) {
      slots = [];
      take();
      before.set(cell, slots);
      columns.set(cell, column);
      const rowspan = Number.parseInt(cell[DOM_GET_ATTRIBUTE]?.("rowspan"), 10);
      const left = rowspan === 0 ? Infinity : rowspan - 1;
      const span = spanOf(cell);
      for (let i = 0; i < span; i += 1) {
        if (left > 0) carry[column + i] = { cell, left };
      }
      column += span;
    }
    slots = [];
    take(true);
    after.set(row, slots);
  }
  return { columns, before, after };
}

const tables = new WeakMap();

// Worked out once per table: cell and row rules run for every cell.
function tableInfo(table) {
  let info = tables.get(table);
  if (info) return info;
  const rows = tableRows(table);
  // Layout tables (nesting, a single cell, a single column) read better as
  // blocks than as a grid.
  const layout = Boolean(table[DOM_QUERY_SELECTOR]?.("table")) || !rows.length
    || Math.max(...rows.map((row) => rowCells(row).reduce((sum, cell) => sum + spanOf(cell), 0))) <= 1;
  // A GFM cell is one line, so a data table holding code blocks is rendered as
  // blocks too, each cell under its column's header: the code stays fenced.
  const block = layout || Boolean(table[DOM_QUERY_SELECTOR]?.("pre"));
  // An all-column title above a row of column labels belongs outside the
  // GFM grid. Otherwise the title becomes column one and the labels are data.
  const first = rows[0] && rowCells(rows[0]);
  const title = first?.length === 1 && first[0].nodeName === "TH"
    && !first[0][DOM_HAS_ATTRIBUTE]("rowspan") && columnHeaders(rows[1])
    && spanOf(first[0]) === rowCells(rows[1]).reduce((sum, cell) => sum + spanOf(cell), 0)
    ? rows[0] : null;
  info = { layout, block, title, header: columnHeaders(rows[title ? 1 : 0]), text: new Map(), ...tableGrid(rows) };
  tables.set(table, info);
  return info;
}

function isBlockCell(node) {
  const table = closest(node, "TABLE");
  return !table || tableInfo(table).block;
}

// A row-spanned cell repeats in each row, so a row reads whole by itself.
function slotsMarkdown(slots, info) {
  return slots.map((cell) => ` ${info.text.get(cell) || ""} |`).join("");
}

function labelText(cell) {
  return String(cell[DOM_TEXT_CONTENT] || "").replace(/\s+/g, " ").trim();
}

// A first row of two or more <th>: column headers. (A single spanning <th>
// is a title, not a header.)
function columnHeaders(first) {
  const cells = first ? rowCells(first) : [];
  return cells.length > 1 && cells.every((cell) => cell.nodeName === "TH") ? first : null;
}

function rowHeader(row) {
  const [first, ...rest] = rowCells(row);
  return first?.nodeName === "TH" && rest.length ? first : null;
}

// The label for a cell of a block-rendered data table: its column's header
// (colspans counted), else its row's header. null when the cell is itself a
// label; "" for layout tables and unlabelled cells.
function cellLabel(cell) {
  const table = closest(cell, "TABLE");
  const info = table && tableInfo(table);
  if (!info || info.layout) return "";
  const row = cell.parentNode;
  const { header } = info;
  if (header) {
    if (row === header) return null;
    const column = info.columns.get(cell);
    let start = 0;
    for (const th of rowCells(header)) {
      if (column < start + spanOf(th)) return labelText(th);
      start += spanOf(th);
    }
    return "";
  }
  const th = rowHeader(row);
  if (!th) return "";
  return cell === th ? null : labelText(th);
}

// A GFM cell is one line: collapse breaks and block structure to spaces,
// and escape pipes.
function cellText(content) {
  const text = String(content)
    .replace(/\n+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  // A minus directly before a number cannot open a list. Keep the sign
  // usable by table readers. A source backslash arrives doubled.
  if (/^\\-\d+(?:\.\d+)?(?: ?[%°\p{L}]+)?$/u.test(text)) return text.slice(1);
  // Every pipe: Turndown escapes a literal backslash as "\\", so "\|" in the
  // content is not an escaped pipe.
  return text.replace(/\|/g, "\\|");
}

// An icon's straight strokes, as lists of points; null if any stroke curves.
function iconStrokes(svg) {
  const strokes = [];
  for (const shape of Array.from(svg[DOM_QUERY_SELECTOR_ALL]?.("path, polyline, line") || [])) {
    const at = (name) => shape[DOM_GET_ATTRIBUTE](name);
    const d = at("d") ?? `M${at("points") ?? `${at("x1")} ${at("y1")} ${at("x2")} ${at("y2")}`}`;
    const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+/g) || [];
    let x = 0;
    let y = 0;
    let command = "";
    let points = [];
    for (let i = 0; i < tokens.length;) {
      if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++];
      const relative = command > "Z";
      const type = command.toUpperCase();
      if (!"MLHV".includes(type)) return null;
      if (type !== "V") x = Number(tokens[i++]) + (relative ? x : 0);
      if (type !== "H") y = Number(tokens[i++]) + (relative ? y : 0);
      if (type === "M") {
        points = [];
        strokes.push(points);
        command = relative ? "l" : "L";
      }
      points.push([x, y]);
    }
  }
  return strokes;
}

// What an icon's shape says, for the tick, dash and cross of comparison tables.
function iconShape(strokes) {
  const [first, second] = strokes || [];
  if (strokes?.length === 1 && first.length === 2 && first[0][1] === first[1][1]) return "\u2013";
  if (strokes?.length === 1 && first.length === 3) {
    const [a, b, c] = first;
    const arm = (p) => Math.hypot(p[0] - b[0], p[1] - b[1]);
    const ratio = Math.max(arm(a), arm(c)) / Math.min(arm(a), arm(c));
    if (b[1] > a[1] && b[1] > c[1] && (a[0] - b[0]) * (c[0] - b[0]) < 0 && ratio > 1.3) return "\u2713";
  }
  const slope = ([p, q]) => (q[0] - p[0]) * (q[1] - p[1]);
  if (strokes?.length === 2 && first.length === 2 && second.length === 2 && slope(first) * slope(second) < 0) return "\u2717";
  return "";
}

// A cell holding only an icon would be empty, and the table couldn't say which
// plan has what: its accessible name, else its shape, else that an icon is there.
function cellIcon(cell) {
  const svg = cell[DOM_QUERY_SELECTOR]?.("svg");
  if (!svg) return "";
  return svg[DOM_GET_ATTRIBUTE]("aria-label")?.trim() || svg[DOM_QUERY_SELECTOR]("title")?.[DOM_TEXT_CONTENT]?.trim()
    || iconShape(iconStrokes(svg)) || "[icon]";
}

function tableRules(turndown) {
  turndown.addRule("pmTableCell", {
    filter: ["th", "td"],
    replacement(rawContent, node) {
      const content = rawContent.trim() ? rawContent : cellIcon(node);
      if (isBlockCell(node)) {
        // Header cells become the labels on the other cells.
        const label = cellLabel(node);
        if (label === null) return "";
        return label ? `\n\n**${turndown.escape(label)}**\n\n${content}\n\n` : `\n\n${content}\n\n`;
      }
      const info = tableInfo(closest(node, "TABLE"));
      const text = cellText(content);
      info.text.set(node, text);
      // A spanned value holds for each column it covers, unless it's the whole row (a caption).
      const span = spanOf(node);
      // Rowspans can occupy columns on either side of the only new cell.
      const whole = node.parentNode?.children?.length === 1
        && info.columns.get(node) === 0 && !info.after.get(node.parentNode)?.some(Boolean);
      return `${slotsMarkdown(info.before.get(node), info)} ${text} |${(whole ? "    |" : ` ${text} |`).repeat(span - 1)}`;
    },
  });
  turndown.addRule("pmTableRow", {
    filter: "tr",
    replacement(content, node) {
      if (isBlockCell(node)) return `\n${content}\n`;
      const info = tableInfo(closest(node, "TABLE"));
      if (node === info.title) {
        info.titleText = info.text.get(rowCells(node)[0]);
        return "";
      }
      return `\n|${content}${slotsMarkdown(info.after.get(node), info)}`;
    },
  });
  turndown.addRule("pmTableSection", {
    filter: ["thead", "tbody", "tfoot"],
    replacement(content) {
      return content;
    },
  });
  turndown.addRule("pmTable", {
    filter: "table",
    replacement(content, node) {
      const { block, caption, titleText } = tableInfo(node);
      if (block) return `\n\n${content}\n\n`;
      const lines = content.split("\n").filter((line) => line.startsWith("|"));
      if (!lines.length) return "\n\n";
      const width = Math.max(...lines.map((line) => line.split(/(?<!\\)\|/).length - 2));
      const padded = lines.map((line) => {
        const cells = line.split(/(?<!\\)\|/).length - 2;
        return cells < width ? `${line}${" |".repeat(width - cells)}` : line;
      });
      // GFM needs a header row; the first row serves when the table has none.
      const separator = `|${" --- |".repeat(width)}`;
      const body = [padded[0], separator, ...padded.slice(1)].join("\n");
      return `\n\n${caption ? `${caption}\n\n` : ""}${titleText ? `${titleText}\n\n` : ""}${body}\n\n`;
    },
  });
  turndown.addRule("pmTableCaption", {
    filter: "caption",
    replacement(content, node) {
      if (isBlockCell(node)) return `\n${content}\n`;
      // Save the converted caption separately so it cannot become a grid row.
      tableInfo(closest(node, "TABLE")).caption = content.trim();
      return "";
    },
  });
}

let shared = null;

/**
 * A fresh converter. Rules and plugins added here stay local to this instance.
 * @returns {import("./types.js").TurndownInstance}
 */
export function createTurndown() {
  const turndown = new TurndownService({ ...TURNDOWN_OPTIONS });
  gfmInlineRules(turndown);
  tableRules(turndown);
  // Elements that never carry readable text. (Buttons stay: accordions put
  // headings in them.)
  turndown.remove(["script", "style", "noscript", "template", "iframe", "svg", "canvas"]);
  return turndown;
}

/**
 * @param {string} html
 * @returns {string}
 */
export function htmlToMarkdown(html) {
  // Keep the cached default private so custom rules cannot affect other captures.
  shared ??= createTurndown();
  return shared.turndown(String(html || ""));
}
