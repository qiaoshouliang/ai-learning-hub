import { useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Brain,
  Flame,
  LayoutDashboard,
  Network,
  Radar,
  Route,
  Rss,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useApp } from "../store.jsx";
import { cls } from "../api.js";
import Toast from "./Toast.jsx";
import UpdateBanner from "./UpdateBanner.jsx";

const navItems = [
  { to: "/", label: "今日", icon: LayoutDashboard },
  { to: "/path", label: "学习路径", icon: Route },
  { to: "/skills", label: "技能树", icon: Network },
  { to: "/feed", label: "知识流", icon: Rss },
  { to: "/intel", label: "竞品", icon: Radar },
  { to: "/review", label: "复习", icon: Brain },
  { to: "/profile", label: "我的", icon: UserRound },
];

export default function Layout() {
  const { data } = useApp();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    const titles = {
      "/": "今日学习",
      "/path": "学习路径",
      "/skills": "AI 技能树",
      "/feed": "知识流",
      "/intel": "竞品情报",
      "/review": "间隔复习",
      "/profile": "我的学习",
    };
    if (titles[location.pathname]) {
      document.title = `${titles[location.pathname]} · AI 学习工作台`;
    }
  }, [location.pathname]);

  const today = data?.stats?.today;
  const goalPercent = today?.progress || 0;

  return (
    <div className="app-shell">
      <div className="ambient" aria-hidden="true">
        <span className="ambient-blob blob-a" />
        <span className="ambient-blob blob-b" />
        <span className="ambient-grid" />
      </div>

      <aside className="sidebar">
        <NavLink to="/" className="brand">
          <span className="brand-mark">
            <Sparkles size={19} />
          </span>
          <span className="brand-copy">
            <strong>AI 学习工作台</strong>
            <small>Learn. Build. Repeat.</small>
          </span>
        </NavLink>

        <nav className="side-nav" aria-label="主导航">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) => cls("side-link", isActive && "active")}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
              {to === "/review" && data?.stats?.dueReviews > 0 ? (
                <em className="nav-badge">{data.stats.dueReviews}</em>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="side-goal">
          <div className="side-goal-head">
            <span>今日目标</span>
            <strong>
              {today?.minutes || 0}/{today?.goal || 30} 分钟
            </strong>
          </div>
          <div className="mini-track">
            <span style={{ width: `${Math.min(100, goalPercent)}%` }} />
          </div>
          <div className="side-goal-meta">
            <span>
              <Flame size={14} /> {data?.stats?.streak?.current || 0} 天连击
            </span>
            <span>Lv.{data?.stats?.level?.level || 1}</span>
          </div>
        </div>

        <NavLink to="/profile" className="side-user">
          <span className="avatar">{(data?.profile?.name || "学").slice(0, 1)}</span>
          <span>
            <strong>{data?.profile?.name || "学习者"}</strong>
            <small>{data?.stats?.level?.title || "AI 好奇者"}</small>
          </span>
        </NavLink>
      </aside>

      <header className="mobile-top">
        <NavLink to="/" className="mobile-brand">
          <span className="brand-mark small">
            <Sparkles size={16} />
          </span>
          <strong>AI 学习</strong>
        </NavLink>
        <div className="mobile-top-right">
          <span className="flame-chip">
            <Flame size={14} /> {data?.stats?.streak?.current || 0}
          </span>
          <NavLink to="/profile" className="avatar small">
            {(data?.profile?.name || "学").slice(0, 1)}
          </NavLink>
        </div>
      </header>

      <main className="main">
        <div className="page-shell">
          <Outlet />
        </div>
      </main>

      <nav className="bottom-nav" aria-label="移动端主导航">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) => cls("bottom-link", isActive && "active")}
          >
            <span className="bottom-icon">
              <Icon size={20} strokeWidth={1.9} />
              {to === "/review" && data?.stats?.dueReviews > 0 ? (
                <em className="nav-dot">{Math.min(9, data.stats.dueReviews)}</em>
              ) : null}
            </span>
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <UpdateBanner />
      <Toast />
    </div>
  );
}
