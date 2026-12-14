import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  CircleAlert,
  Clock3,
  Flame,
  Languages,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Rss,
  Search,
  FileText,
  X,
} from "lucide-react";
import { api, relativeTime } from "../api.js";
import { useApp } from "../store.jsx";
import PageHeader from "../components/PageHeader.jsx";

const CATEGORY_TONE = {
  体育科技: "amber",
  模型发布: "mint",
  研究论文: "violet",
  产品工具: "blue",
  教程观点: "amber",
  行业动态: "pink",
};

const EMPTY_SOURCE = { name: "", kind: "rss", url: "", repo: "", query: "" };

const TIME_WINDOW_OPTIONS = [
  { id: "30d", label: "近 30 天" },
  { id: "7d", label: "近 7 天" },
  { id: "24h", label: "24 小时" },
  { id: "all", label: "全部时间" },
];

const SOURCE_KIND_LABELS = {
  rss: "RSS",
  rsshub: "RSSHub",
  github: "GitHub Releases",
  "github-search": "GitHub 活跃仓",
  "bing-news": "必应新闻近30天",
  hn: "Hacker News",
  "hf-papers": "HF 高赞论文",
  devto: "Dev.to",
  x: "X API",
};

export default function FeedPage() {
  const { data, refresh, notify } = useApp();
  const [items, setItems] = useState([]);
  const [sources, setSources] = useState(data.feed.sources || []);
  const [categories, setCategories] = useState(data.feed.categories || []);
  const [category, setCategory] = useState("");
  const [source, setSource] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [timeWindow, setTimeWindow] = useState("30d");
  const [sortBy, setSortBy] = useState("heat");
  const [windowCounts, setWindowCounts] = useState(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [limit, setLimit] = useState(60);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingSources, setSavingSources] = useState(false);
  const [addingSource, setAddingSource] = useState(false);
  const [sourceForm, setSourceForm] = useState(EMPTY_SOURCE);
  const [total, setTotal] = useState(0);
  const [lastFetched, setLastFetched] = useState(data.feed.lastFetched);
  const [error, setError] = useState("");
  const [sourcePanel, setSourcePanel] = useState(false);
  const [summaries, setSummaries] = useState({});
  const [showAllSources, setShowAllSources] = useState(false);
  const [translation, setTranslation] = useState(data.feed.translation || null);
  const [translatingManual, setTranslatingManual] = useState(false);
  const [showOriginal, setShowOriginal] = useState({});
  const searchTimer = useRef(null);

  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(search.trim()), 320);
    return () => clearTimeout(searchTimer.current);
  }, [search]);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({
          limit: String(limit),
          window: timeWindow,
          sort: sortBy,
        });
        if (category) params.set("category", category);
        if (source) params.set("source", source);
        if (savedOnly) params.set("saved", "1");
        if (debouncedSearch) params.set("q", debouncedSearch);
        const result = await api(`/api/feed?${params}`);
        // Auto-fallback to "all" only if 30d has 0 items while older items exist and user hasn't filtered
        if (
          timeWindow === "30d" &&
          result.windowCounts?.["30d"] === 0 &&
          (result.total || 0) > 0 &&
          !category &&
          !source &&
          !debouncedSearch
        ) {
          setTimeWindow("all");
          return;
        }
        setItems(result.items);
        setSources(result.sources);
        setCategories(result.categories);
        setTotal(result.total);
        if (result.windowCounts) setWindowCounts(result.windowCounts);
        setLastFetched(result.lastFetched);
        if (result.translation) setTranslation(result.translation);
      } catch (requestError) {
        if (!silent) setError(requestError.message);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [category, source, savedOnly, debouncedSearch, limit, timeWindow, sortBy],
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!translation?.translating) return undefined;
    const timer = setInterval(() => {
      load({ silent: true });
    }, 4500);
    return () => clearInterval(timer);
  }, [translation?.translating, load]);

  async function triggerTranslate() {
    setTranslatingManual(true);
    try {
      const result = await api("/api/feed/translate", { method: "POST", body: {} });
      if (result.translation) setTranslation(result.translation);
      await load({ silent: true });
      await refresh({ silent: true });
      notify(
        result.translation?.pending > 0
          ? `已翻译 ${result.translatedNow || 0} 条，剩余 ${result.translation.pending} 条后台继续汉化中`
          : "知识流内容已全部翻译为中文",
      );
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setTranslatingManual(false);
    }
  }

  async function refreshFeed() {
    setRefreshing(true);
    try {
      const result = await api("/api/feed/refresh", { method: "POST", body: {} });
      if (result.skipped) {
        notify(result.reason || "刚刚已经刷新过", "info");
      } else {
        notify(`已同步 ${result.sourcesOk}/${result.sourcesTotal} 个可用来源，抓取 ${result.newItems} 条`);
      }
      await load();
      await refresh({ silent: true });
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setRefreshing(false);
    }
  }

  async function toggleSourceEnabled(target) {
    if (savingSources) return;
    setSavingSources(true);
    try {
      const next = sources.map((entry) =>
        entry.id === target.id ? { ...entry, enabled: !entry.enabled } : entry,
      );
      const result = await api("/api/sources", { method: "PUT", body: { sources: next } });
      setSources(result.sources);
      notify(target.enabled ? `已关闭「${target.name}」` : `已启用「${target.name}」`);
      refresh({ silent: true });
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setSavingSources(false);
    }
  }

  async function submitNewSource(event) {
    event.preventDefault();
    const name = sourceForm.name.trim();
    if (!name) {
      notify("请填写来源名称", "error");
      return;
    }
    if (sourceForm.kind === "rss" && !/^https?:\/\//i.test(sourceForm.url.trim())) {
      notify("请填写以 http:// 或 https:// 开头的 RSS 地址", "error");
      return;
    }
    if (sourceForm.kind === "github" && !/^[\w.-]+\/[\w.-]+$/.test(sourceForm.repo.trim())) {
      notify("GitHub 仓库格式应为 owner/repo", "error");
      return;
    }
    if (["bing-news", "hn", "github-search"].includes(sourceForm.kind) && !sourceForm.query.trim()) {
      notify("请填写搜索关键词", "error");
      return;
    }
    setSavingSources(true);
    try {
      const next = [
        ...sources,
        {
          name,
          kind: sourceForm.kind,
          url: sourceForm.url.trim(),
          repo: sourceForm.repo.trim(),
          query: sourceForm.query.trim(),
          color: "#c0522a",
          enabled: true,
        },
      ];
      const result = await api("/api/sources", { method: "PUT", body: { sources: next } });
      setSources(result.sources);
      setSourceForm(EMPTY_SOURCE);
      setAddingSource(false);
      setShowAllSources(true);
      notify(`已添加来源「${name}」，点击刷新资讯即可拉取`);
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setSavingSources(false);
    }
  }

  async function restoreDefaultSources() {
    if (!window.confirm("确定恢复默认订阅来源列表吗？")) return;
    setSavingSources(true);
    try {
      const result = await api("/api/sources/reset", { method: "POST", body: {} });
      setSources(result.sources);
      notify("已恢复默认订阅来源");
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setSavingSources(false);
    }
  }

  async function toggleSave(item) {
    setItems((current) =>
      current.map((entry) => (entry.id === item.id ? { ...entry, saved: !entry.saved } : entry)),
    );
    try {
      const result = await api(`/api/feed/${item.id}/save`, { method: "POST", body: {} });
      notify(result.saved ? "已收藏到知识库" : "已取消收藏");
      refresh({ silent: true });
    } catch (requestError) {
      setItems((current) =>
        current.map((entry) => (entry.id === item.id ? { ...entry, saved: !entry.saved } : entry)),
      );
      notify(requestError.message, "error");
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

  const failedSources = sources.filter(
    (entry) => entry.enabled && !entry.ok && !entry.skipped && entry.lastRun,
  );
  const activeSources = sources.filter((entry) => entry.enabled);
  const hasFilters = Boolean(category || source || savedOnly || search || timeWindow !== "30d");

  return (
    <>
      <PageHeader
        eyebrow="近 30 天跨平台脉冲"
        title="知识流"
        subtitle="融合 last30days 社区信号机制：并行聚合 Hacker News 开发者热议、Hugging Face 高赞论文、GitHub 活跃开源仓、必应近30天行业报道与 arXiv，外文自动汉化并按真实互动热度去重。"
        actions={
          <>
            {translation?.enabled && translation?.pending > 0 ? (
              <button
                className="btn btn-secondary"
                type="button"
                onClick={triggerTranslate}
                disabled={translatingManual || translation?.translating}
              >
                {translatingManual || translation?.translating ? (
                  <Loader2 size={15} className="spin" />
                ) : (
                  <Languages size={15} />
                )}
                {translation?.translating
                  ? `自动汉化中（余 ${translation.pending}）`
                  : `翻译未汉化（${translation.pending}）`}
              </button>
            ) : null}
            <button className="btn btn-primary" type="button" onClick={refreshFeed} disabled={refreshing}>
              {refreshing ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
              {refreshing ? "同步中…" : "刷新资讯"}
            </button>
          </>
        }
      />

      <section className="feed-meta card">
        <div className="feed-meta-item">
          <span className="feed-meta-icon mint">
            <Rss size={17} />
          </span>
          <div>
            <strong>{total}</strong>
            <small>条已收录资讯</small>
          </div>
        </div>
        <div className="feed-meta-item">
          <span className="feed-meta-icon blue">
            <Clock3 size={17} />
          </span>
          <div>
            <strong>{lastFetched ? relativeTime(lastFetched) : "等待同步"}</strong>
            <small>最近一次更新</small>
          </div>
        </div>
        <div className="feed-meta-item">
          <span className="feed-meta-icon amber">
            <BookmarkCheck size={17} />
          </span>
          <div>
            <strong>{data.feed.saved}</strong>
            <small>条已收藏</small>
          </div>
        </div>
        <div className="feed-meta-item">
          <span className="feed-meta-icon violet">
            <Languages size={17} />
          </span>
          <div>
            <strong>
              {!translation?.enabled
                ? "未开启自动翻译"
                : translation.translating
                  ? `汉化中 ${translation.translated}/${translation.totalForeign}`
                  : translation.pending === 0
                    ? "全中文已就绪"
                    : `已汉化 ${translation.translated}/${translation.totalForeign}`}
            </strong>
            <small>
              {translation?.enabled
                ? translation.translating
                  ? "后台自动翻译并实时刷新"
                  : `由 ${data.ai.model || "AI"} 自动译为中文`
                : "配置 AI_API_KEY 后自动翻译"}
            </small>
          </div>
        </div>
      </section>

      {failedSources.length > 0 ? (
        <section className="source-alert">
          <button type="button" className="source-alert-main" onClick={() => setSourcePanel(!sourcePanel)}>
            <CircleAlert size={17} />
            <span>
              <strong>{failedSources.length} 个资讯来源暂时连接超时</strong>
              <small>单个来源失败不影响其余来源，可在右侧订阅来源中点击关闭。</small>
            </span>
            <ChevronDown size={17} className={sourcePanel ? "open" : ""} />
          </button>
          {sourcePanel ? (
            <div className="source-status-list">
              {failedSources.map((entry) => (
                <div className="source-status-row" key={entry.id}>
                  <span className="source-dot" style={{ background: entry.color }} />
                  <strong>{entry.name}</strong>
                  <em>{entry.error || "未知错误"}</em>
                  {entry.hint ? <small>{entry.hint}</small> : null}
                </div>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="feed-filter card">
        <div className="feed-window-bar">
          <div className="window-pills" role="tablist" aria-label="时间范围">
            {TIME_WINDOW_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`window-pill ${timeWindow === opt.id ? "active" : ""}`}
                onClick={() => setTimeWindow(opt.id)}
              >
                {opt.label}
                {windowCounts && typeof windowCounts[opt.id] === "number" ? (
                  <em>{windowCounts[opt.id]}</em>
                ) : null}
              </button>
            ))}
          </div>
          <div className="sort-pills" role="group" aria-label="排序方式">
            <button
              type="button"
              className={`sort-pill ${sortBy === "heat" ? "active" : ""}`}
              onClick={() => setSortBy("heat")}
              title="按社区点赞/评论/Star 互动量 + 30天时效衰减 + 多平台共现排序"
            >
              <Flame size={13} /> 综合热度
            </button>
            <button
              type="button"
              className={`sort-pill ${sortBy === "latest" ? "active" : ""}`}
              onClick={() => setSortBy("latest")}
            >
              <Clock3 size={13} /> 最新发布
            </button>
          </div>
        </div>
        <div className="category-tabs">
          <button
            type="button"
            className={`category-tab ${!category ? "active" : ""}`}
            onClick={() => setCategory("")}
          >
            全部
          </button>
          {categories.map((name) => (
            <button
              type="button"
              key={name}
              className={`category-tab ${category === name ? "active" : ""}`}
              onClick={() => setCategory(category === name ? "" : name)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="feed-filter-row">
          <label className="search-box">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="搜索标题、摘要或来源（如 Sportscode、table tennis、pose）…"
            />
            {search ? (
              <button type="button" onClick={() => setSearch("")} aria-label="清空搜索">
                <X size={14} />
              </button>
            ) : null}
          </label>
          <div className="select-wrap">
            <select value={source} onChange={(event) => setSource(event.target.value)}>
              <option value="">所有来源</option>
              {activeSources.map((entry) => (
                <option value={entry.id} key={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </div>
          <button
            type="button"
            className={`filter-toggle ${savedOnly ? "active" : ""}`}
            onClick={() => setSavedOnly(!savedOnly)}
          >
            <Bookmark size={15} /> 只看收藏
          </button>
          {hasFilters ? (
            <button
              type="button"
              className="filter-clear"
              onClick={() => {
                setCategory("");
                setSource("");
                setSavedOnly(false);
                setSearch("");
                setTimeWindow("30d");
              }}
            >
              清除筛选
            </button>
          ) : null}
        </div>
      </section>

      <div className="feed-layout">
        <div className="feed-list">
          {loading ? (
            <div className="feed-loading card">
              <Loader2 className="spin" size={22} /> 正在读取资讯…
            </div>
          ) : null}
          {!loading && error ? (
            <div className="feed-loading card">
              <CircleAlert size={20} /> {error}
              <button className="btn btn-secondary btn-sm" type="button" onClick={load}>
                重试
              </button>
            </div>
          ) : null}
          {!loading && !error && items.length === 0 ? (
            <div className="empty-state card">
              <Rss size={28} />
              <h3>{savedOnly ? "还没有收藏任何内容" : hasFilters ? "没有匹配的资讯" : "资讯正在路上"}</h3>
              <p>
                {savedOnly
                  ? "在资讯卡片上点击收藏，稍后在这里集中阅读。"
                  : hasFilters
                    ? "换个关键词或清除筛选试试。"
                    : "点击右上角刷新，从 SportsPro、arXiv、OpenAI、DeepMind 等来源拉取最新动态。"}
              </p>
              {hasFilters ? (
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => {
                    setCategory("");
                    setSource("");
                    setSavedOnly(false);
                    setSearch("");
                  }}
                >
                  清除筛选
                </button>
              ) : null}
            </div>
          ) : null}

          {items.map((item) => {
            const summaryState = summaries[item.id];
            const rawMode = Boolean(showOriginal[item.id]);
            const displayTitle = rawMode && item.originalTitle ? item.originalTitle : item.title;
            const baseSummary = rawMode && item.originalSummary ? item.originalSummary : item.summary;
            const shownSummary = summaryState?.text || item.summaryText || baseSummary;
            return (
              <article className="feed-card card" key={item.id}>
                <div className="feed-card-head">
                  <span className="feed-source">
                    <span className="source-dot" style={{ background: item.sourceColor || "#5eead4" }} />
                    {item.sourceName}
                  </span>
                  <span className={`status-pill ${CATEGORY_TONE[item.category] || "gray"}`}>{item.category}</span>
                  {item.translated ? (
                    <span className="status-pill mint">{rawMode ? "英文原文" : "中文译文"}</span>
                  ) : null}
                  <span className="soft-meta">
                    <Clock3 size={12} /> {relativeTime(item.publishedAt)}
                  </span>
                  {item.engagement?.badge ? (
                    <span className="pulse-metric-pill" title="真实社区互动指标（点赞 / 评论 / Star）">
                      {item.engagement.badge}
                    </span>
                  ) : item.metrics ? (
                    <span className="soft-meta">
                      ♥ {item.metrics.like_count || 0} · ↻ {item.metrics.retweet_count || 0}
                    </span>
                  ) : null}
                  {item.corroborations?.length > 1 ? (
                    <span
                      className="pulse-corr-pill"
                      title={`多平台共现：${item.corroborations.map((c) => c.sourceName).join(" + ")}`}
                    >
                      多源 ×{item.corroborations.length}
                    </span>
                  ) : null}
                  {item.heatScore >= 40 ? (
                    <span className="pulse-heat-pill" title="last30days 综合热度分（社区互动 + 时效 + 共现）">
                      热度 {item.heatScore}
                    </span>
                  ) : null}
                </div>
                <a href={item.link} target="_blank" rel="noreferrer noopener" className="feed-title">
                  {displayTitle}
                  <ArrowUpRight size={17} />
                </a>
                {shownSummary ? (
                  <p className={`feed-summary ${summaryState?.mode === "ai" || item.summaryMode === "ai" ? "ai" : ""}`}>
                    {shownSummary}
                  </p>
                ) : null}
                {summaryState?.loading ? (
                  <div className="summary-loading">
                    <Loader2 size={14} className="spin" /> AI 正在读取…
                  </div>
                ) : null}
                {summaryState?.error ? <p className="form-error">{summaryState.error}</p> : null}
                <div className="feed-card-foot">
                  <button
                    type="button"
                    className="ghost-action"
                    onClick={() => summarize(item)}
                    disabled={summaryState?.loading}
                    title={data.ai.enabled ? "用 AI 生成中文解读" : "未配置 AI，将显示原文摘录"}
                  >
                    {summaryState?.loading ? <Loader2 size={15} className="spin" /> : <FileText size={15} />}
                    {data.ai.enabled ? "深度解读" : "提取摘要"}
                  </button>
                  {item.translated && (item.originalTitle || item.originalSummary) ? (
                    <button
                      type="button"
                      className={`ghost-action ${rawMode ? "saved" : ""}`}
                      onClick={() =>
                        setShowOriginal((current) => ({ ...current, [item.id]: !current[item.id] }))
                      }
                    >
                      <Languages size={15} />
                      {rawMode ? "看中文" : "看原文"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={`ghost-action ${item.saved ? "saved" : ""}`}
                    onClick={() => toggleSave(item)}
                  >
                    {item.saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                    {item.saved ? "已收藏" : "收藏"}
                  </button>
                  {item.engagement?.discussionUrl && item.engagement.discussionUrl !== item.link ? (
                    <a
                      href={item.engagement.discussionUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="ghost-action"
                      title="查看社区原帖评论区"
                    >
                      <MessageSquare size={14} /> 社区讨论
                    </a>
                  ) : null}
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="ghost-action push-right"
                  >
                    阅读原文 <ArrowUpRight size={14} />
                  </a>
                </div>
              </article>
            );
          })}

          {!loading && items.length > 0 && !debouncedSearch && !savedOnly && limit < 360 ? (
            <button type="button" className="load-more" onClick={() => setLimit(limit + 60)}>
              加载更多资讯
            </button>
          ) : null}
        </div>

        <aside className="feed-aside">
          <section className="card source-card">
            <div className="card-head compact">
              <div>
                <p className="eyebrow">数据源管理</p>
                <h3>订阅来源</h3>
              </div>
              <div className="source-head-actions">
                <button
                  type="button"
                  className="icon-btn"
                  title="添加自定义 RSS / GitHub 来源"
                  onClick={() => setAddingSource((value) => !value)}
                >
                  <Plus size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="恢复默认来源"
                  onClick={restoreDefaultSources}
                  disabled={savingSources}
                >
                  <RotateCcw size={14} />
                </button>
              </div>
            </div>

            {addingSource ? (
              <form className="source-add-form" onSubmit={submitNewSource}>
                <input
                  className="text-input"
                  value={sourceForm.name}
                  onChange={(event) => setSourceForm({ ...sourceForm, name: event.target.value })}
                  placeholder="来源名称（如：乒乓世界 RSS）"
                  maxLength={40}
                />
                <select
                  className="text-input"
                  value={sourceForm.kind}
                  onChange={(event) => setSourceForm({ ...sourceForm, kind: event.target.value })}
                >
                  <option value="rss">RSS / Atom 订阅链接</option>
                  <option value="bing-news">必应新闻 · 近 30 天关键词追踪</option>
                  <option value="hn">Hacker News · 近 30 天社区讨论</option>
                  <option value="github-search">GitHub · 近 30 天活跃仓库搜索</option>
                  <option value="github">GitHub Releases (owner/repo)</option>
                </select>
                {sourceForm.kind === "rss" ? (
                  <input
                    className="text-input"
                    value={sourceForm.url}
                    onChange={(event) => setSourceForm({ ...sourceForm, url: event.target.value })}
                    placeholder="https://example.com/feed.xml"
                  />
                ) : sourceForm.kind === "github" ? (
                  <input
                    className="text-input"
                    value={sourceForm.repo}
                    onChange={(event) => setSourceForm({ ...sourceForm, repo: event.target.value })}
                    placeholder="open-mmlab/mmpose"
                  />
                ) : (
                  <input
                    className="text-input"
                    value={sourceForm.query}
                    onChange={(event) => setSourceForm({ ...sourceForm, query: event.target.value })}
                    placeholder={
                      sourceForm.kind === "bing-news"
                        ? '"Sportscode" OR "table tennis" AI'
                        : sourceForm.kind === "hn"
                          ? "SAM 2 YOLO video tracking"
                          : "table tennis tracking OR sports pose"
                    }
                  />
                )}
                <div className="source-add-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAddingSource(false)}>
                    取消
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={savingSources}>
                    添加
                  </button>
                </div>
              </form>
            ) : null}

            <div className="source-list">
              {(showAllSources ? sources : sources.slice(0, 8)).map((entry) => {
                const stateClass = !entry.enabled
                  ? "off"
                  : entry.ok
                    ? "ok"
                    : entry.skipped
                      ? "off"
                      : entry.lastRun
                        ? "fail"
                        : "off";
                const stateLabel = !entry.enabled
                  ? "已关"
                  : entry.ok
                    ? "正常"
                    : entry.skipped
                      ? entry.kind === "x"
                        ? "待配密钥"
                        : "网络跳过"
                      : entry.lastRun
                        ? "失败"
                        : "待同步";
                return (
                  <div className="source-row" key={entry.id}>
                    <span className="source-dot" style={{ background: entry.color }} />
                    <span className="source-name">
                      <strong>{entry.name}</strong>
                      <small>
                        {SOURCE_KIND_LABELS[entry.kind] || "RSS"}
                        {entry.ok ? ` · ${entry.count} 条` : entry.hint ? ` · ${entry.hint}` : ""}
                      </small>
                    </span>
                    <button
                      type="button"
                      className={`source-state source-toggle-btn ${stateClass}`}
                      onClick={() => toggleSourceEnabled(entry)}
                      disabled={savingSources}
                      title={entry.enabled ? "点击暂停该来源" : "点击启用该来源"}
                    >
                      {stateLabel}
                    </button>
                  </div>
                );
              })}
            </div>
            {sources.length > 8 ? (
              <button
                type="button"
                className="text-link source-expand"
                onClick={() => setShowAllSources(!showAllSources)}
              >
                {showAllSources ? "收起" : `查看全部 ${sources.length} 个（点击右侧状态可启停）`}
              </button>
            ) : null}
          </section>

          <section className="card info-card">
            <FileText size={19} />
            <h3>把资讯变成认知</h3>
            <ol>
              <li>先读标题和摘要，判断是否与你的产品或技术目标相关。</li>
              <li>值得深入的论文或竞品动态，点「AI 解读」并收藏。</li>
              <li>去「竞品情报」页按 Sportscode、乒乓球、姿态追踪等维度集中复盘。</li>
            </ol>
          </section>

          {!data.ai.enabled ? (
            <section className="card config-card">
              <p className="eyebrow">可选配置</p>
              <h3>开启中文解读</h3>
              <p>
                在 `.env` 中配置 `AI_API_KEY`、`AI_BASE_URL` 与 `AI_MODEL`，重启后可一键生成中文摘要与每日简报。
              </p>
            </section>
          ) : null}
        </aside>
      </div>
    </>
  );
}
