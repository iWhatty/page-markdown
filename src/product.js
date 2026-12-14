import { htmlText } from "./refine.js";
import { isHiddenElement } from "./extract.js";

// Readability can choose a long description or FAQ and discard the actual
// offer. Only use visible text from the standardized copy, never metadata,
// form values, inferred prices or the product cards surrounding it.
const PRODUCT = '[itemtype$="/Product"], .product-info, .product-info-main';
const CHOICES = ".product-options, .product-variants, .product-selection, .product-selection-area";
const EXCLUDE = 'nav, footer, aside, [role="navigation"], [hidden], [aria-hidden="true"], template, noscript, script, style, del, s, .old-price, .related, .recommendations, .product-card, .product-item, .product-pod, .product_pod';
const squash = text => text.replace(/\s+/g, " ").trim();

function visible(el) {
  if (el.closest(EXCLUDE)) return false;
  for (let p = el; p; p = p.parentElement) {
    if (isHiddenElement(p)) return false;
  }
  return true;
}

function shortText(el) {
  if (!visible(el) || el.querySelector(EXCLUDE + ", input, select, button")) return "";
  for (const child of el.querySelectorAll("[style]")) if (isHiddenElement(child)) return "";
  const text = squash(el.textContent);
  return text.length <= 180 ? text : "";
}

function addLine(container, label, value) {
  const row = container.ownerDocument.createElement("p");
  row.textContent = label + ": " + value;
  container.appendChild(row);
}

function recoverOffer(container, root, article) {
  // Repeated mobile and desktop copies are common. If different SKUs or
  // prices are presented together we cannot safely associate a single offer.
  /** @type {Array<[string, string, RegExp]>} */
  const fields = [
    ["SKU", '[itemprop="sku"], .sku', /^SKU(?:\s*:\s*|\s+)/i],
    ["Product ID", '[itemprop="productID"], .product_id, .product-id', /^Product ID(?:\s*:\s*|\s+)/i],
    ["Price", '[itemprop="price"], .product-price, .price', /^Price(?:\s*:\s*|\s+)/i],
    ["Availability", '[itemprop="availability"], .stock, .availability', /^Availability(?:\s*:\s*|\s+)/i],
  ];
  const values = new Map();
  for (const [label, selector, prefix] of fields) {
    for (const node of root.querySelectorAll(selector)) {
      if (node.closest(PRODUCT) !== root || node.closest("table, li")) continue;
      if (node.closest("article") !== root.closest("article")) continue;
      const value = shortText(node).replace(prefix, "");
      if (!value) continue;
      if (values.has(label) && values.get(label) !== value) return;
      values.set(label, value);
    }
  }
  if (!/\d/.test(values.get("Price") || "") || values.size < 2) return;
  for (const [label, value] of values) {
    const needle = label === "Product ID" ? label + ": " + value : value;
    if (!article.includes(" " + needle + " ")) addLine(container, label, value);
  }
  // Preserve the quantity next to each tier. Do not copy a price column
  // by itself or treat a discounted amount as the ordinary unit price.
  for (const table of root.querySelectorAll("table")) {
    if (table.closest(PRODUCT) !== root || table.closest("li") || !visible(table)) continue;
    if (table.closest("article") !== root.closest("article")) continue;
    const lines = table.querySelectorAll("tr");
    if (lines.length < 3 || lines.length > 24 || table.querySelector("table")) continue;
    const rows = [...lines].map(row => Array.from(row.children, shortText));
    if (rows.some(row => row.length !== 2 || !row.every(Boolean))) continue;
    if (!/^(qty|quantity)$/i.test(rows[0][0]) || !/^(discount|price|unit price)$/i.test(rows[0][1])) continue;
    if (!rows.slice(1).some(row => row[1] === values.get("Price"))) continue;
    if (!rows.slice(1).every(row => /\d/.test(row[0]) && /\d/.test(row[1]))) continue;
    if (!rows.slice(1).every(row => article.includes(row.join(" ")))) {
      const grid = container.ownerDocument.createElement("table");
      for (const [i, cells] of rows.entries()) {
        const tr = grid.appendChild(container.ownerDocument.createElement("tr"));
        for (const value of cells) tr.appendChild(container.ownerDocument.createElement(i ? "td" : "th")).textContent = value;
      }
      container.appendChild(grid);
    }
    break;
  }
}

function recoverChoices(container, root, heading, article, url) {
  // Require the same model prefix in each descriptive option and the page
  // title. Keep the original choice link so each configuration stays distinct.
  const options = [];
  let model;
  for (const link of root.querySelectorAll("a[href]")) {
    const label = shortText(link);
    if (!label) continue;
    const prefix = label.split(",", 1)[0];
    if (!prefix || prefix === label || !heading.includes(prefix) || (model && prefix !== model)) return;
    model = prefix;
    let href;
    try {
      const target = new URL(link.getAttribute("href"), url);
      if (!/^https?:$/.test(target.protocol) || target.origin !== new URL(url).origin) return;
      href = target.href;
    } catch { return; }
    options.push({ label, href });
    if (options.length > 24) return;
  }
  if (options.length < 2) return;
  const list = container.ownerDocument.createElement("ul");
  for (const { label, href } of options) {
    if (article.includes(label)) continue;
    const item = list.appendChild(container.ownerDocument.createElement("li"));
    const link = item.appendChild(container.ownerDocument.createElement("a"));
    link.textContent = label;
    link.setAttribute("href", href);
  }
  if (list.children.length) container.appendChild(list);
}

/** @param {Document} doc @param {string} html @param {string} url */
export function recoverProduct(doc, html, url) {
  if (!doc.querySelector(PRODUCT + ", " + CHOICES)) return html;
  const headings = new Set();
  const roots = new Set();
  for (const h1 of doc.querySelectorAll("h1")) {
    const title = shortText(h1);
    if (!title) continue;
    headings.add(title);
    const root = h1.closest(PRODUCT);
    if (root) roots.add(root);
  }
  if (headings.size !== 1) return html;
  const article = " " + squash(htmlText(html)) + " ";
  const container = doc.createElement("div");
  if (roots.size === 1) recoverOffer(container, [...roots][0], article);
  const choices = doc.querySelector(CHOICES);
  if (choices && visible(choices)) recoverChoices(container, choices, [...headings][0], article, url);
  return container.innerHTML + html;
}
