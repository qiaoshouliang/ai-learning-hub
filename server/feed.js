import fs from "node:fs";
import crypto from "node:crypto";
import Parser from "rss-parser";
import { SOURCES_FILE } from "./paths.js";
import { getState, update } from "./store.js";

const parser = new Parser({ timeout: 15000 });
const RSSHUB_BASE = (process.env.RSSHUB_BASE || "https://rsshub.app").replace(/\/$/, "");

export const DEFAULT_SOURCES = [
  {
    id: "openai",
    name: "OpenAI",
    kind: "rss",
    url: "https://openai.com/news/rss.xml",
    color: "#10a37f",
    enabled: true,
  },
  {
    id: "deepmind",
    name: "Google DeepMind",
    kind: "rss",
    url: "https://deepmind.google/blog/rss.xml",
    color: "#4285f4",
    enabled: true,
  },
  {
    id: "huggingface",
    name: "Hugging Face",
    kind: "rss",
    url: "https://huggingface.co/blog/feed.xml",
    color: "#fbbf24",
    enabled: true,
  },
  {
    id: "arxiv-ai",
    name: "arXiv cs.AI",
    kind: "rss",
    url: "https://rss.arxiv.org/rss/cs.AI",
    color: "#b31b1b",
    enabled: true,
  },
  {
    id: "theverge-ai",
    name: "The Verge · AI",
    kind: "rss",
    url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
    color: "#8b5cf6",
    enabled: true,
  },
  {
    id: "techcrunch-ai",
    name: "TechCrunch · AI",
    kind: "rss",
    url: "https://techcrunch.com/category/artificial-intelligence/feed/",
    color: "#0ea5e9",
    enabled: true,
  },
  {
    id: "x-openai",
    name: "X · OpenAI",
    kind: "rsshub",
    route: "/twitter/user/OpenAI",
    color: "#e5e7eb",
    enabled: true,
  },
  {
    id: "x-anthropic",
    name: "X · Anthropic",
    kind: "rsshub",
    route: "/twitter/user/AnthropicAI",
    color: "#d4a27f",
    enabled: true,
  },
  {
    id: "x-karpathy",
    name: "X · Karpathy",
    kind: "rsshub",
    route: "/twitter/user/karpathy",
    color: "#f59e0b",
    enabled: true,
  },
  {
    id: "x-search",
    name: "X · AI 实时搜索",
    kind: "x",
    query: "(AI OR LLM OR agent OR 大模型) -is:retweet",
    color: "#1d9bf0",
    enabled: true,
  },
];

export function ensureSources() {
  if (!fs.existsSync(SOURCES_FILE)) {
    fs.mkdirSync(SOURCES_FILE.replace(/[\\/][^\\/]+$/, ""), { recursive: true });
    fs.writeFileSync(SOURCES_FILE, JSON.stringify(DEFAULT_SOURCES, null, 2), "utf8");
  }
  return listSources();
}

export function listSources() {
  try {
    const raw = JSON.parse(fs.readFileSync(SOURCES_FILE, "utf8"));
    if (!Array.isArray(raw)) return [...DEFAULT_SOURCES];
    return raw;
  } catch {
    return [...DEFAULT_SOURCES];
  }
}

export function saveSources(next) {
  const safe = (Array.isArray(next) ? next : []).slice(0, 30).map((source) => ({
    id: String(source.id || "").slice(0, 40),
    name: String(source.name || source.id || "未命名来源").slice(0, 40),
    kind: ["rss", "rsshub", "x"].includes(source.kind) ? source.kind : "rss",
    url: String(source.url || "").slice(0, 500),
    route: String(source.route || "").slice(0, 300),
    query: String(source.query || "").slice(0, 300),
    color: String(source.color || "#94a3b8").slice(0, 20),
    enabled: Boolean(source.enabled),
  }));
  fs.mkdirSync(SOURCES_FILE.replace(/[\\/][^\\/]+$/, ""), { recursive: true });
  fs.writeFileSync(SOURCES_FILE, JSON.stringify(safe, null, 2), "utf8");
  return safe;
}

export function sourceHealth() {
  const state = getState();
  return listSources().map((source) => {
    const status = state.feed.sourceStatus?.[source.id] || {};
    let hint = "";
    if (source.kind === "x" && !process.env.X_BEARER_TOKEN) {
      hint = "需要配置 X_BEARER_TOKEN";
    }
    if (source.kind === "rsshub") {
      hint = "公共 RSSHub 可能被限流，可配置 RSSHUB_BASE";
    }
    return {
      id: source.id,
      name: source.name,
      kind: source.kind,
      color: source.color,
      enabled: source.enabled,
      ok: Boolean(status.ok),
      count: status.count || 0,
      error: status.error || "",
      hint,
      lastRun: status.at || null,
    };
  });
}

function normalizeLink(link) {
  if (!link) return "";
  try {
    const url = new URL(link);
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|ref$|source$|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    }
    return url.toString();
  } catch {
    return String(link).trim();
  }
}

function stripHtml(input) {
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

function classify(title, summary) {
  const text = `${title} ${summary}`.toLowerCase();
  const rules = [
    {
      name: "模型发布",
      words: ["release", "launch", "introducing", "announce", "gpt-", "claude", "gemini", "llama", "qwen", "deepseek", "model card", "发布", "模型", "上线"],
    },
    {
      name: "研究论文",
      words: ["paper", "arxiv", "research", "study", "benchmark", "论文", "研究", "实验", "benchmark"],
    },
    {
      name: "产品工具",
      words: ["api", "app", "feature", "tool", "plugin", "sdk", "product", "产品", "工具", "功能", "插件"],
    },
    {
      name: "教程观点",
      words: ["how to", "guide", "tutorial", "tips", "lesson", "opinion", "教程", "指南", "观点", "实践", "经验"],
    },
    {
      name: "行业动态",
      words: ["funding", "acquisition", "partnership", "policy", "regulation", "hire", "layoff", "融资", "收购", "合作", "政策", "监管", "招聘"],
    },
  ];
  for (const rule of rules) {
    if (rule.words.some((word) => text.includes(word))) return rule.name;
  }
  return "行业动态";
}

function makeItem({ title, link, summary, source, publishedAt, extra = {} }) {
  const cleanTitle = stripHtml(title).slice(0, 240) || "未命名动态";
  const cleanSummary = stripHtml(summary).slice(0, 900);
  const normalized = normalizeLink(link);
  const id = crypto
    .createHash("sha1")
    .update(`${normalized || cleanTitle}|${source.id}`)
    .digest("hex")
    .slice(0, 16);
  return {
    id,
    title: cleanTitle,
    link: normalized,
    summary: cleanSummary,
    sourceId: source.id,
    sourceName: source.name,
    sourceColor: source.color,
    category: source.id === "arxiv-ai" ? "研究论文" : classify(cleanTitle, cleanSummary),
    publishedAt: new Date(publishedAt || Date.now()).toISOString(),
    fetchedAt: new Date().toISOString(),
    ...extra,
  };
}

async function fetchText(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: {
      "User-Agent": "AI-Learning-Hub/1.0 (+personal study dashboard)",
      Accept: "application/rss+xml, application/xml, text/xml, */*",
    },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

async function fetchRssSource(source, url) {
  const text = await fetchText(url);
  const parsed = await parser.parseString(text);
  const items = (parsed.items || [])
    .slice(0, 30)
    .map((item) =>
      makeItem({
        title: item.title,
        link: item.link || item.guid,
        summary: item.contentSnippet || item.content || item.summary || "",
        source,
        publishedAt: item.isoDate || item.pubDate || item.updated,
      }),
    )
    .filter((item) => item.title && item.link);
  return items;
}

async function fetchXSearch(source) {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) {
    const error = new Error("未配置 X_BEARER_TOKEN");
    error.skipped = true;
    throw error;
  }
  const params = new URLSearchParams({
    query: source.query || "(AI OR LLM) -is:retweet",
    max_results: "30",
    "tweet.fields": "created_at,public_metrics,lang",
    expansions: "author_id",
    "user.fields": "username,name",
  });
  const response = await fetch(`https://api.x.com/2/tweets/search/recent?${params}`, {
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`X API HTTP ${response.status}: ${detail.slice(0, 160)}`);
  }
  const data = await response.json();
  const users = new Map((data.includes?.users || []).map((user) => [user.id, user]));
  return (data.data || [])
    .map((tweet) => {
      const user = users.get(tweet.author_id);
      const handle = user?.username ? `@${user.username}` : "X";
      const link = `https://x.com/${user?.username || "i/web"}/status/${tweet.id}`;
      return makeItem({
        title: `${handle}：${tweet.text.split("\n")[0].slice(0, 120)}`,
        link,
        summary: tweet.text,
        source,
        publishedAt: tweet.created_at,
        extra: {
          author: handle,
          metrics: tweet.public_metrics || null,
        },
      });
    })
    .filter((item) => item.title);
}

let refreshing = null;
let lastManualRefresh = 0;

export async function refreshFeed({ force = false } = {}) {
  if (refreshing) return refreshing;
  const now = Date.now();
  if (!force && now - lastManualRefresh < 30_000) {
    return { skipped: true, reason: "30 秒内已刷新" };
  }
  lastManualRefresh = now;
  refreshing = (async () => {
    const sources = listSources().filter((source) => source.enabled);
    const existing = getState().feed;
    const collected = [];
    const statuses = { ...(existing.sourceStatus || {}) };

    await Promise.all(
      sources.map(async (source) => {
        try {
          let items = [];
          if (source.kind === "rss") {
            if (!source.url) throw new Error("未配置 RSS 地址");
            items = await fetchRssSource(source, source.url);
          } else if (source.kind === "rsshub") {
            items = await fetchRssSource(source, `${RSSHUB_BASE}${source.route || ""}`);
          } else if (source.kind === "x") {
            items = await fetchXSearch(source);
          }
          collected.push(...items);
          statuses[source.id] = {
            ok: true,
            count: items.length,
            error: "",
            at: new Date().toISOString(),
          };
        } catch (error) {
          statuses[source.id] = {
            ok: false,
            count: 0,
            error: String(error.message || error).slice(0, 200),
            skipped: Boolean(error.skipped),
            at: new Date().toISOString(),
          };
        }
      }),
    );

    const merged = new Map();
    for (const item of [...(existing.items || []), ...collected]) {
      if (!item?.id) continue;
      const normalizedItem = {
        ...item,
        category: item.sourceId === "arxiv-ai" ? "研究论文" : classify(item.title, item.summary),
      };
      const previous = merged.get(item.id);
      if (!previous || new Date(item.publishedAt) > new Date(previous.publishedAt)) {
        merged.set(item.id, normalizedItem);
      }
    }
    const items = [...merged.values()]
      .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
      .slice(0, 360);

    update((state) => {
      state.feed.items = items;
      state.feed.sourceStatus = statuses;
      state.feed.lastFetched = new Date().toISOString();
    });

    const okCount = Object.values(statuses).filter((status) => status.ok).length;
    return {
      ok: true,
      newItems: collected.length,
      total: items.length,
      sourcesOk: okCount,
      sourcesTotal: sources.length,
      at: new Date().toISOString(),
    };
  })();

  try {
    return await refreshing;
  } finally {
    refreshing = null;
  }
}

export function getFeed({ category = "", q = "", source = "", savedOnly = false, limit = 120 } = {}) {
  const state = getState();
  const saved = new Set(state.savedIds || []);
  const query = String(q || "").trim().toLowerCase();
  const items = (state.feed.items || [])
    .filter((item) => (category ? item.category === category : true))
    .filter((item) => (source ? item.sourceId === source : true))
    .filter((item) => (savedOnly ? saved.has(item.id) : true))
    .filter((item) => {
      if (!query) return true;
      return `${item.title} ${item.summary} ${item.sourceName}`.toLowerCase().includes(query);
    })
    .slice(0, Math.min(300, Number(limit) || 120))
    .map((item) => ({
      ...item,
      saved: saved.has(item.id),
      summaryText: state.summaries?.[item.id]?.text || "",
      summaryMode: state.summaries?.[item.id]?.mode || "",
    }));
  return {
    items,
    lastFetched: state.feed.lastFetched,
    total: state.feed.items?.length || 0,
    sources: sourceHealth(),
    categories: ["模型发布", "研究论文", "产品工具", "教程观点", "行业动态"],
  };
}

export function toggleSaved(itemId) {
  return update((state) => {
    const id = String(itemId);
    if (!state.feed.items.some((item) => item.id === id)) throw new Error("资讯不存在");
    const set = new Set(state.savedIds || []);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    state.savedIds = [...set];
    return { saved: set.has(id), count: set.size };
  });
}

export function getFeedItem(itemId) {
  const state = getState();
  const item = (state.feed.items || []).find((entry) => entry.id === itemId);
  if (!item) throw new Error("资讯不存在");
  return {
    ...item,
    saved: (state.savedIds || []).includes(item.id),
    summaryText: state.summaries?.[item.id]?.text || "",
    summaryMode: state.summaries?.[item.id]?.mode || "",
  };
}

export function feedOverview() {
  const state = getState();
  const items = state.feed.items || [];
  const saved = new Set(state.savedIds || []);
  return {
    total: items.length,
    saved: saved.size,
    lastFetched: state.feed.lastFetched,
    latest: items.slice(0, 4).map((item) => ({
      id: item.id,
      title: item.title,
      sourceName: item.sourceName,
      sourceColor: item.sourceColor,
      category: item.category,
      publishedAt: item.publishedAt,
      link: item.link,
    })),
    sources: sourceHealth(),
  };
}
