import { useEffect, useRef, useState } from "react";
import {
  BookPlus,
  Check,
  Columns2,
  CornerDownLeft,
  ExternalLink,
  Globe,
  Loader2,
  Maximize2,
  MessageSquareText,
  PanelRight,
  Pencil,
  Plus,
  Quote,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../api.js";
import Markdown from "./Markdown.jsx";
import RichNoteEditor from "./RichNoteEditor.jsx";

const QUICK_PROMPTS = [
  {
    tag: "直觉拆解",
    prompt: "用通俗的直觉或类比，把这一课最核心的原理讲透",
  },
  {
    tag: "视觉与工程落地",
    prompt: "结合计算机视觉或体育视频分析，举一个具体落地例子",
  },
  {
    tag: "易错点排雷",
    prompt: "这一课最容易理解错或实际工程踩坑的地方是什么？",
  },
];

function formatSourceLabel(url, title) {
  if (title) return title;
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}

function supplementKindMeta(item) {
  const kind = item?.kind || (item?.sourceMessageId ? "tutor" : item?.sourceUrl ? "web" : "manual");
  if (kind === "tutor") return { label: "问答提炼", className: "tutor" };
  if (kind === "web") return { label: "网页摘录", className: "web" };
  return { label: "手写补充", className: "manual" };
}

export function LessonSupplements({
  lessonId,
  supplements = [],
  externalTrigger = null,
  onChange,
  notify,
}) {
  const [editingId, setEditingId] = useState(null);
  const [addingMode, setAddingMode] = useState(null); // null | "manual" | "web"
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    markdown: "",
    keyPoint: "",
    sourceUrl: "",
    sourceTitle: "",
    kind: "manual",
    createCard: true,
  });
  const lastTriggerSeqRef = useRef(0);

  function startEdit(item) {
    setAddingMode(null);
    setEditingId(item.id);
    setForm({
      title: item.title || "",
      markdown: item.markdown || "",
      keyPoint: item.keyPoint || "",
      sourceUrl: item.sourceUrl || "",
      sourceTitle: item.sourceTitle || "",
      kind: item.kind || (item.sourceMessageId ? "tutor" : item.sourceUrl ? "web" : "manual"),
      createCard: Boolean(item.card),
    });
  }

  function startAdd(mode = "manual") {
    setEditingId(null);
    setForm({
      title: "",
      markdown: "",
      keyPoint: "",
      sourceUrl: "",
      sourceTitle: "",
      kind: mode === "web" ? "web" : "manual",
      createCard: mode !== "web",
    });
    setAddingMode(mode);
  }

  useEffect(() => {
    if (!externalTrigger?.seq || externalTrigger.seq === lastTriggerSeqRef.current) return;
    lastTriggerSeqRef.current = externalTrigger.seq;
    startAdd(externalTrigger.mode === "web" ? "web" : "manual");
    window.requestAnimationFrame(() => {
      document
        .getElementById("lesson-supplements")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [externalTrigger]);

  function handleClipMeta(meta) {
    if (!meta) return;
    setForm((prev) => ({
      ...prev,
      title: prev.title.trim() ? prev.title : (meta.title || "").slice(0, 120),
      sourceUrl: prev.sourceUrl.trim() ? prev.sourceUrl : meta.sourceUrl || "",
      sourceTitle: prev.sourceTitle.trim() ? prev.sourceTitle : (meta.sourceTitle || meta.siteName || "").slice(0, 140),
      kind: "web",
    }));
  }

  async function saveEdit(event) {
    event.preventDefault();
    if (!form.title.trim() || !form.markdown.trim()) {
      notify("请填写补充标题与正文内容", "error");
      return;
    }
    setSaving(true);
    try {
      if (addingMode) {
        const result = await api(`/api/lessons/${lessonId}/supplements`, {
          method: "POST",
          body: {
            title: form.title,
            markdown: form.markdown,
            keyPoint: form.keyPoint,
            sourceUrl: form.sourceUrl,
            sourceTitle: form.sourceTitle,
            kind: form.kind,
            createCard: form.createCard,
          },
        });
        onChange(result.supplements, result.messages);
        setAddingMode(null);
        notify(
          result.reviewCardAdded
            ? "已补充到本课讲义，并同步生成复习记忆卡"
            : "已补充到本课讲义",
        );
      } else {
        const result = await api(`/api/lessons/${lessonId}/supplements/${editingId}`, {
          method: "PUT",
          body: {
            title: form.title,
            markdown: form.markdown,
            keyPoint: form.keyPoint,
            sourceUrl: form.sourceUrl,
            sourceTitle: form.sourceTitle,
          },
        });
        onChange(result.supplements);
        setEditingId(null);
        notify("补充讲义已更新");
      }
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`确定从本课讲义中移除「${item.title}」吗？`)) return;
    try {
      const result = await api(`/api/lessons/${lessonId}/supplements/${item.id}`, {
        method: "DELETE",
      });
      onChange(result.supplements);
      notify("已移除该条补充讲义");
    } catch (error) {
      notify(error.message, "error");
    }
  }

  if (!supplements.length && !addingMode) {
    return (
      <div className="supplement-empty-bar" id="lesson-supplements">
        <span>教材批注区 · 随堂答疑提炼、网页摘录与手动拓展会直接编入本课讲义。</span>
        <div className="supplement-empty-actions">
          <button type="button" className="text-link" onClick={() => startAdd("web")}>
            <Globe size={13} /> 从网页剪藏 / 粘贴
          </button>
          <button type="button" className="text-link" onClick={() => startAdd("manual")}>
            <Plus size={13} /> 手动添一条
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="supplements-section" id="lesson-supplements">
      <div className="supplements-head">
        <div>
          <p className="eyebrow">教材批注与拓展</p>
          <h2>个人补充讲义（{supplements.length}）</h2>
        </div>
        {!addingMode ? (
          <div className="supplements-head-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => startAdd("web")}>
              <Globe size={14} /> 从网页剪藏 / 粘贴
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => startAdd("manual")}>
              <Plus size={14} /> 手动补充
            </button>
          </div>
        ) : null}
      </div>

      {addingMode ? (
        <form className="supplement-editor" onSubmit={saveEdit}>
          <div className="supplement-editor-head">
            <span className={`supplement-kind-pill ${addingMode === "web" ? "web" : "manual"}`}>
              {addingMode === "web" ? "网页摘录 · 自动转存图片" : "手写补充讲义"}
            </span>
          </div>
          <input
            className="text-input"
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="补充知识点标题（如：为什么需要缩放点积 √d_k；剪藏网页会自动填充）"
            maxLength={120}
            autoFocus={addingMode !== "web"}
          />
          <div className="supplement-meta-grid">
            <input
              className="text-input"
              type="url"
              value={form.sourceUrl}
              onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })}
              placeholder="来源链接 URL（可选，如 https://...）"
              maxLength={1000}
            />
            <input
              className="text-input"
              value={form.sourceTitle}
              onChange={(event) => setForm({ ...form, sourceTitle: event.target.value })}
              placeholder="来源标题 / 站点名（可选）"
              maxLength={140}
            />
          </div>
          <RichNoteEditor
            value={form.markdown}
            onChange={(markdown) => setForm((prev) => ({ ...prev, markdown }))}
            onWebClipMeta={handleClipMeta}
            defaultClipOpen={addingMode === "web"}
            minRows={8}
            maxLength={50_000}
            expandedTitle={form.title.trim() ? `补充讲义 · ${form.title}` : "新增补充讲义"}
            placeholder="直接从公众号、知乎、博客复制图文粘贴进来，或点击「剪藏网页」抓取链接、拖入/粘贴截图…"
            notify={notify}
          />
          <input
            className="text-input"
            value={form.keyPoint}
            onChange={(event) => setForm({ ...form, keyPoint: event.target.value })}
            placeholder="一句话核心要点（可选，将自动加入本课「核心要点速记」）"
            maxLength={160}
          />
          <div className="supplement-editor-foot">
            <label className="supplement-check-row">
              <input
                type="checkbox"
                checked={form.createCard}
                onChange={(event) => setForm({ ...form, createCard: event.target.checked })}
              />
              <span>同步生成间隔复习记忆卡</span>
            </label>
            <div className="supplement-editor-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAddingMode(null)}>
                取消
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                {saving ? <Loader2 size={14} className="spin" /> : <Check size={14} />}
                写入本课讲义
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="supplement-list">
        {supplements.map((item, index) => {
          const kindMeta = supplementKindMeta(item);
          return (
            <article
              key={item.id}
              id={`supplement-${item.id}`}
              className="supplement-block"
            >
              {editingId === item.id ? (
                <form className="supplement-editor" onSubmit={saveEdit}>
                  <input
                    className="text-input"
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                    maxLength={120}
                  />
                  <div className="supplement-meta-grid">
                    <input
                      className="text-input"
                      type="url"
                      value={form.sourceUrl}
                      onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })}
                      placeholder="来源链接 URL（可选）"
                      maxLength={1000}
                    />
                    <input
                      className="text-input"
                      value={form.sourceTitle}
                      onChange={(event) => setForm({ ...form, sourceTitle: event.target.value })}
                      placeholder="来源标题（可选）"
                      maxLength={140}
                    />
                  </div>
                  <RichNoteEditor
                    value={form.markdown}
                    onChange={(markdown) => setForm((prev) => ({ ...prev, markdown }))}
                    onWebClipMeta={handleClipMeta}
                    minRows={8}
                    maxLength={50_000}
                    expandedTitle={`编辑补充讲义 · ${form.title}`}
                    notify={notify}
                  />
                  <input
                    className="text-input"
                    value={form.keyPoint}
                    onChange={(event) => setForm({ ...form, keyPoint: event.target.value })}
                    placeholder="一句话核心要点"
                    maxLength={160}
                  />
                  <div className="supplement-editor-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>
                      取消
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                      {saving ? <Loader2 size={14} className="spin" /> : <Check size={14} />}
                      保存修改
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <header className="supplement-block-head">
                    <span className="supplement-index">§ 拓展 {String(index + 1).padStart(2, "0")}</span>
                    <span className={`supplement-kind-pill ${kindMeta.className}`}>
                      {kindMeta.label}
                    </span>
                    <h3>{item.title}</h3>
                    <div className="supplement-actions">
                      <button type="button" onClick={() => startEdit(item)} title="编辑这段讲义">
                        <Pencil size={13} />
                      </button>
                      <button type="button" onClick={() => remove(item)} title="移除这段讲义">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </header>

                  {item.sourceUrl ? (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="supplement-source-link"
                    >
                      <Globe size={12} />
                      <span>来源：{formatSourceLabel(item.sourceUrl, item.sourceTitle)}</span>
                      <ExternalLink size={12} />
                    </a>
                  ) : null}

                  {item.quote ? (
                    <blockquote className="supplement-quote">
                      <span>源自教材选段：</span>「{item.quote}」
                    </blockquote>
                  ) : null}

                  <Markdown className="supplement-markdown">{item.markdown}</Markdown>

                  {item.card?.front ? (
                    <footer className="supplement-card-stub">
                      <span>记忆卡已归档</span>
                      <strong>问：{item.card.front}</strong>
                    </footer>
                  ) : null}
                </>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default function LessonTutor({
  lessonId,
  lessonTitle = "",
  aiEnabled,
  messages = [],
  supplements = [],
  pendingQuote = "",
  onClearQuote,
  question: controlledQuestion,
  onQuestionChange,
  onMessagesChange,
  onSupplementsChange,
  onLocateSupplement,
  variant = "inline",
  layoutMode = "drawer",
  canSplit = true,
  onLayoutModeChange,
  onOpenPanel,
  onClose,
  autoFocus = false,
  notify,
}) {
  const [localQuestion, setLocalQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [distillingId, setDistillingId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const prevLenRef = useRef(messages.length);

  const isPanel = variant === "panel";
  const question = controlledQuestion !== undefined ? controlledQuestion : localQuestion;
  const setQuestion = onQuestionChange || setLocalQuestion;

  useEffect(() => {
    if (pendingQuote || autoFocus) {
      inputRef.current?.focus();
    }
  }, [pendingQuote, autoFocus]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(136, Math.max(40, el.scrollHeight))}px`;
  }, [question]);

  useEffect(() => {
    if (!isPanel || !listRef.current) {
      prevLenRef.current = messages.length;
      return;
    }
    const container = listRef.current;
    if (asking) {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    } else if (messages.length > prevLenRef.current) {
      const items = container.querySelectorAll(".tutor-msg.assistant:not(.thinking)");
      const lastItem = items[items.length - 1];
      if (lastItem) {
        container.scrollTo({
          top: Math.max(0, lastItem.offsetTop - 16),
          behavior: "smooth",
        });
      }
    }
    prevLenRef.current = messages.length;
  }, [isPanel, messages.length, asking]);

  const supplementIds = new Set(supplements.map((item) => item.id));

  async function ask(customQuestion) {
    const text = String(customQuestion ?? question).trim();
    if (!text || asking) return;
    setAsking(true);
    try {
      const result = await api(`/api/lessons/${lessonId}/ask`, {
        method: "POST",
        body: {
          question: text,
          quote: pendingQuote || "",
        },
      });
      onMessagesChange(result.messages);
      if (customQuestion === undefined) setQuestion("");
      if (pendingQuote) onClearQuote?.();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setAsking(false);
    }
  }

  async function distillMessage(message) {
    if (distillingId) return;
    setDistillingId(message.id);
    try {
      const result = await api(`/api/lessons/${lessonId}/supplements`, {
        method: "POST",
        body: { messageId: message.id },
      });
      onSupplementsChange(result.supplements, result.messages);
      notify(
        result.alreadyExists
          ? "该条解答已在补充讲义中"
          : "已提炼补充进本课讲义，并生成 1 张间隔复习卡（+5 XP）",
      );
      if (!isPanel) {
        window.requestAnimationFrame(() => {
          document
            .getElementById(`supplement-${result.supplement.id}`)
            ?.scrollIntoView({ behavior: "smooth", block: "center" });
        });
      }
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setDistillingId("");
    }
  }

  function locateSupplement(supplementId) {
    if (onLocateSupplement) {
      onLocateSupplement(supplementId);
      return;
    }
    document
      .getElementById(`supplement-${supplementId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function clearHistory() {
    if (!messages.length) return;
    if (!window.confirm("清空本课的问答对话记录？（已沉淀到课程正文的补充讲义会保留）")) return;
    try {
      await api(`/api/lessons/${lessonId}/chat`, { method: "DELETE" });
      onMessagesChange([]);
      notify("问答记录已清空");
    } catch (error) {
      notify(error.message, "error");
    }
  }

  async function deleteMessage(message, isPairSupplemented) {
    if (deletingId || asking || distillingId) return;
    const confirmText = isPairSupplemented
      ? "确定删除这一轮随堂问答吗？（已补充到课程正文的讲义与复习卡会保留）"
      : "确定删除这一轮随堂问答吗？";
    if (!window.confirm(confirmText)) return;
    setDeletingId(message.id);
    try {
      const result = await api(
        `/api/lessons/${encodeURIComponent(lessonId)}/chat/${encodeURIComponent(message.id)}`,
        { method: "DELETE" },
      );
      onMessagesChange(result.messages);
      notify("已删除该条随堂问答");
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setDeletingId("");
    }
  }

  const qaCount = messages.filter((item) => item.role === "assistant").length;

  return (
    <section
      className={`tutor-workspace ${isPanel ? `is-panel mode-${layoutMode}` : "is-inline"}`}
      id={isPanel ? "lesson-tutor-panel" : "lesson-tutor"}
    >
      <header className="tutor-head">
        <div className="tutor-head-title">
          <div className="tutor-eyebrow-row">
            <p className="eyebrow">随堂答疑 · 课堂研讨席</p>
            {qaCount > 0 ? <span className="tutor-count-pill">{qaCount} 轮解答</span> : null}
          </div>
          <h3>
            <MessageSquareText size={17} />
            <span>{isPanel && lessonTitle ? lessonTitle : "导师问答与知识沉淀"}</span>
          </h3>
        </div>

        <div className="tutor-toolbar">
          {isPanel && onLayoutModeChange ? (
            <div className="tutor-mode-switch" role="group" aria-label="答疑窗口布局">
              <button
                type="button"
                className={layoutMode === "drawer" ? "active" : ""}
                onClick={() => onLayoutModeChange("drawer")}
                title="右侧宽栏抽屉（720px）"
              >
                <PanelRight size={14} /> <span>宽栏</span>
              </button>
              {canSplit ? (
                <button
                  type="button"
                  className={layoutMode === "split" ? "active" : ""}
                  onClick={() => onLayoutModeChange("split")}
                  title="与讲义左右并排对照阅读"
                >
                  <Columns2 size={14} /> <span>并排</span>
                </button>
              ) : null}
              <button
                type="button"
                className={layoutMode === "wide" ? "active" : ""}
                onClick={() => onLayoutModeChange("wide")}
                title="居中宽屏阅读室（920px）"
              >
                <Maximize2 size={14} /> <span>全宽</span>
              </button>
            </div>
          ) : null}

          {!isPanel && onOpenPanel ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onOpenPanel}
              title="以独立宽栏或左右并排模式打开，边看讲义边追问"
            >
              <Columns2 size={14} /> 独立宽窗 / 并排对照
            </button>
          ) : null}

          {messages.length > 0 ? (
            <button
              type="button"
              className="icon-btn"
              onClick={clearHistory}
              disabled={asking || Boolean(deletingId)}
              title="清空全部对话记录（保留已补充讲义）"
            >
              <Trash2 size={15} />
            </button>
          ) : null}

          {isPanel && onClose ? (
            <button
              type="button"
              className="icon-btn tutor-close-btn"
              onClick={onClose}
              title="收起答疑面板 (Esc)"
              aria-label="收起答疑面板"
            >
              <X size={17} />
            </button>
          ) : null}
        </div>
      </header>

      <div className="tutor-body" ref={listRef}>
        {messages.length === 0 ? (
          <div className="tutor-empty">
            <p className="tutor-lead">
              遇到不理解的概念、公式推导或工程边界问题时直接发问；阅读讲义时也可以<strong>直接划词选中句子</strong>点「问随堂导师」。读懂后点击解答右上角或底部的<strong>「补充到本课内容」</strong>，系统会自动提炼为结构化讲义与间隔复习记忆卡。
            </p>

            {!aiEnabled ? (
              <p className="inline-note">
                当前实例未配置 `AI_API_KEY`，配置后即可开启随堂答疑与自动讲义提炼。
              </p>
            ) : null}

            <div className="tutor-starters">
              {QUICK_PROMPTS.map(({ tag, prompt }) => (
                <button
                  type="button"
                  key={prompt}
                  className="tutor-starter"
                  disabled={!aiEnabled || asking}
                  onClick={() => ask(prompt)}
                >
                  <span className="tutor-starter-tag">{tag}</span>
                  <strong>{prompt}</strong>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="tutor-thread">
            {!aiEnabled ? (
              <p className="inline-note">
                当前实例未配置 `AI_API_KEY`，配置后即可继续追问与提炼讲义。
              </p>
            ) : null}

            {messages.map((msg, index) => {
              const pairedAssistant =
                msg.role === "assistant"
                  ? msg
                  : messages[index + 1]?.role === "assistant"
                    ? messages[index + 1]
                    : null;
              const isSupplemented = msg.supplementedId && supplementIds.has(msg.supplementedId);
              const isPairSupplemented = Boolean(
                pairedAssistant?.supplementedId && supplementIds.has(pairedAssistant.supplementedId),
              );
              const isDeletingThis = deletingId === msg.id;
              return (
                <article key={msg.id} className={`tutor-msg ${msg.role}`}>
                  <div className="tutor-msg-meta">
                    <span className="tutor-role-badge">
                      {msg.role === "assistant" ? "随堂导师解析" : "我的提问"}
                    </span>
                    <div className="tutor-msg-actions">
                      {msg.role === "assistant" ? (
                        isSupplemented ? (
                          <button
                            type="button"
                            className="tutor-meta-action done"
                            onClick={() => locateSupplement(msg.supplementedId)}
                          >
                            <Check size={12} /> 已归档入讲义 · 查看
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="tutor-meta-action"
                            disabled={Boolean(distillingId) || Boolean(deletingId)}
                            onClick={() => distillMessage(msg)}
                          >
                            {distillingId === msg.id ? (
                              <Loader2 size={12} className="spin" />
                            ) : (
                              <BookPlus size={12} />
                            )}
                            {distillingId === msg.id ? "提炼中…" : "补充到讲义"}
                          </button>
                        )
                      ) : null}
                      <button
                        type="button"
                        className="tutor-meta-delete"
                        disabled={asking || Boolean(deletingId) || Boolean(distillingId)}
                        onClick={() => deleteMessage(msg, isPairSupplemented)}
                        title="删除这一轮问答"
                        aria-label="删除这一轮问答"
                      >
                        {isDeletingThis ? <Loader2 size={12} className="spin" /> : <Trash2 size={12} />}
                      </button>
                    </div>
                  </div>

                  {msg.quote ? (
                    <blockquote className="tutor-msg-quote">
                      <Quote size={13} />
                      <span>
                        {msg.quote.slice(0, 260)}
                        {msg.quote.length > 260 ? "…" : ""}
                      </span>
                    </blockquote>
                  ) : null}

                  {msg.role === "assistant" ? (
                    <Markdown className="tutor-md">{msg.content}</Markdown>
                  ) : (
                    <p className="tutor-user-text">{msg.content}</p>
                  )}

                  {msg.role === "assistant" && String(msg.content || "").length > 180 ? (
                    <footer className="tutor-msg-foot">
                      <span className="tutor-msg-hint">
                        {isSupplemented
                          ? "该解答已提炼编入本课正文与复习卡"
                          : "读懂了？可将这段解析一键提炼进本课正式讲义"}
                      </span>
                      {isSupplemented ? (
                        <button
                          type="button"
                          className="tutor-distill-btn done"
                          onClick={() => locateSupplement(msg.supplementedId)}
                        >
                          <Check size={13} /> 已补充到本课 · 定位查看
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="tutor-distill-btn"
                          disabled={Boolean(distillingId) || Boolean(deletingId)}
                          onClick={() => distillMessage(msg)}
                        >
                          {distillingId === msg.id ? (
                            <Loader2 size={13} className="spin" />
                          ) : (
                            <BookPlus size={13} />
                          )}
                          {distillingId === msg.id ? "正在提炼进讲义…" : "补充到本课内容"}
                        </button>
                      )}
                    </footer>
                  ) : null}
                </article>
              );
            })}

            {asking ? (
              <div className="tutor-msg assistant thinking">
                <Loader2 size={16} className="spin" /> 导师正在结合本课上下文组织解答…
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="tutor-composer">
        {pendingQuote ? (
          <div className="tutor-quote-draft">
            <div className="tutor-quote-draft-top">
              <Quote size={14} />
              <span>
                引用讲义选段：「{pendingQuote.slice(0, 220)}
                {pendingQuote.length > 220 ? "…" : ""}」
              </span>
              <button type="button" onClick={onClearQuote} aria-label="移除引用" title="移除引用">
                <X size={14} />
              </button>
            </div>
            <div className="tutor-quote-quick">
              <button
                type="button"
                disabled={!aiEnabled || asking}
                onClick={() => ask("请用通俗易懂的话解释这段话，并举一个具体例子。")}
              >
                请通俗解释这段选文并举例
              </button>
              <button
                type="button"
                disabled={!aiEnabled || asking}
                onClick={() => ask("这段话背后的核心原理是什么？实际应用时要注意什么边界条件？")}
              >
                拆解背后原理与工程边界
              </button>
            </div>
          </div>
        ) : null}

        <form
          className="tutor-form"
          onSubmit={(event) => {
            event.preventDefault();
            ask();
          }}
        >
          <div className="tutor-input-shell">
            <textarea
              ref={inputRef}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  ask();
                }
              }}
              placeholder={
                pendingQuote
                  ? "针对这段选文补充你的疑问…（Enter 发送，Shift + Enter 换行）"
                  : "输入不理解的概念、公式或落地场景…（Enter 发送，Shift + Enter 换行）"
              }
              rows={1}
              disabled={!aiEnabled || asking}
            />
            <button
              type="submit"
              className={`tutor-send-btn ${question.trim() ? "ready" : ""}`}
              disabled={!aiEnabled || asking || !question.trim()}
            >
              {asking ? <Loader2 size={14} className="spin" /> : <CornerDownLeft size={14} />}
              <span>提问</span>
            </button>
          </div>
          {isPanel ? (
            <div className="tutor-form-hint">
              <span>Enter 发送 · Shift + Enter 换行</span>
              <span>按 Esc 随时收起回到讲义</span>
            </div>
          ) : null}
        </form>
      </div>
    </section>
  );
}
