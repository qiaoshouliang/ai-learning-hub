import crypto from "node:crypto";
import { dateKey } from "./dates.js";
import { getFeedItem, getFeed } from "./feed.js";
import { aiConfig, aiStatus, chat } from "./llm.js";
import { getState, update } from "./store.js";

export { aiStatus };

const DIGEST_VERSION = 2;

function fallbackSummary(item) {
  const raw = (item.summary || item.title || "").replace(/\s+/g, " ").trim();
  if (!raw) return "这条动态暂无摘要，点击原文查看详情。";
  return raw.length > 170 ? `${raw.slice(0, 170)}…` : raw;
}

export async function summarizeItem(itemId, { force = false } = {}) {
  const state = getState();
  const cached = state.summaries?.[itemId];
  if (!force && cached && Date.now() - new Date(cached.at).getTime() < 7 * 24 * 60 * 60 * 1000) {
    return { ...cached, cached: true };
  }

  const item = getFeedItem(itemId);
  const { apiKey } = aiConfig();
  let text = "";
  let mode = "extractive";
  if (apiKey) {
    try {
      text = await chat(
        [
          {
            role: "system",
            content:
              "你是严谨的 AI 与体育科技行业分析师。用简体中文总结资讯。只基于给定内容，不编造。第一句说明核心进展或产品动态，第二句说明为什么值得关注（对技术学习或体育视觉产品的启发）。总字数不超过 110 字，只输出正文。",
          },
          {
            role: "user",
            content: `来源：${item.sourceName}\n标题：${item.title}\n内容：${(item.summary || "").slice(0, 1800)}`,
          },
        ],
        { maxTokens: 240, temperature: 0.2 },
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
  const items = getFeed({ limit: 60 }).items.filter((item) => {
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
      text: "资讯还没有同步。点击「刷新」获取最新 AI 与体育科技动态。",
      mode: "empty",
      cached: false,
      key,
      at: new Date().toISOString(),
    };
  }

  const { apiKey } = aiConfig();
  let text = "";
  let mode = "extractive";
  if (apiKey) {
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
              "你是 AI 与体育科技行业分析师，为一位正在系统学习 AI 并关注体育视觉/技战术分析产品的读者写每日简报。从给定资讯中挑选最值得关注的 3-5 条，用简体中文输出 Markdown：每条一个短标题 + 两句话（发生了什么、为什么值得关注），并保留来源名称。最后用一句话给出今天的学习建议。不要编造，不要重复原文长句，总字数 420 字以内。",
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
