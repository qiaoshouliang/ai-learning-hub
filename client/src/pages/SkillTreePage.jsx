import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Briefcase,
  Check,
  Code2,
  Cpu,
  Database,
  FlaskConical,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageSquare,
  Network,
  Search,
  ShieldCheck,
  Sigma,
  Sparkles,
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

function statusOf(progress, id) {
  return progress[id]?.status || "none";
}

export default function SkillTreePage() {
  const { notify } = useApp();
  const [tree, setTree] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tierFilter, setTierFilter] = useState("all");
  const [selectedId, setSelectedId] = useState("");
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    let alive = true;
    api("/api/skills")
      .then((result) => {
        if (!alive) return;
        setTree(result);
        const first =
          result.skills.find((skill) => result.progress[skill.id]?.status === "learning") ||
          result.skills[0];
        setSelectedId(first?.id || "");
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
  const selected = selectedId ? skillMap.get(selectedId) : null;
  const selectedStatus = selected ? statusOf(tree.progress, selected.id) : "none";

  const suggestions = useMemo(() => {
    if (!tree) return [];
    return tree.skills
      .filter((skill) => statusOf(tree.progress, skill.id) !== "mastered")
      .filter((skill) =>
        skill.prereqs.every((id) => statusOf(tree.progress, id) === "mastered"),
      )
      .slice(0, 5);
  }, [tree]);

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
        正在展开 AI 技能树…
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

  return (
    <>
      <PageHeader
        eyebrow={`AI SKILL MAP · ${tree.stats.total} NODES`}
        title="AI 技能树"
        subtitle="从数学、编程到图像识别、大模型、Agent、工程化与 AI 产品。按依赖关系逐层点亮，不要求一次学完，但要知道自己站在哪一层。"
        actions={
          <Link className="btn btn-secondary" to="/path">
            回到课程路径 <ArrowRight size={15} />
          </Link>
        }
      />

      <section className="skill-overview card">
        <div className="skill-overview-main">
          <span className="path-badge">
            <Sparkles size={15} /> 技能全景
          </span>
          <h2>
            已掌握 {tree.stats.mastered} / {tree.stats.total}
          </h2>
          <p>
            学习中 {tree.stats.learning} 项，未开始 {tree.stats.untouched} 项。点击任意技能可以查看前置要求、关联课程并标记状态。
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
            <ImageIcon size={15} /> 图像识别独立分支
          </span>
          <span>
            <Bot size={15} /> Agent 与多模态
          </span>
          <span>
            <Cpu size={15} /> 工程与推理
          </span>
        </div>
      </section>

      {suggestions.length ? (
        <section className="skill-suggestions card">
          <div className="card-head compact">
            <div>
              <p className="eyebrow">NEXT BEST STEP</p>
              <h3>前置条件已满足，可以从这些节点继续</h3>
            </div>
          </div>
          <div className="skill-suggestion-list">
            {suggestions.map((skill) => (
              <button
                type="button"
                className="skill-suggestion"
                key={skill.id}
                onClick={() => setSelectedId(skill.id)}
              >
                <span>{skill.name}</span>
                <small>{domainMap.get(skill.domain)?.name}</small>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <div className="tier-tabs" role="tablist" aria-label="技能层级筛选">
        <button
          type="button"
          className={`tier-tab ${tierFilter === "all" ? "active" : ""}`}
          onClick={() => setTierFilter("all")}
        >
          全部层级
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

      <div className="skill-layout">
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
                  const domainSkills = tree.skills.filter((skill) => skill.domain === domain.id);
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
                <span className={`status-pill ${selectedStatus === "mastered" ? "green" : selectedStatus === "learning" ? "amber" : "gray"}`}>
                  {statusLabels[selectedStatus]}
                </span>
                <span className="status-pill blue">L{selected.level} · {levelLabels[selected.level]}</span>
              </div>
              <p className="skill-detail-summary">{selected.summary}</p>

              <div className="skill-status-actions">
                {Object.entries(statusLabels).map(([status, label]) => (
                  <button
                    type="button"
                    key={status}
                    className={`btn btn-sm ${selectedStatus === status ? "btn-primary" : "btn-secondary"}`}
                    disabled={savingId === selected.id}
                    onClick={() => setStatus(selected, status)}
                  >
                    {selectedStatus === status ? <Check size={14} /> : null}
                    {label}
                  </button>
                ))}
              </div>

              <div className="skill-detail-section">
                <h4>前置技能</h4>
                {selected.prereqs.length ? (
                  <div className="skill-prereqs">
                    {selected.prereqs.map((id) => {
                      const prereq = skillMap.get(id);
                      return (
                        <button
                          type="button"
                          key={id}
                          className="skill-prereq"
                          onClick={() => setSelectedId(id)}
                        >
                          {statusOf(tree.progress, id) === "mastered" ? <Check size={13} /> : null}
                          {prereq?.name || id}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="skill-empty-note">这是起点技能，可以直接开始。</p>
                )}
              </div>

              {selected.lessonId ? (
                <Link className="btn btn-secondary btn-block" to={`/lesson/${selected.lessonId}`}>
                  去学关联课程 <ArrowRight size={15} />
                </Link>
              ) : null}
            </>
          ) : (
            <p className="skill-empty-note">选择左侧任意技能查看详情。</p>
          )}
        </aside>
      </div>
    </>
  );
}
