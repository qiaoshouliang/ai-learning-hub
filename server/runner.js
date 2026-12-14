import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const MAX_CODE_CHARS = 24_000;
const MAX_CONCURRENT = 2;
const TIMEOUT_MS = 15_000;
const MAX_STREAM_BYTES = 32_768;

let activeRuns = 0;
let cachedProbe = null;

const BOOTSTRAP_PY = `import os
import sys
import runpy
import traceback

try:
    import resource
    try:
        resource.setrlimit(resource.RLIMIT_CPU, (14, 15))
    except Exception:
        pass
    try:
        resource.setrlimit(resource.RLIMIT_FSIZE, (4 * 1024 * 1024, 4 * 1024 * 1024))
    except Exception:
        pass
except ImportError:
    pass

for stream in (sys.stdout, sys.stderr):
    try:
        stream.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

snippet_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "snippet.py")
try:
    runpy.run_path(snippet_path, run_name="__main__")
except ModuleNotFoundError as exc:
    traceback.print_exc()
    sys.stderr.write(f"\\n[运行提示] 当前环境缺少 Python 依赖包 '{exc.name}'，请确认容器或本地 Python 环境已安装所需科学计算/AI 库。\\n")
    sys.exit(1)
except SystemExit:
    raise
except Exception:
    traceback.print_exc()
    sys.exit(1)
`;

function pythonCandidates() {
  const list = [];
  if (process.env.PYTHON_BIN) list.push(process.env.PYTHON_BIN);
  if (fs.existsSync("/opt/pyvenv/bin/python")) list.push("/opt/pyvenv/bin/python");
  list.push("python3", "python");
  return [...new Set(list.filter(Boolean))];
}

async function probePython() {
  if (cachedProbe && cachedProbe.available) return cachedProbe;
  for (const bin of pythonCandidates()) {
    try {
      const { stdout, stderr } = await execFileAsync(bin, ["--version"], {
        timeout: 4000,
        windowsHide: true,
      });
      const ver = String(stdout || stderr || "").trim();
      if (/^Python\s+3\./i.test(ver)) {
        cachedProbe = { available: true, bin, version: ver };
        return cachedProbe;
      }
    } catch {
      // try next candidate
    }
  }
  return { available: false, bin: "", version: "" };
}

export async function runnerStatus() {
  const probe = await probePython();
  return {
    available: probe.available,
    version: probe.version,
    maxConcurrent: MAX_CONCURRENT,
    activeRuns,
    timeoutMs: TIMEOUT_MS,
  };
}

function createTruncatedCollector(limitBytes) {
  const chunks = [];
  let bytes = 0;
  let truncated = false;
  return {
    push(chunk) {
      if (truncated || !chunk) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8");
      if (bytes + buf.length <= limitBytes) {
        chunks.push(buf);
        bytes += buf.length;
      } else {
        const remain = limitBytes - bytes;
        if (remain > 0) chunks.push(buf.subarray(0, remain));
        bytes = limitBytes;
        truncated = true;
      }
    },
    text() {
      const base = Buffer.concat(chunks).toString("utf8");
      return truncated ? `${base}\n...[输出已截断]` : base;
    },
  };
}

function buildSanitizedEnv(tmpDir) {
  const env = {
    PATH: process.env.PATH || "/opt/pyvenv/bin:/usr/local/bin:/usr/bin:/bin",
    PYTHONUTF8: "1",
    PYTHONUNBUFFERED: "1",
    MPLBACKEND: "Agg",
    HOME: tmpDir,
    TMPDIR: tmpDir,
    TEMP: tmpDir,
    TMP: tmpDir,
    OMP_NUM_THREADS: "2",
    OPENBLAS_NUM_THREADS: "2",
    MKL_NUM_THREADS: "2",
    TORCH_NUM_THREADS: "2",
  };
  if (process.platform === "win32") {
    if (process.env.SYSTEMROOT) env.SYSTEMROOT = process.env.SYSTEMROOT;
    if (process.env.WINDIR) env.WINDIR = process.env.WINDIR;
  }
  return env;
}

export async function runPythonCode({ code } = {}) {
  if (typeof code !== "string" || !code.trim()) {
    const err = new Error("请输入要运行的 Python 代码");
    err.status = 400;
    throw err;
  }
  if (code.length > MAX_CODE_CHARS) {
    const err = new Error(`代码长度不能超过 ${MAX_CODE_CHARS} 字符`);
    err.status = 400;
    throw err;
  }
  if (activeRuns >= MAX_CONCURRENT) {
    const err = new Error("当前运行队列繁忙，请稍候 1–2 秒后再试");
    err.status = 429;
    throw err;
  }

  const probe = await probePython();
  if (!probe.available) {
    const err = new Error("服务器未检测到可用的 Python 3 运行环境");
    err.status = 503;
    throw err;
  }

  activeRuns += 1;
  const startedAt = Date.now();
  let tmpDir = "";

  try {
    tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "aihub-py-"));
    const bootstrapPath = path.join(tmpDir, "_bootstrap.py");
    const snippetPath = path.join(tmpDir, "snippet.py");

    await Promise.all([
      fsp.writeFile(bootstrapPath, BOOTSTRAP_PY, "utf8"),
      fsp.writeFile(snippetPath, code, "utf8"),
    ]);

    return await new Promise((resolve, reject) => {
      const child = spawn(probe.bin, ["-I", bootstrapPath], {
        cwd: tmpDir,
        env: buildSanitizedEnv(tmpDir),
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      });

      const stdoutCol = createTruncatedCollector(MAX_STREAM_BYTES);
      const stderrCol = createTruncatedCollector(MAX_STREAM_BYTES);
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill("SIGKILL");
        } catch {
          // ignore
        }
      }, TIMEOUT_MS);

      child.stdout.on("data", (chunk) => stdoutCol.push(chunk));
      child.stderr.on("data", (chunk) => stderrCol.push(chunk));

      child.on("error", (spawnErr) => {
        clearTimeout(timer);
        reject(spawnErr);
      });

      child.on("close", (exitCode) => {
        clearTimeout(timer);
        const durationMs = Date.now() - startedAt;
        const codeNum = exitCode === null ? -1 : exitCode;
        const stderrText = stderrCol.text();
        const timeoutNote = timedOut
          ? `${stderrText ? `${stderrText}\n` : ""}[运行超时] 执行时间超过 ${TIMEOUT_MS / 1000} 秒限制，进程已被终止。`
          : stderrText;

        resolve({
          ok: !timedOut && codeNum === 0,
          exitCode: codeNum,
          timedOut,
          stdout: stdoutCol.text(),
          stderr: timeoutNote,
          durationMs,
        });
      });
    });
  } finally {
    activeRuns = Math.max(0, activeRuns - 1);
    if (tmpDir) {
      await fsp.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}
