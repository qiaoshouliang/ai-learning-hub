import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  CircleAlert,
  Clock3,
  Loader2,
  RefreshCw,
  Rss,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { api, relativeTime } from "../api.js";
import { useApp } from "../store.jsx";
import PageHeader from "../components/PageHeader.jsx";

const CATEGORY_TONE = {
  模型发布: "mint",
  研究论文: "violet",
  产品工具: "blue",
  教程观点: "amber",
  行业动态: "pink",
};

export default function FeedPage() {
  const { data, refresh, notify } = useApp();
  const [items, setItems] = useState([]);
  const [sources, setSources] = useState(data.feed.sources || []);
  const [categories, setCategories] = useState(data.feed.categories || []);
  const [category, setCategory] = useState("");
  const [source, setSource] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [limit, setLimit] = useState(60);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [total, setTotal] = useState(0);
  const [lastFetched, setLastFetched] = useState(data.feed.lastFetched);
  const [error, setError] = useState("");
  const [sourcePanel, setSourcePanel] = useState(false);
  const [summaries, setSummaries] = useState({});
  const [showAllSources, setShowAllSources] = useState(false);
  const searchTimer = useRef(null);

  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(search.trim()), 320);
    return () => clearTimeout(searchTimer.current);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: String(limit) });
      if (category) params.set("category", category);
      if (source) params.set("source", source);
      if (savedOnly) params.set("saved", "1");
      if (debouncedSearch) params.set("q", debouncedSearch);
      const result = await api(`/api/feed?${params}`);
      setItems(result.items);
      setSources(result.sources);
      setCategories(result.categories);
      setTotal(result.total);
      setLastFetched(result.lastFetched);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [category, source, savedOnly, debouncedSearch, limit]);

  useEffect(() => {
    load();
  }, [load]);

  async function refreshFeed() {
    setRefreshing(true);
    try {
      const result = await api("/api/feed/refresh", { method: "POST", body: {} });
      if (result.skipped) {
        notify(result.reason || "刚刚已经刷新过", "info");
      } else {
        notify(`已同步 ${result.sourcesOk}/${result.sourcesTotal} 个来源，新增 ${result.newItems} 条`);
      }
      await load();
      await refresh({ silent: true });
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setRefreshing(false);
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

  const failedSources = sources.filter((entry) => entry.enabled && !entry.ok);
  const activeSources = sources.filter((entry) => entry.enabled);
  const savedCount = items.filter((item) => item.saved).length;
  const hasFilters = Boolean(category || source || savedOnly || search);

  return (
    <>
      <PageHeader
        eyebrow="SIGNAL · X & AI INDUSTRY"
        title="知识流"
        subtitle="把信息变成认知，而不是把收藏夹变成墓地。看到值得的内容，收藏、总结，再用自己的话记下来。"
        actions={
          <button className="btn btn-primary" type="button" onClick={refreshFeed} disabled={refreshing}>
            {refreshing ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
            {refreshing ? "同步中…" : "刷新资讯"}
          </button>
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
            <Sparkles size={17} />
          </span>
          <div>
            <strong>{data.ai.enabled ? "AI 已连接" : "规则模式"}</strong>
            <small>{data.ai.enabled ? data.ai.model : "配置后可中文解读"}</small>
          </div>
        </div>
      </section>

      {failedSources.length > 0 ? (
        <section className="source-alert">
          <button type="button" className="source-alert-main" onClick={() => setSourcePanel(!sourcePanel)}>
            <CircleAlert size={17} />
            <span>
              <strong>{failedSources.length} 个资讯来源暂时不可用</strong>
              <small>
                {failedSources.some((entry) => entry.kind === "x")
                  ? "X 官方 API 需要密钥；公共 RSSHub 经常被限流。"
                  : "来源可能暂时超时，其余来源不受影响。"}
              </small>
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
              <div className="source-tip">
                想稳定获取 X 内容：在服务器的 .env 中配置 X_BEARER_TOKEN（X API v2），或部署自己的
                RSSHub 并设置 RSSHUB_BASE。具体步骤见项目 README。
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="feed-filter card">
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
              placeholder="搜索标题、摘要或来源…"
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
                    : "点击右上角刷新，从 OpenAI、DeepMind、arXiv 等来源拉取最新动态。"}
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
            const shownSummary = summaryState?.text || item.summaryText || item.summary;
            return (
              <article className="feed-card card" key={item.id}>
                <div className="feed-card-head">
                  <span className="feed-source">
                    <span className="source-dot" style={{ background: item.sourceColor || "#5eead4" }} />
                    {item.sourceName}
                  </span>
                  <span className={`status-pill ${CATEGORY_TONE[item.category] || "gray"}`}>{item.category}</span>
                  <span className="soft-meta">
                    <Clock3 size={12} /> {relativeTime(item.publishedAt)}
                  </span>
                  {item.metrics ? (
                    <span className="soft-meta">
                      ♥ {item.metrics.like_count || 0} · ↻ {item.metrics.retweet_count || 0}
                    </span>
                  ) : null}
                </div>
                <a href={item.link} target="_blank" rel="noreferrer noopener" className="feed-title">
                  {item.title}
                  <ArrowUpRight size={17} />
                </a>
                {shownSummary ? (
                  <p className={`feed-summary ${summaryState?.mode === "ai" || item.summaryMode === "ai" ? "ai" : ""}`}>
                    {summaryState?.mode === "ai" || item.summaryMode === "ai" ? (
                      <Sparkles size={14} className="inline-spark" />
                    ) : null}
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
                    {summaryState?.loading ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
                    {data.ai.enabled ? "AI 解读" : "提取摘要"}
                  </button>
                  <button
                    type="button"
                    className={`ghost-action ${item.saved ? "saved" : ""}`}
                    onClick={() => toggleSave(item)}
                  >
                    {item.saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                    {item.saved ? "已收藏" : "收藏"}
                  </button>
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

          {!loading && items.length > 0 && !debouncedSearch && !savedOnly && limit < 300 ? (
            <button type="button" className="load-more" onClick={() => setLimit(limit + 60)}>
              加载更多资讯
            </button>
          ) : null}
        </div>

        <aside className="feed-aside">
          <section className="card source-card">
            <div className="card-head compact">
              <div>
                <p className="eyebrow">SOURCES</p>
                <h3>订阅来源</h3>
              </div>
              <span className="soft-meta">{activeSources.length} 个</span>
            </div>
            <div className="source-list">
              {(showAllSources ? sources : sources.slice(0, 6)).map((entry) => (
                <div className="source-row" key={entry.id}>
                  <span className="source-dot" style={{ background: entry.color }} />
                  <span className="source-name">
                    <strong>{entry.name}</strong>
                    <small>
                      {entry.kind === "x" ? "X / Twitter" : entry.kind === "rsshub" ? "RSSHub" : "RSS"}
                      {entry.ok ? ` · ${entry.count} 条` : ""}
                    </small>
                  </span>
                  <span className={`source-state ${entry.ok ? "ok" : entry.enabled ? "fail" : "off"}`}>
                    {entry.ok ? "正常" : entry.enabled ? "失败" : "关闭"}
                  </span>
                </div>
              ))}
            </div>
            {sources.length > 6 ? (
              <button type="button" className="text-link source-expand" onClick={() => setShowAllSources(!showAllSources)}>
                {showAllSources ? "收起" : `查看全部 ${sources.length} 个`}
              </button>
            ) : null}
          </section>

          <section className="card info-card">
            <Sparkles size={20} />
            <h3>把资讯变成知识</h3>
            <ol>
              <li>先读标题和摘要，判断是否与你的目标相关。</li>
              <li>值得深入的内容，点「AI 解读」并收藏。</li>
              <li>用一句话写下「这和我有什么关系」。</li>
              <li>每月回看收藏，把重复出现的主题变成学习方向。</li>
            </ol>
          </section>

          {!data.ai.enabled ? (
            <section className="card config-card">
              <p className="eyebrow">OPTIONAL</p>
              <h3>开启 AI 中文解读</h3>
              <p>
                在服务器 `.env` 中配置 `AI_API_KEY`、`AI_BASE_URL` 与 `AI_MODEL`，重启后可生成中文摘要与每日简报。
              </p>
            </section>
          ) : null}
        </aside>
      </div>
    </>
  );
}
