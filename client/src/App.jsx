import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Loader2, TriangleAlert } from "lucide-react";
import { useApp } from "./store.jsx";
import Layout from "./components/Layout.jsx";
import Onboarding from "./pages/Onboarding.jsx";
import Login from "./pages/Login.jsx";

const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const PathPage = lazy(() => import("./pages/PathPage.jsx"));
const LessonPage = lazy(() => import("./pages/LessonPage.jsx"));
const FeedPage = lazy(() => import("./pages/FeedPage.jsx"));
const ReviewPage = lazy(() => import("./pages/ReviewPage.jsx"));
const ProfilePage = lazy(() => import("./pages/ProfilePage.jsx"));
const SkillTreePage = lazy(() => import("./pages/SkillTreePage.jsx"));
const IntelPage = lazy(() => import("./pages/IntelPage.jsx"));

function PageFallback() {
  return (
    <div className="lesson-loading">
      <Loader2 className="spin" size={22} /> 正在加载页面…
    </div>
  );
}

export default function App() {
  const { data, loading, error, auth, refresh } = useApp();

  if (loading && !data) {
    return (
      <div className="boot-screen">
        <div className="boot-mark">AI</div>
        <Loader2 className="spin" size={22} />
        <p>正在整理今天的学习计划…</p>
      </div>
    );
  }

  if (auth.required && !auth.authenticated) return <Login />;

  if (error && !data) {
    return (
      <div className="boot-screen">
        <TriangleAlert size={28} />
        <h2>无法连接到学习服务</h2>
        <p>{error}</p>
        <button className="btn btn-primary" onClick={() => refresh()}>
          重试
        </button>
      </div>
    );
  }

  if (!data) return null;

  if (!data.profile.onboarded) return <Onboarding />;

  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="path" element={<PathPage />} />
          <Route path="lesson/:id" element={<LessonPage />} />
          <Route path="feed" element={<FeedPage />} />
          <Route path="skills" element={<SkillTreePage />} />
          <Route path="intel" element={<IntelPage />} />
          <Route path="review" element={<ReviewPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
