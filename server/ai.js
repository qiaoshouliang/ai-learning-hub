import crypto from "node:crypto";
import { dateKey } from "./dates.js";
import { getFeedItem, getFeed } from "./feed.js";
import { getState, update } from "./store.js";

const API_KEY = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || "";
const BASE_URL = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
const MODEL = process.env.AI_MODEL || "gpt-4o-mini";
const TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 90_000);
const DISABLE_THINKING = process.env.AI_DISABLE_THINKING !== "false";
const DIGEST_VERSION = 2;

export function aiStatus() {
  return {
    enabled: Boolean(API_KEY),
    model: API_KEY ? MODEL : "",
    baseUrl: API_KEY ? BASE_URL : "",
  };
}

async function chat(messages, { maxTokens = 400, temperature = 0.3 } = {}) {
  if (!API_KEY) throw new Error("未配置 AI_API_KEY");
  const body = {
    model: MODEL,
    messages,
    max_tokens: maxTokens,
    temperature,
  };
  // Qwen reasoning models can spend the whole token budget on hidden
  // reasoning for a short summary. Turn it off for low-latency digests.
  if (DISABLE_THINKING && /^qwen/i.test(MODEL)) body.enable_thinking = false;
  const response = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`AI 接口 HTTP ${response.status}: ${detail.slice(0, 200)}`);
  }
  const data = await response.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("AI 返回为空");
  return text;
}

function fallbackSummary(item) {
  const raw = (item.summary || item.title || "").replace(/\s+/g, " ").trim();
  if (!raw) return "这条动态暂无摘要，点击原文查看详情。";
  const text = raw.length > 170 ? `${raw.slice(0, 170)}…` : raw;
  return text;
}

export async function summarizeItem(itemId, { force = false } = {}) {
  const state = getState();
  const cached = state.summaries?.[itemId];
  if (!force && cached && Date.now() - new Date(cached.at).getTime() < 7 * 24 * 60 * 60 * 1000) {
    return { ...cached, cached: true };
  }

  const item = getFeedItem(itemId);
  let text = "";
  let mode = "extractive";
  if (API_KEY) {
    try {
      text = await chat(
        [
          {
            role: "system",
            content:
              "你是严谨的 AI 行业分析师。用简体中文总结资讯。只基于给定内容，不编造。第一句说明发生了什么，第二句说明为什么重要或对学习者的启发。总字数不超过 90 字，只输出正文。",
          },
          {
            role: "user",
            content: `来源：${item.sourceName}\n标题：${item.title}\n内容：${(item.summary || "").slice(0, 1800)}`,
          },
        ],
        { maxTokens: 220, temperature: 0.2 },
      );
      mode = "ai";
    } catch (error) {
      text = fallbackSummary(item);
      mode = "extractive";
      console.warn("[ai] 摘要失败，使用原文摘录：", error.message);
    }
  } else {
    text = fallbackSummary(item);
  }

  const record = { text, mode, at: new Date().toISOString() };
  update((current) => {
    current.summaries = current.summaries || {};
    current.summaries[itemId] = record;
  });
  return { ...record, cached: false };
}

function fallbackDigest(items) {
  const lines = items.slice(0, 6).map((item) => {
    return `- **${item.category}**｜[${item.title}](${item.link}) · ${item.sourceName}`;
  });
  return `${lines.join("\n")}\n\n> 当前为规则摘要，按来源与分类整理。配置 AI_API_KEY 后可生成中文分析与学习建议。`;
}

export async function dailyDigest({ force = false } = {}) {
  const state = getState();
  const today = dateKey(new Date(), state.profile.timezone);
  const items = getFeed({ limit: 50 }).items.filter((item) => {
    const age = Date.now() - new Date(item.publishedAt).getTime();
    return age < 1000 * 60 * 60 * 72;
  });
  const chosen = (items.length ? items : getFeed({ limit: 8 }).items).slice(0, 8);
  const key = chosen.map((item) => item.id).join(",");
  const cached = state.digest;
  if (!force && cached && cached.date === today && cached.key === key && cached.version === DIGEST_VERSION) {
    return { ...cached, cached: true };
  }
  if (!chosen.length) {
    return {
      date: today,
      text: "资讯还没有同步。点击「刷新」获取最新 AI 动态。",
      mode: "empty",
      cached: false,
      key,
      at: new Date().toISOString(),
    };
  }

  let text = "";
  let mode = "extractive";
  if (API_KEY) {
    const material = chosen
      .map(
        (item, index) =>
          `${index + 1}. [${item.sourceName}｜${item.category}] ${item.title}\n${(item.summary || "").slice(0, 500)}`,
      )
      .join("\n\n");
    try {
      text = await chat(
        [
          {
            role: "system",
            content:
              "你是 AI 行业分析师，为一位正在系统学习 AI 的读者写每日简报。从给定资讯中挑选最值得关注的 3-5 条，用简体中文输出 Markdown：每条一个短标题 + 两句话（发生了什么、为什么值得关注），并保留来源名称。最后用一句话给出今天的学习建议。不要编造，不要重复原文长句，总字数 400 字以内。",
          },
          { role: "user", content: material },
        ],
        { maxTokens: 700, temperature: 0.3 },
      );
      mode = "ai";
    } catch (error) {
      console.warn("[ai] 简报生成失败：", error.message);
      text = fallbackDigest(chosen);
    }
  } else {
    text = fallbackDigest(chosen);
  }

  const record = {
    date: today,
    text,
    mode,
    key,
    version: DIGEST_VERSION,
    at: new Date().toISOString(),
    hash: crypto.createHash("sha1").update(key).digest("hex").slice(0, 10),
  };
  update((current) => {
    current.digest = record;
  });
  return { ...record, cached: false };
}
