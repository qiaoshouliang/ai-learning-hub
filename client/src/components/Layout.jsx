import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Brain,
  Flame,
  LayoutDashboard,
  Moon,
  Network,
  Radar,
  Route,
  Rss,
  Sun,
  UserRound,
} from "lucide-react";
import { useApp } from "../store.jsx";
import { cls } from "../api.js";
import Toast from "./Toast.jsx";
import UpdateBanner from "./UpdateBanner.jsx";

const navItems = [
  { to: "/", label: "今日", icon: LayoutDashboard },
  { to: "/path", label: "课程目录", icon: Route },
  { to: "/skills", label: "技能树", icon: Network },
  { to: "/feed", label: "知识流", icon: Rss },
  { to: "/intel", label: "竞品情报", icon: Radar },
  { to: "/review", label: "复习", icon: Brain },
  { to: "/profile", label: "我的", icon: UserRound },
];

function initialTheme() {
  try {
    return localStorage.getItem("ai-study-theme") || "paper";
  } catch {
    return "paper";
  }
}

export default function Layout() {
  const { data, auth } = useApp();
  const location = useLocation();
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("ai-study-theme", theme);
    } catch {
      // ignore storage restrictions
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "ink" ? "#141311" : "#f4f0e8");
  }, [theme]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    const titles = {
      "/": "今日研习",
      "/path": "课程目录",
      "/skills": "技能树",
      "/feed": "知识流",
      "/intel": "体育科技与竞品情报",
      "/review": "间隔复习",
      "/profile": "研习档案",
    };
    if (titles[location.pathname]) {
      document.title = `${titles[location.pathname]} · AI 研习志`;
    }
  }, [location.pathname]);

  const today = data?.stats?.today;
  const goalPercent = today?.progress || 0;
  const toggleTheme = () => setTheme((current) => (current === "paper" ? "ink" : "paper"));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-row">
          <NavLink to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              研
            </span>
            <span className="brand-copy">
              <strong>AI 研习志</strong>
              <small>课程 · 答疑 · 情报</small>
            </span>
          </NavLink>
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            title={theme === "paper" ? "切换为夜读暖墨" : "切换为纸本浅色"}
            aria-label="切换明暗主题"
          >
            {theme === "paper" ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>

        <nav className="side-nav" aria-label="主导航">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) => cls("side-link", isActive && "active")}
            >
              <Icon size={17} strokeWidth={1.75} />
              <span>{label}</span>
              {to === "/review" && data?.stats?.dueReviews > 0 ? (
                <em className="nav-badge">{data.stats.dueReviews}</em>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="side-goal">
          <div className="side-goal-head">
            <span>今日研习进度</span>
            <strong>
              {today?.minutes || 0}/{today?.goal || 30} 分钟
            </strong>
          </div>
          <div className="mini-track">
            <span style={{ width: `${Math.min(100, goalPercent)}%` }} />
          </div>
          <div className="side-goal-meta">
            <span>
              <Flame size={13} /> 连续 {data?.stats?.streak?.current || 0} 天
            </span>
            <span>Lv.{data?.stats?.level?.level || 1}</span>
          </div>
        </div>

        <NavLink to="/profile" className="side-user">
          <span className="avatar">{(data?.profile?.name || "学").slice(0, 1)}</span>
          <span>
            <strong>{data?.profile?.name || "学习者"}</strong>
            <small>
              {auth?.user?.authType === "password" && auth?.user?.username
                ? `@${auth.user.username} · ${data?.stats?.level?.title || "AI 好奇者"}`
                : data?.stats?.level?.title || "AI 好奇者"}
            </small>
          </span>
        </NavLink>
      </aside>

      <header className="mobile-top">
        <NavLink to="/" className="mobile-brand">
          <span className="brand-mark small" aria-hidden="true">
            研
          </span>
          <strong>AI 研习志</strong>
        </NavLink>
        <div className="mobile-top-right">
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label="切换明暗主题"
          >
            {theme === "paper" ? <Moon size={15} /> : <Sun size={15} />}
          </button>
          <span className="flame-chip">
            <Flame size={13} /> {data?.stats?.streak?.current || 0}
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
              <Icon size={19} strokeWidth={1.8} />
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
