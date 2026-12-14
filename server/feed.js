import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import Parser from "rss-parser";
import { SOURCES_FILE } from "./paths.js";
import { getState, update } from "./store.js";
import { localizeFeedItem, translatePendingFeed, translationStatus } from "./translate.js";
import {
  computeHeatScore,
  dedupeAndMergeItems,
  fetchBingNewsSource,
  fetchDevToSource,
  fetchGithubSearchSource,
  fetchHfDailyPapersSource,
  fetchHnSource,
  isMilitaryCatapultNoise,
  normalizeEngagement,
  unwrapTrackingUrl,
  withinTimeWindow,
} from "./last30days.js";

const parser = new Parser({ timeout: 15000 });

function rsshubBase() {
  return (process.env.RSSHUB_BASE || "https://rsshub.app").replace(/\/$/, "");
}

const ARXIV_SPORTS_CV_URL =
  "https://export.arxiv.org/api/query?search_query=" +
  encodeURIComponent(
    'cat:cs.CV AND (ti:sports OR abs:sports OR ti:"pose estimation" OR ti:"ball tracking" OR ti:"player tracking" OR ti:"action recognition")',
  ) +
  "&sortBy=submittedDate&sortOrder=descending&max_results=20";

const ARXIV_RACKET_TACTICAL_URL =
  "https://export.arxiv.org/api/query?search_query=" +
  encodeURIComponent(
    'ti:"table tennis" OR abs:"table tennis" OR ti:"racket" OR ti:"ball tracking" OR abs:"tactical analysis" OR ti:"sports video" OR ti:"badminton"',
  ) +
  "&sortBy=submittedDate&sortOrder=descending&max_results=15";

const ARXIV_AI_URL =
  "https://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=20";

export const DEFAULT_SOURCES = [
  {
    id: "bing-sports-competitors",
    name: "必应新闻 · 体育科技竞品近30天",
    kind: "bing-news",
    query: '"Hudl" OR "Sportscode" OR "Catapult Sports" OR "Hawk-Eye" OR "SwingVision" OR "Pixellot" OR "Veo Cam" OR "STUPA Analytics"',
    color: "#c0522a",
    enabled: true,
  },
  {
    id: "bing-table-tennis-ai",
    name: "必应新闻 · 乒乓球与球拍 AI 近30天",
    kind: "bing-news",
    query: '"table tennis" AI OR "WTT" Hawk-Eye OR "Pongbot" OR "乒乓球" AI OR "智慧乒乓"',
    color: "#e11d48",
    enabled: true,
  },
  {
    id: "hf-daily-papers",
    name: "Hugging Face · 近30天高赞论文",
    kind: "hf-papers",
    color: "#ca8a04",
    enabled: true,
  },
  {
    id: "hn-ai-cv",
    name: "Hacker News · 近30天社区热议",
    kind: "hn",
    query: "LLM agent YOLO vision tracking RAG MCP",
    minPoints: 20,
    color: "#ea580c",
    enabled: true,
  },
  {
    id: "gh-trending-sports-cv",
    name: "GitHub · 近30天运动视觉活跃仓",
    kind: "github-search",
    query: '"sports" "computer vision" OR "ball tracking" OR "table tennis" OR "pose2sim"',
    color: "#2563eb",
    enabled: true,
  },
  {
    id: "sportsvideo-svg",
    name: "Sports Video Group · 赛事追踪与制播",
    kind: "rss",
    url: "https://www.sportsvideo.org/feed/",
    color: "#0284c7",
    enabled: true,
  },
  {
    id: "devto-ai-cv",
    name: "Dev.to · 近30天AI与视觉工程热帖",
    kind: "devto",
    tag: "ai",
    color: "#0d9488",
    enabled: true,
  },
  {
    id: "sportspro",
    name: "SportsPro · 体育科技",
    kind: "rss",
    url: "https://www.sportspromedia.com/feed/",
    color: "#f97316",
    enabled: true,
  },
  {
    id: "frontofficesports",
    name: "Front Office Sports",
    kind: "rss",
    url: "https://frontofficesports.com/feed/",
    color: "#38bdf8",
    enabled: true,
  },
  {
    id: "arxiv-sports-cv",
    name: "arXiv · 运动视觉与姿态追踪",
    kind: "rss",
    url: ARXIV_SPORTS_CV_URL,
    color: "#fb7185",
    enabled: true,
  },
  {
    id: "arxiv-racket-tactical",
    name: "arXiv · 乒乓球与技战术分析",
    kind: "rss",
    url: ARXIV_RACKET_TACTICAL_URL,
    color: "#f43f5e",
    enabled: true,
  },
  {
    id: "roboflow",
    name: "Roboflow · 视觉工程实战",
    kind: "rss",
    url: "https://blog.roboflow.com/rss/",
    color: "#22d3ee",
    enabled: true,
  },
  {
    id: "gh-ultralytics",
    name: "GitHub · Ultralytics YOLO",
    kind: "github",
    repo: "ultralytics/ultralytics",
    color: "#60a5fa",
    enabled: true,
  },
  {
    id: "gh-supervision",
    name: "GitHub · Roboflow Supervision",
    kind: "github",
    repo: "roboflow/supervision",
    color: "#c084fc",
    enabled: true,
  },
  {
    id: "qbitai",
    name: "量子位 · 中文 AI 动态",
    kind: "rss",
    url: "https://www.qbitai.com/feed",
    color: "#34d399",
    enabled: true,
  },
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
    url: ARXIV_AI_URL,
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
    id: "x-sports-tech",
    name: "X · 体育科技与乒乓球",
    kind: "x",
    query: '(Sportscode OR Hudl OR Catapult OR "Hawk-Eye" OR SwingVision OR "table tennis" AI OR 乒乓球 AI) -is:retweet',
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
  {
    id: "x-openai",
    name: "X · OpenAI (RSSHub)",
    kind: "rsshub",
    route: "/twitter/user/OpenAI",
    color: "#e5e7eb",
    enabled: false,
  },
  {
    id: "x-anthropic",
    name: "X · Anthropic (RSSHub)",
    kind: "rsshub",
    route: "/twitter/user/AnthropicAI",
    color: "#d4a27f",
    enabled: false,
  },
  {
    id: "x-karpathy",
    name: "X · Karpathy (RSSHub)",
    kind: "rsshub",
    route: "/twitter/user/karpathy",
    color: "#f59e0b",
    enabled: false,
  },
];

export function ensureSources() {
  fs.mkdirSync(path.dirname(SOURCES_FILE), { recursive: true });
  if (!fs.existsSync(SOURCES_FILE)) {
    fs.writeFileSync(SOURCES_FILE, JSON.stringify(DEFAULT_SOURCES, null, 2), "utf8");
    return listSources();
  }
  const existing = listSources();
  const byId = new Map(existing.map((source) => [source.id, { ...source }]));
  let changed = false;

  // Upgrade legacy weekend-empty rss.arxiv.org URL to 24/7 export.arxiv.org Atom API
  const legacyArxiv = byId.get("arxiv-ai");
  if (legacyArxiv && legacyArxiv.url === "https://rss.arxiv.org/rss/cs.AI") {
    legacyArxiv.url = ARXIV_AI_URL;
    changed = true;
  }

  // Merge newly introduced default sources if missing from an older installation
  if (!byId.has("sportspro") || !byId.has("bing-sports-competitors") || !byId.has("sportsvideo-svg")) {
    const customRsshub = Boolean(process.env.RSSHUB_BASE && !process.env.RSSHUB_BASE.includes("rsshub.app"));
    if (!customRsshub) {
      for (const id of ["x-openai", "x-anthropic", "x-karpathy"]) {
        if (byId.has(id) && byId.get(id).enabled) {
          byId.get(id).enabled = false;
          changed = true;
        }
      }
    }
    const merged = [];
    const added = new Set();
    for (const def of DEFAULT_SOURCES) {
      if (byId.has(def.id)) {
        merged.push(byId.get(def.id));
      } else {
        merged.push({ ...def });
        changed = true;
      }
      added.add(def.id);
    }
    for (const item of existing) {
      if (!added.has(item.id)) merged.push(item);
    }
    if (changed) {
      fs.writeFileSync(SOURCES_FILE, JSON.stringify(merged, null, 2), "utf8");
    }
    return merged;
  }

  if (changed) {
    fs.writeFileSync(SOURCES_FILE, JSON.stringify([...byId.values()], null, 2), "utf8");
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
  const seen = new Set();
  const safe = (Array.isArray(next) ? next : [])
    .slice(0, 40)
    .map((source, index) => {
      const name = String(source?.name || source?.id || `来源 ${index + 1}`).trim().slice(0, 48);
      if (!name) return null;
      let id = String(source?.id || name)
        .toLowerCase()
        .replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || `source-${index + 1}`;
      while (seen.has(id)) id = `${id}-${index + 1}`;
      seen.add(id);
      const allowedKinds = ["rss", "rsshub", "x", "github", "bing-news", "hn", "hf-papers", "github-search", "devto"];
      const kind = allowedKinds.includes(source?.kind) ? source.kind : "rss";
      return {
        id,
        name,
        kind,
        url: String(source?.url || "").trim().slice(0, 600),
        route: String(source?.route || "").trim().slice(0, 300),
        query: String(source?.query || "").trim().slice(0, 400),
        repo: String(source?.repo || "").trim().slice(0, 120),
        tag: String(source?.tag || "").trim().slice(0, 40),
        minPoints: source?.minPoints !== undefined ? Number(source.minPoints) || 0 : undefined,
        color: /^#[0-9a-f]{3,8}$/i.test(source?.color || "") ? source.color : "#38bdf8",
        enabled: source?.enabled !== false,
      };
    })
    .filter(Boolean);
  fs.mkdirSync(path.dirname(SOURCES_FILE), { recursive: true });
  fs.writeFileSync(SOURCES_FILE, JSON.stringify(safe, null, 2), "utf8");
  return safe;
}

export function resetSources() {
  fs.mkdirSync(path.dirname(SOURCES_FILE), { recursive: true });
  fs.writeFileSync(SOURCES_FILE, JSON.stringify(DEFAULT_SOURCES, null, 2), "utf8");
  return listSources();
}

export function sourceHealth() {
  const state = getState();
  return listSources().map((source) => {
    const status = state.feed.sourceStatus?.[source.id] || {};
    const missingXToken = source.kind === "x" && !process.env.X_BEARER_TOKEN;
    const skipped = Boolean(status.skipped || missingXToken);
    let hint = "";
    if (missingXToken) {
      hint = "可选：在 .env 配置 X_BEARER_TOKEN 后启用 X 实时抓取";
    } else if (source.kind === "rsshub") {
      hint = "公共 RSSHub 可能被 X 限流，建议配置自建 RSSHUB_BASE";
    }
    return {
      ...source,
      ok: Boolean(status.ok) && !missingXToken,
      skipped,
      count: status.count || 0,
      error: missingXToken ? "未配置 X_BEARER_TOKEN" : status.error || "",
      hint,
      lastRun: status.at || null,
    };
  });
}

function normalizeLink(link) {
  return unwrapTrackingUrl(link);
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

export function classify(title, summary, sourceId = "") {
  if (sourceId.startsWith("arxiv-") || sourceId === "hf-daily-papers") return "研究论文";
  if (sourceId === "bing-sports-competitors" || sourceId === "bing-table-tennis-ai" || sourceId === "gh-trending-sports-cv") {
    return "体育科技";
  }
  const text = `${title} ${summary}`.toLowerCase();
  const rules = [
    {
      name: "体育科技",
      words: [
        "sportscode",
        "hudl",
        "catapult",
        "dartfish",
        "hawk-eye",
        "hawkeye",
        "swingvision",
        "pixellot",
        "veo cam",
        "second spectrum",
        "genius sports",
        "table tennis",
        "wtt",
        "ittf",
        "racket",
        "athlete",
        "sports tech",
        "tactical",
        "player tracking",
        "ball tracking",
        "乒乓",
        "鹰眼",
        "体育",
        "技战术",
        "赛事",
        "球拍",
      ],
    },
    {
      name: "模型发布",
      words: [
        "release",
        "launch",
        "introducing",
        "announce",
        "gpt-",
        "claude",
        "gemini",
        "llama",
        "qwen",
        "deepseek",
        "yolo",
        "model card",
        "发布",
        "模型",
        "开源",
      ],
    },
    {
      name: "研究论文",
      words: ["paper", "arxiv", "research", "study", "benchmark", "dataset", "论文", "研究", "实验", "基准"],
    },
    {
      name: "产品工具",
      words: ["api", "app", "feature", "tool", "plugin", "sdk", "product", "supervision", "产品", "工具", "功能", "插件"],
    },
    {
      name: "教程观点",
      words: ["how to", "guide", "tutorial", "tips", "lesson", "opinion", "教程", "指南", "观点", "实践", "经验"],
    },
    {
      name: "行业动态",
      words: ["funding", "acquisition", "partnership", "policy", "regulation", "hire", "layoff", "融资", "收购", "合作", "政策", "监管"],
    },
  ];
  for (const rule of rules) {
    if (rule.words.some((word) => text.includes(word))) return rule.name;
  }
  if (sourceId === "sportspro" || sourceId === "frontofficesports") return "体育科技";
  if (sourceId.startsWith("gh-")) return "产品工具";
  return "行业动态";
}

function makeItem({ title, link, summary, source, publishedAt, extra = {} }) {
  const cleanTitle = stripHtml(title).slice(0, 240) || "未命名动态";
  const cleanSummary = stripHtml(summary).slice(0, 900);
  const normalized = normalizeLink(link);
  const dedupeKey = normalized
    ? normalized.replace(/^(https?:\/\/arxiv\.org\/abs\/\d+\.\d+)v\d+$/i, "$1")
    : `${cleanTitle}|${source.id}`;
  const id = crypto
    .createHash("sha1")
    .update(dedupeKey)
    .digest("hex")
    .slice(0, 16);
  const parsedDate = publishedAt ? new Date(publishedAt) : new Date();
  const safePublishedAt = Number.isNaN(parsedDate.getTime())
    ? new Date().toISOString()
    : parsedDate.toISOString();
  return {
    id,
    title: cleanTitle,
    link: normalized,
    summary: cleanSummary,
    sourceId: source.id,
    sourceName: source.name,
    sourceColor: source.color,
    category: classify(cleanTitle, cleanSummary, source.id),
    publishedAt: safePublishedAt,
    fetchedAt: new Date().toISOString(),
    ...extra,
  };
}

async function fetchText(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: {
      "User-Agent": "AI-Learning-Hub/1.1 (+personal study dashboard)",
      Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
    },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

async function fetchRssSource(source, url) {
  let text = "";
  try {
    text = await fetchText(url);
  } catch (err) {
    if (url.includes("://huggingface.co/")) {
      text = await fetchText(url.replace("://huggingface.co/", "://hf-mirror.com/"));
    } else {
      throw err;
    }
  }
  const parsed = await parser.parseString(text);
  const items = (parsed.items || [])
    .slice(0, 30)
    .map((item) =>
      makeItem({
        title: item.title,
        link: item.link || item.id || item.guid,
        summary: item.contentSnippet || item.summary || item.content || "",
        source,
        publishedAt: item.isoDate || item.pubDate || item.published || item.updated,
      }),
    )
    .filter((item) => item.title && item.link);
  return items;
}

async function fetchGithubReleases(source) {
  const repo = String(source.repo || "").trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    throw new Error("无效的 GitHub 仓库名（格式应为 owner/repo）");
  }
  const response = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, {
    signal: AbortSignal.timeout(12000),
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "ai-learning-hub",
      ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
    },
  });
  if (!response.ok) throw new Error(`GitHub API HTTP ${response.status}`);
  const releases = await response.json();
  return (Array.isArray(releases) ? releases : [])
    .slice(0, 10)
    .map((release) =>
      makeItem({
        title: `${repo} 发布 ${release.name || release.tag_name}`,
        link: release.html_url,
        summary: release.body || "",
        source,
        publishedAt: release.published_at || release.created_at,
      }),
    )
    .filter((item) => item.title && item.link);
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
            items = await fetchRssSource(source, `${rsshubBase()}${source.route || ""}`);
          } else if (source.kind === "github") {
            items = await fetchGithubReleases(source);
          } else if (source.kind === "x") {
            items = await fetchXSearch(source);
          } else if (source.kind === "bing-news") {
            items = await fetchBingNewsSource(source, { days: 30, limit: 18 });
          } else if (source.kind === "hn") {
            items = await fetchHnSource(source, { days: 30, limit: 22 });
          } else if (source.kind === "hf-papers") {
            items = await fetchHfDailyPapersSource(source, { days: 30, limit: 24 });
          } else if (source.kind === "github-search") {
            items = await fetchGithubSearchSource(source, { days: 30, limit: 14 });
          } else if (source.kind === "devto") {
            items = await fetchDevToSource(source, { days: 30, limit: 15 });
          }
          collected.push(...items);
          statuses[source.id] = {
            ok: true,
            skipped: false,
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

    const nowMs = Date.now();
    const preparedAll = [...(existing.items || []), ...collected]
      .filter((item) => item?.title && !isMilitaryCatapultNoise(item.title, item.summary))
      .map((item) => ({
        ...item,
        category: classify(item.title, item.summary, item.sourceId),
      }));

    const items = dedupeAndMergeItems(preparedAll, nowMs)
      .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
      .slice(0, 520);

    update((state) => {
      state.feed.items = items;
      state.feed.sourceStatus = statuses;
      state.feed.lastFetched = new Date().toISOString();
    });

    await translatePendingFeed({ maxItems: 16 }).catch((error) => {
      console.warn("[translate] 同步后即时翻译失败：", error.message);
    });
    if (translationStatus().pending > 0) {
      translatePendingFeed().catch((error) => {
        console.warn("[translate] 后台批量翻译失败：", error.message);
      });
    }

    const activeNonSkipped = sources.filter((source) => !statuses[source.id]?.skipped);
    const okCount = activeNonSkipped.filter((source) => statuses[source.id]?.ok).length;
    return {
      ok: true,
      newItems: collected.length,
      total: items.length,
      sourcesOk: okCount,
      sourcesTotal: activeNonSkipped.length,
      at: new Date().toISOString(),
    };
  })();

  try {
    return await refreshing;
  } finally {
    refreshing = null;
  }
}

export const FEED_CATEGORIES = ["体育科技", "模型发布", "研究论文", "产品工具", "教程观点", "行业动态"];

export function getFeed({
  category = "",
  q = "",
  source = "",
  savedOnly = false,
  window = "all",
  sort = "latest",
  limit = 120,
} = {}) {
  const state = getState();
  const nowMs = Date.now();
  const saved = new Set(state.savedIds || []);
  const query = String(q || "").trim().toLowerCase();
  const rawItems = (state.feed.items || []).filter((item) => !isMilitaryCatapultNoise(item.title, item.summary));

  const windowCounts = {
    "24h": rawItems.filter((item) => withinTimeWindow(item.publishedAt, "24h", nowMs)).length,
    "7d": rawItems.filter((item) => withinTimeWindow(item.publishedAt, "7d", nowMs)).length,
    "30d": rawItems.filter((item) => withinTimeWindow(item.publishedAt, "30d", nowMs)).length,
    all: rawItems.length,
  };

  const filtered = rawItems
    .filter((item) => withinTimeWindow(item.publishedAt, window, nowMs))
    .filter((item) => (category ? item.category === category : true))
    .filter((item) => (source ? item.sourceId === source : true))
    .filter((item) => (savedOnly ? saved.has(item.id) : true))
    .map((item) => {
      const localized = localizeFeedItem(item, state);
      const engagement = normalizeEngagement(localized);
      const heatScore = computeHeatScore({ ...localized, engagement }, nowMs);
      return {
        ...localized,
        engagement,
        heatScore,
      };
    })
    .filter((item) => {
      if (!query) return true;
      return `${item.title} ${item.summary} ${item.originalTitle || ""} ${item.originalSummary || ""} ${item.sourceName}`
        .toLowerCase()
        .includes(query);
    });

  if (sort === "heat") {
    filtered.sort((a, b) => {
      if (b.heatScore !== a.heatScore) return b.heatScore - a.heatScore;
      return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0);
    });
  } else {
    filtered.sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
  }

  const items = filtered
    .slice(0, Math.min(450, Number(limit) || 120))
    .map((item) => ({
      ...item,
      saved: saved.has(item.id),
      summaryText: state.summaries?.[item.id]?.text || "",
      summaryMode: state.summaries?.[item.id]?.mode || "",
    }));
  return {
    items,
    filteredTotal: filtered.length,
    windowCounts,
    lastFetched: state.feed.lastFetched,
    total: rawItems.length,
    sources: sourceHealth(),
    categories: FEED_CATEGORIES,
    translation: translationStatus(),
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
  const localized = localizeFeedItem(item, state);
  return {
    ...localized,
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
    categories: FEED_CATEGORIES,
    translation: translationStatus(),
    latest: items.slice(0, 4).map((raw) => {
      const item = localizeFeedItem(raw, state);
      return {
        id: item.id,
        title: item.title,
        sourceName: item.sourceName,
        sourceColor: item.sourceColor,
        category: item.category,
        publishedAt: item.publishedAt,
        link: item.link,
      };
    }),
    sources: sourceHealth(),
  };
}
