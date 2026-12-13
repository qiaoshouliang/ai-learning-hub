import { aiConfig, chat } from "./llm.js";
import { getState, update } from "./store.js";

const BATCH_SIZE = 8;
const CONCURRENCY = 3;
const MAX_CACHED_TRANSLATIONS = 650;

const TRANSLATE_SYSTEM_PROMPT = `你是专业的 AI 与体育科技双语技术编辑。将输入 JSON 数组中每条资讯的标题（t）和摘要（s）准确、流畅地翻译为简体中文。
要求：
1. 保留核心专有名词、产品品牌与缩写（如 Transformer、LLM、RAG、Agent、YOLO、Supervision、Hudl Sportscode、Catapult、Dartfish、Hawk-Eye、SwingVision、WTT、arXiv 等），语句自然符合中文技术阅读习惯。
2. 若原标题形如 "@某人：..." 或 "owner/repo 发布 v1.2 - ..."，保留账号/仓库名与版本号，将其后的英文说明翻译为中文。
3. 若原摘要 s 为空字符串，输出 s 也保持 ""；若原摘要较长，用流畅准确的简体中文完整译出核心信息（控制在 220 字以内）。
4. 严格只输出合法的 JSON 数组，禁止输出 Markdown 代码块或任何解释文字，格式为：[{"id":"原id","t":"中文标题","s":"中文摘要"}]`;

const failedCounts = new Map();
let activeJob = null;
let lastError = "";

function countCjk(text) {
  return (String(text || "").match(/[\u4e00-\u9fff]/g) || []).length;
}

function countEnglishWords(text) {
  return (String(text || "").match(/[a-zA-Z]{2,}/g) || []).length;
}

export function textNeedsChinese(text, minWords = 2) {
  const clean = String(text || "").trim();
  if (!clean) return false;
  const words = countEnglishWords(clean);
  if (words < minWords) return false;
  const cjk = countCjk(clean);
  return cjk / (cjk + words) < 0.35;
}

export function itemNeedsTranslation(item, cached) {
  if (!item) return false;
  const titleNeeds = textNeedsChinese(item.title, 2);
  const summaryNeeds = textNeedsChinese(item.summary, 4);
  if (!titleNeeds && !summaryNeeds) return false;
  if (!cached) return true;
  if (titleNeeds && !cached.title) return true;
  if (summaryNeeds && !cached.summary) return true;
  return false;
}

export function localizeFeedItem(item, state = getState()) {
  const tr = state.translations?.[item.id];
  if (!tr || (!tr.title && !tr.summary)) {
    return {
      ...item,
      translated: false,
      needsTranslation: itemNeedsTranslation(item, null),
    };
  }
  const nextTitle = tr.title || item.title;
  const nextSummary = item.summary ? tr.summary || item.summary : "";
  return {
    ...item,
    title: nextTitle,
    summary: nextSummary,
    originalTitle: tr.title && tr.title !== item.title ? item.title : "",
    originalSummary: tr.summary && tr.summary !== item.summary ? item.summary : "",
    translated: true,
    needsTranslation: false,
  };
}

export function parseTranslationArray(rawText) {
  const text = String(rawText || "")
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("翻译输出未包含 JSON 数组");
  }
  const slice = text
    .slice(start, end + 1)
    .replace(/\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})/g, "\\\\");
  const parsed = JSON.parse(slice);
  if (!Array.isArray(parsed)) throw new Error("翻译结果不是数组");
  return parsed;
}

async function translateBatchOnce(batch) {
  const payload = batch.map((item) => ({
    id: item.id,
    t: String(item.title || "").slice(0, 240),
    s: String(item.summary || "").slice(0, 480),
  }));
  const raw = await chat(
    [
      { role: "system", content: TRANSLATE_SYSTEM_PROMPT },
      { role: "user", content: JSON.stringify(payload) },
    ],
    { maxTokens: Math.min(2600, 320 * batch.length), temperature: 0.15 },
  );
  const rows = parseTranslationArray(raw);
  const byId = new Map();
  for (const row of rows) {
    if (!row || typeof row !== "object" || !row.id) continue;
    const title = String(row.t || "").replace(/\s+/g, " ").trim().slice(0, 260);
    const summary = String(row.s || "").replace(/\s+/g, " ").trim().slice(0, 900);
    if (title) byId.set(String(row.id), { title, summary });
  }
  return byId;
}

async function translateBatchResilient(batch) {
  try {
    const result = await translateBatchOnce(batch);
    if (result.size > 0) return result;
    throw new Error("批量翻译返回为空");
  } catch (error) {
    lastError = error.message || String(error);
    if (batch.length <= 2) {
      for (const item of batch) {
        failedCounts.set(item.id, (failedCounts.get(item.id) || 0) + 1);
      }
      console.warn(`[translate] 小批次翻译失败 (${batch.length} 条)：`, lastError);
      return new Map();
    }
    const mid = Math.ceil(batch.length / 2);
    const [left, right] = await Promise.all([
      translateBatchResilient(batch.slice(0, mid)),
      translateBatchResilient(batch.slice(mid)),
    ]);
    return new Map([...left, ...right]);
  }
}

function saveBatchTranslations(resultMap) {
  if (!resultMap.size) return;
  const nowIso = new Date().toISOString();
  update((state) => {
    state.translations = state.translations || {};
    for (const [id, entry] of resultMap.entries()) {
      state.translations[id] = {
        title: entry.title,
        summary: entry.summary,
        at: nowIso,
      };
      failedCounts.delete(id);
    }
    const keys = Object.keys(state.translations);
    if (keys.length > MAX_CACHED_TRANSLATIONS) {
      const activeIds = new Set((state.feed.items || []).map((item) => item.id));
      const removable = keys
        .filter((key) => !activeIds.has(key))
        .sort(
          (a, b) =>
            new Date(state.translations[a]?.at || 0) - new Date(state.translations[b]?.at || 0),
        );
      const excess = keys.length - MAX_CACHED_TRANSLATIONS;
      for (const key of removable.slice(0, excess)) {
        delete state.translations[key];
      }
    }
  });
}

function pendingItems({ includeFailed = false } = {}) {
  const state = getState();
  const translations = state.translations || {};
  return (state.feed.items || []).filter((item) => {
    if (!itemNeedsTranslation(item, translations[item.id])) return false;
    if (!includeFailed && (failedCounts.get(item.id) || 0) >= 2) return false;
    return true;
  });
}

export function translationStatus() {
  const { apiKey, model } = aiConfig();
  const state = getState();
  const translations = state.translations || {};
  const items = state.feed.items || [];
  let needTotal = 0;
  let translatedCount = 0;
  for (const item of items) {
    const rawNeeds = itemNeedsTranslation(item, null);
    if (rawNeeds) {
      needTotal += 1;
      if (!itemNeedsTranslation(item, translations[item.id])) {
        translatedCount += 1;
      }
    }
  }
  return {
    enabled: Boolean(apiKey),
    model: apiKey ? model : "",
    translating: Boolean(activeJob),
    totalForeign: needTotal,
    translated: translatedCount,
    pending: Math.max(0, needTotal - translatedCount),
    lastError: activeJob ? "" : lastError,
  };
}

export async function translatePendingFeed({ maxItems = Infinity, forceRetryFailed = false } = {}) {
  const { apiKey } = aiConfig();
  if (!apiKey) {
    return { skipped: true, reason: "未配置 AI_API_KEY", ...translationStatus() };
  }
  if (forceRetryFailed) {
    failedCounts.clear();
    lastError = "";
  }
  if (activeJob) return activeJob;

  const queue = pendingItems({ includeFailed: forceRetryFailed }).slice(0, maxItems);
  if (!queue.length) {
    return { ok: true, translatedNow: 0, ...translationStatus() };
  }

  activeJob = (async () => {
    let translatedNow = 0;
    const batches = [];
    for (let index = 0; index < queue.length; index += BATCH_SIZE) {
      batches.push(queue.slice(index, index + BATCH_SIZE));
    }

    let cursor = 0;
    async function worker() {
      while (cursor < batches.length) {
        const batchIndex = cursor;
        cursor += 1;
        const batch = batches[batchIndex];
        if (!batch?.length) continue;
        const resultMap = await translateBatchResilient(batch);
        if (resultMap.size > 0) {
          saveBatchTranslations(resultMap);
          translatedNow += resultMap.size;
        }
      }
    }

    const workers = Array.from({ length: Math.min(CONCURRENCY, batches.length) }, () => worker());
    await Promise.all(workers);

    return {
      ok: true,
      translatedNow,
      ...translationStatus(),
    };
  })();

  try {
    return await activeJob;
  } finally {
    activeJob = null;
  }
}
