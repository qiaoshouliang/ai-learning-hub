import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Clock3,
  Crosshair,
  Eye,
  EyeOff,
  FileText,
  Filter,
  Flame,
  Languages,
  Layers,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { api, relativeTime } from "../api.js";
import { useApp } from "../store.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Markdown from "../components/Markdown.jsx";

const EMPTY_FORM = { name: "", category: "技战术视频分析", keywords: "", accounts: "" };

const QUICK_PULSE_TOPICS = [
  "Hudl Sportscode 技战术视频分析",
  "乒乓球 AI 落点与旋转追踪",
  "SAM 2 体育视频分割与多目标追踪",
  "SwingVision 球拍运动端侧 AI",
];

const INTEL_WINDOWS = [
  { id: "30d", label: "近 30 天" },
  { id: "7d", label: "近 7 天" },
  { id: "24h", label: "24 小时" },
  { id: "all", label: "全部" },
];

function splitList(value) {
  return String(value || "")
    .split(/[,，、\n]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export default function IntelPage() {
  const { data: appData, notify, refresh } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState(null);
  const [timeWindow, setTimeWindow] = useState("30d");
  const [sortBy, setSortBy] = useState("signal");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [summaries, setSummaries] = useState({});
  const [showOriginal, setShowOriginal] = useState({});

  // last30days Pulse Research state
  const [pulseTopic, setPulseTopic] = useState("");
  const [pulseRunning, setPulseRunning] = useState(false);
  const [pulseTargetLabel, setPulseTargetLabel] = useState("");
  const [activeReportId, setActiveReportId] = useState(null);
  const pulseRef = useRef(null);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ window: timeWindow, sort: sortBy });
        const result = await api(`/api/intel?${params}`);
        if (
          timeWindow === "30d" &&
          result.windowCounts?.["30d"] === 0 &&
          (result.windowCounts?.all || 0) > 0
        ) {
          setTimeWindow("all");
          return;
        }
        setData(result);
        if (result.reports?.length > 0) {
          setActiveReportId((prev) =>
            prev && result.reports.some((r) => r.id === prev) ? prev : result.reports[0].id,
          );
        }
      } catch (requestError) {
        if (!silent) setError(requestError.message);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [timeWindow, sortBy],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function runPulse({ topic = "", competitor = null } = {}) {
    const cleanTopic = competitor ? competitor.name : String(topic || pulseTopic).trim();
    if (!cleanTopic) {
      notify("请输入要深挖的技术/竞品主题，或直接点竞品卡片上的「近30天深挖」", "error");
      return;
    }
    setPulseRunning(true);
    setPulseTargetLabel(cleanTopic);
    pulseRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    try {
      const result = await api("/api/intel/pulse", {
        method: "POST",
        body: {
          topic: cleanTopic,
          competitorId: competitor?.id || "",
          days: 30,
          window: timeWindow,
          sort: sortBy,
        },
      });
      if (result.intel) setData(result.intel);
      if (result.report) {
        setActiveReportId(result.report.id);
        if (!competitor) setPulseTopic("");
        notify(`已完成「${result.report.topic}」近 30 天跨平台深挖（聚合 ${result.report.items?.length || 0} 条核心证据）`);
      }
      refresh({ silent: true });
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setPulseRunning(false);
      setPulseTargetLabel("");
    }
  }

  async function removeReport(reportId) {
    try {
      const result = await api(`/api/intel/reports/${reportId}`, { method: "DELETE" });
      setData((current) => (current ? { ...current, reports: result.reports || [] } : current));
      if (activeReportId === reportId) {
        setActiveReportId(result.reports?.[0]?.id || null);
      }
      notify("已删除该份脉冲研报");
    } catch (requestError) {
      notify(requestError.message, "error");
    }
  }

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

  async function applyPreset(preset, mode = "replace") {
    if (
      mode === "replace" &&
      data?.watchlist?.length > 0 &&
      !window.confirm(`确定切换为「${preset.name}」（共 ${preset.count} 项）吗？现有监控名单将被替换。`)
    ) {
      return;
    }
    setSaving(true);
    try {
      const result = await api("/api/intel/preset", {
        method: "POST",
        body: { presetId: preset.id, mode },
      });
      setData(result);
      setFilter(null);
      notify(mode === "merge" ? `已合并「${preset.name}」` : `已加载预设「${preset.name}」`);
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function refreshIntel() {
    setRefreshing(true);
    try {
      const result = await api("/api/intel/refresh", {
        method: "POST",
        body: { window: timeWindow, sort: sortBy },
      });
      setData(result.intel);
      notify(
        result.skipped
          ? result.reason || "刚刚已经同步过"
          : `已同步 ${result.sourcesOk}/${result.sourcesTotal} 个可用源，抓取 ${result.newItems} 条`,
      );
      refresh({ silent: true });
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setRefreshing(false);
    }
  }

  async function summarize(item) {
    setSummaries((current) => ({ ...current, [item.id]: { loading: true } }));
    try {
      const result = await api(`/api/feed/${item.id}/summarize`, { method: "POST", body: {} });
      setSummaries((current) => ({ ...current, [item.id]: result }));
      if (result.mode !== "ai") notify("已使用原文摘录；配置 AI_API_KEY 可生成中文分析", "info");
    } catch (requestError) {
      setSummaries((current) => ({ ...current, [item.id]: { error: requestError.message } }));
      notify(requestError.message, "error");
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
      category: entry.category || "技战术视频分析",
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
        <Loader2 className="spin" size={24} /> 正在汇总体育科技与近 30 天竞品信号…
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="empty-state card">
        <X size={28} />
        <h2>竞品情报加载失败</h2>
        <p>{error}</p>
        <button type="button" className="btn btn-secondary" onClick={() => load()}>
          重试
        </button>
      </div>
    );
  }

  const { stats, watchlist, presets = [], matches, topics, reports = [], windowCounts = {}, note } = data;
  const activeReport = reports.find((r) => r.id === activeReportId) || reports[0] || null;
  const visibleMatches = matches.filter((item) => {
    if (!filter) return true;
    if (filter.type === "competitor") return item.competitors.includes(filter.value);
    if (filter.type === "competitor-any") return item.competitors.length > 0;
    if (filter.type === "topic") return item.topics.includes(filter.value);
    return true;
  });
  const activeNames = Object.fromEntries(watchlist.map((entry) => [entry.id, entry]));
  const topicNames = Object.fromEntries(topics.map((topic) => [topic.id, topic.name]));
  const aiEnabled = Boolean(appData?.ai?.enabled);

  return (
    <>
      <PageHeader
        eyebrow="近 30 天实证情报系统"
        title="体育科技与竞品情报"
        subtitle="参考 last30days 多源脉冲情报法：一键跨必应新闻、Hacker News 社区评论、GitHub 活跃仓、Hugging Face 高赞论文与 arXiv 深挖任意竞品或技术近 30 天真实动态。"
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
          <span className="intel-stat-icon amber">
            <Filter size={18} />
          </span>
          <strong>{stats.competitorMatches ?? 0}</strong>
          <small>条竞品直接命中</small>
        </div>
        <div className="intel-stat card">
          <span className="intel-stat-icon mint">
            <Radar size={18} />
          </span>
          <strong>{stats.last30dMatches ?? stats.matches}</strong>
          <small>条近 30 天有效信号</small>
        </div>
        <div className="intel-stat card">
          <span className="intel-stat-icon violet">
            <RefreshCw size={18} />
          </span>
          <strong>{stats.lastFetched ? relativeTime(stats.lastFetched) : "未同步"}</strong>
          <small>今日新增 {stats.todayMatches} 条</small>
        </div>
      </section>

      {/* last30days Interactive Deep Research Workbench */}
      <section className="card intel-panel pulse-workbench" ref={pulseRef}>
        <div className="intel-panel-head">
          <div>
            <p className="eyebrow">LAST 30 DAYS PULSE</p>
            <h2>近 30 天全网脉冲深挖</h2>
          </div>
          <span className="soft-meta">并行扫描新闻 · HN 评论原声 · GitHub · HF 论文 · arXiv</span>
        </div>

        <form
          className="pulse-search-form"
          onSubmit={(event) => {
            event.preventDefault();
            runPulse({ topic: pulseTopic });
          }}
        >
          <label className="pulse-input-wrap">
            <Search size={16} />
            <input
              value={pulseTopic}
              onChange={(event) => setPulseTopic(event.target.value)}
              placeholder="输入任意竞品或技术方向（如：Hudl Sportscode、乒乓球落点追踪、ByteTrack、MCP）…"
              disabled={pulseRunning}
            />
            {pulseTopic ? (
              <button type="button" onClick={() => setPulseTopic("")} aria-label="清空">
                <X size={14} />
              </button>
            ) : null}
          </label>
          <button type="submit" className="btn btn-primary" disabled={pulseRunning}>
            {pulseRunning ? <Loader2 size={16} className="spin" /> : <Radar size={16} />}
            {pulseRunning ? `深挖「${pulseTargetLabel}」中…` : "近 30 天深挖"}
          </button>
        </form>

        <div className="pulse-quick-row">
          <span className="soft-meta">一键试跑：</span>
          {QUICK_PULSE_TOPICS.map((item) => (
            <button
              key={item}
              type="button"
              className="pulse-quick-chip"
              disabled={pulseRunning}
              onClick={() => {
                setPulseTopic(item);
                runPulse({ topic: item });
              }}
            >
              {item}
            </button>
          ))}
        </div>

        {pulseRunning ? (
          <div className="pulse-running-banner">
            <Loader2 size={18} className="spin" />
            <div>
              <strong>正在并行检索「{pulseTargetLabel}」近 30 天跨平台信号与开发者原声…</strong>
              <small>正在汇总必应新闻、Hacker News 讨论与评论、GitHub 活跃仓库、Hugging Face 高赞论文与 arXiv，并合成带引用编号的中文研报。</small>
            </div>
          </div>
        ) : null}

        {reports.length > 0 ? (
          <div className="pulse-reports-area">
            <div className="pulse-report-tabs">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className={`pulse-report-tab ${activeReport?.id === rep.id ? "active" : ""}`}
                >
                  <button type="button" onClick={() => setActiveReportId(rep.id)}>
                    <strong>{rep.topic}</strong>
                    <small>{relativeTime(rep.createdAt)}</small>
                  </button>
                  <button
                    type="button"
                    className="pulse-tab-close"
                    title="删除该研报"
                    onClick={() => removeReport(rep.id)}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>

            {activeReport ? (
              <div className="pulse-report-card">
                <div className="pulse-report-meta">
                  <div>
                    <span className="pulse-stamp">近 30 天脉冲研报</span>
                    <h3>{activeReport.topic}</h3>
                    <small>
                      生成于 {relativeTime(activeReport.createdAt)} · 检索词：
                      {(activeReport.queries || []).slice(0, 6).join(" / ")}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={pulseRunning}
                    onClick={() =>
                      runPulse({
                        topic: activeReport.topic,
                        competitor: activeReport.competitorId ? activeNames[activeReport.competitorId] : null,
                      })
                    }
                  >
                    <RefreshCw size={13} /> 重新深挖
                  </button>
                </div>

                {activeReport.channelStats?.length ? (
                  <div className="pulse-channels">
                    {activeReport.channelStats.map((ch) => (
                      <span
                        key={ch.id}
                        className={`pulse-channel-pill ${ch.count > 0 ? "hit" : ""}`}
                        title={ch.error || `${ch.name}: ${ch.count} 条`}
                      >
                        {ch.name} <em>{ch.count}</em>
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="pulse-briefing-body">
                  <Markdown className="tutor-md">{activeReport.markdown}</Markdown>
                </div>

                {activeReport.communityVoices?.length > 0 ? (
                  <div className="pulse-voices">
                    <h4>
                      <MessageSquare size={15} /> 开发者社区真实原声（近 30 天）
                    </h4>
                    <div className="pulse-voice-grid">
                      {activeReport.communityVoices.map((voice) => (
                        <blockquote key={voice.id} className="pulse-voice-item">
                          <p>“{voice.excerpt}”</p>
                          <footer>
                            <span>
                              <strong>{voice.author}</strong> · {voice.storyTitle}
                            </span>
                            <a href={voice.link} target="_blank" rel="noreferrer noopener">
                              原帖 <ArrowUpRight size={12} />
                            </a>
                          </footer>
                        </blockquote>
                      ))}
                    </div>
                  </div>
                ) : null}

                {activeReport.items?.length > 0 ? (
                  <div className="pulse-evidence">
                    <h4>跨平台原始证据链（按真实互动热度与相关性排序）</h4>
                    <div className="pulse-evidence-list">
                      {activeReport.items.map((ev) => (
                        <a
                          key={`${ev.ref}-${ev.id}`}
                          href={ev.link}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="pulse-evidence-row"
                        >
                          <span className="pulse-ref-num">[{ev.ref}]</span>
                          <div className="pulse-ev-main">
                            <strong>{ev.title}</strong>
                            <small>
                              {ev.sourceName} · {relativeTime(ev.publishedAt)}
                              {ev.engagement?.badge ? ` · ${ev.engagement.badge}` : ""}
                              {ev.corroborations?.length > 1 ? ` · 多源 ×${ev.corroborations.length}` : ""}
                            </small>
                          </div>
                          <span className="pulse-ev-score">热度 {ev.heatScore || 0}</span>
                          <ArrowUpRight size={14} />
                        </a>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="card intel-panel">
        <div className="intel-panel-head">
          <div>
            <p className="eyebrow">监控对象</p>
            <h2>竞品监控矩阵</h2>
          </div>
          <div className="intel-head-tools">
            <button type="button" className="btn btn-ghost btn-sm" onClick={startAdd}>
              <Plus size={14} /> 自定义新增
            </button>
          </div>
        </div>

        {presets.length > 0 ? (
          <div className="intel-presets">
            <span className="intel-presets-label">
              <Layers size={13} /> 行业预设：
            </span>
            {presets.map((preset) => (
              <div className="preset-pill-group" key={preset.id} title={preset.description}>
                <button
                  type="button"
                  className="preset-pill"
                  disabled={saving}
                  onClick={() => applyPreset(preset, "replace")}
                >
                  {preset.name} <em>{preset.count}</em>
                </button>
                <button
                  type="button"
                  className="preset-merge"
                  disabled={saving}
                  title={`把「${preset.name}」补充合并到现有监控名单`}
                  onClick={() => applyPreset(preset, "merge")}
                >
                  +合并
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {editorOpen ? (
          <form className="intel-editor" onSubmit={submitEditor}>
            <div className="intel-editor-grid">
              <label>
                <span>竞品 / 产品名称</span>
                <input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="例如：Hudl Sportscode / STUPA Analytics"
                  maxLength={48}
                  autoFocus
                />
              </label>
              <label>
                <span>赛道分类</span>
                <input
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}
                  placeholder="技战术视频分析 / 乒乓球 AI / 鹰眼追踪"
                  maxLength={24}
                />
              </label>
              <label className="wide">
                <span>监控关键词（逗号分隔，英文自动按词边界精准匹配）</span>
                <input
                  value={form.keywords}
                  onChange={(event) => setForm({ ...form, keywords: event.target.value })}
                  placeholder="Sportscode, Hudl, tactical analysis, 乒乓球技战术, 落点分析"
                />
              </label>
              <label className="wide">
                <span>X 账号（可选，逗号分隔）</span>
                <input
                  value={form.accounts}
                  onChange={(event) => setForm({ ...form, accounts: event.target.value })}
                  placeholder="Hudl, HudlAnalysis, WTTGlobal"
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
          {watchlist.map((entry) => {
            const isFiltered = filter?.type === "competitor" && filter.value === entry.id;
            return (
              <article
                key={entry.id}
                className={`watch-card ${entry.enabled === false ? "paused" : ""} ${isFiltered ? "selected" : ""}`}
                style={{ "--watch-color": entry.color }}
              >
                <div className="watch-top">
                  <span className="watch-dot" />
                  <div>
                    <strong>{entry.name}</strong>
                    <small>{entry.category || "竞品"}</small>
                  </div>
                  <button
                    type="button"
                    className={`watch-count-btn ${entry.mentions > 0 ? "has-hits" : ""}`}
                    onClick={() =>
                      setFilter(isFiltered ? null : { type: "competitor", value: entry.id })
                    }
                    title="点击只看该竞品命中动态"
                  >
                    {entry.mentions} 条
                  </button>
                </div>
                <p>{(entry.keywords || []).join(" · ") || "未设置关键词"}</p>
                <div className="watch-actions">
                  <button
                    type="button"
                    className="watch-pulse-btn"
                    disabled={pulseRunning}
                    onClick={() => runPulse({ competitor: entry })}
                    title="跨新闻、Hacker News、GitHub、论文库深挖该竞品近 30 天动态"
                  >
                    <Radar size={13} /> 近30天深挖
                  </button>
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
            );
          })}
          {!watchlist.length ? (
            <div className="watch-empty">
              <Radar size={22} />
              <p>还没有监控对象。可点击上方「行业预设」一键加载体育科技与乒乓球竞品矩阵。</p>
            </div>
          ) : null}
        </div>
        <p className="intel-note">{note}</p>
      </section>

      <section className="card intel-panel">
        <div className="intel-panel-head">
          <div>
            <p className="eyebrow">技术方向</p>
            <h2>体育科技与运动视觉热点</h2>
          </div>
          <span className="soft-meta">点击主题或竞品标签筛选信号</span>
        </div>
        <div className="topic-cloud">
          <button
            type="button"
            className={`topic-chip ${filter?.type === "competitor-any" ? "active" : ""}`}
            onClick={() =>
              setFilter(filter?.type === "competitor-any" ? null : { type: "competitor-any" })
            }
          >
            竞品直接提及
            <em>{stats.competitorMatches ?? 0}</em>
          </button>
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
            <p className="eyebrow">命中记录</p>
            <h2>最新情报信号</h2>
          </div>
          <div className="intel-stream-controls">
            <div className="window-pills compact">
              {INTEL_WINDOWS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`window-pill ${timeWindow === opt.id ? "active" : ""}`}
                  onClick={() => setTimeWindow(opt.id)}
                >
                  {opt.label}
                  {typeof windowCounts[opt.id] === "number" ? <em>{windowCounts[opt.id]}</em> : null}
                </button>
              ))}
            </div>
            <div className="sort-pills compact">
              <button
                type="button"
                className={`sort-pill ${sortBy === "signal" ? "active" : ""}`}
                onClick={() => setSortBy("signal")}
              >
                信号强度
              </button>
              <button
                type="button"
                className={`sort-pill ${sortBy === "heat" ? "active" : ""}`}
                onClick={() => setSortBy("heat")}
              >
                <Flame size={12} /> 社区热度
              </button>
              <button
                type="button"
                className={`sort-pill ${sortBy === "latest" ? "active" : ""}`}
                onClick={() => setSortBy("latest")}
              >
                <Clock3 size={12} /> 最新
              </button>
            </div>
            {filter ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilter(null)}>
                <X size={13} /> 清除筛选
              </button>
            ) : null}
          </div>
        </div>
        {filter ? (
          <div className="intel-filter-note">
            正在筛选：
            <strong>
              {filter.type === "topic"
                ? topicNames[filter.value]
                : filter.type === "competitor-any"
                  ? "所有竞品直接提及"
                  : activeNames[filter.value]?.name}
            </strong>
            ・{visibleMatches.length} 条
          </div>
        ) : null}
        <div className="intel-list">
          {visibleMatches.map((item) => {
            const summaryState = summaries[item.id];
            const rawMode = Boolean(showOriginal[item.id]);
            const displayTitle = rawMode && item.originalTitle ? item.originalTitle : item.title;
            const baseSummary = rawMode && item.originalSummary ? item.originalSummary : item.summary;
            const shownSummary = summaryState?.text || item.summaryText || baseSummary;
            const isAiSummary = summaryState?.mode === "ai" || item.summaryMode === "ai";
            return (
              <article key={item.id} className="intel-item">
                <div className="intel-item-top">
                  <div className="intel-item-badges">
                    <span className="intel-source" style={{ "--source-color": item.sourceColor || "#38bdf8" }}>
                      {item.sourceName}
                    </span>
                    {item.engagement?.badge ? (
                      <span className="pulse-metric-pill">{item.engagement.badge}</span>
                    ) : null}
                    {item.corroborations?.length > 1 ? (
                      <span
                        className="pulse-corr-pill"
                        title={`多源验证：${item.corroborations.map((c) => c.sourceName).join(" + ")}`}
                      >
                        多源 ×{item.corroborations.length}
                      </span>
                    ) : null}
                    <span className="pulse-heat-pill">信号 {item.score}</span>
                  </div>
                  <span className="soft-meta">{relativeTime(item.publishedAt)}</span>
                </div>
                <h3>{displayTitle}</h3>
                {shownSummary ? (
                  <p className={isAiSummary ? "intel-summary-ai" : ""}>
                    {isAiSummary || shownSummary.length <= 240
                      ? shownSummary
                      : `${shownSummary.slice(0, 240)}…`}
                  </p>
                ) : null}
                {summaryState?.error ? <p className="form-error">{summaryState.error}</p> : null}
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
                  <div className="intel-item-actions">
                    {item.translated && (item.originalTitle || item.originalSummary) ? (
                      <button
                        type="button"
                        className="ghost-action"
                        onClick={() =>
                          setShowOriginal((current) => ({ ...current, [item.id]: !current[item.id] }))
                        }
                      >
                        <Languages size={13} />
                        {rawMode ? "看中文" : "看原文"}
                      </button>
                    ) : null}
                    {item.engagement?.discussionUrl && item.engagement.discussionUrl !== item.link ? (
                      <a href={item.engagement.discussionUrl} target="_blank" rel="noreferrer noopener">
                        社区讨论 <MessageSquare size={12} />
                      </a>
                    ) : null}
                    <button
                      type="button"
                      className="ghost-action"
                      onClick={() => summarize(item)}
                      disabled={summaryState?.loading}
                    >
                      {summaryState?.loading ? <Loader2 size={13} className="spin" /> : <FileText size={13} />}
                      {aiEnabled ? "深度解读" : "提取摘要"}
                    </button>
                    {item.link ? (
                      <a href={item.link} target="_blank" rel="noreferrer noopener">
                        查看原文 <ArrowUpRight size={13} />
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
          {!visibleMatches.length ? (
            <div className="watch-empty">
              <Radar size={22} />
              <p>当前筛选下暂无命中信号。可点上方「近 30 天全网脉冲深挖」或右上角「同步最新动态」。</p>
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}
