import crypto from "node:crypto";
import { lessonById } from "./content/index.js";
import { aiConfig, chat } from "./llm.js";
import { addXp, getState, update } from "./store.js";

function makeId(prefix = "m") {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
}

function sanitizeSourceUrl(raw) {
  const value = String(raw || "").trim().slice(0, 1000);
  if (!value) return "";
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // ignore invalid source URL
  }
  return "";
}

function stripMarkdownForCard(md) {
  return String(md || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_`~|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);
}

export function getLessonTutorData(lessonId) {
  const state = getState();
  return {
    messages: state.tutorChats?.[lessonId] || [],
    supplements: state.supplements?.[lessonId] || [],
  };
}

export async function askLessonTutor(lessonId, { question, quote = "" } = {}) {
  const lesson = lessonById.get(lessonId);
  if (!lesson) throw new Error("课程不存在");
  const cleanQuestion = String(question || "").trim().slice(0, 1500);
  const cleanQuote = String(quote || "").trim().slice(0, 600);
  if (!cleanQuestion) throw new Error("请输入你想提问的问题");

  const { apiKey } = aiConfig();
  if (!apiKey) {
    throw new Error("尚未配置 AI_API_KEY，请在服务端 .env 配置大模型密钥后再使用 AI 随堂答疑");
  }

  const state = getState();
  const history = (state.tutorChats?.[lessonId] || []).slice(-8);
  const existingSupplements = (state.supplements?.[lessonId] || [])
    .map((item) => item.title)
    .slice(0, 8);

  const systemPrompt = `你是「AI 学习工作台」的随堂一对一导师。学习者正在学习《${lesson.stageTitle} · ${lesson.title}》（${lesson.subtitle}）。
学习者背景：当前水平=${state.profile?.level || "beginner"}，学习目标="${state.profile?.goal || "掌握 AI 技术并落地应用"}"。

【本课核心目标】
${(lesson.objectives || []).map((item, idx) => `${idx + 1}. ${item}`).join("\n")}

【本课教材正文摘录】
${String(lesson.content || "").slice(0, 4800)}
${existingSupplements.length ? `\n【本课已沉淀的补充知识点】\n${existingSupplements.join("；")}` : ""}

回答准则：
1. 紧扣本课上下文，直击学习者的疑惑，不要说空泛套话。
2. 先用一两句直觉或贴切类比（合适时可结合图像识别、体育视频分析或日常工程场景）点破本质，再给出清晰原理、步骤或简短代码示例。
3. 使用结构清晰的简体中文 Markdown（小标题请使用二级“##”或三级“###”，不要使用一级大标题“#”；加粗关键概念，必要时配代码块），篇幅适中（一般 150–450 字），方便学习者理解后一键沉淀进课程讲义。
4. 数学公式请使用标准 LaTeX 语法：行内公式用 \`$...$\`（如 \`$u_i = \\frac{1}{\\sigma_i} W v_i$\`），独立公式块用 \`$$...$$\`（起始和结束 \`$$\` 各独占一行）。
5. 当你在解释核心公式推导、几何直觉或系统架构原理，且下述图解库中有高度契合的交互图时，可以在合适段落后**单独成块**插入一条图解标记（每次回答最多 1 张，前后各留空行，严格使用 \`~~~visual\` 独立围栏包裹精确 key：先独占一行写 \`~~~visual\`，下一行写 key，再下一行写 \`~~~\`）：
可用 key：\`svd-geometry\`（SVD 奇异值几何与 LoRA 低秩分解）、\`sampling-temp\`（Temperature/Top-K/Top-P 采样分布）、\`cross-entropy\`（信息论惊讶度与交叉熵惩罚）、\`numpy-broadcast\`（张量形状与广播对齐）、\`gradient-valley\`（梯度下降与狭长峡谷动量）、\`sigmoid-cost\`（Sigmoid/交叉熵导数与代价阈值）、\`l1-l2-geometry\`（L1 菱形稀疏解 vs L2 圆形收缩）、\`pr-roc-imbalance\`（极度不平衡下 ROC vs PR 幻觉）、\`gbdt-residual\`（GBDT 残差树拟合与 SHAP 归因）、\`residual-backprop\`（反向传播与残差高速路）、\`amp-accum\`（BF16/FP16 混合精度与梯度累积）、\`depthwise-conv\`（深度可分离卷积与感受野）、\`qkv-causal\`（QKV 注意力热图与因果掩码）、\`lora-dpo\`（LoRA 低秩旁路与 DPO 偏好对齐）、\`rope-gqa-moe\`（RoPE 旋转/GQA 共享/MoE 稀疏路由）、\`grpo-rlvr\`（GRPO 组内相对优势与 RLVR 验证）、\`hybrid-rrf\`（BM25+稠密向量与 RRF 混合重排）、\`prefix-cache\`（KV Prefix Caching 命中与量化）、\`context-memory\`（上下文腐烂与记忆分层）、\`mcp-topology\`（MCP 协议与多智能体拓扑）、\`camera-vit\`（ViT 图像切块与双目视差三角测距）、\`yolo-sahi-sam\`（YOLO 多尺度/SAHI 切片/SAM 分割）、\`pose-one-euro\`（骨骼姿态与 1€ 自适应低通滤波）、\`rectified-flow\`（Rectified Flow 直线采样轨迹）、\`vla-chunk\`（VLA 视觉语言动作与 Action Chunking）、\`paged-attention\`（PagedAttention KV 块与并发调度）、\`edge-pipeline\`（TensorRT INT8 端侧流水线与零拷贝）、\`safety-guardrail\`（防注入/PII 脱敏/预算熔断护栏）、\`vectors\`（词嵌入空间与余弦相似度）、\`tracking\`（Kalman/ByteTrack 运动轨迹追踪）、\`homography\`（场地单应性投影变换）。`;

  const userContent = cleanQuote
    ? `我在读到本课这段内容时有疑问：\n> ${cleanQuote.replace(/\n+/g, "\n> ")}\n\n我的问题：${cleanQuestion}`
    : cleanQuestion;

  const llmMessages = [
    { role: "system", content: systemPrompt },
    ...history.map((entry) => ({
      role: entry.role === "assistant" ? "assistant" : "user",
      content: entry.quote
        ? `[引用原文：${entry.quote}]\n${entry.content}`
        : entry.content,
    })),
    { role: "user", content: userContent },
  ];

  const answer = await chat(llmMessages, { maxTokens: 1500, temperature: 0.3 });
  const nowIso = new Date().toISOString();
  const userMessage = {
    id: makeId("u"),
    role: "user",
    content: cleanQuestion,
    quote: cleanQuote,
    at: nowIso,
  };
  const assistantMessage = {
    id: makeId("a"),
    role: "assistant",
    content: answer,
    question: cleanQuestion,
    quote: cleanQuote,
    supplementedId: null,
    at: new Date().toISOString(),
  };

  update((current) => {
    current.tutorChats = current.tutorChats || {};
    const list = current.tutorChats[lessonId] || [];
    list.push(userMessage, assistantMessage);
    current.tutorChats[lessonId] = list.slice(-40);
  });

  return {
    userMessage,
    assistantMessage,
    messages: getState().tutorChats[lessonId],
  };
}

export function clearLessonChat(lessonId) {
  const lesson = lessonById.get(lessonId);
  if (!lesson) throw new Error("课程不存在");
  update((current) => {
    if (current.tutorChats) delete current.tutorChats[lessonId];
  });
  return { ok: true, messages: [] };
}

export function deleteLessonChatMessage(lessonId, messageId) {
  const lesson = lessonById.get(lessonId);
  if (!lesson) throw new Error("课程不存在");
  const targetId = String(messageId || "").trim();
  if (!targetId) throw new Error("答疑记录标识无效");

  let removedIds = [];
  update((current) => {
    const list = current.tutorChats?.[lessonId] || [];
    const index = list.findIndex((item) => item.id === targetId);
    if (index === -1) return;

    const removeSet = new Set([targetId]);
    if (list[index].role === "assistant" && index > 0 && list[index - 1]?.role === "user") {
      removeSet.add(list[index - 1].id);
    } else if (
      list[index].role === "user" &&
      index + 1 < list.length &&
      list[index + 1]?.role === "assistant"
    ) {
      removeSet.add(list[index + 1].id);
    }

    removedIds = [...removeSet];
    const remaining = list.filter((item) => !removeSet.has(item.id));
    if (remaining.length > 0) {
      current.tutorChats[lessonId] = remaining;
    } else if (current.tutorChats) {
      delete current.tutorChats[lessonId];
    }
  });

  return {
    ok: true,
    removed: removedIds.length > 0,
    removedIds,
    messages: getState().tutorChats?.[lessonId] || [],
  };
}

const LATEX_CMD_AFTER_JSON_ESCAPE_RE =
  /^(?:b(?:egin|eta|ig[lr]?|ar|f|oldsymbol|inom|oxed|mod)\b|f[a-zA-Z]+|n(?:abla|eq|exists|ot\b|u\b|orm|ewline|parallel)|r(?:ight|ho|angle|ceil|floor)|t(?:ext|imes|heta|au|op|ilde|anh|riangle|hin|quad|o(?![a-zA-Z0-9])))/;

function fixLatexBackslashesInJsonSlice(rawSlice) {
  let out = "";
  let inString = false;
  for (let i = 0; i < rawSlice.length; i += 1) {
    const ch = rawSlice[i];
    if (!inString) {
      if (ch === '"') inString = true;
      out += ch;
      continue;
    }
    if (ch === '"') {
      inString = false;
      out += ch;
      continue;
    }
    if (ch === "\\") {
      const next = rawSlice[i + 1] || "";
      if (next === "\\" || next === '"' || next === "/") {
        out += ch + next;
        i += 1;
        continue;
      }
      if (next === "u" && /^[0-9a-fA-F]{4}$/.test(rawSlice.slice(i + 2, i + 6))) {
        out += rawSlice.slice(i, i + 6);
        i += 5;
        continue;
      }
      if ("bfnrt".includes(next)) {
        const rest = rawSlice.slice(i + 1, i + 24);
        if (LATEX_CMD_AFTER_JSON_ESCAPE_RE.test(rest)) {
          out += "\\\\";
          continue;
        }
        out += ch + next;
        i += 1;
        continue;
      }
      out += "\\\\";
      continue;
    }
    out += ch;
  }
  return out;
}

function hasCorruptedLatexControl(value) {
  if (typeof value === "string") {
    return (
      /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value) ||
      /\t(?:ext|imes|heta|au|op|ilde|anh|riangle|hin|quad|o(?![a-zA-Z0-9]))/.test(value) ||
      /\n(?:abla|eq|exists|u\b|orm)/.test(value)
    );
  }
  if (Array.isArray(value)) return value.some(hasCorruptedLatexControl);
  if (value && typeof value === "object") {
    return Object.values(value).some(hasCorruptedLatexControl);
  }
  return false;
}

export function parseDistilledJson(rawText) {
  const text = String(rawText || "")
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("未找到 JSON 对象");
  }
  const rawSlice = text.slice(start, end + 1);
  try {
    const direct = JSON.parse(rawSlice);
    if (!hasCorruptedLatexControl(direct)) {
      return direct;
    }
  } catch {
    // fallback to LaTeX backslash repair
  }
  return JSON.parse(fixLatexBackslashesInJsonSlice(rawSlice));
}

async function distillQA({ lesson, question, answer, quote }) {
  const { apiKey } = aiConfig();
  if (!apiKey) {
    return {
      title: String(question || "课堂补充笔记").slice(0, 36),
      markdown: answer,
      keyPoint: String(question || "").slice(0, 48),
      card: null,
    };
  }

  try {
    const raw = await chat(
      [
        {
          role: "system",
          content: `你是严谨的 AI 教材主编。学习者在学习《${lesson.title}》时通过问答弄懂了一个疑点，现在要把这段问答提炼成一段永久嵌入课程正文的「补充讲义模块」。
要求：
1. 去除对话寒暄口吻（如“你问得很好”、“简单来说”），改写为像正式优秀教材一样清晰、精炼、逻辑严密的补充章节。
2. 保留关键公式（使用标准 \`$...$\` / \`$$...$$\` LaTeX，JSON 字符串内所有反斜杠须双写为 \`\\\\\`）、代码片段或直观类比，使用 Markdown 排版（内部可使用加粗、列表、代码块，不要重复输出一级/二级总标题）。
3. 提炼一句 45 字以内的核心要点（keyPoint），以及一张用于间隔复习的抽认卡（card.front 为自测提问，card.back 为 80 字以内的核心答案）。
4. 严格只输出合法 JSON 对象，格式如下：
{"title":"补充知识点标题（10-26字）","markdown":"提炼后的教材级 Markdown 正文","keyPoint":"一句话核心要点","card":{"front":"复习自测问题","back":"简明标准答案"}}`,
        },
        {
          role: "user",
          content: `${quote ? `关联原文：${quote}\n` : ""}学习者提问：${question}\n导师解答：\n${answer}`,
        },
      ],
      { maxTokens: 1000, temperature: 0.2 },
    );
    const parsed = parseDistilledJson(raw);
    const title = String(parsed.title || question || "补充知识点").trim().slice(0, 60);
    const markdown = String(parsed.markdown || answer).trim().slice(0, 6000);
    const keyPoint = String(parsed.keyPoint || "").trim().slice(0, 120);
    const front = String(parsed.card?.front || "").trim().slice(0, 180);
    const back = String(parsed.card?.back || "").trim().slice(0, 320);
    return {
      title: title || "补充知识点",
      markdown: markdown || answer,
      keyPoint,
      card: front && back ? { front, back } : null,
    };
  } catch (error) {
    console.warn("[tutor] 结构化提炼回退为原解答：", error.message);
    const cleanQ = String(question || "问答补充解析").replace(/[？?]+$/, "").slice(0, 40);
    return {
      title: `补充解析：${cleanQ}`,
      markdown: answer,
      keyPoint: "",
      card: question
        ? {
            front: String(question).slice(0, 160),
            back: String(answer).replace(/[#*`>\n]+/g, " ").trim().slice(0, 220),
          }
        : null,
    };
  }
}

export async function createLessonSupplement(
  lessonId,
  {
    messageId,
    title,
    markdown,
    keyPoint = "",
    quote = "",
    sourceUrl = "",
    sourceTitle = "",
    kind = "",
    createCard,
  } = {},
) {
  const lesson = lessonById.get(lessonId);
  if (!lesson) throw new Error("课程不存在");

  const state = getState();
  const chatList = state.tutorChats?.[lessonId] || [];
  const existingList = state.supplements?.[lessonId] || [];

  const cleanSourceUrl = sanitizeSourceUrl(sourceUrl);
  const cleanSourceTitle = String(sourceTitle || "").trim().slice(0, 140);
  const resolvedKind = messageId ? "tutor" : kind === "web" || cleanSourceUrl ? "web" : "manual";

  let distilled;
  let linkedMsg = null;

  if (messageId) {
    const msgIndex = chatList.findIndex((item) => item.id === messageId && item.role === "assistant");
    if (msgIndex === -1) throw new Error("未找到对应的答疑记录");
    linkedMsg = chatList[msgIndex];
    if (linkedMsg.supplementedId) {
      const already = existingList.find((item) => item.id === linkedMsg.supplementedId);
      if (already) {
        return { supplement: already, supplements: existingList, alreadyExists: true, xpGained: 0 };
      }
    }
    const prevUser = msgIndex > 0 && chatList[msgIndex - 1]?.role === "user" ? chatList[msgIndex - 1] : null;
    const question = linkedMsg.question || prevUser?.content || "课堂追问";
    const usedQuote = linkedMsg.quote || prevUser?.quote || quote || "";
    distilled = await distillQA({
      lesson,
      question,
      answer: linkedMsg.content,
      quote: usedQuote,
    });
    distilled.quote = usedQuote;
    distilled.question = question;
  } else {
    const cleanTitle = String(title || "").trim().slice(0, 120);
    const cleanMd = String(markdown || "").trim().slice(0, 50_000);
    if (!cleanTitle || !cleanMd) throw new Error("请填写补充标题与内容");
    const shouldCreateCard =
      typeof createCard === "boolean" ? createCard : resolvedKind === "manual";
    const backText = stripMarkdownForCard(cleanMd) || cleanTitle;
    distilled = {
      title: cleanTitle,
      markdown: cleanMd,
      keyPoint: String(keyPoint || "").trim().slice(0, 160),
      quote: String(quote || "").trim().slice(0, 600),
      question: "",
      card: shouldCreateCard
        ? {
            front: `${lesson.title}：${cleanTitle}`,
            back: backText,
          }
        : null,
    };
  }

  const nowIso = new Date().toISOString();
  const supplement = {
    id: makeId("sup"),
    kind: resolvedKind,
    title: distilled.title,
    question: distilled.question || "",
    quote: distilled.quote || "",
    markdown: distilled.markdown,
    keyPoint: distilled.keyPoint || "",
    sourceUrl: messageId ? "" : cleanSourceUrl,
    sourceTitle: messageId ? "" : cleanSourceTitle,
    card: distilled.card,
    sourceMessageId: messageId || null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let xpGained = 0;
  update((current) => {
    current.supplements = current.supplements || {};
    const list = current.supplements[lessonId] || [];
    list.push(supplement);
    current.supplements[lessonId] = list.slice(-30);

    if (messageId && current.tutorChats?.[lessonId]) {
      const target = current.tutorChats[lessonId].find((item) => item.id === messageId);
      if (target) target.supplementedId = supplement.id;
    }

    if (supplement.card?.front && supplement.card?.back) {
      const reviewKey = `supp:${lessonId}:${supplement.id}`;
      current.reviews[reviewKey] = {
        lessonId,
        supplementId: supplement.id,
        ease: 2.5,
        interval: 1,
        due: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        reps: 0,
        lapses: 0,
        createdAt: nowIso,
      };
    }

    xpGained = addXp(5, current.profile?.timezone || "Asia/Shanghai");
  });

  return {
    supplement,
    supplements: getState().supplements[lessonId],
    messages: getState().tutorChats?.[lessonId] || [],
    reviewCardAdded: Boolean(supplement.card),
    xpGained,
  };
}

export function updateLessonSupplement(
  lessonId,
  supplementId,
  { title, markdown, keyPoint, sourceUrl, sourceTitle } = {},
) {
  const lesson = lessonById.get(lessonId);
  if (!lesson) throw new Error("课程不存在");
  let updated = null;
  update((current) => {
    const list = current.supplements?.[lessonId] || [];
    const target = list.find((item) => item.id === supplementId);
    if (!target) throw new Error("补充内容不存在");
    if (typeof title === "string" && title.trim()) target.title = title.trim().slice(0, 120);
    if (typeof markdown === "string" && markdown.trim()) target.markdown = markdown.trim().slice(0, 50_000);
    if (typeof keyPoint === "string") target.keyPoint = keyPoint.trim().slice(0, 160);
    if (typeof sourceUrl === "string") target.sourceUrl = sanitizeSourceUrl(sourceUrl);
    if (typeof sourceTitle === "string") target.sourceTitle = sourceTitle.trim().slice(0, 140);
    target.updatedAt = new Date().toISOString();
    updated = target;
  });
  return { supplement: updated, supplements: getState().supplements?.[lessonId] || [] };
}

export function deleteLessonSupplement(lessonId, supplementId) {
  const lesson = lessonById.get(lessonId);
  if (!lesson) throw new Error("课程不存在");
  update((current) => {
    const list = current.supplements?.[lessonId] || [];
    current.supplements[lessonId] = list.filter((item) => item.id !== supplementId);
    if (!current.supplements[lessonId].length) delete current.supplements[lessonId];

    if (current.tutorChats?.[lessonId]) {
      for (const msg of current.tutorChats[lessonId]) {
        if (msg.supplementedId === supplementId) msg.supplementedId = null;
      }
    }
    delete current.reviews[`supp:${lessonId}:${supplementId}`];
  });
  return { ok: true, supplements: getState().supplements?.[lessonId] || [] };
}
