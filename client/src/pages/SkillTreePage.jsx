import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Briefcase,
  Check,
  ChevronDown,
  Code2,
  Cpu,
  Database,
  FlaskConical,
  GitBranch,
  Image as ImageIcon,
  LayoutGrid,
  Layers,
  Loader2,
  MessageSquare,
  Network,
  Search,
  ShieldCheck,
  Sigma,
  X,
  Zap,
} from "lucide-react";
import { api } from "../api.js";
import { useApp } from "../store.jsx";
import PageHeader from "../components/PageHeader.jsx";
import ProgressRing from "../components/ProgressRing.jsx";

const domainIcons = {
  sigma: Sigma,
  code: Code2,
  database: Database,
  chart: BarChart3,
  network: Network,
  image: ImageIcon,
  message: MessageSquare,
  search: Search,
  bot: Bot,
  layers: Layers,
  cpu: Cpu,
  bolt: Zap,
  shield: ShieldCheck,
  briefcase: Briefcase,
  flask: FlaskConical,
};

const statusLabels = {
  none: "未开始",
  learning: "学习中",
  mastered: "已掌握",
};

const levelLabels = ["", "入门", "基础", "进阶", "高级", "专家"];
const tierStageNames = {
  foundation: "第一层 · 根系",
  core: "第二层 · 主干",
  llm: "第三层 · 主枝",
  engineering: "第四层 · 冠层",
  frontier: "第五层 · 树冠",
};

function statusOf(progress, id) {
  return progress?.[id]?.status || "none";
}

function buildDomainForest(domainSkills, skillMap) {
  const inDomainIds = new Set(domainSkills.map((skill) => skill.id));
  const depthMemo = new Map();

  function getDepth(id, visiting = new Set()) {
    if (depthMemo.has(id)) return depthMemo.get(id);
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const skill = skillMap.get(id);
    const inPrereqs = (skill?.prereqs || []).filter((prereqId) => inDomainIds.has(prereqId));
    const value = inPrereqs.length
      ? 1 + Math.max(...inPrereqs.map((prereqId) => getDepth(prereqId, new Set(visiting))))
      : 0;
    depthMemo.set(id, value);
    return value;
  }

  const childrenMap = new Map(domainSkills.map((skill) => [skill.id, []]));
  const extraPrereqsMap = new Map();
  const roots = [];

  for (const skill of domainSkills) {
    const inPrereqs = skill.prereqs.filter((prereqId) => inDomainIds.has(prereqId));
    const crossPrereqs = skill.prereqs.filter((prereqId) => !inDomainIds.has(prereqId));
    if (!inPrereqs.length) {
      roots.push(skill);
      extraPrereqsMap.set(skill.id, crossPrereqs);
    } else {
      const sorted = [...inPrereqs].sort(
        (left, right) =>
          getDepth(right) - getDepth(left) ||
          (skillMap.get(right)?.level || 0) - (skillMap.get(left)?.level || 0),
      );
      const primaryParent = sorted[0];
      childrenMap.get(primaryParent)?.push(skill);
      extraPrereqsMap.set(skill.id, [...sorted.slice(1), ...crossPrereqs]);
    }
  }

  function toTreeNode(skill) {
    const children = (childrenMap.get(skill.id) || []).map(toTreeNode);
    return {
      skill,
      children,
      extraPrereqs: extraPrereqsMap.get(skill.id) || [],
    };
  }

  return roots.map(toTreeNode);
}

function subtreeLitState(node, progress, lineageSet, searchMatches) {
  const selfStatus = statusOf(progress, node.skill.id);
  const selfInLineage = lineageSet.has(node.skill.id);
  const selfMatched = searchMatches ? searchMatches.has(node.skill.id) : false;
  const childStates = node.children.map((child) =>
    subtreeLitState(child, progress, lineageSet, searchMatches),
  );

  return {
    inLineage: selfInLineage || childStates.some((state) => state.inLineage),
    hasMastered: selfStatus === "mastered" || childStates.some((state) => state.hasMastered),
    hasLearning: selfStatus === "learning" || childStates.some((state) => state.hasLearning),
    hasSearchMatch: selfMatched || childStates.some((state) => state.hasSearchMatch),
  };
}

function SkillBranchNode({
  node,
  progress,
  selectedId,
  ancestors,
  descendants,
  lineageSet,
  searchMatches,
  onSelect,
}) {
  const { skill, children, extraPrereqs } = node;
  const status = statusOf(progress, skill.id);
  const isSelected = selectedId === skill.id;
  const isAncestor = ancestors.has(skill.id);
  const isDescendant = descendants.has(skill.id);
  const isSearchMatch = searchMatches ? searchMatches.has(skill.id) : true;
  const dimmed = searchMatches && searchMatches.size > 0 && !isSearchMatch;

  const childStates = children.map((child) =>
    subtreeLitState(child, progress, lineageSet, searchMatches),
  );
  const stemActive =
    (isSelected || isAncestor || isDescendant) && childStates.some((st) => st.inLineage);
  const stemMastered = status === "mastered" && childStates.some((st) => st.hasMastered);

  return (
    <div className="tree-branch-group">
      <button
        type="button"
        id={`skill-leaf-${skill.id}`}
        className={[
          "tree-leaf",
          status,
          isSelected ? "selected" : "",
          isAncestor ? "ancestor" : "",
          isDescendant ? "descendant" : "",
          dimmed ? "dimmed" : "",
          searchMatches && isSearchMatch ? "matched" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={() => onSelect(skill.id)}
        title={skill.summary}
      >
        <span className={`tree-leaf-bud ${status}`} />
        <span className="tree-leaf-copy">
          <span className="tree-leaf-name">{skill.name}</span>
          <span className="tree-leaf-sub">
            <em>L{skill.level}</em>
            {skill.lessonId ? <i className="tree-leaf-course">含课程</i> : null}
            {extraPrereqs.length > 0 ? (
              <i className="tree-leaf-graft" title={`融合额外前置技能 ${extraPrereqs.length} 项`}>
                +{extraPrereqs.length} 汇入
              </i>
            ) : null}
          </span>
        </span>
        {status === "mastered" ? <Check size={13} className="tree-leaf-check" /> : null}
      </button>

      {children.length > 0 ? (
        <>
          <span
            className={[
              "tree-stem",
              stemActive ? "lineage" : stemMastered ? "mastered" : "",
              children.length > 1 ? "forked" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-hidden="true"
          />
          <div className="tree-children" role="group">
            {children.map((child, index) => {
              const childLit = childStates[index];
              const childStatus = statusOf(progress, child.skill.id);
              const twigTone = childLit.inLineage
                ? "lineage"
                : childStatus === "mastered"
                  ? "mastered"
                  : childStatus === "learning"
                    ? "learning"
                    : "";
              return (
                <div
                  key={child.skill.id}
                  className={`tree-twig-item ${twigTone}`}
                >
                  <SkillBranchNode
                    node={child}
                    progress={progress}
                    selectedId={selectedId}
                    ancestors={ancestors}
                    descendants={descendants}
                    lineageSet={lineageSet}
                    searchMatches={searchMatches}
                    onSelect={onSelect}
                  />
                </div>
              );
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}

export default function SkillTreePage() {
  const { notify } = useApp();
  const [tree, setTree] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tierFilter, setTierFilter] = useState("all");
  const [viewMode, setViewMode] = useState("branch");
  const [query, setQuery] = useState("");
  const [collapsedDomains, setCollapsedDomains] = useState({});
  const [selectedId, setSelectedId] = useState("");
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    let alive = true;
    api("/api/skills")
      .then((result) => {
        if (!alive) return;
        setTree(result);
        const preferred =
          result.skills.find((skill) => result.progress[skill.id]?.status === "learning") ||
          result.skills.find((skill) => skill.id === "sports-video-analytics") ||
          result.skills[0];
        setSelectedId(preferred?.id || "");
      })
      .catch((requestError) => {
        if (alive) setError(requestError.message || "技能树加载失败");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const skillMap = useMemo(
    () => new Map((tree?.skills || []).map((skill) => [skill.id, skill])),
    [tree],
  );
  const domainMap = useMemo(
    () => new Map((tree?.domains || []).map((domain) => [domain.id, domain])),
    [tree],
  );

  const dependentsMap = useMemo(() => {
    const map = new Map();
    for (const skill of tree?.skills || []) {
      map.set(skill.id, []);
    }
    for (const skill of tree?.skills || []) {
      for (const prereqId of skill.prereqs) {
        if (map.has(prereqId)) map.get(prereqId).push(skill.id);
      }
    }
    return map;
  }, [tree]);

  const domainForests = useMemo(() => {
    if (!tree) return new Map();
    const map = new Map();
    for (const domain of tree.domains) {
      const domainSkills = tree.skills.filter((skill) => skill.domain === domain.id);
      map.set(domain.id, buildDomainForest(domainSkills, skillMap));
    }
    return map;
  }, [tree, skillMap]);

  const { ancestors, descendants, lineageSet } = useMemo(() => {
    const anc = new Set();
    const desc = new Set();
    if (!selectedId || !skillMap.has(selectedId)) {
      return { ancestors: anc, descendants: desc, lineageSet: new Set() };
    }
    const visitUp = (id) => {
      const node = skillMap.get(id);
      for (const prereqId of node?.prereqs || []) {
        if (!anc.has(prereqId)) {
          anc.add(prereqId);
          visitUp(prereqId);
        }
      }
    };
    const visitDown = (id) => {
      for (const childId of dependentsMap.get(id) || []) {
        if (!desc.has(childId)) {
          desc.add(childId);
          visitDown(childId);
        }
      }
    };
    visitUp(selectedId);
    visitDown(selectedId);
    return {
      ancestors: anc,
      descendants: desc,
      lineageSet: new Set([selectedId, ...anc, ...desc]),
    };
  }, [selectedId, skillMap, dependentsMap]);

  const searchMatches = useMemo(() => {
    const clean = query.trim().toLowerCase();
    if (!clean || !tree) return null;
    const matched = new Set();
    for (const skill of tree.skills) {
      const domainName = domainMap.get(skill.domain)?.name || "";
      if (`${skill.name} ${skill.summary} ${domainName}`.toLowerCase().includes(clean)) {
        matched.add(skill.id);
      }
    }
    return matched;
  }, [query, tree, domainMap]);

  const selected = selectedId ? skillMap.get(selectedId) : null;
  const selectedStatus = selected ? statusOf(tree?.progress, selected.id) : "none";
  const directDependents = selected ? dependentsMap.get(selected.id) || [] : [];

  const suggestions = useMemo(() => {
    if (!tree) return [];
    return tree.skills
      .filter((skill) => statusOf(tree.progress, skill.id) !== "mastered")
      .filter((skill) =>
        skill.prereqs.every((id) => statusOf(tree.progress, id) === "mastered"),
      )
      .slice(0, 6);
  }, [tree]);

  function focusSkill(skillId) {
    const target = skillMap.get(skillId);
    if (!target) return;
    setSelectedId(skillId);
    setCollapsedDomains((current) => {
      if (!current[target.domain]) return current;
      const next = { ...current };
      delete next[target.domain];
      return next;
    });
    if (tierFilter !== "all") {
      const targetDomain = domainMap.get(target.domain);
      if (targetDomain && targetDomain.tier !== tierFilter) {
        setTierFilter("all");
      }
    }
    window.requestAnimationFrame(() => {
      const element = document.getElementById(`skill-leaf-${skillId}`);
      element?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    });
  }

  function toggleDomain(domainId) {
    setCollapsedDomains((current) => ({
      ...current,
      [domainId]: !current[domainId],
    }));
  }

  function setAllCollapsed(collapsed) {
    if (!tree) return;
    if (!collapsed) {
      setCollapsedDomains({});
      return;
    }
    setCollapsedDomains(
      Object.fromEntries(tree.domains.map((domain) => [domain.id, true])),
    );
  }

  async function setStatus(skill, status) {
    if (!tree || savingId) return;
    setSavingId(skill.id);
    try {
      const result = await api(`/api/skills/${skill.id}`, {
        method: "POST",
        body: { status },
      });
      setTree((current) => ({
        ...current,
        progress: result.progress,
        stats: result.stats,
      }));
      notify(status === "none" ? "已移回未开始" : `已标记为${statusLabels[status]}`);
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setSavingId("");
    }
  }

  if (loading) {
    return (
      <div className="lesson-loading">
        <Loader2 className="spin" size={24} />
        正在生长 AI 技能树…
      </div>
    );
  }

  if (error || !tree) {
    return (
      <div className="empty-state card">
        <Network size={28} />
        <h2>技能树加载失败</h2>
        <p>{error || "未知错误"}</p>
      </div>
    );
  }

  const visibleTiers =
    tierFilter === "all" ? tree.tiers : tree.tiers.filter((tier) => tier.id === tierFilter);
  const anyCollapsed = Object.values(collapsedDomains).some(Boolean);

  return (
    <>
      <PageHeader
        eyebrow={`能力拓扑 · 共 ${tree.stats.total} 个节点`}
        title="技能树"
        subtitle="沿着「根系 → 主干 → 分枝 → 叶片」生长你的 AI 能力结构。点击任意技能叶片，自动点亮它的前置根系与下游延伸树枝。"
        actions={
          <Link className="btn btn-secondary" to="/path">
            回到课程路径 <ArrowRight size={15} />
          </Link>
        }
      />

      <section className="skill-overview card">
        <div className="skill-overview-main">
          <span className="path-badge">
            <GitBranch size={14} /> 技能生长全景
          </span>
          <h2>
            已点亮 {tree.stats.mastered} / {tree.stats.total} 片技能叶
          </h2>
          <p>
            生长中 {tree.stats.learning} 项，待发芽 {tree.stats.untouched} 项。完成关联课程会自动点亮对应技能节点。
          </p>
          <div className="path-total-track">
            <span style={{ width: `${tree.stats.percent}%` }} />
          </div>
        </div>
        <ProgressRing
          value={tree.stats.percent}
          size={92}
          stroke={7}
          label={`${tree.stats.percent}%`}
        />
        <div className="skill-overview-domains">
          <span>
            <ImageIcon size={15} /> 图像识别与体育视觉分枝
          </span>
          <span>
            <Bot size={15} /> 大模型、RAG 与 Agent 分枝
          </span>
          <span>
            <Cpu size={15} /> 推理性能与工程部署分枝
          </span>
        </div>
      </section>

      {suggestions.length ? (
        <section className="skill-suggestions card">
          <div className="card-head compact">
            <div>
              <p className="eyebrow">推荐下一步</p>
              <h3>前置根系已就绪，可以从这些枝条继续生长</h3>
            </div>
          </div>
          <div className="skill-suggestion-list">
            {suggestions.map((skill) => (
              <button
                type="button"
                className="skill-suggestion"
                key={skill.id}
                onClick={() => focusSkill(skill.id)}
              >
                <span>{skill.name}</span>
                <small>{domainMap.get(skill.domain)?.name}</small>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <div className="skill-toolbar">
        <div className="tier-tabs" role="tablist" aria-label="技能层级筛选">
          <button
            type="button"
            className={`tier-tab ${tierFilter === "all" ? "active" : ""}`}
            onClick={() => setTierFilter("all")}
          >
            全部主干
          </button>
          {tree.tiers.map((tier) => (
            <button
              type="button"
              className={`tier-tab ${tierFilter === tier.id ? "active" : ""}`}
              key={tier.id}
              onClick={() => setTierFilter(tier.id)}
              style={{ "--tier-color": tier.color }}
            >
              {tier.title}
            </button>
          ))}
        </div>

        <div className="skill-toolbar-right">
          <label className="skill-search">
            <Search size={14} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索技能（如 追踪、姿态、RAG）…"
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} aria-label="清空搜索">
                <X size={13} />
              </button>
            ) : null}
          </label>

          {viewMode === "branch" ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setAllCollapsed(!anyCollapsed)}
            >
              {anyCollapsed ? "展开全部枝干" : "收起全部枝干"}
            </button>
          ) : null}

          <div className="skill-view-switch" role="group" aria-label="视图样式切换">
            <button
              type="button"
              className={viewMode === "branch" ? "active" : ""}
              onClick={() => setViewMode("branch")}
            >
              <GitBranch size={14} /> 树枝视图
            </button>
            <button
              type="button"
              className={viewMode === "board" ? "active" : ""}
              onClick={() => setViewMode("board")}
            >
              <LayoutGrid size={14} /> 看板视图
            </button>
          </div>
        </div>
      </div>

      {viewMode === "branch" ? (
        <div className="tree-legend">
          <span>
            <i className="legend-dot mastered" /> 已掌握枝叶
          </span>
          <span>
            <i className="legend-dot learning" /> 学习中
          </span>
          <span>
            <i className="legend-dot ancestor" /> 选中节点的前置根系
          </span>
          <span>
            <i className="legend-dot descendant" /> 选中节点的下游分枝
          </span>
        </div>
      ) : null}

      <div className="skill-layout">
        {viewMode === "branch" ? (
          <div className="tree-canopy">
            {visibleTiers.map((tier, tierIndex) => {
              const domains = tree.domains.filter((domain) => domain.tier === tier.id);
              const tierSkills = tree.skills.filter((skill) =>
                domains.some((domain) => domain.id === skill.domain),
              );
              const tierMastered = tierSkills.filter(
                (skill) => statusOf(tree.progress, skill.id) === "mastered",
              ).length;
              const tierPercent = tierSkills.length
                ? Math.round((tierMastered / tierSkills.length) * 100)
                : 0;

              return (
                <section
                  className={`trunk-section ${tierIndex === visibleTiers.length - 1 ? "last" : ""}`}
                  key={tier.id}
                  style={{ "--tier-color": tier.color }}
                >
                  <div className="trunk-rail" aria-hidden="true">
                    <span className={`trunk-node ${tierPercent > 0 ? "lit" : ""}`}>
                      <i />
                    </span>
                    <span className="trunk-line">
                      <em style={{ height: `${tierPercent}%` }} />
                    </span>
                  </div>

                  <div className="trunk-content">
                    <header className="trunk-tier-banner">
                      <div>
                        <p className="eyebrow">
                          {tierStageNames[tier.id] || "BRANCH"} · {tier.subtitle}
                        </p>
                        <h3>{tier.title}</h3>
                        <p className="trunk-tier-desc">{tier.description}</p>
                      </div>
                      <span className="trunk-tier-stat">
                        <strong>
                          {tierMastered}/{tierSkills.length}
                        </strong>
                        <small>{tierPercent}% 点亮</small>
                      </span>
                    </header>

                    <div className="trunk-boughs">
                      {domains.map((domain) => {
                        const DomainIcon = domainIcons[domain.icon] || Network;
                        const domainSkills = tree.skills.filter(
                          (skill) => skill.domain === domain.id,
                        );
                        const mastered = domainSkills.filter(
                          (skill) => statusOf(tree.progress, skill.id) === "mastered",
                        ).length;
                        const learning = domainSkills.filter(
                          (skill) => statusOf(tree.progress, skill.id) === "learning",
                        ).length;
                        const roots = domainForests.get(domain.id) || [];
                        const hasSearchInDomain =
                          searchMatches &&
                          domainSkills.some((skill) => searchMatches.has(skill.id));
                        const hasLineageInDomain = domainSkills.some((skill) =>
                          lineageSet.has(skill.id),
                        );
                        const isCollapsed =
                          Boolean(collapsedDomains[domain.id]) && !hasSearchInDomain;

                        if (searchMatches && searchMatches.size > 0 && !hasSearchInDomain) {
                          return null;
                        }

                        return (
                          <div
                            className={[
                              "domain-bough",
                              hasLineageInDomain ? "in-lineage" : "",
                              mastered === domainSkills.length && domainSkills.length > 0
                                ? "complete"
                                : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            key={domain.id}
                          >
                            <div className="domain-bough-card card">
                              <button
                                type="button"
                                className="domain-bough-head"
                                onClick={() => toggleDomain(domain.id)}
                                aria-expanded={!isCollapsed}
                              >
                                <span className="domain-bough-icon">
                                  <DomainIcon size={16} />
                                </span>
                                <span className="domain-bough-title">
                                  <strong>{domain.name}</strong>
                                  <small>{domain.summary}</small>
                                </span>
                                <span className="domain-bough-meta">
                                  {learning > 0 ? (
                                    <em className="bough-pill amber">{learning} 学习中</em>
                                  ) : null}
                                  <em className={`bough-pill ${mastered > 0 ? "mint" : ""}`}>
                                    {mastered}/{domainSkills.length}
                                  </em>
                                  <ChevronDown
                                    size={16}
                                    className={`bough-chevron ${!isCollapsed ? "open" : ""}`}
                                  />
                                </span>
                              </button>

                              {!isCollapsed ? (
                                <div className="domain-tree-scroll">
                                  <div className="domain-tree-canvas">
                                    <div className="tree-branch-group root-group">
                                      <div className="domain-root-collar" title={`${domain.name} 主枝起点`}>
                                        <DomainIcon size={13} />
                                        <span>{domain.name}</span>
                                      </div>
                                      {roots.length > 0 ? (
                                        <>
                                          <span
                                            className={[
                                              "tree-stem",
                                              hasLineageInDomain ? "lineage" : mastered > 0 ? "mastered" : "",
                                              roots.length > 1 ? "forked" : "",
                                            ]
                                              .filter(Boolean)
                                              .join(" ")}
                                            aria-hidden="true"
                                          />
                                          <div className="tree-children">
                                            {roots.map((rootNode) => {
                                              const rootLit = subtreeLitState(
                                                rootNode,
                                                tree.progress,
                                                lineageSet,
                                                searchMatches,
                                              );
                                              const rootStatus = statusOf(
                                                tree.progress,
                                                rootNode.skill.id,
                                              );
                                              const twigTone = rootLit.inLineage
                                                ? "lineage"
                                                : rootStatus === "mastered"
                                                  ? "mastered"
                                                  : rootStatus === "learning"
                                                    ? "learning"
                                                    : "";
                                              return (
                                                <div
                                                  key={rootNode.skill.id}
                                                  className={`tree-twig-item ${twigTone}`}
                                                >
                                                  <SkillBranchNode
                                                    node={rootNode}
                                                    progress={tree.progress}
                                                    selectedId={selectedId}
                                                    ancestors={ancestors}
                                                    descendants={descendants}
                                                    lineageSet={lineageSet}
                                                    searchMatches={searchMatches}
                                                    onSelect={setSelectedId}
                                                  />
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </>
                                      ) : null}
                                    </div>
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="skill-board">
            {visibleTiers.map((tier) => {
              const domains = tree.domains.filter((domain) => domain.tier === tier.id);
              return (
                <section
                  className="skill-tier"
                  key={tier.id}
                  style={{ "--tier-color": tier.color }}
                >
                  <header className="skill-tier-head">
                    <span className="skill-tier-dot" />
                    <div>
                      <p className="eyebrow">{tier.subtitle}</p>
                      <h3>{tier.title}</h3>
                    </div>
                  </header>
                  <p className="skill-tier-desc">{tier.description}</p>

                  {domains.map((domain) => {
                    const DomainIcon = domainIcons[domain.icon] || Network;
                    const domainSkills = tree.skills.filter(
                      (skill) => skill.domain === domain.id,
                    );
                    const mastered = domainSkills.filter(
                      (skill) => statusOf(tree.progress, skill.id) === "mastered",
                    ).length;
                    return (
                      <div className="skill-domain" key={domain.id}>
                        <div className="skill-domain-head">
                          <span className="skill-domain-icon">
                            <DomainIcon size={14} />
                          </span>
                          <div>
                            <strong>{domain.name}</strong>
                            <small>{domain.summary}</small>
                          </div>
                          <em>
                            {mastered}/{domainSkills.length}
                          </em>
                        </div>
                        <div className="skill-nodes">
                          {domainSkills.map((skill) => {
                            const status = statusOf(tree.progress, skill.id);
                            return (
                              <button
                                type="button"
                                className={`skill-node ${status} ${selectedId === skill.id ? "selected" : ""}`}
                                key={skill.id}
                                onClick={() => setSelectedId(skill.id)}
                                title={skill.summary}
                              >
                                <span className={`skill-node-dot ${status}`} />
                                <span className="skill-node-name">{skill.name}</span>
                                <span className="skill-level">L{skill.level}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>
        )}

        <aside className="skill-detail card">
          {selected ? (
            <>
              <div className="skill-detail-top">
                <span className="skill-detail-icon">
                  {(() => {
                    const domain = domainMap.get(selected.domain);
                    const Icon = domainIcons[domain?.icon] || Network;
                    return <Icon size={20} />;
                  })()}
                </span>
                <div>
                  <p className="eyebrow">{domainMap.get(selected.domain)?.name}</p>
                  <h2>{selected.name}</h2>
                </div>
              </div>
              <div className="skill-detail-meta">
                <span
                  className={`status-pill ${
                    selectedStatus === "mastered"
                      ? "green"
                      : selectedStatus === "learning"
                        ? "amber"
                        : "gray"
                  }`}
                >
                  {statusLabels[selectedStatus]}
                </span>
                <span className="status-pill blue">
                  L{selected.level} · {levelLabels[selected.level]}
                </span>
                {ancestors.size > 0 || descendants.size > 0 ? (
                  <span className="status-pill violet">
                    {ancestors.size} 前置 · {descendants.size} 延伸
                  </span>
                ) : null}
              </div>
              <p className="skill-detail-summary">{selected.summary}</p>

              <div className="skill-status-actions">
                {Object.entries(statusLabels).map(([status, label]) => (
                  <button
                    type="button"
                    key={status}
                    className={`btn btn-sm ${
                      selectedStatus === status ? "btn-primary" : "btn-secondary"
                    }`}
                    disabled={savingId === selected.id}
                    onClick={() => setStatus(selected, status)}
                  >
                    {selectedStatus === status ? <Check size={14} /> : null}
                    {label}
                  </button>
                ))}
              </div>

              <div className="skill-detail-section">
                <h4>前置根系（需先掌握）</h4>
                {selected.prereqs.length ? (
                  <div className="skill-prereqs">
                    {selected.prereqs.map((id) => {
                      const prereq = skillMap.get(id);
                      const mastered = statusOf(tree.progress, id) === "mastered";
                      return (
                        <button
                          type="button"
                          key={id}
                          className={`skill-prereq ${mastered ? "done" : ""}`}
                          onClick={() => focusSkill(id)}
                        >
                          {mastered ? <Check size={12} /> : null}
                          {prereq?.name || id}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="skill-empty-note">这是主干起点技能，无需前置条件即可开始。</p>
                )}
              </div>

              <div className="skill-detail-section">
                <h4>延伸树枝（掌握后可解锁）</h4>
                {directDependents.length ? (
                  <div className="skill-prereqs">
                    {directDependents.map((id) => {
                      const child = skillMap.get(id);
                      const mastered = statusOf(tree.progress, id) === "mastered";
                      return (
                        <button
                          type="button"
                          key={id}
                          className={`skill-prereq downstream ${mastered ? "done" : ""}`}
                          onClick={() => focusSkill(id)}
                        >
                          <GitBranch size={11} />
                          {child?.name || id}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="skill-empty-note">这是该分枝末梢的高阶叶片技能。</p>
                )}
              </div>

              {selected.lessonId ? (
                <div className="skill-detail-section">
                  <Link className="btn btn-secondary btn-block" to={`/lesson/${selected.lessonId}`}>
                    去学关联课程 <ArrowRight size={15} />
                  </Link>
                </div>
              ) : null}
            </>
          ) : (
            <p className="skill-empty-note">点击左侧树枝上的任意技能叶片查看详情与依赖脉络。</p>
          )}
        </aside>
      </div>
    </>
  );
}
