import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Radar,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api, relativeTime } from "../api.js";
import { useApp } from "../store.jsx";
import PageHeader from "../components/PageHeader.jsx";

const EMPTY_FORM = { name: "", category: "竞品", keywords: "", accounts: "" };

function splitList(value) {
  return String(value || "")
    .split(/[,，、\n]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export default function IntelPage() {
  const { notify, refresh } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api("/api/intel"));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function persist(nextWatchlist, message = "监控名单已保存") {
    setSaving(true);
    try {
      const result = await api("/api/intel/watchlist", {
        method: "PUT",
        body: { watchlist: nextWatchlist },
      });
      setData(result);
      setFilter(null);
      notify(message);
      return true;
    } catch (requestError) {
      notify(requestError.message, "error");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function refreshIntel() {
    setRefreshing(true);
    try {
      const result = await api("/api/intel/refresh", { method: "POST", body: {} });
      setData(result.intel);
      notify(
        result.skipped
          ? result.reason || "刚刚已经同步过"
          : `已同步 ${result.sourcesOk}/${result.sourcesTotal} 个来源，新增 ${result.newItems} 条`,
      );
      refresh({ silent: true });
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setRefreshing(false);
    }
  }

  function startAdd() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setEditorOpen(true);
  }

  function startEdit(entry) {
    setEditingId(entry.id);
    setForm({
      name: entry.name,
      category: entry.category || "竞品",
      keywords: (entry.keywords || []).join(", "),
      accounts: (entry.accounts || []).join(", "),
    });
    setEditorOpen(true);
  }

  async function submitEditor(event) {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      notify("请填写竞品或产品名称", "error");
      return;
    }
    const entry = {
      id: editingId || undefined,
      name,
      category: form.category.trim() || "竞品",
      keywords: splitList(form.keywords).length ? splitList(form.keywords) : [name],
      accounts: splitList(form.accounts),
      enabled: true,
    };
    const next = editingId
      ? data.watchlist.map((item) => (item.id === editingId ? { ...item, ...entry } : item))
      : [...data.watchlist, entry];
    const ok = await persist(
      next.map(({ mentions, ...rest }) => rest),
      editingId ? "竞品信息已更新" : "已加入竞品监控",
    );
    if (ok) {
      setEditorOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    }
  }

  async function toggleEntry(entry) {
    const next = data.watchlist.map((item) =>
      item.id === entry.id ? { ...item, enabled: item.enabled === false } : item,
    );
    await persist(
      next.map(({ mentions, ...rest }) => rest),
      entry.enabled === false ? `已恢复监控 ${entry.name}` : `已暂停监控 ${entry.name}`,
    );
  }

  async function removeEntry(entry) {
    if (!window.confirm(`确定移除「${entry.name}」的监控吗？`)) return;
    const next = data.watchlist.filter((item) => item.id !== entry.id);
    await persist(
      next.map(({ mentions, ...rest }) => rest),
      `已移除 ${entry.name}`,
    );
  }

  if (loading && !data) {
    return (
      <div className="lesson-loading">
        <Loader2 className="spin" size={24} /> 正在汇总竞品信号…
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="empty-state card">
        <X size={28} />
        <h2>竞品情报加载失败</h2>
        <p>{error}</p>
        <button type="button" className="btn btn-secondary" onClick={load}>
          重试
        </button>
      </div>
    );
  }

  const { stats, watchlist, matches, topics, note } = data;
  const visibleMatches = matches.filter((item) => {
    if (!filter) return true;
    if (filter.type === "competitor") return item.competitors.includes(filter.value);
    if (filter.type === "topic") return item.topics.includes(filter.value);
    return true;
  });
  const activeNames = Object.fromEntries(watchlist.map((entry) => [entry.id, entry]));
  const topicNames = Object.fromEntries(topics.map((topic) => [topic.id, topic.name]));

  return (
    <>
      <PageHeader
        eyebrow="COMPETITIVE INTELLIGENCE"
        title="竞品情报"
        subtitle="把 X、行业媒体和论文里的竞品信号自动聚到一起。先默认放了一组图像识别行业名单，改成你公司的真实竞品即可。"
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={startAdd}>
              <Plus size={16} /> 添加竞品
            </button>
            <button type="button" className="btn btn-primary" onClick={refreshIntel} disabled={refreshing}>
              {refreshing ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
              {refreshing ? "同步中…" : "同步最新动态"}
            </button>
          </>
        }
      />

      <section className="intel-stats">
        <div className="intel-stat card">
          <span className="intel-stat-icon blue">
            <Crosshair size={18} />
          </span>
          <strong>{stats.tracked}</strong>
          <small>个竞品正在监控</small>
        </div>
        <div className="intel-stat card">
          <span className="intel-stat-icon mint">
            <Radar size={18} />
          </span>
          <strong>{stats.matches}</strong>
          <small>条相关动态</small>
        </div>
        <div className="intel-stat card">
          <span className="intel-stat-icon amber">
            <Sparkles size={18} />
          </span>
          <strong>{stats.todayMatches}</strong>
          <small>条今日新增信号</small>
        </div>
        <div className="intel-stat card">
          <span className="intel-stat-icon violet">
            <RefreshCw size={18} />
          </span>
          <strong>{stats.lastFetched ? relativeTime(stats.lastFetched) : "未同步"}</strong>
          <small>最近一次抓取</small>
        </div>
      </section>

      <section className="card intel-panel">
        <div className="intel-panel-head">
          <div>
            <p className="eyebrow">WATCHLIST</p>
            <h2>监控名单</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={startAdd}>
            <Plus size={14} /> 新增
          </button>
        </div>
        {editorOpen ? (
          <form className="intel-editor" onSubmit={submitEditor}>
            <div className="intel-editor-grid">
              <label>
                <span>名称</span>
                <input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="例如：商汤科技"
                  maxLength={40}
                  autoFocus
                />
              </label>
              <label>
                <span>分类</span>
                <input
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}
                  placeholder="计算机视觉 / 视觉产品"
                  maxLength={24}
                />
              </label>
              <label className="wide">
                <span>关键词（逗号分隔）</span>
                <input
                  value={form.keywords}
                  onChange={(event) => setForm({ ...form, keywords: event.target.value })}
                  placeholder="商汤, SenseTime, 日日新"
                />
              </label>
              <label className="wide">
                <span>X 账号（可选，逗号分隔）</span>
                <input
                  value={form.accounts}
                  onChange={(event) => setForm({ ...form, accounts: event.target.value })}
                  placeholder="SenseTime_AI"
                />
              </label>
            </div>
            <div className="intel-editor-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setEditorOpen(false);
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                }}
              >
                取消
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                {saving ? <Loader2 size={14} className="spin" /> : <Check size={14} />}
                {editingId ? "保存修改" : "加入监控"}
              </button>
            </div>
          </form>
        ) : null}
        <div className="watch-grid">
          {watchlist.map((entry) => (
            <article
              key={entry.id}
              className={`watch-card ${entry.enabled === false ? "paused" : ""}`}
              style={{ "--watch-color": entry.color }}
            >
              <div className="watch-top">
                <span className="watch-dot" />
                <div>
                  <strong>{entry.name}</strong>
                  <small>{entry.category || "竞品"}</small>
                </div>
                <em>{entry.mentions}</em>
              </div>
              <p>{(entry.keywords || []).join(" · ") || "未设置关键词"}</p>
              <div className="watch-actions">
                <button type="button" onClick={() => toggleEntry(entry)} disabled={saving}>
                  {entry.enabled === false ? <EyeOff size={13} /> : <Eye size={13} />}
                  {entry.enabled === false ? "已暂停" : "监控中"}
                </button>
                <button type="button" onClick={() => startEdit(entry)}>
                  <Pencil size={13} /> 编辑
                </button>
                <button type="button" className="danger" onClick={() => removeEntry(entry)}>
                  <Trash2 size={13} />
                </button>
              </div>
            </article>
          ))}
          {!watchlist.length ? (
            <div className="watch-empty">
              <Radar size={22} />
              <p>还没有监控对象。添加公司名、产品名或 X 账号即可开始。</p>
            </div>
          ) : null}
        </div>
        <p className="intel-note">{note}</p>
      </section>

      <section className="card intel-panel">
        <div className="intel-panel-head">
          <div>
            <p className="eyebrow">VISION & INDUSTRY HEAT</p>
            <h2>图像识别技术热</h2>
          </div>
          <span className="soft-meta">点击主题筛选动态</span>
        </div>
        <div className="topic-cloud">
          {topics.map((topic) => (
            <button
              key={topic.id}
              type="button"
              className={`topic-chip ${filter?.type === "topic" && filter.value === topic.id ? "active" : ""}`}
              onClick={() =>
                setFilter(
                  filter?.type === "topic" && filter.value === topic.id
                    ? null
                    : { type: "topic", value: topic.id },
                )
              }
            >
              {topic.name}
              <em>{topic.count}</em>
            </button>
          ))}
        </div>
      </section>

      <section className="card intel-feed">
        <div className="intel-panel-head">
          <div>
            <p className="eyebrow">SIGNALS</p>
            <h2>最新动态</h2>
          </div>
          {filter ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilter(null)}>
              <X size={13} /> 清除筛选
            </button>
          ) : null}
        </div>
        {filter ? (
          <div className="intel-filter-note">
            正在筛选：
            <strong>
              {filter.type === "topic" ? topicNames[filter.value] : activeNames[filter.value]?.name}
            </strong>
            ・{visibleMatches.length} 条
          </div>
        ) : null}
        <div className="intel-list">
          {visibleMatches.map((item) => (
            <article key={item.id} className="intel-item">
              <div className="intel-item-top">
                <span className="intel-source" style={{ "--source-color": item.sourceColor || "#38bdf8" }}>
                  {item.sourceName}
                </span>
                <span className="soft-meta">{relativeTime(item.publishedAt)}</span>
              </div>
              <h3>{item.title}</h3>
              {item.summary ? <p>{item.summary.slice(0, 220)}{item.summary.length > 220 ? "…" : ""}</p> : null}
              <div className="intel-item-foot">
                <div className="intel-tags">
                  {item.competitors.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className="intel-tag competitor"
                      onClick={() => setFilter({ type: "competitor", value: id })}
                    >
                      {activeNames[id]?.name || id}
                    </button>
                  ))}
                  {item.topics.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className="intel-tag"
                      onClick={() => setFilter({ type: "topic", value: id })}
                    >
                      {topicNames[id] || id}
                    </button>
                  ))}
                </div>
                {item.link ? (
                  <a href={item.link} target="_blank" rel="noreferrer noopener">
                    查看原文 <ArrowUpRight size={13} />
                  </a>
                ) : null}
              </div>
            </article>
          ))}
          {!visibleMatches.length ? (
            <div className="watch-empty">
              <Radar size={22} />
              <p>暂时没有命中。点「同步最新动态」后再看看，或减少关键词限制。</p>
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}
