import { useEffect, useRef, useState } from "react";
import {
  BookPlus,
  Check,
  CornerDownLeft,
  Loader2,
  MessageSquareText,
  Pencil,
  Plus,
  Quote,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../api.js";
import Markdown from "./Markdown.jsx";

const QUICK_PROMPTS = [
  "用通俗的直觉或类比，把这一课最核心的原理讲透",
  "结合计算机视觉或体育视频分析，举一个具体落地例子",
  "这一课最容易理解错或踩坑的地方是什么？",
];

export function LessonSupplements({
  lessonId,
  supplements = [],
  onChange,
  notify,
}) {
  const [editingId, setEditingId] = useState(null);
  const [addingManual, setAddingManual] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", markdown: "", keyPoint: "" });

  function startEdit(item) {
    setAddingManual(false);
    setEditingId(item.id);
    setForm({
      title: item.title || "",
      markdown: item.markdown || "",
      keyPoint: item.keyPoint || "",
    });
  }

  function startManualAdd() {
    setEditingId(null);
    setForm({ title: "", markdown: "", keyPoint: "" });
    setAddingManual(true);
  }

  async function saveEdit(event) {
    event.preventDefault();
    if (!form.title.trim() || !form.markdown.trim()) {
      notify("请填写补充标题与正文内容", "error");
      return;
    }
    setSaving(true);
    try {
      if (addingManual) {
        const result = await api(`/api/lessons/${lessonId}/supplements`, {
          method: "POST",
          body: form,
        });
        onChange(result.supplements, result.messages);
        setAddingManual(false);
        notify("已补充到本课讲义，并同步生成复习记忆卡");
      } else {
        const result = await api(`/api/lessons/${lessonId}/supplements/${editingId}`, {
          method: "PUT",
          body: form,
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

  if (!supplements.length && !addingManual) {
    return (
      <div className="supplement-empty-bar">
        <span>阅读时遇到不理解的概念？选中文字即可向随堂导师提问，并将解答一键沉淀到本课讲义。</span>
        <button type="button" className="text-link" onClick={startManualAdd}>
          <Plus size={13} /> 手动添一条补充讲义
        </button>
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
        {!addingManual ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={startManualAdd}>
            <Plus size={14} /> 手动补充
          </button>
        ) : null}
      </div>

      {addingManual ? (
        <form className="supplement-editor" onSubmit={saveEdit}>
          <input
            className="text-input"
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="补充知识点标题（如：为什么需要缩放点积 √d_k）"
            maxLength={60}
            autoFocus
          />
          <textarea
            className="text-input"
            rows={5}
            value={form.markdown}
            onChange={(event) => setForm({ ...form, markdown: event.target.value })}
            placeholder="支持 Markdown 排版、公式与代码块…"
          />
          <input
            className="text-input"
            value={form.keyPoint}
            onChange={(event) => setForm({ ...form, keyPoint: event.target.value })}
            placeholder="一句话核心要点（可选，将自动加入本课「记住这几点」）"
            maxLength={120}
          />
          <div className="supplement-editor-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAddingManual(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? <Loader2 size={14} className="spin" /> : <Check size={14} />}
              写入本课讲义
            </button>
          </div>
        </form>
      ) : null}

      <div className="supplement-list">
        {supplements.map((item, index) => (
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
                  maxLength={60}
                />
                <textarea
                  className="text-input"
                  rows={6}
                  value={form.markdown}
                  onChange={(event) => setForm({ ...form, markdown: event.target.value })}
                />
                <input
                  className="text-input"
                  value={form.keyPoint}
                  onChange={(event) => setForm({ ...form, keyPoint: event.target.value })}
                  placeholder="一句话核心要点"
                  maxLength={120}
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
        ))}
      </div>
    </section>
  );
}

export default function LessonTutor({
  lessonId,
  aiEnabled,
  messages = [],
  supplements = [],
  pendingQuote = "",
  onClearQuote,
  onMessagesChange,
  onSupplementsChange,
  notify,
}) {
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [distillingId, setDistillingId] = useState("");
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (pendingQuote) {
      inputRef.current?.focus();
    }
  }, [pendingQuote]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, asking]);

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
      window.requestAnimationFrame(() => {
        document
          .getElementById(`supplement-${result.supplement.id}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setDistillingId("");
    }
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

  return (
    <section className="card rail-card tutor-card" id="lesson-tutor">
      <div className="tutor-head">
        <div>
          <p className="eyebrow">随堂答疑</p>
          <h3>
            <MessageSquareText size={16} /> 导师问答与知识沉淀
          </h3>
        </div>
        {messages.length > 0 ? (
          <button
            type="button"
            className="icon-btn"
            onClick={clearHistory}
            title="清空对话记录（保留已补充讲义）"
          >
            <Trash2 size={14} />
          </button>
        ) : null}
      </div>

      <p className="tutor-lead">
        有不懂的随时追问，也可直接在左侧正文<strong>划词选中句子</strong>发问。读懂后点「补充到本课内容」，系统会将其提炼为正式讲义与复习卡。
      </p>

      {!aiEnabled ? (
        <p className="inline-note">
          当前实例未配置 `AI_API_KEY`，配置后即可开启随堂答疑与自动讲义提炼。
        </p>
      ) : null}

      {messages.length === 0 ? (
        <div className="tutor-starters">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              type="button"
              key={prompt}
              className="tutor-starter"
              disabled={!aiEnabled || asking}
              onClick={() => ask(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>
      ) : (
        <div className="tutor-thread" ref={listRef}>
          {messages.map((msg) => {
            const isSupplemented = msg.supplementedId && supplementIds.has(msg.supplementedId);
            return (
              <div key={msg.id} className={`tutor-msg ${msg.role}`}>
                {msg.quote ? (
                  <div className="tutor-msg-quote">
                    <Quote size={11} /> {msg.quote.slice(0, 90)}
                    {msg.quote.length > 90 ? "…" : ""}
                  </div>
                ) : null}
                {msg.role === "assistant" ? (
                  <Markdown className="tutor-md">{msg.content}</Markdown>
                ) : (
                  <p className="tutor-user-text">{msg.content}</p>
                )}
                {msg.role === "assistant" ? (
                  <div className="tutor-msg-foot">
                    {isSupplemented ? (
                      <button
                        type="button"
                        className="tutor-distill-btn done"
                        onClick={() =>
                          document
                            .getElementById(`supplement-${msg.supplementedId}`)
                            ?.scrollIntoView({ behavior: "smooth", block: "center" })
                        }
                      >
                        <Check size={13} /> 已补充到本课 · 定位查看
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="tutor-distill-btn"
                        disabled={Boolean(distillingId)}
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
                  </div>
                ) : null}
              </div>
            );
          })}
          {asking ? (
            <div className="tutor-msg assistant thinking">
              <Loader2 size={14} className="spin" /> 导师正在结合本课内容组织解答…
            </div>
          ) : null}
        </div>
      )}

      {pendingQuote ? (
        <div className="tutor-quote-draft">
          <Quote size={13} />
          <span>「{pendingQuote.slice(0, 110)}{pendingQuote.length > 110 ? "…" : ""}」</span>
          <button type="button" onClick={onClearQuote} aria-label="移除引用">
            <X size={13} />
          </button>
        </div>
      ) : null}

      <form
        className="tutor-form"
        onSubmit={(event) => {
          event.preventDefault();
          ask();
        }}
      >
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
              ? "针对这段选文，你哪里没看懂？（回车发送）"
              : "输入你不理解的概念、公式或场景问题…（回车发送）"
          }
          rows={2}
          disabled={!aiEnabled || asking}
        />
        <div className="tutor-form-foot">
          {pendingQuote ? (
            <button
              type="button"
              className="text-link"
              disabled={!aiEnabled || asking}
              onClick={() => ask("请用通俗易懂的话解释这段话，并举一个具体例子。")}
            >
              直接请导师通俗解释这段选文
            </button>
          ) : (
            <small>Shift + Enter 换行</small>
          )}
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!aiEnabled || asking || !question.trim()}
          >
            {asking ? <Loader2 size={13} className="spin" /> : <CornerDownLeft size={13} />}
            提问
          </button>
        </div>
      </form>
    </section>
  );
}
