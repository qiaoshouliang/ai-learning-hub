import crypto from "node:crypto";
import Parser from "rss-parser";
import { aiConfig, chat } from "./llm.js";
import { getState, update } from "./store.js";
import { localizeFeedItem, translatePendingFeed } from "./translate.js";

const rssParser = new Parser({
  timeout: 14000,
  customFields: {
    item: [["News:Source", "newsSource"]],
  },
});

export const TIME_WINDOWS = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

const MILITARY_NOISE_RE =
  /\b(aircraft carrier|electromagnetic catapult|steam catapult|warship|naval|navy|fighter jet|j-15t?|uss ford|fujian carrier)\b|航母|电磁弹射|舰载机|弹射器.*舰/i;

const BILINGUAL_EXPANSIONS = [
  { match: /乒乓|table\s*tennis|ping[\s-]*pong|wtt|ittf/i, en: ["table tennis", "WTT", "racket tracking"], zh: ["乒乓球 AI", "乒乓球 技战术"] },
  { match: /旋转|落点|发球|挥拍|回合/i, en: ["table tennis spin", "ball trajectory", "stroke recognition"], zh: ["落点识别", "旋转识别"] },
  { match: /技战术|视频分析|sportscode|hudl|打标|复盘/i, en: ["Sportscode", "Hudl", "sports video analysis", "tactical analysis"], zh: ["体育 视频分析", "技战术分析"] },
  { match: /鹰眼|hawk[\s-]*eye|司线|裁判/i, en: ["Hawk-Eye sports", "electronic line calling", "ball tracking"], zh: ["鹰眼系统", "电子司线"] },
  { match: /姿态|骨骼|动作捕捉|生物力学|pose/i, en: ["human pose estimation", "sports biomechanics", "motion capture"], zh: ["姿态估计", "运动生物力学"] },
  { match: /追踪|跟踪|球路|多目标|tracking|bytetrack/i, en: ["multi-object tracking", "ball tracking", "player tracking"], zh: ["多目标追踪", "球路追踪"] },
  { match: /跟拍|制播|veo|pixellot|相机/i, en: ["automated sports production", "Veo Cam", "Pixellot", "AI sports camera"], zh: ["AI 自动跟拍", "智能场馆"] },
  { match: /网球|羽毛球|球拍|swingvision|匹克球/i, en: ["SwingVision", "racket sports AI", "badminton tracking"], zh: ["球拍运动 AI"] },
  { match: /分割|检测|yolo|sam\s*2|supervision/i, en: ["Ultralytics YOLO", "SAM 2 video", "Roboflow Supervision"], zh: ["目标检测", "视频分割"] },
  { match: /agent|智能体|mcp/i, en: ["AI agent", "MCP server", "tool use LLM"], zh: ["AI 智能体"] },
  { match: /rag|检索增强|向量/i, en: ["RAG retrieval", "vector search LLM"], zh: ["检索增强生成"] },
  { match: /多模态|视频理解|vlm/i, en: ["video understanding VLM", "multimodal LLM"], zh: ["视频多模态大模型"] },
];

export function isMilitaryCatapultNoise(title = "", summary = "") {
  return MILITARY_NOISE_RE.test(`${title} ${summary}`);
}

export function stripHtmlClean(input) {
  if (!input) return "";
  const entities = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    ldquo: "“",
    rdquo: "”",
    mdash: "—",
    ndash: "–",
  };
  return String(input)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&([a-z]+);/gi, (match, name) => entities[name.toLowerCase()] || match)
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

export function unwrapTrackingUrl(rawLink) {
  if (!rawLink) return "";
  const trimmed = String(rawLink).trim();
  try {
    const outer = new URL(trimmed);
    if (/bing\.com$/i.test(outer.hostname) && outer.pathname.includes("apiclick.aspx") && outer.searchParams.get("url")) {
      return unwrapTrackingUrl(outer.searchParams.get("url"));
    }
    if (/google\.com$/i.test(outer.hostname) && outer.searchParams.get("url")) {
      return unwrapTrackingUrl(outer.searchParams.get("url"));
    }
    for (const key of [...outer.searchParams.keys()]) {
      if (/^(utm_|ref$|source$|fbclid$|gclid$|mc_cid$|mc_eid$|spm$)/i.test(key)) {
        outer.searchParams.delete(key);
      }
    }
    outer.hash = "";
    return outer.toString();
  } catch {
    return trimmed;
  }
}

export function extractArxivId(urlOrId = "") {
  const str = String(urlOrId || "");
  const match = str.match(/(?:arxiv\.org\/(?:abs|pdf)\/|huggingface\.co\/papers\/|^)(\d{4}\.\d{4,5})(?:v\d+)?/i);
  return match ? match[1] : "";
}

export function canonicalDedupeKey(item) {
  const link = unwrapTrackingUrl(item?.link || "");
  const arxivId = extractArxivId(link) || extractArxivId(item?.arxivId || "");
  if (arxivId) return `arxiv:${arxivId}`;
  if (link) {
    try {
      const parsed = new URL(link);
      const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
      const pathname = parsed.pathname.replace(/\/+$/, "");
      const search = parsed.searchParams.toString();
      return `url:${host}${pathname}${search ? `?${search}` : ""}`;
    } catch {
      return `url:${link.toLowerCase()}`;
    }
  }
  return `title:${String(item?.title || "").toLowerCase().trim()}|${item?.sourceId || ""}`;
}

export function normalizedTitleFingerprint(title = "") {
  const cleaned = String(title || "")
    .toLowerCase()
    .replace(/^(show hn|ask hn|launch hn|tell hn)\s*[:：-]\s*/i, "")
    .replace(/^@[a-z0-9_]+\s*[:：]\s*/i, "")
    .replace(/\s+-\s+[^-]{2,28}$/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");
  return cleaned.length >= 16 ? cleaned.slice(0, 72) : "";
}

export function withinTimeWindow(publishedAt, windowKey = "all", nowMs = Date.now()) {
  if (!windowKey || windowKey === "all") return true;
  const span = TIME_WINDOWS[windowKey];
  if (!span) return true;
  if (!publishedAt) return false;
  const ts = new Date(publishedAt).getTime();
  if (Number.isNaN(ts)) return false;
  const age = nowMs - ts;
  // Allow slight clock skew up to +12h
  return age >= -12 * 3600 * 1000 && age <= span;
}

export function formatCompactNumber(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num) || num <= 0) return "0";
  if (num >= 10000) return `${(num / 1000).toFixed(0)}k`;
  if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(num));
}

export function buildEngagementBadge(eng = {}) {
  const parts = [];
  if (eng.stars > 0) parts.push(`★ ${formatCompactNumber(eng.stars)}`);
  if (eng.forks > 0 && eng.stars > 0) parts.push(`⑂ ${formatCompactNumber(eng.forks)}`);
  if (eng.upvotes > 0 && !eng.stars) parts.push(`▲ ${formatCompactNumber(eng.upvotes)}`);
  if (eng.comments > 0) parts.push(`💬 ${formatCompactNumber(eng.comments)}`);
  if (eng.reposts > 0) parts.push(`↻ ${formatCompactNumber(eng.reposts)}`);
  return parts.join(" · ");
}

export function normalizeEngagement(item = {}) {
  const raw = item.engagement || {};
  const metrics = item.metrics || {};
  const upvotes = Math.max(
    Number(raw.upvotes || 0),
    Number(metrics.like_count || 0),
    Number(metrics.points || 0),
    Number(metrics.upvotes || 0),
  );
  const comments = Math.max(
    Number(raw.comments || 0),
    Number(metrics.reply_count || 0),
    Number(metrics.num_comments || 0),
    Number(metrics.comments || 0),
  );
  const stars = Math.max(Number(raw.stars || 0), Number(metrics.stars || 0));
  const forks = Math.max(Number(raw.forks || 0), Number(metrics.forks || 0));
  const reposts = Math.max(Number(raw.reposts || 0), Number(metrics.retweet_count || 0));
  const discussionUrl = raw.discussionUrl || item.discussionUrl || "";
  const githubRepo = raw.githubRepo || item.githubRepo || "";
  const publisher = raw.publisher || item.publisher || "";
  const normalized = {
    upvotes,
    comments,
    stars,
    forks,
    reposts,
    discussionUrl,
    githubRepo,
    publisher,
  };
  normalized.badge = buildEngagementBadge(normalized);
  return normalized;
}

export function computeHeatScore(item, nowMs = Date.now()) {
  const eng = normalizeEngagement(item);
  const ts = item?.publishedAt ? new Date(item.publishedAt).getTime() : nowMs;
  const ageMs = Number.isNaN(ts) ? 14 * 86_400_000 : Math.max(0, nowMs - ts);
  const ageDays = ageMs / 86_400_000;

  let freshness = 4;
  if (ageDays <= 1) freshness = 35;
  else if (ageDays <= 3) freshness = 30;
  else if (ageDays <= 7) freshness = 24;
  else if (ageDays <= 14) freshness = 18;
  else if (ageDays <= 30) freshness = 12;
  else freshness = Math.max(0, 6 - Math.floor((ageDays - 30) / 15));

  let engagementPoints = 0;
  if (eng.stars > 0) {
    engagementPoints = Math.min(52, Math.round(Math.log1p(eng.stars * 0.25 + eng.forks * 0.9) * 7.4));
  } else if (eng.upvotes > 0 || eng.comments > 0 || eng.reposts > 0) {
    engagementPoints = Math.min(
      52,
      Math.round(Math.log1p(eng.upvotes * 1.6 + eng.comments * 2.4 + eng.reposts * 1.8) * 8.6) +
        (eng.githubRepo ? 5 : 0),
    );
  }

  const corroborationCount = Array.isArray(item?.corroborations) ? item.corroborations.length : 1;
  const corroborationBonus = Math.min(16, Math.max(0, corroborationCount - 1) * 8);

  return Math.min(100, freshness + engagementPoints + corroborationBonus);
}

function mergeTwoItems(primary, incoming, nowMs = Date.now()) {
  const engA = normalizeEngagement(primary);
  const engB = normalizeEngagement(incoming);
  const mergedEngagement = {
    upvotes: Math.max(engA.upvotes, engB.upvotes),
    comments: Math.max(engA.comments, engB.comments),
    stars: Math.max(engA.stars, engB.stars),
    forks: Math.max(engA.forks, engB.forks),
    reposts: Math.max(engA.reposts, engB.reposts),
    discussionUrl: engA.discussionUrl || engB.discussionUrl || "",
    githubRepo: engA.githubRepo || engB.githubRepo || "",
    publisher: engA.publisher || engB.publisher || "",
  };
  mergedEngagement.badge = buildEngagementBadge(mergedEngagement);

  const corrMap = new Map();
  const seedList = [
    ...(Array.isArray(primary.corroborations) && primary.corroborations.length
      ? primary.corroborations
      : [{ sourceId: primary.sourceId, sourceName: primary.sourceName, link: primary.link }]),
    ...(Array.isArray(incoming.corroborations) && incoming.corroborations.length
      ? incoming.corroborations
      : [{ sourceId: incoming.sourceId, sourceName: incoming.sourceName, link: incoming.link }]),
  ];
  for (const entry of seedList) {
    if (!entry?.sourceId && !entry?.sourceName) continue;
    const key = entry.sourceId || entry.sourceName;
    if (!corrMap.has(key)) {
      corrMap.set(key, {
        sourceId: entry.sourceId || "",
        sourceName: entry.sourceName || "",
        link: entry.link || "",
      });
    }
  }

  const richerSummary =
    String(incoming.summary || "").length > String(primary.summary || "").length + 24
      ? incoming.summary
      : primary.summary || incoming.summary || "";

  const dateA = new Date(primary.publishedAt || 0).getTime();
  const dateB = new Date(incoming.publishedAt || 0).getTime();
  const publishedAt =
    !Number.isNaN(dateB) && (Number.isNaN(dateA) || dateB > dateA)
      ? incoming.publishedAt
      : primary.publishedAt;

  const merged = {
    ...primary,
    link: unwrapTrackingUrl(primary.link || incoming.link),
    summary: richerSummary,
    publishedAt,
    engagement: mergedEngagement,
    corroborations: [...corrMap.values()],
  };
  merged.heatScore = computeHeatScore(merged, nowMs);
  return merged;
}

/**
 * Multi-stage deduplication with Enrichment Preservation (inspired by last30days dedupe.py):
 * 1. Canonical URL / arXiv ID collapsing
 * 2. Title fingerprint collapsing across disparate outlets/platforms
 * Preserves engagement metrics, discussion URLs, and multi-platform corroborations.
 */
export function dedupeAndMergeItems(items = [], nowMs = Date.now()) {
  const byCanonical = new Map();
  for (const raw of items) {
    if (!raw?.title) continue;
    if (isMilitaryCatapultNoise(raw.title, raw.summary)) continue;
    const link = unwrapTrackingUrl(raw.link || "");
    const engagement = normalizeEngagement(raw);
    const corroborations =
      Array.isArray(raw.corroborations) && raw.corroborations.length
        ? raw.corroborations
        : [{ sourceId: raw.sourceId, sourceName: raw.sourceName, link }];
    const item = {
      ...raw,
      link,
      engagement,
      corroborations,
    };
    item.heatScore = computeHeatScore(item, nowMs);

    const key = canonicalDedupeKey(item);
    const existing = byCanonical.get(key);
    if (existing) {
      byCanonical.set(key, mergeTwoItems(existing, item, nowMs));
    } else {
      byCanonical.set(key, item);
    }
  }

  const byFingerprint = new Map();
  const output = [];
  for (const item of byCanonical.values()) {
    const isRelease = String(item.sourceId || "").startsWith("gh-") && !String(item.sourceId || "").includes("trending");
    const fp = isRelease ? "" : normalizedTitleFingerprint(item.title);
    if (fp && byFingerprint.has(fp)) {
      const idx = byFingerprint.get(fp);
      output[idx] = mergeTwoItems(output[idx], item, nowMs);
    } else {
      if (fp) byFingerprint.set(fp, output.length);
      output.push(item);
    }
  }

  return output;
}

function buildItemId(dedupeSeed) {
  return crypto.createHash("sha1").update(dedupeSeed).digest("hex").slice(0, 16);
}

function safeIsoDate(value) {
  if (!value) return new Date().toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

export async function fetchBingNewsSource(source, { days = 30, limit = 18 } = {}) {
  const query = String(source.query || "").trim();
  if (!query) throw new Error("未配置新闻搜索关键词");
  const url =
    `https://www.bing.com/news/search?q=${encodeURIComponent(query)}` +
    `&qft=interval%3d%229%22&format=rss&mkt=en-US`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(14000),
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; AI-Learning-Hub/1.4)",
      Accept: "application/rss+xml, application/xml, text/xml, */*",
    },
  });
  if (!response.ok) throw new Error(`Bing News HTTP ${response.status}`);
  const xml = await response.text();
  if (!xml.trim().startsWith("<?xml") && !xml.includes("<rss")) {
    const err = new Error("当前网络环境未返回必应国际新闻 RSS（国内云主机直连受限，本机环境自动生效）");
    err.skipped = true;
    throw err;
  }
  const parsed = await rssParser.parseString(xml);
  const nowMs = Date.now();
  const maxAgeMs = days * 86_400_000;
  const results = [];

  for (const entry of parsed.items || []) {
    const pubIso = safeIsoDate(entry.isoDate || entry.pubDate);
    const ageMs = nowMs - new Date(pubIso).getTime();
    if (ageMs > maxAgeMs || ageMs < -12 * 3600 * 1000) continue;

    const cleanLink = unwrapTrackingUrl(entry.link || entry.guid || "");
    const publisher = stripHtmlClean(entry.newsSource || "");
    const rawTitle = stripHtmlClean(entry.title || "");
    const cleanSummary = stripHtmlClean(entry.contentSnippet || entry.content || entry.description || "").slice(0, 800);
    if (!rawTitle || !cleanLink) continue;
    if (isMilitaryCatapultNoise(rawTitle, cleanSummary)) continue;

    const title = publisher && !rawTitle.toLowerCase().includes(publisher.toLowerCase())
      ? `${rawTitle}（${publisher}）`
      : rawTitle;
    const key = canonicalDedupeKey({ link: cleanLink, title, sourceId: source.id });
    results.push({
      id: buildItemId(key),
      title: title.slice(0, 240),
      link: cleanLink,
      summary: cleanSummary,
      sourceId: source.id,
      sourceName: source.name,
      sourceColor: source.color || "#d97706",
      publishedAt: pubIso,
      fetchedAt: new Date().toISOString(),
      engagement: normalizeEngagement({ publisher }),
    });
    if (results.length >= limit) break;
  }
  return results;
}

export async function fetchHnSource(source, { days = 30, limit = 20 } = {}) {
  const sinceUnix = Math.floor((Date.now() - days * 86_400_000) / 1000);
  const rawQuery = String(source.query || "LLM vision agent").trim();
  const words = rawQuery
    .replace(/[()"]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w && w.toUpperCase() !== "OR" && w.toUpperCase() !== "AND");
  const minPoints = Number(source.minPoints ?? 12);
  const params = new URLSearchParams({
    query: words.join(" "),
    tags: "story",
    numericFilters: `created_at_i>${sinceUnix},points>=${minPoints}`,
    hitsPerPage: String(Math.min(40, limit + 8)),
  });
  if (words.length > 1 && source.optionalWords !== false) {
    params.set("optionalWords", words.join(","));
  }
  const response = await fetch(`https://hn.algolia.com/api/v1/search?${params}`, {
    signal: AbortSignal.timeout(12000),
    headers: { "User-Agent": "AI-Learning-Hub/1.4" },
  });
  if (!response.ok) throw new Error(`HN Algolia HTTP ${response.status}`);
  const data = await response.json();

  return (data.hits || [])
    .slice(0, limit)
    .map((hit) => {
      const hnUrl = `https://news.ycombinator.com/item?id=${hit.objectID}`;
      const targetUrl = unwrapTrackingUrl(hit.url || hnUrl);
      const points = Number(hit.points || 0);
      const numComments = Number(hit.num_comments || 0);
      const storyText = stripHtmlClean(hit.story_text || "");
      const summary = storyText
        ? storyText.slice(0, 750)
        : `Hacker News 近 30 天高热度技术讨论（${points} 赞 · ${numComments} 条开发者评论，发起人 @${hit.author || "hn"}）。`;
      const key = canonicalDedupeKey({ link: targetUrl, title: hit.title, sourceId: source.id });
      return {
        id: buildItemId(key),
        title: stripHtmlClean(hit.title || "").slice(0, 240),
        link: targetUrl,
        summary,
        sourceId: source.id,
        sourceName: source.name,
        sourceColor: source.color || "#ea580c",
        publishedAt: safeIsoDate(hit.created_at),
        fetchedAt: new Date().toISOString(),
        author: hit.author ? `hn/@${hit.author}` : "",
        engagement: normalizeEngagement({
          engagement: {
            upvotes: points,
            comments: numComments,
            discussionUrl: hnUrl,
          },
        }),
      };
    })
    .filter((item) => item.title && item.link);
}

export async function fetchHfDailyPapersSource(source, { days = 30, limit = 24, filterTerms = [] } = {}) {
  const endpoints = [
    "https://huggingface.co/api/daily_papers?limit=60",
    "https://hf-mirror.com/api/daily_papers?limit=60",
  ];
  let list = null;
  let lastErr = null;
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        signal: AbortSignal.timeout(9000),
        headers: { "User-Agent": "AI-Learning-Hub/1.4" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      list = await response.json();
      if (Array.isArray(list)) break;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!Array.isArray(list)) throw new Error(`HF Daily Papers 不可达: ${lastErr?.message || "unknown"}`);

  const nowMs = Date.now();
  const maxAgeMs = days * 86_400_000;
  const loweredTerms = filterTerms.map((t) => String(t || "").toLowerCase()).filter(Boolean);
  const items = [];

  for (const entry of list) {
    const paper = entry?.paper || {};
    const paperId = String(paper.id || "").trim();
    const title = stripHtmlClean(entry?.title || paper.title || "");
    if (!paperId || !title) continue;

    const pubIso = safeIsoDate(entry?.publishedAt || paper.submittedOnDailyAt || paper.publishedAt);
    if (nowMs - new Date(pubIso).getTime() > maxAgeMs) continue;

    const rawSummary = stripHtmlClean(paper.ai_summary || entry?.summary || paper.summary || "");
    const keywords = Array.isArray(paper.ai_keywords) ? paper.ai_keywords.join(", ") : "";
    if (loweredTerms.length > 0) {
      const hay = `${title} ${rawSummary} ${keywords}`.toLowerCase();
      if (!loweredTerms.some((term) => hay.includes(term))) continue;
    }

    const upvotes = Number(paper.upvotes || 0);
    const numComments = Number(entry?.numComments || 0);
    const githubRepo = String(paper.githubRepo || "").trim();
    const link = `https://huggingface.co/papers/${paperId}`;
    const summaryPrefix = githubRepo ? `[附开源代码 ${githubRepo}] ` : "";

    items.push({
      id: buildItemId(`arxiv:${paperId}`),
      arxivId: paperId,
      title: title.slice(0, 240),
      link,
      summary: `${summaryPrefix}${rawSummary}`.slice(0, 880),
      sourceId: source.id,
      sourceName: source.name,
      sourceColor: source.color || "#eab308",
      publishedAt: pubIso,
      fetchedAt: new Date().toISOString(),
      engagement: normalizeEngagement({
        engagement: {
          upvotes,
          comments: numComments,
          discussionUrl: link,
          githubRepo,
        },
      }),
    });
    if (items.length >= limit) break;
  }

  return items;
}

export async function fetchGithubSearchSource(source, { days = 30, limit = 12 } = {}) {
  const sinceDate = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const baseQuery = String(source.query || "sports computer vision OR ball tracking").trim();
  const qualifier = source.dateField === "created" ? `created:>=${sinceDate}` : `pushed:>=${sinceDate}`;
  const fullQuery = `${baseQuery} ${qualifier}`;
  const params = new URLSearchParams({
    q: fullQuery,
    sort: source.sort || "stars",
    order: "desc",
    per_page: String(Math.min(25, limit)),
  });
  const response = await fetch(`https://api.github.com/search/repositories?${params}`, {
    signal: AbortSignal.timeout(12000),
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "ai-learning-hub",
      ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
    },
  });
  if (!response.ok) throw new Error(`GitHub Search HTTP ${response.status}`);
  const data = await response.json();

  return (data.items || [])
    .slice(0, limit)
    .map((repo) => {
      const topics = Array.isArray(repo.topics) && repo.topics.length ? ` · 标签: ${repo.topics.slice(0, 5).join(", ")}` : "";
      const lang = repo.language ? `[${repo.language}] ` : "";
      const desc = stripHtmlClean(repo.description || "GitHub 近 30 天活跃开源仓库");
      const link = unwrapTrackingUrl(repo.html_url);
      return {
        id: buildItemId(canonicalDedupeKey({ link, title: repo.full_name, sourceId: source.id })),
        title: `${repo.full_name}：${desc}`.slice(0, 240),
        link,
        summary: `${lang}${desc}${topics}`.slice(0, 820),
        sourceId: source.id,
        sourceName: source.name,
        sourceColor: source.color || "#2563eb",
        publishedAt: safeIsoDate(repo.pushed_at || repo.updated_at || repo.created_at),
        fetchedAt: new Date().toISOString(),
        engagement: normalizeEngagement({
          engagement: {
            stars: Number(repo.stargazers_count || 0),
            forks: Number(repo.forks_count || 0),
            githubRepo: link,
          },
        }),
      };
    })
    .filter((item) => item.link);
}

export async function fetchDevToSource(source, { days = 30, limit = 14 } = {}) {
  const tag = String(source.tag || "ai").trim();
  const params = new URLSearchParams({
    tag,
    top: String(days),
    per_page: String(Math.min(25, limit)),
  });
  const response = await fetch(`https://dev.to/api/articles?${params}`, {
    signal: AbortSignal.timeout(12000),
    headers: { "User-Agent": "AI-Learning-Hub/1.4" },
  });
  if (!response.ok) throw new Error(`Dev.to HTTP ${response.status}`);
  const list = await response.json();
  if (!Array.isArray(list)) return [];

  const nowMs = Date.now();
  const maxAgeMs = days * 86_400_000;
  return list
    .filter((entry) => {
      const ts = new Date(entry.published_at || entry.created_at).getTime();
      return !Number.isNaN(ts) && nowMs - ts <= maxAgeMs;
    })
    .slice(0, limit)
    .map((entry) => {
      const link = unwrapTrackingUrl(entry.url);
      const reactions = Number(entry.public_reactions_count || entry.positive_reactions_count || 0);
      const comments = Number(entry.comments_count || 0);
      const tags = Array.isArray(entry.tag_list) ? entry.tag_list.join(", ") : "";
      return {
        id: buildItemId(canonicalDedupeKey({ link, title: entry.title, sourceId: source.id })),
        title: stripHtmlClean(entry.title || "").slice(0, 240),
        link,
        summary: `${stripHtmlClean(entry.description || "")}${tags ? `（#${tags}）` : ""}`.slice(0, 760),
        sourceId: source.id,
        sourceName: source.name,
        sourceColor: source.color || "#0d9488",
        publishedAt: safeIsoDate(entry.published_at || entry.created_at),
        fetchedAt: new Date().toISOString(),
        author: entry.user?.username ? `devto/@${entry.user.username}` : "",
        engagement: normalizeEngagement({
          engagement: {
            upvotes: reactions,
            comments,
            discussionUrl: link,
          },
        }),
      };
    })
    .filter((item) => item.title && item.link);
}

async function fetchHnCommentVoices({ queries = [], days = 30, limit = 6 } = {}) {
  const sinceUnix = Math.floor((Date.now() - days * 86_400_000) / 1000);
  const uniqueQueries = [...new Set(queries.map((q) => String(q || "").trim()).filter(Boolean))].slice(0, 3);
  const voices = [];
  const seenIds = new Set();

  await Promise.allSettled(
    uniqueQueries.map(async (q) => {
      const params = new URLSearchParams({
        query: q,
        tags: "comment",
        numericFilters: `created_at_i>${sinceUnix}`,
        hitsPerPage: "4",
      });
      const response = await fetch(`https://hn.algolia.com/api/v1/search?${params}`, {
        signal: AbortSignal.timeout(9000),
        headers: { "User-Agent": "AI-Learning-Hub/1.4" },
      });
      if (!response.ok) return;
      const data = await response.json();
      for (const hit of data.hits || []) {
        if (!hit?.objectID || seenIds.has(hit.objectID)) continue;
        const text = stripHtmlClean(hit.comment_text || "");
        if (text.length < 40) continue;
        seenIds.add(hit.objectID);
        voices.push({
          id: String(hit.objectID),
          platform: "Hacker News 开发者评论",
          author: hit.author ? `@${hit.author}` : "匿名开发者",
          storyTitle: stripHtmlClean(hit.story_title || "技术讨论"),
          excerpt: text.slice(0, 320),
          link: `https://news.ycombinator.com/item?id=${hit.objectID}`,
          publishedAt: safeIsoDate(hit.created_at),
        });
      }
    }),
  );

  return voices
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
    .slice(0, limit);
}

async function fetchArxivTopic30d({ terms = [], days = 30, limit = 10 } = {}) {
  const englishTerms = terms
    .map((t) => String(t || "").trim())
    .filter((t) => /^[a-z0-9\s-]+$/i.test(t) && t.length >= 3)
    .slice(0, 4);
  if (!englishTerms.length) return [];

  const expr = englishTerms
    .map((term) => (term.includes(" ") ? `(ti:"${term}" OR abs:"${term}")` : `(ti:${term} OR abs:${term})`))
    .join(" OR ");
  const url =
    `https://export.arxiv.org/api/query?search_query=${encodeURIComponent(expr)}` +
    `&sortBy=submittedDate&sortOrder=descending&max_results=${Math.min(18, limit + 6)}`;

  const response = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    headers: { "User-Agent": "AI-Learning-Hub/1.4" },
  });
  if (!response.ok) return [];
  const xml = await response.text();
  const parsed = await rssParser.parseString(xml);
  const nowMs = Date.now();
  const maxAgeMs = days * 86_400_000;
  const source = { id: "arxiv-pulse", name: "arXiv · 近30天论文", color: "#be123c" };

  return (parsed.items || [])
    .map((entry) => {
      const pubIso = safeIsoDate(entry.isoDate || entry.pubDate || entry.published);
      if (nowMs - new Date(pubIso).getTime() > maxAgeMs) return null;
      const link = unwrapTrackingUrl(entry.link || entry.id || "");
      const arxivId = extractArxivId(link);
      const title = stripHtmlClean(entry.title || "");
      const summary = stripHtmlClean(entry.contentSnippet || entry.summary || entry.content || "").slice(0, 860);
      if (!title || !link) return null;
      return {
        id: buildItemId(arxivId ? `arxiv:${arxivId}` : link),
        arxivId,
        title: title.slice(0, 240),
        link,
        summary,
        sourceId: source.id,
        sourceName: source.name,
        sourceColor: source.color,
        category: "研究论文",
        publishedAt: pubIso,
        fetchedAt: new Date().toISOString(),
        engagement: normalizeEngagement({}),
      };
    })
    .filter(Boolean)
    .slice(0, limit);
}

export async function planResearchQueries({ topic = "", competitor = null } = {}) {
  const baseLabel = competitor ? competitor.name : String(topic || "").trim();
  if (!baseLabel) throw new Error("请输入要深挖的主题或选择竞品");

  const seedKeywords = competitor
    ? [competitor.name, ...(competitor.keywords || []), ...(competitor.accounts || []).map((a) => String(a).replace(/^@/, ""))]
    : [baseLabel];

  const englishTerms = [];
  const chineseTerms = [];

  for (const raw of seedKeywords) {
    const clean = String(raw || "").trim();
    if (!clean) continue;
    if (/[\u4e00-\u9fff]/.test(clean)) chineseTerms.push(clean);
    else englishTerms.push(clean);
  }

  for (const rule of BILINGUAL_EXPANSIONS) {
    if (seedKeywords.some((k) => rule.match.test(k))) {
      englishTerms.push(...rule.en);
      chineseTerms.push(...rule.zh);
    }
  }

  // If the user typed a pure Chinese custom query not covered by dictionary, ask LLM quickly for 3 English search phrases
  const { apiKey } = aiConfig();
  if (englishTerms.length === 0 && apiKey) {
    try {
      const rawJson = await Promise.race([
        chat(
          [
            {
              role: "system",
              content:
                '将用户输入的技术或竞品主题转换为跨平台英文/中文检索词。严格只输出 JSON：{"en":["英文词1","英文词2","英文词3"],"zh":["中文词1"]}',
            },
            { role: "user", content: baseLabel },
          ],
          { maxTokens: 140, temperature: 0.1 },
        ),
        new Promise((_, reject) => setTimeout(() => reject(new Error("query plan timeout")), 5500)),
      ]);
      const start = rawJson.indexOf("{");
      const end = rawJson.lastIndexOf("}");
      if (start !== -1 && end > start) {
        const parsed = JSON.parse(rawJson.slice(start, end + 1));
        if (Array.isArray(parsed.en)) englishTerms.push(...parsed.en.map((x) => String(x || "").trim()).filter(Boolean));
        if (Array.isArray(parsed.zh)) chineseTerms.push(...parsed.zh.map((x) => String(x || "").trim()).filter(Boolean));
      }
    } catch {
      // Fallback safely to baseLabel
    }
  }

  const uniqEn = [...new Set(englishTerms.filter(Boolean))].slice(0, 6);
  const uniqZh = [...new Set(chineseTerms.filter(Boolean))].slice(0, 4);
  const allTerms = [...new Set([...uniqEn, ...uniqZh, baseLabel])];

  const quotedNewsEn = uniqEn
    .slice(0, 4)
    .map((term) => {
      if (/^catapult$/i.test(term)) return '"Catapult Sports"';
      return term.includes(" ") ? `"${term}"` : term;
    })
    .join(" OR ");

  const quotedNewsZh = uniqZh.slice(0, 3).join(" OR ");

  return {
    label: baseLabel,
    competitorId: competitor?.id || null,
    englishTerms: uniqEn,
    chineseTerms: uniqZh,
    allTerms,
    newsQueryEn: quotedNewsEn || baseLabel,
    newsQueryZh: quotedNewsZh,
    hnPrimaryQuery: uniqEn.slice(0, 3).join(" ") || baseLabel,
    hnCommentQueries: uniqEn.length ? uniqEn.slice(0, 3) : [baseLabel],
    githubQuery: uniqEn.slice(0, 2).join(" OR ") || baseLabel,
  };
}

function relevanceScoreForPlan(item, plan) {
  const hay = `${item.title || ""} ${item.summary || ""} ${item.originalTitle || ""} ${item.originalSummary || ""}`.toLowerCase();
  let hits = 0;
  for (const term of plan.allTerms) {
    const lower = String(term || "").toLowerCase().trim();
    if (!lower) continue;
    if (hay.includes(lower)) hits += lower === plan.label.toLowerCase() ? 2 : 1;
  }
  return hits;
}

function buildFallbackBriefing(plan, rankedItems, voices, channelStats) {
  const activeChannels = channelStats.filter((c) => c.count > 0).map((c) => `${c.name} ${c.count} 条`).join(" · ");
  const lines = [
    `### 近 30 天核心脉搏（${plan.label}）`,
    `本次跨平台扫描共聚合 **${rankedItems.length} 条**近 30 天有效动态（${activeChannels || "本地知识流"}）。`,
    "",
  ];
  rankedItems.slice(0, 6).forEach((item, idx) => {
    const badge = item.engagement?.badge ? `（${item.engagement.badge}）` : "";
    lines.push(`${idx + 1}. **[${item.title}](${item.link})** · *${item.sourceName}*${badge} [${idx + 1}]`);
  });
  if (voices.length > 0) {
    lines.push("", "### 社区开发者一线讨论");
    voices.slice(0, 3).forEach((voice) => {
      lines.push(`- **${voice.author}**（《${voice.storyTitle}》）：「${voice.excerpt.slice(0, 140)}…」`);
    });
  }
  lines.push("", "> 提示：配置 `AI_API_KEY` 后可自动生成带引用编号的近 30 天深度综合研报与产品行动建议。");
  return lines.join("\n");
}

async function synthesizeBriefing(plan, rankedItems, voices, channelStats) {
  const { apiKey } = aiConfig();
  if (!apiKey || rankedItems.length === 0) {
    return {
      mode: rankedItems.length === 0 ? "empty" : "extractive",
      markdown:
        rankedItems.length === 0
          ? `近 30 天在公开新闻、Hacker News、GitHub、arXiv 与 Hugging Face 中暂未检索到「${plan.label}」的高置信度新动态。建议尝试补充更具体的英文产品名或技术关键词（如 \`Sportscode\`、\`ball tracking\`、\`table tennis pose\`）。`
          : buildFallbackBriefing(plan, rankedItems, voices, channelStats),
    };
  }

  const evidenceBlock = rankedItems
    .slice(0, 12)
    .map((item, idx) => {
      const dateStr = String(item.publishedAt || "").slice(0, 10);
      const badge = item.engagement?.badge ? ` | 社区热度: ${item.engagement.badge}` : "";
      const corr =
        item.corroborations?.length > 1
          ? ` | 多平台共现: ${item.corroborations.map((c) => c.sourceName).join("+")}`
          : "";
      return `[${idx + 1}] (${dateStr} | ${item.sourceName}${badge}${corr}) ${item.title}\n摘要: ${(item.summary || "").slice(0, 320)}`;
    })
    .join("\n\n");

  const voiceBlock = voices.length
    ? "\n\n【开发者社区真实评论原声】\n" +
      voices
        .slice(0, 5)
        .map((v, i) => `(评论${i + 1} ${v.author} 在 "${v.storyTitle}"): ${v.excerpt.slice(0, 240)}`)
        .join("\n")
    : "";

  try {
    const markdown = await chat(
      [
        {
          role: "system",
          content: `你是首席 AI 与体育科技情报研究官（采用 last30days 实证研究法：重真实社区互动、重近30天新鲜事实、拒绝空泛套话）。
请基于给定的近 30 天跨平台证据（带 [1]..[N] 编号与真实点赞/评论/Star 指标）和开发者评论，撰写一份精炼的中文脉冲研报（Markdown 格式）：
1. 使用二级标题“## 近 30 天核心脉搏”、“## 社区与开发者真实反馈”、“## 技术演进与落地启示”三段式结构。
2. 所有关键事实必须在句末标注证据编号，如 [1]、[2][5]，严禁编造证据中不存在的发布或数据。
3. 优先提炼社区热度高（高赞/多评论/高 Star/多平台共现）的真实突破、一线开发者痛点以及对我们学习 AI / 打磨体育科技（如技战术视频分析、乒乓球与球拍视觉追踪）的具体借鉴建议。
4. 总篇幅控制在 450–750 字，排版克制清晰。`,
        },
        {
          role: "user",
          content: `调研主题：${plan.label}\n检索词：${plan.allTerms.join(" / ")}\n\n【近 30 天跨平台证据】\n${evidenceBlock}${voiceBlock}`,
        },
      ],
      { maxTokens: 1300, temperature: 0.25 },
    );
    return { mode: "ai", markdown };
  } catch (error) {
    console.warn("[last30days] AI 研报合成失败，回退结构化摘要：", error.message);
    return {
      mode: "extractive",
      markdown: buildFallbackBriefing(plan, rankedItems, voices, channelStats),
    };
  }
}

export async function runLast30DaysResearch({ topic = "", competitorId = "", days = 30, classifyFn = null } = {}) {
  const state = getState();
  const watchlist = state.intel?.watchlist || [];
  const competitor = competitorId ? watchlist.find((entry) => entry.id === competitorId) || null : null;
  const plan = await planResearchQueries({ topic, competitor });
  const nowMs = Date.now();

  const tasks = [
    {
      id: "bing-en",
      name: "必应国际新闻",
      run: () =>
        fetchBingNewsSource(
          { id: "pulse-bing-en", name: "Bing News · 近30天报道", query: plan.newsQueryEn, color: "#c0522a" },
          { days, limit: 14 },
        ),
    },
    ...(plan.newsQueryZh
      ? [
          {
            id: "bing-zh",
            name: "必应中文资讯",
            run: () =>
              fetchBingNewsSource(
                { id: "pulse-bing-zh", name: "Bing News · 中文近30天", query: plan.newsQueryZh, color: "#d97706" },
                { days, limit: 10 },
              ),
          },
        ]
      : []),
    {
      id: "hn",
      name: "Hacker News",
      run: () =>
        fetchHnSource(
          {
            id: "pulse-hn",
            name: "Hacker News · 社区讨论",
            query: plan.hnPrimaryQuery,
            minPoints: 2,
            optionalWords: plan.englishTerms.length > 2,
            color: "#ea580c",
          },
          { days, limit: 12 },
        ),
    },
    {
      id: "github",
      name: "GitHub 活跃仓",
      run: () =>
        fetchGithubSearchSource(
          {
            id: "pulse-github",
            name: "GitHub · 近30天开源仓",
            query: plan.englishTerms[0] || plan.label,
            color: "#2563eb",
          },
          { days, limit: 10 },
        ),
    },
    {
      id: "arxiv",
      name: "arXiv 论文",
      run: () => fetchArxivTopic30d({ terms: plan.englishTerms, days, limit: 10 }),
    },
    {
      id: "hf-papers",
      name: "HF 高赞论文",
      run: () =>
        fetchHfDailyPapersSource(
          { id: "pulse-hf", name: "HF Daily Papers", color: "#ca8a04" },
          { days, limit: 10, filterTerms: plan.englishTerms.length ? plan.englishTerms : [plan.label] },
        ),
    },
  ];

  const [settledChannels, commentVoices] = await Promise.all([
    Promise.allSettled(tasks.map((t) => t.run())),
    fetchHnCommentVoices({ queries: plan.hnCommentQueries, days, limit: 6 }),
  ]);

  const channelStats = [];
  const rawCollected = [];

  settledChannels.forEach((res, index) => {
    const meta = tasks[index];
    if (res.status === "fulfilled") {
      const arr = Array.isArray(res.value) ? res.value : [];
      const relevant = arr.filter((item) => relevanceScoreForPlan(item, plan) > 0 || meta.id.startsWith("bing"));
      rawCollected.push(...relevant);
      channelStats.push({ id: meta.id, name: meta.name, ok: true, count: relevant.length });
    } else {
      channelStats.push({
        id: meta.id,
        name: meta.name,
        ok: false,
        count: 0,
        error: String(res.reason?.message || res.reason || "").slice(0, 120),
      });
    }
  });

  // Also include matching items from our existing local 30-day feed cache (e.g., SportsPro, Roboflow, X, QbitAI)
  const localMatches = (state.feed?.items || []).filter(
    (item) => withinTimeWindow(item.publishedAt, "30d", nowMs) && relevanceScoreForPlan(item, plan) > 0,
  );
  if (localMatches.length > 0) {
    rawCollected.push(...localMatches);
    channelStats.push({ id: "local-feed", name: "已订阅专栏与知识库", ok: true, count: localMatches.length });
  }

  const deduped = dedupeAndMergeItems(
    rawCollected.map((item) => ({
      ...item,
      category: item.category || (classifyFn ? classifyFn(item.title, item.summary, item.sourceId) : "行业动态"),
    })),
    nowMs,
  )
    .filter((item) => withinTimeWindow(item.publishedAt, "30d", nowMs))
    .map((item) => {
      const rel = relevanceScoreForPlan(item, plan);
      const rankScore = Math.min(100, item.heatScore + Math.min(24, rel * 7));
      return { ...item, relevance: rel, rankScore };
    })
    .sort((a, b) => {
      if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
      return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0);
    });

  // Persist newly discovered high-signal items into the global feed store so they become searchable, savable & translated!
  const toIngest = deduped.slice(0, 24);
  if (toIngest.length > 0) {
    update((draft) => {
      const combined = dedupeAndMergeItems([...(draft.feed.items || []), ...toIngest], nowMs)
        .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))
        .slice(0, 520);
      draft.feed.items = combined;
    });
    translatePendingFeed({ maxItems: 14 }).catch((err) => {
      console.warn("[last30days] 增量翻译失败：", err.message);
    });
  }

  const latestState = getState();
  const localizedEvidence = deduped.slice(0, 18).map((item) => localizeFeedItem(item, latestState));
  const synthesis = await synthesizeBriefing(plan, localizedEvidence, commentVoices, channelStats);

  const report = {
    id: crypto.randomBytes(6).toString("hex"),
    topic: plan.label,
    competitorId: plan.competitorId,
    queries: plan.allTerms,
    days,
    createdAt: new Date().toISOString(),
    mode: synthesis.mode,
    markdown: synthesis.markdown,
    channelStats,
    communityVoices: commentVoices,
    items: localizedEvidence.slice(0, 14).map((item, idx) => ({
      ref: idx + 1,
      id: item.id,
      title: item.title,
      originalTitle: item.originalTitle || "",
      link: item.link,
      summary: (item.summary || "").slice(0, 320),
      sourceName: item.sourceName,
      sourceColor: item.sourceColor,
      category: item.category,
      publishedAt: item.publishedAt,
      heatScore: item.heatScore,
      rankScore: item.rankScore,
      engagement: item.engagement,
      corroborations: item.corroborations,
    })),
  };

  update((draft) => {
    draft.intel = draft.intel || {};
    const existingReports = Array.isArray(draft.intel.reports) ? draft.intel.reports : [];
    const filtered = existingReports.filter(
      (r) => !(r.topic.toLowerCase() === report.topic.toLowerCase() && r.competitorId === report.competitorId),
    );
    draft.intel.reports = [report, ...filtered].slice(0, 12);
  });

  return report;
}

export function listLast30DaysReports() {
  const reports = getState().intel?.reports;
  return Array.isArray(reports) ? reports : [];
}

export function deleteLast30DaysReport(reportId) {
  const id = String(reportId || "");
  update((draft) => {
    if (!Array.isArray(draft.intel?.reports)) return;
    draft.intel.reports = draft.intel.reports.filter((entry) => entry.id !== id);
  });
  return { ok: true, reports: listLast30DaysReports() };
}
