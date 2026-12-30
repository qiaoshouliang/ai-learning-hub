import "dotenv/config";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import {
  authGate,
  authRequired,
  authStatusPayload,
  changePassword,
  login,
  logout,
  register,
} from "./auth.js";
import { aiStatus, dailyDigest, summarizeItem } from "./ai.js";
import { DIST_DIR } from "./paths.js";
import {
  classify,
  ensureSources,
  feedOverview,
  getFeed,
  getFeedItem,
  listSources,
  refreshFeed,
  resetSources,
  saveSources,
  sourceHealth,
  toggleSaved,
} from "./feed.js";
import {
  applyOnboarding,
  applyReview,
  buildPath,
  completeLesson,
  computeStats,
  curriculumStats,
  dueReviewCards,
  lessonAccess,
  nextLesson,
  reminderText,
  stageProgress,
  submitQuiz,
  todayPlan,
} from "./learning.js";
import { lessonById, lessonOrder, lessons, stageSummary, stages } from "./content/index.js";
import { skillById, skillTreePayload } from "./content/skills.js";
import { intelPayload, saveWatchlist, applyWatchlistPreset } from "./intel.js";
import { clipWebPage } from "./clipper.js";
import {
  collectReferencedMedia,
  localizeRemoteImages,
  resolveMediaFile,
  restoreMediaBundle,
  saveImageBuffer,
} from "./media.js";
import {
  deleteLast30DaysReport,
  listLast30DaysReports,
  runLast30DaysResearch,
} from "./last30days.js";
import { translatePendingFeed, translationStatus } from "./translate.js";
import {
  askLessonTutor,
  clearLessonChat,
  createLessonSupplement,
  deleteLessonChatMessage,
  deleteLessonSupplement,
  getLessonTutorData,
  updateLessonSupplement,
} from "./tutor.js";
import { localVersion, versionPayload } from "./version.js";
import { publicKey, sendTest, subscribe, unsubscribe, maybeSendReminder } from "./push.js";
import { runPythonCode, runnerStatus } from "./runner.js";
import {
  exportUserState,
  getState,
  replaceState,
  resetProgress,
  update,
} from "./store.js";
import { dateKey } from "./dates.js";

const app = express();
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";

app.set("trust proxy", 1);
app.disable("x-powered-by");
const defaultJsonParser = express.json({ limit: "1mb" });
app.use((req, res, next) => {
  if (req.path === "/api/import" || req.path === "/api/media") return next();
  return defaultJsonParser(req, res, next);
});
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  next();
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true, name: "AI Learning Hub", version: localVersion().app, at: new Date().toISOString() });
});

app.get("/api/version", async (req, res) => {
  res.json(await versionPayload({ force: req.query.refresh === "1" }));
});

app.use("/api", authGate);

app.get("/api/auth/status", (req, res) => {
  res.json(authStatusPayload(req));
});
app.post("/api/auth/register", register);
app.post("/api/auth/login", login);
app.post("/api/auth/logout", logout);
app.post("/api/auth/password", changePassword);

app.post(
  "/api/media",
  express.raw({ type: () => true, limit: "10mb" }),
  (req, res) => {
    const contentType = String(req.headers["content-type"] || "").toLowerCase();
    let buffer = req.body;
    if (contentType.includes("application/json")) {
      let parsed;
      try {
        parsed = Buffer.isBuffer(req.body)
          ? JSON.parse(req.body.toString("utf8"))
          : req.body;
      } catch {
        return res.status(400).json({ error: "无效的 JSON 图片上传请求" });
      }
      const dataUrl = String(parsed?.dataUrl || "");
      const match = dataUrl.match(
        /^data:image\/(?:png|jpeg|jpg|gif|webp|avif|bmp);base64,([A-Za-z0-9+/=\s]+)$/i,
      );
      if (!match) {
        return res
          .status(400)
          .json({ error: "不支持的图片格式（仅支持 PNG、JPEG、GIF、WebP、AVIF、BMP，不支持 SVG）" });
      }
      buffer = Buffer.from(match[1].replace(/\s+/g, ""), "base64");
    }
    const saved = saveImageBuffer(buffer);
    res.status(201).json({ ok: true, ...saved });
  },
);

app.post("/api/media/localize", async (req, res) => {
  const urls = Array.isArray(req.body?.urls) ? req.body.urls : [];
  const pageUrl = typeof req.body?.pageUrl === "string" ? req.body.pageUrl : "";
  const result = await localizeRemoteImages(urls, { pageUrl });
  res.json({ ok: true, ...result });
});

app.get("/api/media/:filename", (req, res) => {
  const media = resolveMediaFile(req.params.filename);
  if (!media) return res.status(404).json({ error: "图片不存在" });
  res.setHeader("Content-Type", media.mime);
  res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.sendFile(media.filePath);
});

app.post("/api/clip", async (req, res) => {
  const url = String(req.body?.url || "").trim();
  if (!url) return res.status(400).json({ error: "请输入网页链接" });
  const downloadImages = req.body?.downloadImages !== false;
  const result = await clipWebPage(url, { downloadImages });
  res.json({ ok: true, ...result });
});

function clientState() {
  const state = getState();
  const plan = todayPlan(state);
  const due = dueReviewCards(state);
  const current = nextLesson(state);
  const curriculum = stages.map(stageSummary);
  return {
    version: localVersion(),
    profile: state.profile,
    settings: state.settings,
    stats: computeStats(state),
    path: buildPath(state),
    plan,
    due: {
      count: due.length,
      cards: due.slice(0, 40),
    },
    next: current
      ? {
          id: current.id,
          title: current.title,
          subtitle: current.subtitle,
          duration: current.duration,
          stageTitle: current.stageTitle,
        }
      : null,
    curriculum: {
      ...curriculumStats,
      stages: curriculum,
    },
    feed: feedOverview(),
    ai: aiStatus(),
    reminder: reminderText(state),
    serverTime: new Date().toISOString(),
  };
}

app.get("/api/state", (req, res) => {
  const state = getState();
  const due = dueReviewCards(state);
  res.json({
    ...clientState(),
    auth: { required: authRequired(), authenticated: true, user: req.user || null },
    due: { count: due.length, cards: due.slice(0, 40) },
  });
});

app.get("/api/curriculum", (req, res) => {
  res.json({
    stages: stages.map((stage) => ({
      ...stageSummary(stage),
      lessons: stage.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        subtitle: lesson.subtitle,
        duration: lesson.duration,
        level: lesson.level,
        quizCount: lesson.quiz.length,
        cardCount: lesson.cards.length,
      })),
    })),
    stats: curriculumStats,
  });
});

app.get("/api/skills", (req, res) => {
  res.json(skillTreePayload(getState().skills));
});

app.post("/api/skills/:id", (req, res) => {
  const skill = skillById.get(req.params.id);
  if (!skill) return res.status(404).json({ error: "技能不存在" });
  const status = String(req.body?.status || "");
  if (!["none", "learning", "mastered"].includes(status)) {
    return res.status(400).json({ error: "状态必须是 none、learning 或 mastered" });
  }
  update((state) => {
    if (status === "none") {
      delete state.skills[skill.id];
      return;
    }
    state.skills[skill.id] = {
      status,
      updatedAt: new Date().toISOString(),
    };
  });
  res.json({ ok: true, id: skill.id, status, ...skillTreePayload(getState().skills) });
});

app.get("/api/intel", (req, res) => {
  res.json(
    intelPayload({
      window: req.query.window || "all",
      sort: req.query.sort || "signal",
    }),
  );
});

app.put("/api/intel/watchlist", (req, res) => {
  res.json({ ok: true, ...saveWatchlist(req.body?.watchlist) });
});

app.post("/api/intel/preset", (req, res) => {
  const result = applyWatchlistPreset(req.body?.presetId, { mode: req.body?.mode || "replace" });
  res.json({ ok: true, ...result });
});

app.post("/api/intel/refresh", async (req, res) => {
  const result = await refreshFeed({ force: true });
  res.json({
    ...result,
    intel: intelPayload({
      window: req.body?.window || "all",
      sort: req.body?.sort || "signal",
    }),
  });
});

app.get("/api/intel/reports", (req, res) => {
  res.json({ reports: listLast30DaysReports() });
});

app.post("/api/intel/pulse", async (req, res) => {
  const report = await runLast30DaysResearch({
    topic: req.body?.topic || "",
    competitorId: req.body?.competitorId || "",
    days: Math.min(60, Math.max(7, Number(req.body?.days) || 30)),
    classifyFn: classify,
  });
  res.json({
    ok: true,
    report,
    intel: intelPayload({
      window: req.body?.window || "30d",
      sort: req.body?.sort || "signal",
    }),
  });
});

app.delete("/api/intel/reports/:id", (req, res) => {
  res.json(deleteLast30DaysReport(req.params.id));
});

app.get("/api/sources", (req, res) => {
  res.json({ sources: sourceHealth() });
});

app.put("/api/sources", (req, res) => {
  saveSources(req.body?.sources);
  res.json({ ok: true, sources: sourceHealth(), feed: feedOverview() });
});

app.post("/api/sources/reset", (req, res) => {
  resetSources();
  res.json({ ok: true, sources: sourceHealth(), feed: feedOverview() });
});

app.get("/api/code/status", async (req, res) => {
  res.json(await runnerStatus());
});

app.post("/api/code/run", async (req, res, next) => {
  try {
    const result = await runPythonCode({ code: req.body?.code });
    res.json(result);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ error: error.message });
    }
    next(error);
  }
});

app.get("/api/lessons/:id", (req, res) => {
  const lesson = lessonById.get(req.params.id);
  if (!lesson) return res.status(404).json({ error: "课程不存在" });
  const state = getState();
  const access = lessonAccess(state, lesson);
  const index = lessonOrder.get(lesson.id) ?? 0;
  const previous = lessons[index - 1];
  const next = lessons[index + 1];
  res.json({
    lesson,
    access,
    progress: state.progress[lesson.id] || null,
    notes: state.notes[lesson.id]?.text || "",
    notesUpdatedAt: state.notes[lesson.id]?.updatedAt || null,
    tutor: getLessonTutorData(lesson.id),
    ai: aiStatus(),
    stage: {
      id: lesson.stageId,
      title: lesson.stageTitle,
      color: lesson.stageColor,
      progress: stageProgress(state, stages.find((stage) => stage.id === lesson.stageId)),
    },
    previous: previous ? { id: previous.id, title: previous.title } : null,
    next: next ? { id: next.id, title: next.title } : null,
    reviews: Object.values(state.reviews).filter((review) => review.lessonId === lesson.id).length,
  });
});

app.post("/api/onboarding", (req, res) => {
  const profile = applyOnboarding(req.body || {});
  res.json({ ok: true, profile });
});

app.post("/api/lessons/:id/quiz", (req, res) => {
  const result = submitQuiz(req.params.id, req.body || {});
  res.json(result);
});

app.post("/api/lessons/:id/complete", (req, res) => {
  const result = completeLesson(req.params.id, req.body || {});
  res.json({ ok: true, ...result, state: clientState() });
});

app.put("/api/lessons/:id/notes", (req, res) => {
  const lesson = lessonById.get(req.params.id);
  if (!lesson) return res.status(404).json({ error: "课程不存在" });
  const text = String(req.body?.text || "").slice(0, 100_000);
  update((state) => {
    if (!text.trim()) delete state.notes[lesson.id];
    else state.notes[lesson.id] = { text, updatedAt: new Date().toISOString() };
  });
  res.json({ ok: true, savedAt: new Date().toISOString() });
});

app.post("/api/lessons/:id/ask", async (req, res) => {
  const result = await askLessonTutor(req.params.id, req.body || {});
  res.json({ ok: true, ...result });
});

app.delete("/api/lessons/:id/chat", (req, res) => {
  res.json(clearLessonChat(req.params.id));
});

app.delete("/api/lessons/:id/chat/:messageId", (req, res) => {
  res.json(deleteLessonChatMessage(req.params.id, req.params.messageId));
});

app.post("/api/lessons/:id/supplements", async (req, res) => {
  const result = await createLessonSupplement(req.params.id, req.body || {});
  res.json({ ok: true, ...result });
});

app.put("/api/lessons/:id/supplements/:supplementId", (req, res) => {
  const result = updateLessonSupplement(req.params.id, req.params.supplementId, req.body || {});
  res.json({ ok: true, ...result });
});

app.delete("/api/lessons/:id/supplements/:supplementId", (req, res) => {
  res.json(deleteLessonSupplement(req.params.id, req.params.supplementId));
});

app.get("/api/reviews", (req, res) => {
  const state = getState();
  const cards = dueReviewCards(state);
  const now = Date.now();
  const upcoming = Object.values(state.reviews)
    .map((review) => new Date(review.due).getTime())
    .filter((due) => due > now)
    .sort((a, b) => a - b);
  res.json({
    cards,
    total: Object.keys(state.reviews).length,
    dueCount: cards.length,
    nextDue: upcoming[0] ? new Date(upcoming[0]).toISOString() : null,
  });
});

app.post("/api/reviews", (req, res) => {
  const result = applyReview(req.body?.key, req.body?.grade);
  res.json({ ok: true, ...result, stats: computeStats(getState()) });
});

app.get("/api/feed", (req, res) => {
  res.json(
    getFeed({
      category: req.query.category,
      q: req.query.q,
      source: req.query.source,
      savedOnly: req.query.saved === "1",
      window: req.query.window || "all",
      sort: req.query.sort || "latest",
      limit: req.query.limit,
    }),
  );
});

app.post("/api/feed/refresh", async (req, res) => {
  const result = await refreshFeed({ force: true });
  res.json({ ...result, feed: feedOverview(), sources: sourceHealth(), translation: translationStatus() });
});

app.post("/api/feed/translate", async (req, res) => {
  const firstWave = await translatePendingFeed({ maxItems: 24, forceRetryFailed: true });
  if (translationStatus().pending > 0) {
    translatePendingFeed().catch((error) => console.warn("[translate]", error.message));
  }
  res.json({ ...firstWave, translation: translationStatus(), feed: feedOverview() });
});

app.get("/api/feed/:id", (req, res) => {
  res.json(getFeedItem(req.params.id));
});

app.post("/api/feed/:id/save", (req, res) => {
  res.json(toggleSaved(req.params.id));
});

app.post("/api/feed/:id/summarize", async (req, res) => {
  const result = await summarizeItem(req.params.id, { force: Boolean(req.body?.force) });
  res.json(result);
});

app.get("/api/digest", async (req, res) => {
  const result = await dailyDigest({ force: req.query.force === "1" });
  res.json(result);
});

app.put("/api/settings", (req, res) => {
  const body = req.body || {};
  const profile = update((state) => {
    if (typeof body.name === "string") state.profile.name = body.name.slice(0, 24) || "学习者";
    if (typeof body.goal === "string") state.profile.goal = body.goal.slice(0, 160);
    if ([15, 20, 30, 45, 60].includes(Number(body.dailyMinutes))) {
      state.profile.dailyMinutes = Number(body.dailyMinutes);
    }
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(body.reminderTime || "")) {
      state.profile.reminderTime = body.reminderTime;
    }
    if (typeof body.reminderEnabled === "boolean") state.settings.reminderEnabled = body.reminderEnabled;
    if (typeof body.dailyDigest === "boolean") state.settings.dailyDigest = body.dailyDigest;
    return state.profile;
  });
  res.json({ ok: true, profile, settings: getState().settings });
});

app.get("/api/push/key", (req, res) => {
  res.json({ ...publicKey(), enabled: true });
});

app.post("/api/push/subscribe", (req, res) => {
  res.json(subscribe(req.body?.subscription));
});

app.post("/api/push/unsubscribe", (req, res) => {
  res.json(unsubscribe());
});

app.post("/api/push/test", async (req, res) => {
  res.json(await sendTest());
});

app.get("/api/export", (req, res) => {
  const state = exportUserState();
  const payload = {
    ...state,
    _media: collectReferencedMedia(state),
  };
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="ai-learning-backup-${dateKey(new Date(), state.profile.timezone)}.json"`,
  );
  res.send(JSON.stringify(payload, null, 2));
});

app.post("/api/import", express.json({ limit: "60mb" }), (req, res) => {
  const incoming = req.body?.state || req.body;
  if (!incoming || typeof incoming !== "object" || !incoming.profile || !incoming.progress) {
    return res.status(400).json({ error: "备份文件格式不正确" });
  }
  const mediaBundle = incoming._media || req.body?._media;
  let mediaRestored = 0;
  if (mediaBundle && typeof mediaBundle === "object" && !Array.isArray(mediaBundle)) {
    const result = restoreMediaBundle(mediaBundle);
    mediaRestored = result.restored;
  }
  const cleanState = { ...incoming };
  delete cleanState._media;
  replaceState(cleanState);
  res.json({ ok: true, mediaRestored });
});

app.post("/api/reset", (req, res) => {
  if (req.body?.scope === "all") {
    const next = resetProgress({ keepProfile: false });
    res.json({ ok: true, state: next });
    return;
  }
  const current = getState();
  const startStage = current.profile?.startStage || 0;
  const skippedLessonIds = stages
    .slice(0, startStage)
    .flatMap((stage) => stage.lessons.map((lesson) => lesson.id));
  resetProgress({ keepProfile: true, skippedLessonIds });
  res.json({ ok: true });
});

app.get("/api/system", (req, res) => {
  const state = getState();
  res.json({
    version: localVersion().app,
    ai: aiStatus(),
    xConfigured: Boolean(process.env.X_BEARER_TOKEN),
    rsshubBase: process.env.RSSHUB_BASE || "https://rsshub.app",
    sources: listSources(),
    dataFile: "data/users/",
    reminder: {
      enabled: state.settings.reminderEnabled,
      time: state.profile.reminderTime,
      subscribed: Boolean(state.push.subscription),
      lastReminderDate: state.push.lastReminderDate,
      lastTestAt: state.push.lastTestAt,
    },
  });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(
    express.static(DIST_DIR, {
      maxAge: "1h",
      setHeaders(res, filePath) {
        if (filePath.endsWith("index.html") || filePath.endsWith("sw.js")) {
          res.setHeader("Cache-Control", "no-cache");
        }
      },
    }),
  );
}

app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api")) return next();
  const indexFile = path.join(DIST_DIR, "index.html");
  if (fs.existsSync(indexFile)) return res.sendFile(indexFile);
  return res
    .status(503)
    .type("text/plain")
    .send("前端尚未构建。请先运行 npm run build，或使用 npm run dev 开发。");
});

app.use((error, req, res, next) => {
  console.error("[server]", error);
  if (res.headersSent) return next(error);
  const status =
    error.status ||
    (/不存在|无效|未解锁|尚未|不支持|禁止|请输入|无法直接抓取|仅支持|超出|为空|无法解析|重定向/.test(
      error.message || "",
    )
      ? 400
      : 500);
  res.status(status).json({ error: error.message || "服务器内部错误" });
});

function lanAddresses() {
  const result = [];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family === "IPv4" && !entry.internal) result.push(entry.address);
    }
  }
  return result;
}

ensureSources();
getState();

app.listen(PORT, HOST, () => {
  console.log(`\n  AI 学习工作台已启动`);
  console.log(`  本机: http://localhost:${PORT}`);
  for (const address of lanAddresses()) {
    console.log(`  局域网: http://${address}:${PORT}`);
  }
  if (authRequired()) console.log("  已启用访问码（ACCESS_CODE）");
  console.log("");

  const state = getState();
  if (!state.feed.lastFetched || (state.feed.items || []).length === 0) {
    refreshFeed({ force: true }).catch((error) => console.warn("[feed] 首次同步失败：", error.message));
  } else if (translationStatus().pending > 0) {
    translatePendingFeed().catch((error) => console.warn("[translate] 启动自动翻译失败：", error.message));
  }
});

let lastFeedCheck = 0;
let lastReminderCheck = 0;

setInterval(() => {
  const now = Date.now();
  if (now - lastFeedCheck > 60_000) {
    lastFeedCheck = now;
    const state = getState();
    const interval = Math.max(10, state.settings.feedRefreshMinutes || 30) * 60_000;
    const last = state.feed.lastFetched ? new Date(state.feed.lastFetched).getTime() : 0;
    if (now - last > interval) {
      refreshFeed().catch((error) => console.warn("[feed] 自动刷新失败：", error.message));
    } else if (translationStatus().pending > 0 && !translationStatus().translating) {
      translatePendingFeed().catch((error) => console.warn("[translate] 定时补译失败：", error.message));
    }
  }
  if (now - lastReminderCheck > 45_000) {
    lastReminderCheck = now;
    maybeSendReminder().catch((error) => console.warn("[push]", error.message));
  }
}, 30_000);
