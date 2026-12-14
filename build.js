// Genera posts.json a partir de content/posts/*.md (lo ejecuta Netlify en cada publicación).
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "content", "posts");
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const safeUrl = u => (/^(https?:\/\/|\/)/.test(u) ? u : "#");

function inline(t) {
  const keep = [];
  t = t.replace(/\\([\\`*_{}\[\]()#+\-.!>])/g, (_, c) => { keep.push(c); return "\u0000" + (keep.length - 1) + "\u0000"; });
  t = esc(t);
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, (_, a, u) => `<img src="${safeUrl(u)}" alt="${a}">`);
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, (_, a, u) => `<a href="${safeUrl(u)}">${a}</a>`);
  t = t.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/__(.+?)__/g, "<strong>$1</strong>");
  t = t.replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/(^|\W)_(.+?)_(?=\W|$)/g, "$1<em>$2</em>");
  t = t.replace(/`(.+?)`/g, "<code>$1</code>");
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => esc(keep[i]));
}

function markdown(md) {
  return md.replace(/\r/g, "").split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => {
    const lines = b.split("\n");
    let m;
    if ((m = b.match(/^(#{1,6})\s+(.*)$/)) && lines.length === 1) {
      const n = Math.min(Math.max(m[1].length, 2), 3);
      return `<h${n}>${inline(m[2])}</h${n}>`;
    }
    if (lines.every(l => l.startsWith(">"))) return `<blockquote>${inline(lines.map(l => l.replace(/^>\s?/, "")).join(" "))}</blockquote>`;
    if (lines.every(l => /^[-*+]\s+/.test(l))) return `<ul>${lines.map(l => `<li>${inline(l.replace(/^[-*+]\s+/, ""))}</li>`).join("")}</ul>`;
    if (lines.every(l => /^\d+[.)]\s+/.test(l))) return `<ol>${lines.map(l => `<li>${inline(l.replace(/^\d+[.)]\s+/, ""))}</li>`).join("")}</ol>`;
    return `<p>${lines.map(inline).join("<br>")}</p>`;
  }).join("\n");
}

function value(v) {
  v = v.trim();
  if (v.startsWith('"')) { try { return JSON.parse(v); } catch { return v.slice(1, -1); } }
  if (v.startsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
  return v;
}

const posts = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(f => f.endsWith(".md")).map(f => {
  const raw = fs.readFileSync(path.join(dir, f), "utf8").replace(/^\uFEFF/, "");
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const meta = {};
  let body = raw;
  if (m) {
    body = m[2];
    for (const line of m[1].split(/\r?\n/)) {
      const i = line.indexOf(":");
      if (i > 0) meta[line.slice(0, i).trim()] = value(line.slice(i + 1));
    }
  }
  const date = String(meta.date || "").slice(0, 10) || f.slice(0, 10);
  return {
    id: f.replace(/\.md$/, ""),
    title: meta.title || f.replace(/\.md$/, ""),
    date,
    words: body.split(/\s+/).filter(Boolean).length,
    html: markdown(body)
  };
}).sort((a, b) => b.date.localeCompare(a.date));

fs.writeFileSync(path.join(__dirname, "posts.json"), JSON.stringify(posts));
console.log(`posts.json: ${posts.length} entradas`);
