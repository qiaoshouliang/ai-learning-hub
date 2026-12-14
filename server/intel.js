import { dateKey } from "./dates.js";
import { getFeed } from "./feed.js";
import {
  isMilitaryCatapultNoise,
  listLast30DaysReports,
  withinTimeWindow,
} from "./last30days.js";
import { DEFAULT_WATCHLIST, getState, update } from "./store.js";

export const TOPIC_RULES = [
  {
    id: "tactical-video",
    name: "技战术视频分析",
    words: [
      "sportscode",
      "video analysis",
      "tactical analysis",
      "tactical",
      "video tagging",
      "match analysis",
      "auto-clipping",
      "coaching",
      "highlight",
      "技战术",
      "视频分析",
      "自动剪辑",
      "比赛复盘",
      "打标",
    ],
  },
  {
    id: "racket-tt",
    name: "乒乓球与球拍运动",
    words: [
      "table tennis",
      "ping pong",
      "ping-pong",
      "racket",
      "racquet",
      "badminton",
      "tennis",
      "pickleball",
      "rally",
      "spin",
      "next-shot",
      "wtt",
      "ittf",
      "乒乓",
      "球拍",
      "羽毛球",
      "网球",
      "旋转",
      "落点",
      "挥拍",
      "回合",
    ],
  },
  {
    id: "tracking",
    name: "球路与多目标追踪",
    words: [
      "ball tracking",
      "player tracking",
      "multi-object tracking",
      "object tracking",
      "point tracks",
      "mot",
      "bytetrack",
      "optical tracking",
      "trajectory",
      "hawk-eye",
      "hawkeye",
      "homography",
      "目标跟踪",
      "多目标追踪",
      "球路",
      "轨迹",
      "鹰眼",
    ],
  },
  {
    id: "pose-biomech",
    name: "姿态估计与动作生物力学",
    words: [
      "pose estimation",
      "human pose",
      "6d pose",
      "keypoint",
      "skeleton",
      "action recognition",
      "motion-capture",
      "motion capture",
      "biomechanics",
      "kinematics",
      "姿态估计",
      "骨骼关键点",
      "动作识别",
      "生物力学",
      "动作捕捉",
    ],
  },
  {
    id: "detection-seg",
    name: "目标检测与场地分割",
    words: [
      "object detection",
      "yolo",
      "detr",
      "segmentation",
      "segment anything",
      "sam 2",
      "sam2",
      "supervision",
      "court detection",
      "目标检测",
      "图像分割",
      "场地识别",
    ],
  },
  {
    id: "athlete-wearable",
    name: "运动表现与可穿戴",
    words: [
      "athlete monitoring",
      "athlete",
      "wearable",
      "load management",
      "injury",
      "gps",
      "grip pressure",
      "sports performance",
      "运动表现",
      "可穿戴",
      "运动负荷",
      "伤病",
      "体能",
    ],
  },
  {
    id: "ai-camera-edge",
    name: "智能场馆相机与端侧推理",
    words: [
      "automated production",
      "ai camera",
      "broadcast",
      "on-device",
      "edge ai",
      "quantization",
      "tensorrt",
      "rdk",
      "real-time",
      "自动跟拍",
      "智能场馆",
      "赛事制播",
      "端侧",
      "量化",
      "实时推理",
    ],
  },
  {
    id: "multimodal-vlm",
    name: "视频理解与多模态大模型",
    words: [
      "video understanding",
      "sports multimodal",
      "sportsmm",
      "multimodal",
      "vision language",
      "vlm",
      "video motion",
      "视频理解",
      "多模态",
      "视觉语言",
    ],
  },
];

export const WATCHLIST_PRESETS = [
  {
    id: "sports-all",
    name: "体育科技全量矩阵",
    description: "涵盖技战术视频（Sportscode/Catapult/Dartfish）、乒乓球与球拍 AI、鹰眼追踪与自动跟拍",
    items: DEFAULT_WATCHLIST,
  },
  {
    id: "tactical-video",
    name: "技战术视频分析 (Sportscode 类)",
    description: "聚焦职业队视频拆解、事件编码打标、多机位同步与运动生物力学工具",
    items: DEFAULT_WATCHLIST.filter((entry) =>
      [
        "hudl-sportscode",
        "catapult-sports",
        "dartfish",
        "nacsport-spiideo",
        "kinovea",
        "veo-pixellot",
        "genius-second-spectrum",
      ].includes(entry.id),
    ),
  },
  {
    id: "table-tennis-racket",
    name: "乒乓球与球拍运动 AI",
    description: "聚焦 WTT/ITTF 乒乓球技战术分析、落点与旋转追踪、发球机器人、鹰眼 TTR 与端侧测速司线",
    items: DEFAULT_WATCHLIST.filter((entry) =>
      ["stupa-tt", "pongbot-tt", "hawkeye-sony", "swingvision", "dartfish", "kinovea", "sports-cv-stack"].includes(
        entry.id,
      ),
    ),
  },
  {
    id: "sports-cv",
    name: "运动视觉底层算法与开源栈",
    description: "聚焦 YOLO 检测姿态、Supervision 球场单应性投影、多目标跟踪与赛事光学追踪",
    items: DEFAULT_WATCHLIST.filter((entry) =>
      ["sports-cv-stack", "hawkeye-sony", "genius-second-spectrum", "veo-pixellot", "swingvision"].includes(entry.id),
    ),
  },
];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const REGEX_CACHE = new Map();

export function matchesTerm(text, rawTerm) {
  const term = String(rawTerm || "").trim().replace(/^@+/, "");
  if (!term) return false;
  const lower = term.toLowerCase();
  // CJK terms match cleanly by substring; ASCII terms use word boundaries to prevent
  // false positives such as "ocr" matching "democrat" or "wtt" matching "kilowatt".
  if (/[\u4e00-\u9fff]/.test(lower)) {
    return text.includes(lower);
  }
  let regex = REGEX_CACHE.get(lower);
  if (!regex) {
    regex = new RegExp(`(?<![a-z0-9])${escapeRegExp(lower)}(?![a-z0-9])`, "i");
    REGEX_CACHE.set(lower, regex);
  }
  return regex.test(text);
}

function textOf(item) {
  return `${item.title || ""} ${item.summary || ""} ${item.originalTitle || ""} ${item.originalSummary || ""} ${item.sourceName || ""} ${item.author || ""}`.toLowerCase();
}

function matchesWatch(entry, text) {
  const keys = [entry.name, ...(entry.keywords || []), ...(entry.accounts || [])]
    .map((value) => String(value || "").trim())
    .filter(Boolean);
  return keys.some((key) => matchesTerm(text, key));
}

function topicHits(text) {
  return TOPIC_RULES.filter((topic) => topic.words.some((word) => matchesTerm(text, word))).map((topic) => topic.id);
}

function localDayKey(value, timeZone) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return dateKey(date, timeZone);
}

export function intelPayload({ window = "all", sort = "signal" } = {}) {
  const state = getState();
  const nowMs = Date.now();
  const tz = state.profile?.timezone || "Asia/Shanghai";
  const watchlist = state.intel?.watchlist || [];
  const feed = getFeed({ limit: 450, window: "all", sort: "latest" });
  const active = watchlist.filter((entry) => entry.enabled !== false);
  const topicCounts = Object.fromEntries(TOPIC_RULES.map((topic) => [topic.id, 0]));
  const competitorStats = Object.fromEntries(watchlist.map((entry) => [entry.id, 0]));
  const allMatches = [];

  const sportsSources = new Set([
    "bing-sports-competitors",
    "bing-table-tennis-ai",
    "gh-trending-sports-cv",
    "sportspro",
    "frontofficesports",
    "arxiv-sports-cv",
    "arxiv-racket-tactical",
    "x-sports-tech",
  ]);

  for (const item of feed.items) {
    if (isMilitaryCatapultNoise(item.title, item.summary)) continue;
    const text = textOf(item);
    const hitCompetitors = active.filter((entry) => matchesWatch(entry, text)).map((entry) => entry.id);
    const topics = topicHits(text);
    if (!hitCompetitors.length && !topics.length) continue;

    const inWindow = withinTimeWindow(item.publishedAt, window, nowMs);
    if (inWindow) {
      for (const topic of topics) topicCounts[topic] += 1;
      for (const id of hitCompetitors) competitorStats[id] += 1;
    }

    const isSportsSource = sportsSources.has(item.sourceId);
    const heat = Number(item.heatScore || 0);
    const score = Math.min(
      100,
      Math.round(hitCompetitors.length * 24 + topics.length * 8 + heat * 0.55 + (isSportsSource ? 8 : 0)),
    );
    allMatches.push({
      ...item,
      competitors: hitCompetitors,
      topics,
      score,
    });
  }

  const windowCounts = {
    "24h": allMatches.filter((m) => withinTimeWindow(m.publishedAt, "24h", nowMs)).length,
    "7d": allMatches.filter((m) => withinTimeWindow(m.publishedAt, "7d", nowMs)).length,
    "30d": allMatches.filter((m) => withinTimeWindow(m.publishedAt, "30d", nowMs)).length,
    all: allMatches.length,
  };

  const matches = allMatches.filter((item) => withinTimeWindow(item.publishedAt, window, nowMs));

  matches.sort((a, b) => {
    if (sort === "latest") {
      return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0);
    }
    if (sort === "heat") {
      if ((b.heatScore || 0) !== (a.heatScore || 0)) return (b.heatScore || 0) - (a.heatScore || 0);
      return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0);
    }
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0);
  });

  const today = dateKey(new Date(), tz);
  const todayMatches = allMatches.filter((item) => localDayKey(item.publishedAt, tz) === today).length;
  const competitorHitTotal = matches.filter((item) => item.competitors.length > 0).length;
  const topics = TOPIC_RULES.map((topic) => ({
    id: topic.id,
    name: topic.name,
    count: topicCounts[topic.id],
  })).sort((a, b) => b.count - a.count);

  return {
    watchlist: watchlist.map((entry) => ({
      ...entry,
      mentions: competitorStats[entry.id] || 0,
    })),
    presets: WATCHLIST_PRESETS.map(({ id, name, description, items }) => ({
      id,
      name,
      description,
      count: items.length,
    })),
    matches: matches.slice(0, 120),
    topics,
    reports: listLast30DaysReports(),
    windowCounts,
    stats: {
      tracked: active.length,
      totalTracked: watchlist.length,
      matches: matches.length,
      totalMatchesAll: allMatches.length,
      last30dMatches: windowCounts["30d"],
      competitorMatches: competitorHitTotal,
      todayMatches,
      lastFetched: feed.lastFetched,
    },
    note:
      "已融合 last30days 多源脉冲情报法：综合必应新闻近30天竞品追踪、Hacker News 社区热议、Hugging Face 高赞论文、GitHub 近30天活跃开源仓、arXiv 与专业体育媒体，按「相关性 + 社区真实互动 + 30天时效衰减」动态评分。",
  };
}

function slug(value, fallback) {
  const base = String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base.slice(0, 40) || fallback;
}

function cleanList(value, limit = 16) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((entry) => String(entry || "").trim()).filter(Boolean))]
    .slice(0, limit)
    .map((entry) => entry.slice(0, 60));
}

export function saveWatchlist(input) {
  const list = Array.isArray(input) ? input.slice(0, 30) : [];
  const seen = new Set();
  const watchlist = list
    .map((entry, index) => {
      const name = String(entry?.name || "").trim().slice(0, 48);
      if (!name) return null;
      let id = slug(entry?.id || name, `watch-${index + 1}`);
      while (seen.has(id)) id = `${id}-${index + 1}`;
      seen.add(id);
      const color = /^#[0-9a-f]{6}$/i.test(entry?.color || "") ? entry.color : "#38bdf8";
      return {
        id,
        name,
        category: String(entry?.category || "竞品").trim().slice(0, 24) || "竞品",
        keywords: cleanList(entry?.keywords),
        accounts: cleanList(entry?.accounts),
        color,
        enabled: entry?.enabled !== false,
      };
    })
    .filter(Boolean);

  update((state) => {
    state.intel = {
      ...(state.intel || {}),
      watchlist,
      updatedAt: new Date().toISOString(),
    };
  });
  return intelPayload();
}

export function applyWatchlistPreset(presetId, { mode = "replace" } = {}) {
  const preset = WATCHLIST_PRESETS.find((item) => item.id === presetId);
  if (!preset) throw new Error("预设模板不存在");
  if (mode === "merge") {
    const current = getState().intel?.watchlist || [];
    const existingIds = new Set(current.map((entry) => entry.id));
    const merged = [
      ...current,
      ...preset.items.filter((entry) => !existingIds.has(entry.id)),
    ];
    return saveWatchlist(merged);
  }
  return saveWatchlist(preset.items);
}
