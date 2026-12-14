import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy, Loader2, Pencil, Play, RotateCcw, Terminal, X } from "lucide-react";
import { api } from "../api.js";

function flattenText(node) {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(flattenText).join("");
  if (node?.props?.children) return flattenText(node.props.children);
  return "";
}

const WORD_CHAR = /[\p{L}\p{N}]/u;
const PUNCT_CHAR = /[\p{P}\p{S}]/u;

function formatInlineMath(line) {
  return line
    .split(/(`[^`\n]+`)/g)
    .map((part, index) => {
      if (index % 2 === 1) return part;
      return part.replace(/\$([A-Za-z0-9_+\-*/=^().,\s\\{}<>|]+)\$/g, (_, expr) => {
        const trimmed = expr.trim();
        // Skip currency patterns such as "$10 and $20"
        if (/^\d/.test(trimmed) && !/[\\^_=]/.test(trimmed)) return `$${expr}$`;
        const pretty = trimmed
          .replace(/\\times\b/g, "×")
          .replace(/\\cdot\b/g, "·")
          .replace(/\\approx\b/g, "≈")
          .replace(/\\le(?:q)?\b/g, "≤")
          .replace(/\\ge(?:q)?\b/g, "≥")
          .replace(/\\neq\b/g, "≠")
          .replace(/\\in\b/g, "∈")
          .replace(/\\sum\b/g, "∑")
          .replace(/\\prod\b/g, "∏")
          .replace(/\\sqrt\{([^}]+)\}/g, "√($1)")
          .replace(/\\alpha\b/g, "α")
          .replace(/\\beta\b/g, "β")
          .replace(/\\gamma\b/g, "γ")
          .replace(/\\delta\b/g, "δ")
          .replace(/\\theta\b/g, "θ")
          .replace(/\\lambda\b/g, "λ")
          .replace(/\\tau\b/g, "τ")
          .replace(/\\sigma\b/g, "σ")
          .replace(/\\sim\b/g, "~")
          .replace(/\\to\b/g, "→")
          .replace(/\\%/g, "%");
        return `\`${pretty}\``;
      });
    })
    .join("");
}

function fixBoldFlankingOnLine(line) {
  let out = "";
  let i = 0;
  let inCode = false;
  while (i < line.length) {
    if (line[i] === "`") {
      inCode = !inCode;
      out += line[i++];
      continue;
    }
    if (!inCode && line[i] === "*" && line[i + 1] === "*" && line[i + 2] !== "*") {
      const prevRaw = i > 0 ? line[i - 1] : "";
      if (prevRaw === "*" || prevRaw === "\\") {
        out += line[i++];
        continue;
      }
      let j = i + 2;
      let innerCode = false;
      let closeIdx = -1;
      while (j < line.length - 1) {
        if (line[j] === "`") innerCode = !innerCode;
        if (
          !innerCode &&
          line[j] === "*" &&
          line[j + 1] === "*" &&
          line[j + 2] !== "*" &&
          line[j - 1] !== "*" &&
          line[j - 1] !== "\\"
        ) {
          closeIdx = j;
          break;
        }
        j++;
      }
      if (closeIdx > i + 2) {
        const rawInner = line.slice(i + 2, closeIdx);
        const prevChar = out.length > 0 ? out[out.length - 1] : "";
        const nextChar = closeIdx + 2 < line.length ? line[closeIdx + 2] : "";
        const isBareExponent =
          prevChar === " " &&
          rawInner[0] === " " &&
          rawInner[rawInner.length - 1] === " " &&
          nextChar === " ";
        const trimmedInner = rawInner.trim();
        if (!isBareExponent && trimmedInner) {
          const firstInner = trimmedInner[0];
          const lastInner = trimmedInner[trimmedInner.length - 1];
          const needBefore = Boolean(prevChar && WORD_CHAR.test(prevChar) && PUNCT_CHAR.test(firstInner));
          const needAfter = Boolean(nextChar && WORD_CHAR.test(nextChar) && PUNCT_CHAR.test(lastInner));
          if (needBefore) out += " ";
          out += `**${trimmedInner}**`;
          if (needAfter) out += " ";
          i = closeIdx + 2;
          continue;
        }
      }
    }
    out += line[i++];
  }
  return out;
}

export function normalizeMarkdown(markdown) {
  if (!markdown) return "";
  return String(markdown)
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g)
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment
        .split(/\r?\n/)
        .map((line) => fixBoldFlankingOnLine(formatInlineMath(line)))
        .join("\n");
    })
    .join("");
}

const LANG_LABELS = {
  python: "Python",
  py: "Python",
  json: "JSON",
  bash: "Bash",
  sh: "Shell",
  text: "Text",
  dockerfile: "Dockerfile",
};

function CodeBlock({ children, ...props }) {
  const originalText = flattenText(children).replace(/\n$/, "");
  const codeEl = Array.isArray(children) ? children[0] : children;
  const langMatch = String(codeEl?.props?.className || "").match(/language-([\w-]+)/i);
  const lang = langMatch ? langMatch[1].toLowerCase() : "";
  const isPython = lang === "python" || lang === "py";
  const langLabel = LANG_LABELS[lang] || (lang ? lang.toUpperCase() : "Code");

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(originalText);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [copiedLog, setCopiedLog] = useState(false);

  useEffect(() => {
    setDraft(originalText);
    setEditing(false);
    setResult(null);
  }, [originalText]);

  const isDirty = draft !== originalText;

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard may be unavailable on http
    }
  }

  async function copyLog() {
    if (!result) return;
    const combined = [result.stdout, result.stderr || result.error].filter(Boolean).join("\n");
    if (!combined) return;
    try {
      await navigator.clipboard.writeText(combined);
      setCopiedLog(true);
      setTimeout(() => setCopiedLog(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  }

  async function runCode() {
    if (running) return;
    setRunning(true);
    try {
      const res = await api("/api/code/run", {
        method: "POST",
        body: { code: draft },
      });
      setResult(res);
    } catch (error) {
      setResult({
        ok: false,
        exitCode: -1,
        timedOut: false,
        stdout: "",
        stderr: "",
        error: error.message || "运行请求失败",
      });
    } finally {
      setRunning(false);
    }
  }

  function handleEditorKeyDown(event) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      runCode();
    }
  }

  const editorRows = Math.min(28, Math.max(6, draft.split("\n").length + 1));

  return (
    <div className={`code-wrap ${isPython ? "is-runnable" : ""}`}>
      <div className="code-bar">
        <div className="code-lang-group">
          <span className="code-lang">{langLabel}</span>
          {isDirty ? <span className="code-dirty">已修改</span> : null}
        </div>
        <div className="code-bar-actions">
          {isPython ? (
            <>
              <button
                type="button"
                className="code-btn code-btn-run"
                onClick={runCode}
                disabled={running}
                title="在隔离沙箱中直接运行此段 Python 代码 (Ctrl/Cmd + Enter)"
              >
                {running ? <Loader2 size={12} className="spin" /> : <Play size={12} />}
                {running ? "运行中…" : "运行"}
              </button>
              <button
                type="button"
                className={`code-btn ${editing ? "active" : ""}`}
                onClick={() => setEditing((v) => !v)}
                title={editing ? "切回只读代码视图" : "临时修改参数后运行对比"}
              >
                <Pencil size={12} />
                {editing ? "收起编辑" : "试改"}
              </button>
              {isDirty ? (
                <button
                  type="button"
                  className="code-btn"
                  onClick={() => {
                    setDraft(originalText);
                    setResult(null);
                  }}
                  title="还原为教案原始代码"
                >
                  <RotateCcw size={12} />
                  还原
                </button>
              ) : null}
            </>
          ) : null}
          <button type="button" className="code-btn" onClick={copyCode} aria-label="复制代码">
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? "已复制" : "复制"}
          </button>
        </div>
      </div>

      {editing ? (
        <textarea
          className="code-editor-area"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleEditorKeyDown}
          rows={editorRows}
          spellCheck={false}
          aria-label="可编辑 Python 代码区"
        />
      ) : isDirty ? (
        <pre {...props}>
          <code className={codeEl?.props?.className}>{draft}</code>
        </pre>
      ) : (
        <pre {...props}>{children}</pre>
      )}

      {running || result ? (
        <div className="code-console">
          <div className="code-console-head">
            <div className="code-console-title">
              <Terminal size={13} />
              <span>运行日志</span>
              {running ? (
                <span className="code-console-status running">
                  <Loader2 size={11} className="spin" /> 沙箱执行中…
                </span>
              ) : result?.error ? (
                <span className="code-console-status err">请求失败</span>
              ) : result?.timedOut ? (
                <span className="code-console-status err">超时中断 · {result.durationMs} ms</span>
              ) : result?.ok ? (
                <span className="code-console-status ok">运行成功 · {result.durationMs} ms</span>
              ) : (
                <span className="code-console-status err">
                  退出码 {result?.exitCode} · {result?.durationMs} ms
                </span>
              )}
            </div>
            <div className="code-console-actions">
              {!running && (result?.stdout || result?.stderr || result?.error) ? (
                <button type="button" className="code-btn" onClick={copyLog}>
                  {copiedLog ? <Check size={11} /> : <Copy size={11} />}
                  {copiedLog ? "已复制" : "复制日志"}
                </button>
              ) : null}
              <button
                type="button"
                className="code-btn"
                onClick={() => setResult(null)}
                disabled={running}
                title="关闭运行日志"
              >
                <X size={12} />
                清空
              </button>
            </div>
          </div>

          {!running && result ? (
            <div className="code-console-body">
              {result.stdout ? <pre className="code-stdout">{result.stdout}</pre> : null}
              {result.stderr || result.error ? (
                <pre className="code-stderr">{result.stderr || result.error}</pre>
              ) : null}
              {!result.stdout && !result.stderr && !result.error ? (
                <div className="code-empty-log">(程序执行完毕，无标准输出)</div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default function Markdown({ children, className = "" }) {
  return (
    <div className={`markdown ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children: linkChildren }) => (
            <a href={href} target="_blank" rel="noreferrer noopener">
              {linkChildren}
            </a>
          ),
          pre: CodeBlock,
        }}
      >
        {normalizeMarkdown(children)}
      </ReactMarkdown>
    </div>
  );
}
