// Read structure before the word scorer adds whitespace nodes.
const text = node => node.textContent.trim().replace(/\s+/g, ' ');
function cellText(node) {
  if (!node.querySelector('br')) return text(node);
  const copy = node.cloneNode(true);
  for (const br of copy.querySelectorAll('br')) br.replaceWith(' ');
  return text(copy);
}
const key = (...parts) => JSON.stringify(parts);
function target(link, url) {
  const raw = link.getAttribute('href');
  try { return new URL(raw, url).href; } catch { return raw; }
}
export function structure(roots, url) {
  const select = selector => roots.flatMap(root => [
    ...(root.matches(selector) ? [root] : []), ...root.querySelectorAll(selector),
  ]);
  const cells = [];
  let unsupportedTables = 0;
  for (const table of select('table')) {
    const rows = [...table.querySelectorAll('tr')].filter(r => r.closest('table') === table)
      .map(row => [...row.children].filter(el => el.matches('td,th')));
    // An explicit full-width title above the column headings is a caption.
    // Keep all other spans out of this simple cell comparison.
    const title = rows[0]?.[0];
    if (rows[0]?.length === 1 && title.matches('th[colspan]:not([rowspan])')
        && rows[1]?.length > 1 && Number(title.getAttribute('colspan')) === rows[1].length
        && rows[1].every(c => c.matches('th'))) rows.shift();
    const [headers, ...body] = rows;
    if (!headers?.length || !headers.every(c => c.matches('th')) ||
        rows.some(row => row.length !== headers.length) ||
        rows.some(row => row.some(c => c.matches('[rowspan],[colspan]'))) ||
        table.querySelector('table')) {
      unsupportedTables++;
      continue;
    }
    const labels = headers.map(cellText);
    for (const row of body) {
      const values = row.map(cellText);
      values.forEach((value, i) => cells.push(key(values[0], labels[i], value)));
    }
  }
  return {
    headings: select('h1,h2,h3,h4,h5,h6').map(h => key(h.localName, text(h))),
    links: select('a[href]').map(a => key(text(a), target(a, url))),
    code: select('pre').map(p => p.textContent.replace(/\r\n?/g, '\n').replace(/\n$/, '')),
    cells, unsupportedTables,
  };
}

// Longest common subsequence gives partial credit for ordered headings.
function ordered(a, b) {
  const lengths = new Uint32Array(b.length + 1);
  for (const x of a) {
    let previous = 0;
    for (let j = 1; j <= b.length; j++) {
      const old = lengths[j];
      lengths[j] = x === b[j - 1] ? previous + 1 : Math.max(old, lengths[j - 1]);
      previous = old;
    }
  }
  return lengths[b.length];
}
function overlap(a, b) {
  const counts = new Map();
  for (const x of a) counts.set(x, (counts.get(x) || 0) + 1);
  let matched = 0;
  for (const x of b) {
    if (!counts.get(x)) continue;
    matched++;
    counts.set(x, counts.get(x) - 1);
  }
  return matched;
}
export function compare(expected, actual) {
  const result = {};
  for (const name of ['headings', 'links', 'code', 'cells']) {
    const a = expected[name], b = actual[name];
    const matched = name === 'headings' ? ordered(a, b) : overlap(a, b);
    result[name] = { matched, missing: a.length - matched, extra: b.length - matched };
  }
  result.unsupportedTables = { source: expected.unsupportedTables, output: actual.unsupportedTables };
  return result;
}
