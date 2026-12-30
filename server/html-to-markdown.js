import { parseHTML } from "linkedom";

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "TEMPLATE",
  "IFRAME",
  "NAV",
  "FORM",
  "BUTTON",
  "SELECT",
  "OPTION",
  "TEXTAREA",
  "SVG",
  "PATH",
  "INPUT",
]);

const GUTTER_CLASS_RE = /\b(hljs-ln-numbers|line-numbers-rows|gutter|linenumber|lineno)\b/i;

function isElement(node) {
  return node && node.nodeType === 1;
}

function isText(node) {
  return node && node.nodeType === 3;
}

function tagName(node) {
  return (node?.tagName || "").toUpperCase();
}

function resolveUrl(raw, baseUrl = "") {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (/^data:image\//i.test(value)) return value;
  if (/^(javascript|vbscript):/i.test(value)) return "";
  if (/^\/\//.test(value)) {
    try {
      const proto = baseUrl ? new URL(baseUrl).protocol : "https:";
      return `${proto}${value}`;
    } catch {
      return `https:${value}`;
    }
  }
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/api/media/")) return value;
  if (baseUrl) {
    try {
      return new URL(value, baseUrl).toString();
    } catch {
      return "";
    }
  }
  return "";
}

function pickFromSrcset(srcset) {
  if (!srcset) return "";
  const candidates = String(srcset)
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const parts = entry.split(/\s+/);
      const url = parts[0] || "";
      const desc = parts[1] || "";
      let score = 0;
      if (desc.endsWith("w")) score = parseFloat(desc) || 0;
      else if (desc.endsWith("x")) score = (parseFloat(desc) || 1) * 1000;
      return { url, score };
    })
    .filter((item) => item.url);
  if (!candidates.length) return "";
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].url;
}

function isSpacerImage(el, url) {
  if (!url) return true;
  if (/^data:image\/svg\+xml/i.test(url)) return true;
  if (/^data:image\/gif;base64,R0lGODlhAQAB/i.test(url)) return true;
  const w = Number(el.getAttribute?.("width") || 0);
  const h = Number(el.getAttribute?.("height") || 0);
  if ((w === 1 && h === 1) || (w > 0 && w <= 2 && h > 0 && h <= 2)) return true;
  return false;
}

export function pickImageUrl(el, baseUrl = "") {
  const attrs = [
    el.getAttribute?.("data-original"),
    el.getAttribute?.("data-actualsrc"),
    el.getAttribute?.("data-src"),
    el.getAttribute?.("data-lazy-src"),
    el.getAttribute?.("data-echo"),
    el.getAttribute?.("src"),
    pickFromSrcset(el.getAttribute?.("srcset") || el.getAttribute?.("data-srcset")),
  ];
  for (const candidate of attrs) {
    const raw = String(candidate || "").trim();
    if (!raw) continue;
    if (/^data:image\/svg\+xml/i.test(raw) || /^data:image\/gif;base64,R0lGODlhAQAB/i.test(raw)) {
      continue;
    }
    const resolved = resolveUrl(raw, baseUrl);
    if (resolved && !isSpacerImage(el, resolved)) return resolved;
  }
  return "";
}

function escapeAlt(text) {
  return String(text || "")
    .replace(/\s+/g, " ")
    .replace(/[\[\]]/g, "")
    .trim();
}

function extractCodeLanguage(preEl) {
  const candidates = [preEl.getAttribute?.("class") || ""];
  const codeEl = preEl.querySelector?.("code");
  if (codeEl) candidates.push(codeEl.getAttribute?.("class") || "");
  for (const cls of candidates) {
    const match = cls.match(/(?:^|\s)(?:language|lang)-([a-zA-Z0-9_+#.-]+)/i);
    if (match) return match[1].toLowerCase();
  }
  return "";
}

function extractCodeText(node) {
  if (isText(node)) return node.nodeValue || "";
  if (!isElement(node)) return "";
  const tag = tagName(node);
  const cls = node.getAttribute?.("class") || "";
  if (GUTTER_CLASS_RE.test(cls)) return "";
  if (tag === "BR") return "\n";
  if (tag === "BUTTON" || tag === "SVG" || tag === "STYLE" || tag === "SCRIPT") return "";
  let out = "";
  for (const child of node.childNodes || []) {
    out += extractCodeText(child);
  }
  if (tag === "DIV" || tag === "P" || tag === "TR") {
    if (out && !out.endsWith("\n")) out += "\n";
  }
  return out;
}

function renderPre(preEl) {
  const lang = extractCodeLanguage(preEl);
  const codeEl = preEl.querySelector?.("code") || preEl;
  const text = extractCodeText(codeEl).replace(/\r\n/g, "\n").replace(/\n+$/, "");
  if (!text.trim()) return "";
  const backticks = text.match(/`+/g) || [];
  const maxRun = backticks.reduce((max, run) => Math.max(max, run.length), 2);
  const fence = "`".repeat(maxRun + 1);
  return `\n\n${fence}${lang}\n${text}\n${fence}\n\n`;
}

function cleanInlineWhitespace(text) {
  return String(text || "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ");
}

function formatTableCell(text) {
  return String(text || "")
    .replace(/\r?\n+/g, " ")
    .replace(/\|/g, "\\|")
    .replace(/\s+/g, " ")
    .trim();
}

function renderTable(tableEl, ctx) {
  const rows = [];
  const rowEls = Array.from(tableEl.querySelectorAll?.("tr") || []);
  for (const tr of rowEls) {
    if (tr.closest?.("table") !== tableEl) continue;
    const cells = Array.from(tr.children || []).filter((child) => {
      const t = tagName(child);
      return t === "TH" || t === "TD";
    });
    if (!cells.length) continue;
    rows.push(cells.map((cell) => formatTableCell(renderChildren(cell, { ...ctx, inTable: true }))));
  }
  if (!rows.length) return "";
  const colCount = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (!colCount) return "";
  const pad = (row) => {
    const filled = [...row];
    while (filled.length < colCount) filled.push("");
    return `| ${filled.join(" | ")} |`;
  };
  const header = pad(rows[0]);
  const sep = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
  const body = rows.slice(1).map(pad);
  return `\n\n${[header, sep, ...body].join("\n")}\n\n`;
}

function renderList(listEl, ctx) {
  const ordered = tagName(listEl) === "OL";
  const depth = ctx.listDepth || 0;
  const items = Array.from(listEl.children || []).filter((child) => tagName(child) === "LI");
  const lines = [];
  items.forEach((li, index) => {
    const checkbox = li.querySelector?.('input[type="checkbox"]');
    let marker = ordered ? `${index + 1}. ` : "- ";
    if (checkbox && checkbox.closest?.("li") === li) {
      const checked = checkbox.hasAttribute?.("checked") || Boolean(checkbox.checked);
      marker = checked ? "- [x] " : "- [ ] ";
    }
    const content = renderChildren(li, { ...ctx, listDepth: depth + 1 })
      .replace(/^\n+|\n+$/g, "")
      .trim();
    if (!content) return;
    const indented = content
      .split("\n")
      .map((line, lineIdx) => (lineIdx === 0 ? line : `  ${line}`))
      .join("\n");
    lines.push(`${marker}${indented}`);
  });
  if (!lines.length) return "";
  return depth === 0 ? `\n\n${lines.join("\n")}\n\n` : `\n${lines.join("\n")}`;
}

function renderImage(imgEl, baseUrl) {
  const url = pickImageUrl(imgEl, baseUrl);
  if (!url) return "";
  const alt = escapeAlt(imgEl.getAttribute?.("alt") || imgEl.getAttribute?.("title") || "图片");
  return `![${alt || "图片"}](${url})`;
}

function renderNode(node, ctx) {
  if (!node) return "";
  if (isText(node)) {
    const val = node.nodeValue || "";
    return cleanInlineWhitespace(val);
  }
  if (!isElement(node)) return "";

  const tag = tagName(node);
  if (SKIP_TAGS.has(tag)) return "";
  if (node.getAttribute?.("aria-hidden") === "true" && !node.querySelector?.("img")) {
    return "";
  }

  if (tag === "NOSCRIPT") {
    if (node.querySelector?.("img")) {
      return renderChildren(node, ctx);
    }
    const inner = node.innerHTML || node.textContent || "";
    if (!/<img\b/i.test(inner)) return "";
    const { document } = parseHTML(`<div id="__frag__">${inner}</div>`);
    const frag = document.getElementById("__frag__") || document.firstChild;
    return renderChildren(frag, ctx);
  }

  if (tag === "IMG") {
    const md = renderImage(node, ctx.baseUrl);
    if (!md) return "";
    return ctx.inTable ? md : `\n\n${md}\n\n`;
  }

  if (tag === "FIGURE") {
    const captionEl = node.querySelector?.("figcaption");
    const captionText = captionEl ? escapeAlt(captionEl.textContent || "") : "";
    const imgs = Array.from(node.querySelectorAll?.("img") || []);
    if (imgs.length === 1 && captionText) {
      const url = pickImageUrl(imgs[0], ctx.baseUrl);
      if (url) {
        const alt = escapeAlt(imgs[0].getAttribute?.("alt") || "") || captionText;
        return `\n\n![${alt}](${url})\n\n`;
      }
    }
    return renderChildren(node, ctx);
  }

  if (tag === "PRE") {
    return renderPre(node);
  }

  if (tag === "CODE") {
    const text = (node.textContent || "").replace(/\r?\n/g, " ");
    if (!text) return "";
    if (text.includes("`")) return `\`\` ${text.trim()} \`\``;
    return `\`${text}\``;
  }

  if (tag === "BR") return ctx.inTable ? " " : "  \n";
  if (tag === "HR") return "\n\n---\n\n";

  if (/^H[1-6]$/.test(tag)) {
    const level = tag === "H1" ? 2 : Math.min(4, Number(tag[1]));
    const inner = renderChildren(node, ctx).replace(/\s+/g, " ").trim();
    if (!inner) return "";
    return `\n\n${"#".repeat(level)} ${inner}\n\n`;
  }

  if (tag === "STRONG" || tag === "B") {
    const inner = renderChildren(node, ctx).trim();
    return inner ? `**${inner}**` : "";
  }

  if (tag === "EM" || tag === "I") {
    const inner = renderChildren(node, ctx).trim();
    return inner ? `*${inner}*` : "";
  }

  if (tag === "DEL" || tag === "S" || tag === "STRIKE") {
    const inner = renderChildren(node, ctx).trim();
    return inner ? `~~${inner}~~` : "";
  }

  if (tag === "A") {
    const inner = renderChildren(node, ctx).trim();
    const href = resolveUrl(node.getAttribute?.("href") || "", ctx.baseUrl);
    if (!inner) return "";
    if (!href) return inner;
    if (href === inner) return `<${href}>`;
    return `[${inner}](${href})`;
  }

  if (tag === "BLOCKQUOTE") {
    const inner = renderChildren(node, ctx).replace(/^\n+|\n+$/g, "").trim();
    if (!inner) return "";
    const quoted = inner
      .split("\n")
      .map((line) => (line.trim() ? `> ${line}` : ">"))
      .join("\n");
    return `\n\n${quoted}\n\n`;
  }

  if (tag === "UL" || tag === "OL") {
    return renderList(node, ctx);
  }

  if (tag === "TABLE") {
    return renderTable(node, ctx);
  }

  if (tag === "P" || tag === "SECTION" || tag === "ARTICLE" || tag === "DIV" || tag === "MAIN") {
    const inner = renderChildren(node, ctx).trim();
    if (!inner) return "";
    return ctx.inTable ? `${inner} ` : `\n\n${inner}\n\n`;
  }

  return renderChildren(node, ctx);
}

function renderChildren(node, ctx) {
  if (!node || !node.childNodes) return "";
  let out = "";
  for (const child of node.childNodes) {
    out += renderNode(child, ctx);
  }
  return out;
}

export function normalizeMarkdown(md) {
  return String(md || "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\s+|\s+$/g, "");
}

export function htmlNodeToMarkdown(rootNode, { baseUrl = "" } = {}) {
  return normalizeMarkdown(renderChildren(rootNode, { baseUrl, listDepth: 0, inTable: false }));
}

export function htmlStringToMarkdown(html, { baseUrl = "" } = {}) {
  const { document } = parseHTML(`<div id="__root__">${String(html || "")}</div>`);
  const root = document.getElementById("__root__") || document.body;
  return htmlNodeToMarkdown(root, { baseUrl });
}

export function extractRemoteImageUrls(markdown) {
  const urls = [];
  const seen = new Set();
  const re = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match;
  while ((match = re.exec(String(markdown || ""))) !== null) {
    const url = match[1].trim();
    if (!url || seen.has(url)) continue;
    if (url.startsWith("/api/media/")) continue;
    if (/^(https?:\/\/|data:image\/)/i.test(url)) {
      seen.add(url);
      urls.push(url);
    }
  }
  return urls;
}

export function replaceImageUrls(markdown, mapping = {}) {
  let out = String(markdown || "");
  for (const [remoteUrl, localUrl] of Object.entries(mapping)) {
    if (!remoteUrl || !localUrl) continue;
    out = out.split(remoteUrl).join(localUrl);
  }
  return out;
}
