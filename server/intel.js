import { getFeed } from "./feed.js";
import { getState, update } from "./store.js";

const TOPIC_RULES = [
  {
    id: "detection",
    name: "目标检测",
    words: ["object detection", "detection", "yolo", "detr", "目标检测", "检测模型", "bounding box"],
  },
  {
    id: "segmentation",
    name: "图像分割",
    words: ["segmentation", "segment anything", "sam2", "sam 2", "分割", "mask"],
  },
  {
    id: "ocr",
    name: "OCR 与文档",
    words: ["ocr", "document ai", "text recognition", "文字识别", "文档理解"],
  },
  {
    id: "face",
    name: "人脸与生物识别",
    words: ["face recognition", "facial", "biometric", "人脸", "活体", "生物识别"],
  },
  {
    id: "multimodal",
    name: "视觉语言模型",
    words: ["multimodal", "vision language", "vlm", "gpt-4o", "gpt-5", "gemini", "多模态", "视觉语言"],
  },
  {
    id: "video",
    name: "视频理解",
    words: ["video understanding", "video model", "视频理解", "视频生成", "world model"],
  },
  {
    id: "3d",
    name: "3D 与具身视觉",
    words: ["3d vision", "nerf", "gaussian splatting", "point cloud", "具身", "机器人", "点云"],
  },
  {
    id: "edge",
    name: "端侧与部署",
    words: ["on-device", "edge ai", "quantization", "tensorrt", "端侧", "量化", "推理加速"],
  },
  {
    id: "generative",
    name: "视觉生成",
    words: ["diffusion", "image generation", "stable diffusion", "flux", "生成图像", "扩散模型"],
  },
];

function textOf(item) {
  return `${item.title || ""} ${item.summary || ""} ${item.sourceName || ""}`.toLowerCase();
}

function matchesWatch(entry, text) {
  const keys = [entry.name, ...(entry.keywords || []), ...(entry.accounts || [])]
    .map((value) => String(value || "").trim().toLowerCase())
    .filter(Boolean);
  return keys.some((key) => text.includes(key));
}

function topicHits(text) {
  return TOPIC_RULES.filter((topic) => topic.words.some((word) => text.includes(word.toLowerCase()))).map(
    (topic) => topic.id,
  );
}

function dayKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function intelPayload() {
  const state = getState();
  const watchlist = state.intel?.watchlist || [];
  const feed = getFeed({ limit: 300 });
  const active = watchlist.filter((entry) => entry.enabled !== false);
  const topicCounts = Object.fromEntries(TOPIC_RULES.map((topic) => [topic.id, 0]));
  const competitorStats = Object.fromEntries(watchlist.map((entry) => [entry.id, 0]));
  const matches = [];

  for (const item of feed.items) {
    const text = textOf(item);
    const hitCompetitors = active.filter((entry) => matchesWatch(entry, text)).map((entry) => entry.id);
    const topics = topicHits(text);
    for (const topic of topics) topicCounts[topic] += 1;
    if (!hitCompetitors.length && !topics.length) continue;
    for (const id of hitCompetitors) competitorStats[id] += 1;
    matches.push({
      ...item,
      competitors: hitCompetitors,
      topics,
      score: hitCompetitors.length * 4 + topics.length,
    });
  }

  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0);
  });

  const today = new Date().toISOString().slice(0, 10);
  const todayMatches = matches.filter((item) => dayKey(item.publishedAt) === today).length;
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
    matches: matches.slice(0, 80),
    topics,
    stats: {
      tracked: active.length,
      totalTracked: watchlist.length,
      matches: matches.length,
      todayMatches,
      lastFetched: feed.lastFetched,
    },
    note: "默认名单是图像识别行业示例，请改成你公司的真实竞品；关键词命中来自已同步的 X 与 RSS 资讯。",
  };
}

function slug(value, fallback) {
  const base = String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base.slice(0, 40) || fallback;
}

function cleanList(value, limit = 12) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((entry) => String(entry || "").trim()).filter(Boolean))]
    .slice(0, limit)
    .map((entry) => entry.slice(0, 60));
}

export function saveWatchlist(input) {
  const list = Array.isArray(input) ? input.slice(0, 20) : [];
  const seen = new Set();
  const watchlist = list
    .map((entry, index) => {
      const name = String(entry?.name || "").trim().slice(0, 40);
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
