import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import {
  extractRemoteImageUrls,
  htmlStringToMarkdown,
  pickImageUrl,
  replaceImageUrls,
} from "./html-to-markdown.js";
import { localizeRemoteImages, safeFetch, saveImageBuffer } from "./media.js";

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
};

const MAX_CLIP_HTML_BYTES = 4 * 1024 * 1024;
const MAX_CLIP_MARKDOWN_CHARS = 48_000;

const BLOCKED_HINT_RE =
  /(请完成安全验证|环境异常.*验证|Verify you are human|Checking your browser|Access Denied|Just a moment\.\.\.|Enable JavaScript and cookies to continue|登录后查看全文|请先登录)/i;

function resolveAbsUrl(raw, pageUrl) {
  const val = String(raw || "").trim();
  if (!val || /^data:/i.test(val) || /^(javascript|vbscript):/i.test(val)) return val;
  if (/^\/\//.test(val)) {
    try {
      return `${new URL(pageUrl).protocol}${val}`;
    } catch {
      return `https:${val}`;
    }
  }
  try {
    return new URL(val, pageUrl).toString();
  } catch {
    return val;
  }
}

function preprocessDocument(document, pageUrl) {
  // Unwrap <noscript> containing lazy-loaded <img> (e.g., Zhihu)
  for (const noscript of Array.from(document.querySelectorAll("noscript"))) {
    const inner = noscript.innerHTML || noscript.textContent || "";
    if (!/<img\b/i.test(inner)) continue;
    const { document: fragDoc } = parseHTML(`<div>${inner}</div>`);
    const imgs = Array.from(fragDoc.querySelectorAll("img"));
    if (imgs.length && noscript.parentNode) {
      for (const img of imgs) {
        noscript.parentNode.insertBefore(img, noscript);
      }
      noscript.parentNode.removeChild(noscript);
    }
  }

  // Promote lazy image attributes to src so Readability keeps them
  for (const img of Array.from(document.querySelectorAll("img"))) {
    const picked = pickImageUrl(img, pageUrl);
    if (picked) img.setAttribute("src", picked);
  }

  // Resolve relative links
  for (const anchor of Array.from(document.querySelectorAll("a[href]"))) {
    const rawHref = anchor.getAttribute("href");
    if (rawHref) {
      anchor.setAttribute("href", resolveAbsUrl(rawHref, pageUrl));
    }
  }
}

function detectCharset(contentType, buffer) {
  const ctMatch = String(contentType || "").match(/charset\s*=\s*["']?([^;"'\s]+)/i);
  if (ctMatch) return ctMatch[1].toLowerCase();
  const head = buffer.subarray(0, 2048).toString("ascii");
  const metaMatch =
    head.match(/<meta[^>]+charset\s*=\s*["']?([^"'\s/>]+)/i) ||
    head.match(/content\s*=\s*["'][^"']*charset\s*=\s*([^"'\s;]+)/i);
  if (metaMatch) return metaMatch[1].toLowerCase();
  return "utf-8";
}

function decodeHtmlBuffer(buffer, contentType) {
  const rawCharset = detectCharset(contentType, buffer);
  const charset =
    rawCharset === "gb2312" || rawCharset === "gbk" ? "gb18030" : rawCharset || "utf-8";
  try {
    return new TextDecoder(charset).decode(buffer);
  } catch {
    return new TextDecoder("utf-8").decode(buffer);
  }
}

function fallbackContentHtml(document) {
  const selectors = [
    "#js_content",
    "article",
    "main",
    '[role="main"]',
    ".post-content",
    ".article-content",
    ".markdown-body",
    ".RichContent-inner",
    ".entry-content",
  ];
  for (const sel of selectors) {
    const node = document.querySelector(sel);
    if (node && (node.textContent || "").trim().length >= 60) {
      return node.innerHTML;
    }
  }
  return document.body?.innerHTML || "";
}

function cleanHostname(pageUrl) {
  try {
    return new URL(pageUrl).hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
}

export function extractClipFromHtml(html, pageUrl) {
  const { document } = parseHTML(String(html || ""));
  const hostname = cleanHostname(pageUrl);

  const wechatTitle = document.querySelector("#activity-name")?.textContent?.trim();
  const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute("content")?.trim();
  const rawTitle =
    wechatTitle ||
    ogTitle ||
    document.querySelector("h1")?.textContent?.trim() ||
    document.querySelector("title")?.textContent?.trim() ||
    hostname ||
    "网页摘录";

  const siteName =
    document.querySelector('meta[property="og:site_name"]')?.getAttribute("content")?.trim() ||
    document.querySelector("#js_name")?.textContent?.trim() ||
    hostname;

  preprocessDocument(document, pageUrl);
  const normalizedHtml = document.toString();

  let article = null;
  try {
    const { document: readabilityDoc } = parseHTML(normalizedHtml);
    article = new Readability(readabilityDoc).parse();
  } catch {
    article = null;
  }

  let contentHtml = article?.content || "";
  const articleTextLen = (article?.textContent || "").replace(/\s+/g, "").length;
  if (!contentHtml || articleTextLen < 80) {
    const fallback = fallbackContentHtml(document);
    if (fallback) contentHtml = fallback;
  }

  const markdown = htmlStringToMarkdown(contentHtml, { baseUrl: pageUrl });
  const visibleLen = markdown.replace(/!\[[^\]]*\]\([^)]+\)/g, "").replace(/\s+/g, "").length;
  const pageTitle = String(wechatTitle || ogTitle || article?.title || rawTitle || hostname || "网页摘录")
    .trim()
    .slice(0, 120);

  if (visibleLen < 40 && !markdown.includes("![")) {
    const sample = `${pageTitle} ${markdown} ${(document.body?.textContent || "").slice(0, 400)}`;
    if (BLOCKED_HINT_RE.test(sample) || visibleLen < 20) {
      throw new Error(
        "无法直接抓取该网页正文（可能需要登录、触发了反爬验证或为纯前端渲染页）。请在浏览器打开该文章后复制正文，直接粘贴到编辑器中即可自动保留排版并转存图片。",
      );
    }
  }

  return {
    title: pageTitle,
    sourceTitle: String(rawTitle || pageTitle).trim().slice(0, 140),
    sourceUrl: String(pageUrl || "").trim(),
    siteName: String(siteName || hostname).trim().slice(0, 80),
    excerpt: String(article?.excerpt || "").trim().slice(0, 200),
    markdown: markdown.slice(0, MAX_CLIP_MARKDOWN_CHARS),
  };
}

export async function clipWebPage(rawUrl, { downloadImages = true } = {}) {
  const inputUrl = String(rawUrl || "").trim();
  if (!inputUrl) throw new Error("请输入网页链接");

  const fetched = await safeFetch(inputUrl, {
    maxBytes: MAX_CLIP_HTML_BYTES,
    timeoutMs: 15000,
    headers: BROWSER_HEADERS,
  });

  if (fetched.contentType.startsWith("image/")) {
    const saved = saveImageBuffer(fetched.buffer);
    const hostname = cleanHostname(fetched.finalUrl);
    return {
      title: "网页图片",
      sourceTitle: hostname || "网页图片",
      sourceUrl: fetched.finalUrl,
      siteName: hostname,
      excerpt: "",
      markdown: `![网页图片](${saved.url})`,
      imagesLocalized: 1,
      imagesFailed: 0,
    };
  }

  const headAscii = fetched.buffer.subarray(0, 256).toString("utf8").trimStart();
  const isHtmlLike =
    fetched.contentType.includes("text/html") ||
    fetched.contentType.includes("application/xhtml+xml") ||
    fetched.contentType.includes("text/plain") ||
    headAscii.startsWith("<");
  if (!isHtmlLike) {
    throw new Error("无法直接抓取该链接（仅支持网页或图片链接）");
  }

  const html = decodeHtmlBuffer(fetched.buffer, fetched.contentType);
  const clip = extractClipFromHtml(html, fetched.finalUrl);

  let markdown = clip.markdown;
  let imagesLocalized = 0;
  let imagesFailed = 0;

  if (downloadImages) {
    const remoteUrls = extractRemoteImageUrls(markdown);
    if (remoteUrls.length) {
      const { mapping, failed } = await localizeRemoteImages(remoteUrls, {
        pageUrl: fetched.finalUrl,
      });
      markdown = replaceImageUrls(markdown, mapping);
      imagesLocalized = Object.keys(mapping).length;
      imagesFailed = failed.length;
    }
  }

  return {
    ...clip,
    markdown: markdown.slice(0, MAX_CLIP_MARKDOWN_CHARS),
    imagesLocalized,
    imagesFailed,
  };
}
