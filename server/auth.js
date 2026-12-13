import crypto from "node:crypto";

const ACCESS_CODE = process.env.ACCESS_CODE || "";
const COOKIE_NAME = "ai_learning_session";
const attempts = new Map();

function sessionToken() {
  return crypto.createHmac("sha256", ACCESS_CODE).update("ai-learning-session-v1").digest("hex");
}

export function authRequired() {
  return Boolean(ACCESS_CODE);
}

function parseCookies(header = "") {
  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf("=");
        return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
      }),
  );
}

export function isAuthenticated(req) {
  if (!ACCESS_CODE) return true;
  const token = parseCookies(req.headers.cookie || "")[COOKIE_NAME];
  if (!token) return false;
  const expected = sessionToken();
  if (token.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export function login(req, res) {
  if (!ACCESS_CODE) return res.json({ ok: true, required: false });
  const ip = req.ip || "unknown";
  const now = Date.now();
  const record = attempts.get(ip) || { count: 0, resetAt: now + 15 * 60 * 1000 };
  if (now > record.resetAt) {
    record.count = 0;
    record.resetAt = now + 15 * 60 * 1000;
  }
  if (record.count >= 8) {
    return res.status(429).json({ error: "尝试次数过多，请 15 分钟后再试" });
  }
  const code = String(req.body?.code || "");
  const expected = ACCESS_CODE;
  const valid =
    code.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(code), Buffer.from(expected));
  if (!valid) {
    record.count += 1;
    attempts.set(ip, record);
    return res.status(401).json({ error: "访问码不正确" });
  }
  attempts.delete(ip);
  const secure = req.secure || req.headers["x-forwarded-proto"] === "https";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${sessionToken()}; HttpOnly; Path=/; Max-Age=2592000; SameSite=Lax${secure ? "; Secure" : ""}`,
  );
  return res.json({ ok: true });
}

export function logout(req, res) {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`);
  res.json({ ok: true });
}

export function authGate(req, res, next) {
  if (!ACCESS_CODE) return next();
  if (req.path === "/auth/status" || req.path === "/auth/login" || req.path === "/health") {
    return next();
  }
  if (isAuthenticated(req)) return next();
  return res.status(401).json({ error: "需要访问码", authRequired: true });
}
