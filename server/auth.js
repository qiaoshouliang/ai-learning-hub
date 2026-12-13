import crypto from "node:crypto";

const COOKIE_NAME = "ai_learning_session";
const attempts = new Map();

function accessCode() {
  return process.env.ACCESS_CODE || "";
}

function sessionToken(secret) {
  return crypto.createHmac("sha256", secret).update("ai-learning-session-v1").digest("hex");
}

export function authRequired() {
  return Boolean(accessCode());
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseCookies(header = "") {
  const cookies = {};
  for (const rawPart of String(header || "").split(";")) {
    const part = rawPart.trim();
    if (!part) continue;
    const index = part.indexOf("=");
    if (index <= 0) continue;
    cookies[part.slice(0, index).trim()] = safeDecode(part.slice(index + 1));
  }
  return cookies;
}

export function isAuthenticated(req) {
  const secret = accessCode();
  if (!secret) return true;
  const token = parseCookies(req.headers.cookie || "")[COOKIE_NAME];
  if (!token) return false;
  const expected = sessionToken(secret);
  const tokenBuf = Buffer.from(token);
  const expectedBuf = Buffer.from(expected);
  if (tokenBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(tokenBuf, expectedBuf);
}

export function login(req, res) {
  const secret = accessCode();
  if (!secret) return res.json({ ok: true, required: false });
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
  const codeBuf = Buffer.from(code);
  const expectedBuf = Buffer.from(secret);
  const valid = codeBuf.length === expectedBuf.length && crypto.timingSafeEqual(codeBuf, expectedBuf);
  if (!valid) {
    record.count += 1;
    attempts.set(ip, record);
    return res.status(401).json({ error: "访问码不正确" });
  }
  attempts.delete(ip);
  const secure = req.secure || req.headers["x-forwarded-proto"] === "https";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${sessionToken(secret)}; HttpOnly; Path=/; Max-Age=2592000; SameSite=Lax${secure ? "; Secure" : ""}`,
  );
  return res.json({ ok: true });
}

export function logout(req, res) {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`);
  res.json({ ok: true });
}

export function authGate(req, res, next) {
  if (!authRequired()) return next();
  if (req.path === "/auth/status" || req.path === "/auth/login" || req.path === "/health") {
    return next();
  }
  if (isAuthenticated(req)) return next();
  return res.status(401).json({ error: "需要访问码", authRequired: true });
}
