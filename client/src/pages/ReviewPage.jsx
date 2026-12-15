import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock3,
  Flame,
  Layers,
  Loader2,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { api, relativeTime } from "../api.js";
import { useApp } from "../store.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { InlineMarkdown } from "../components/Markdown.jsx";

const GRADES = [
  { grade: 0, label: "重来", hint: "10 分钟", tone: "again", key: "1" },
  { grade: 1, label: "困难", hint: "稍后", tone: "hard", key: "2" },
  { grade: 2, label: "良好", hint: "正常", tone: "good", key: "3" },
  { grade: 3, label: "容易", hint: "更久", tone: "easy", key: "4" },
];

function intervalHint(card, grade) {
  const interval = card.interval || 1;
  const ease = card.ease || 2.5;
  if (grade === 0) return "10 分钟";
  if (grade === 1) return `${Math.max(1, Math.round(interval * 1.2))} 天`;
  if (grade === 2) {
    const days = interval <= 1 ? 3 : Math.round(interval * ease);
    return `${Math.min(180, Math.max(3, days))} 天`;
  }
  const nextEase = Math.min(3.2, ease + 0.15);
  const days = Math.max(4, Math.round(interval * nextEase * 1.3));
  return `${Math.min(240, days)} 天`;
}

function futureLabel(iso) {
  if (!iso) return "稍后";
  const diff = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diff) || diff <= 0) return "稍后";
  const minutes = Math.ceil(diff / 60000);
  if (minutes < 60) return `${minutes} 分钟后`;
  const hours = Math.ceil(minutes / 60);
  if (hours < 24) return `${hours} 小时后`;
  const days = Math.ceil(hours / 24);
  return `${days} 天后`;
}

export default function ReviewPage() {
  const { data, refresh, notify } = useApp();
  const [cards, setCards] = useState([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [grading, setGrading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [nextDue, setNextDue] = useState(null);
  const [totalCards, setTotalCards] = useState(0);
  const [error, setError] = useState("");
  const [done, setDone] = useState(0);
  const [xp, setXp] = useState(0);
  const [finished, setFinished] = useState(false);
  const [deckTotal, setDeckTotal] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const cardRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await api("/api/reviews");
      setCards(result.cards);
      setDeckTotal(result.cards.length);
      setNextDue(result.nextDue);
      setTotalCards(result.total);
      setIndex(0);
      setFlipped(false);
      setDone(0);
      setXp(0);
      setFinished(result.cards.length === 0);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const current = cards[index];

  const grade = useCallback(
    async (value) => {
      if (!current || grading || leaving || !flipped) return;
      setGrading(true);
      try {
        const result = await api("/api/reviews", {
          method: "POST",
          body: { key: current.key, grade: value },
        });
        setDone((count) => count + 1);
        setXp((count) => count + (result.xp || 5));
        setLeaving(true);
        window.requestAnimationFrame(() => {
          setLeaving(false);
          setFlipped(false);
          setGrading(false);
          if (index >= cards.length - 1) {
            setFinished(true);
            refresh({ silent: true });
          } else {
            setIndex((valueIndex) => valueIndex + 1);
          }
        });
      } catch (requestError) {
        setGrading(false);
        notify(requestError.message, "error");
      }
    },
    [current, grading, leaving, flipped, index, cards.length, notify, refresh],
  );

  useEffect(() => {
    function onKeyDown(event) {
      if (!current || finished) return;
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.code === "Space" || event.code === "Enter") {
        event.preventDefault();
        if (!flipped) setFlipped(true);
        else if (event.code === "Enter") grade(2);
        return;
      }
      if (flipped && ["1", "2", "3", "4"].includes(event.key)) {
        event.preventDefault();
        grade(Number(event.key) - 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, finished, flipped, grade]);

  const progress = deckTotal ? Math.round((done / deckTotal) * 100) : 0;

  if (loading) {
    return (
      <div className="boot-inline">
        <Loader2 className="spin" size={22} /> 正在整理复习队列…
      </div>
    );
  }

  if (error) {
    return (
      <div className="empty-state card">
        <Brain size={28} />
        <h2>复习队列加载失败</h2>
        <p>{error}</p>
        <button className="btn btn-secondary" onClick={load}>
          重试
        </button>
      </div>
    );
  }

  if (finished) {
    const finishedAll = deckTotal > 0;
    return (
      <>
        <PageHeader
          eyebrow="间隔记忆"
          title={finishedAll ? "本轮复习已完成" : "当前没有到期卡片"}
          subtitle={
            finishedAll
              ? "记忆不是一次形成的。每一张卡都按你的评分重新安排了下次出现时间。"
              : "间隔复习会在最合适的时间把知识送回你面前，不用提前焦虑。"
          }
        />
        <section className="review-finish card">
          <div className="finish-orb">
            {finishedAll ? <Trophy size={32} /> : <CheckCircle2 size={32} />}
          </div>
          <p className="eyebrow">{finishedAll ? "本轮小结" : "全部清空"}</p>
          <h2>{finishedAll ? `完成 ${done} 张卡片` : "今天的复习已经清空"}</h2>
          {finishedAll ? (
            <div className="finish-stats">
              <div>
                <strong>{done}</strong>
                <span>复习卡片</span>
              </div>
              <div>
                <strong>+{xp}</strong>
                <span>获得 XP</span>
              </div>
              <div>
                <strong>{data.stats.streak.current}</strong>
                <span>天连击</span>
              </div>
            </div>
          ) : (
            <p className="finish-copy">
              {totalCards > 0
                ? `你共有 ${totalCards} 张记忆卡，下一张将在 ${nextDue ? futureLabel(nextDue) : "稍后"}到期。去学一新课，或看看知识流。`
                : "完成第一课后，系统会自动从关键概念生成复习卡。"}
            </p>
          )}
          <div className="finish-actions">
            <Link className="btn btn-primary" to="/">
              回到今日 <ArrowRight size={16} />
            </Link>
            {data.next ? (
              <Link className="btn btn-secondary" to={`/lesson/${data.next.id}`}>
                继续下一课
              </Link>
            ) : (
              <Link className="btn btn-secondary" to="/feed">
                浏览知识流
              </Link>
            )}
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="间隔记忆"
        title="间隔复习"
        subtitle="先凭记忆回答，再翻面核对。诚实评分，系统会在遗忘发生前把卡片送回来。"
        actions={
          <span className="review-counter">
            <Layers size={15} /> {done} / {deckTotal}
          </span>
        }
      />

      <div className="review-progress-wrap">
        <div className="review-progress">
          <span style={{ width: `${progress}%` }} />
        </div>
        <small>{progress}% 完成</small>
      </div>

      <div className="review-layout">
        <div className="review-main">
          <div className={`flashcard ${flipped ? "flipped" : ""} ${leaving ? "leaving" : ""}`} ref={cardRef}>
            <div className="flashcard-inner">
              <button
                type="button"
                className="flashcard-face flashcard-front"
                onClick={() => setFlipped(true)}
                aria-label="翻面查看答案"
              >
                <span className="flashcard-kicker">
                  <span style={{ color: current.stageColor }}>
                    {current.stageTitle}
                    {current.isSupplement ? " · 问答沉淀" : ""}
                  </span>
                  <em>第 {done + 1} 张 / 共 {deckTotal} 张</em>
                </span>
                <span className="flashcard-label">问题</span>
                <strong>
                  <InlineMarkdown>{current.front}</InlineMarkdown>
                </strong>
                <span className="flashcard-tip">
                  <RotateCcw size={14} /> 想好答案后，点击卡片或按空格翻面
                </span>
              </button>
              <div className="flashcard-face flashcard-back">
                <span className="flashcard-kicker">
                  <span style={{ color: current.stageColor }}>{current.stageTitle}</span>
                  <em>{current.lessonTitle}</em>
                </span>
                <span className="flashcard-label">答案</span>
                <strong>
                  <InlineMarkdown>{current.back}</InlineMarkdown>
                </strong>
                <span className="flashcard-tip">你的回忆有多接近？诚实选择，排期才准确。</span>
              </div>
            </div>
          </div>

          {!flipped ? (
            <button type="button" className="btn btn-primary btn-lg reveal-btn" onClick={() => setFlipped(true)}>
              查看答案 <ArrowRight size={18} />
            </button>
          ) : (
            <div className="grade-row">
              {GRADES.map(({ grade: value, label, tone, key }) => (
                <button
                  type="button"
                  className={`grade-btn ${tone}`}
                  key={value}
                  onClick={() => grade(value)}
                  disabled={grading}
                >
                  <strong>{label}</strong>
                  <span>{intervalHint(current, value)}</span>
                  <em>按 {key}</em>
                </button>
              ))}
            </div>
          )}
          <p className="review-hint">
            <Clock3 size={14} /> 下次复习时间：重来 10 分钟 · 困难略延后 · 良好 3 天起 · 容易更久
          </p>
        </div>

        <aside className="review-side">
          <section className="card review-summary">
            <p className="eyebrow">今日进度</p>
            <h3>复习状态</h3>
            <div className="review-summary-grid">
              <div>
                <strong>{deckTotal}</strong>
                <span>今日到期</span>
              </div>
              <div>
                <strong>{done}</strong>
                <span>已复习</span>
              </div>
              <div>
                <strong>+{xp}</strong>
                <span>本轮 XP</span>
              </div>
            </div>
            <div className="review-streak">
              <Flame size={17} />
              <span>{data.stats.streak.current} 天连击</span>
              <small>最长 {data.stats.streak.longest} 天</small>
            </div>
          </section>

          <section className="card review-tips">
            <Brain size={19} />
            <h3>怎么复习最有效</h3>
            <ul>
              <li>先在脑中完整回答，再翻面，不要只「看一眼觉得熟悉」。</li>
              <li>「重来」不丢人，它会让卡片更快回来，反而记得更牢。</li>
              <li>能用自己的例子解释，才算真正掌握。</li>
            </ul>
          </section>

          <section className="card review-next">
            <Layers size={18} />
            <div>
              <strong>下一课</strong>
              <p>{data.next?.title || "全部课程已完成，去复习或探索知识流。"}</p>
              {data.next ? (
                <Link className="text-link" to={`/lesson/${data.next.id}`}>
                  开始学习 <ArrowRight size={14} />
                </Link>
              ) : null}
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
