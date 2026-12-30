import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import {
  Check,
  Copy,
  ExternalLink,
  ImageOff,
  Loader2,
  Pencil,
  Play,
  RotateCcw,
  Terminal,
  X,
  ZoomIn,
} from "lucide-react";
import { api } from "../api.js";
import { InlineConceptVisual } from "./ConceptVisual.jsx";

const GENERIC_ALT_RE = /^(图片|image|img|photo|网页图片)$/i;

function flattenText(node) {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(flattenText).join("");
  if (node?.props?.children) return flattenText(node.props.children);
  return "";
}

const WORD_CHAR = /[\p{L}\p{N}]/u;
const PUNCT_CHAR = /[\p{P}\p{S}]/u;

const REMARK_PLUGINS = [remarkGfm, remarkMath];
const REHYPE_PLUGINS = [[rehypeKatex, { strict: false, throwOnError: false }]];

function mapOutsideInlineCode(text, transform) {
  return text
    .split(/(`[^`\n]+`)/g)
    .map((part, index) => (index % 2 === 1 ? part : transform(part)))
    .join("");
}

function convertLatexDelimiters(text) {
  return text
    .replace(/(?<!\\)\\\[([\s\S]*?)(?<!\\)\\\]/g, (_, expr) => {
      const inner = expr.trim();
      return inner ? `\n\n$$\n${inner}\n$$\n\n` : "\\[\\]";
    })
    .replace(/(?<!\\)\\\(([\s\S]*?)(?<!\\)\\\)/g, (_, expr) => {
      const inner = expr.replace(/\r?\n/g, " ").trim();
      return inner ? `$${inner}$` : "\\(\\)";
    });
}

function looksLikeInlineNumericMath(inner) {
  if (!inner) return false;
  const trimmed = inner.trim();
  if (!trimmed) return false;
  if (/[\\^_=<>|{}]/.test(trimmed)) return true;
  if (/[+\-*/]\s*$/.test(trimmed)) return false;
  return /^[0-9.,+\-*/()\s]+$/.test(trimmed);
}

function findNextUnescapedDollar(line, fromIndex) {
  let i = fromIndex;
  let inCode = false;
  while (i < line.length) {
    if (line[i] === "`") {
      inCode = !inCode;
      i += 1;
      continue;
    }
    if (!inCode && line[i] === "$" && line[i - 1] !== "\\") {
      if (line[i + 1] === "$") {
        i += 2;
        continue;
      }
      return i;
    }
    i += 1;
  }
  return -1;
}

function protectCurrencyOnLine(line) {
  let out = "";
  let i = 0;
  let inCode = false;
  while (i < line.length) {
    if (line[i] === "`") {
      inCode = !inCode;
      out += line[i++];
      continue;
    }
    if (!inCode && line[i] === "$" && line[i - 1] !== "\\") {
      if (line[i + 1] === "$") {
        const close = line.indexOf("$$", i + 2);
        if (close !== -1) {
          out += line.slice(i, close + 2);
          i = close + 2;
          continue;
        }
        out += "$$";
        i += 2;
        continue;
      }
      const nextCh = line[i + 1] || "";
      if (/\d/.test(nextCh)) {
        const closeIdx = findNextUnescapedDollar(line, i + 1);
        const inner = closeIdx !== -1 ? line.slice(i + 1, closeIdx) : "";
        if (closeIdx !== -1 && looksLikeInlineNumericMath(inner)) {
          out += line.slice(i, closeIdx + 1);
          i = closeIdx + 1;
          continue;
        }
        out += "\\$";
        i += 1;
        continue;
      }
      const closeIdx = findNextUnescapedDollar(line, i + 1);
      if (closeIdx !== -1) {
        out += line.slice(i, closeIdx + 1);
        i = closeIdx + 1;
        continue;
      }
    }
    out += line[i++];
  }
  return out;
}

function normalizeMathSegment(segment) {
  const withDollars = mapOutsideInlineCode(segment, convertLatexDelimiters);
  const lines = withDollars.split(/\r?\n/);
  const normalizedLines = [];
  let inDisplayBlock = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (inDisplayBlock) {
      if (trimmed === "$$") {
        normalizedLines.push("$$");
        inDisplayBlock = false;
        continue;
      }
      const closeIdx = line.indexOf("$$");
      if (closeIdx !== -1) {
        const before = line.slice(0, closeIdx).trimEnd();
        const after = line.slice(closeIdx + 2).trimStart();
        if (before) normalizedLines.push(before);
        normalizedLines.push("$$");
        inDisplayBlock = false;
        if (after) normalizedLines.push(protectCurrencyOnLine(after));
        continue;
      }
      normalizedLines.push(line);
      continue;
    }

    // Standalone single-line display block: $$...$$
    if (trimmed.startsWith("$$") && trimmed.endsWith("$$") && trimmed.length > 4) {
      const inner = trimmed.slice(2, -2);
      if (!inner.includes("$$")) {
        const leading = line.slice(0, line.indexOf("$$"));
        const indent = /^\s*$/.test(leading) ? leading : "";
        normalizedLines.push(`${indent}$$`);
        normalizedLines.push(`${indent}${inner.trim()}`);
        normalizedLines.push(`${indent}$$`);
        continue;
      }
    }

    // Exact opener line: $$
    if (trimmed === "$$") {
      normalizedLines.push(line);
      inDisplayBlock = true;
      continue;
    }

    // Opener line with trailing expression and no closing $$ on the same line
    if (trimmed.startsWith("$$") && trimmed.indexOf("$$", 2) === -1) {
      const leading = line.slice(0, line.indexOf("$$"));
      const indent = /^\s*$/.test(leading) ? leading : "";
      const rest = trimmed.slice(2).trim();
      normalizedLines.push(`${indent}$$`);
      if (rest) normalizedLines.push(`${indent}${rest}`);
      inDisplayBlock = true;
      continue;
    }

    normalizedLines.push(protectCurrencyOnLine(line));
  }

  return normalizedLines.join("\n");
}

function fixBoldFlankingOnLine(line) {
  let out = "";
  let i = 0;
  let inCode = false;
  let inMath = 0; // 0 = none, 1 = $, 2 = $$
  while (i < line.length) {
    if (line[i] === "`") {
      if (inMath === 0) inCode = !inCode;
      out += line[i++];
      continue;
    }
    if (!inCode && line[i] === "$" && line[i - 1] !== "\\") {
      if (line[i + 1] === "$") {
        if (inMath === 0) inMath = 2;
        else if (inMath === 2) inMath = 0;
        out += "$$";
        i += 2;
        continue;
      }
      if (inMath === 0) inMath = 1;
      else if (inMath === 1) inMath = 0;
      out += "$";
      i += 1;
      continue;
    }
    if (!inCode && inMath === 0 && line[i] === "*" && line[i + 1] === "*" && line[i + 2] !== "*") {
      const prevRaw = i > 0 ? line[i - 1] : "";
      if (prevRaw === "*" || prevRaw === "\\") {
        out += line[i++];
        continue;
      }
      let j = i + 2;
      let innerCode = false;
      let innerMath = 0;
      let closeIdx = -1;
      while (j < line.length - 1) {
        if (line[j] === "`" && innerMath === 0) innerCode = !innerCode;
        else if (!innerCode && line[j] === "$" && line[j - 1] !== "\\") {
          if (line[j + 1] === "$") {
            if (innerMath === 0) innerMath = 2;
            else if (innerMath === 2) innerMath = 0;
            j += 2;
            continue;
          }
          if (innerMath === 0) innerMath = 1;
          else if (innerMath === 1) innerMath = 0;
        }
        if (
          !innerCode &&
          innerMath === 0 &&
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

function fixBoldOutsideDisplayMath(segment) {
  const lines = segment.split("\n");
  let inDisplay = false;
  return lines
    .map((line) => {
      if (line.trim() === "$$") {
        inDisplay = !inDisplay;
        return line;
      }
      return inDisplay ? line : fixBoldFlankingOnLine(line);
    })
    .join("\n");
}

export function normalizeMarkdown(markdown) {
  if (!markdown) return "";
  return String(markdown)
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g)
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return fixBoldOutsideDisplayMath(normalizeMathSegment(segment));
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

  if (lang === "visual") {
    return <InlineConceptVisual visualKey={originalText.trim()} />;
  }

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

export function InlineMarkdown({ children, className = "" }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <span className={`inline-md ${className}`.trim()}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={REHYPE_PLUGINS}
        components={{
          p: ({ children: pChildren }) => <>{pChildren}</>,
          a: ({ href, children: linkChildren }) => (
            <a href={href} target="_blank" rel="noreferrer noopener">
              {linkChildren}
            </a>
          ),
        }}
      >
        {normalizeMarkdown(children)}
      </ReactMarkdown>
    </span>
  );
}

function ImageLightbox({ image, onClose }) {
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const isLocal = image.src?.startsWith("/api/media/");

  return createPortal(
    <div
      className="md-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="查看图片"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="md-lightbox-bar">
        <span className="md-lightbox-title">{image.caption || "图片预览"}</span>
        <div className="md-lightbox-actions">
          {image.src ? (
            <a
              href={image.src}
              target="_blank"
              rel="noreferrer noopener"
              className="md-lightbox-btn"
              title="新窗口打开原图"
            >
              <ExternalLink size={15} /> {isLocal ? "原图" : "打开原图"}
            </a>
          ) : null}
          <button
            type="button"
            className="md-lightbox-btn icon"
            onClick={onClose}
            aria-label="关闭预览"
            title="关闭 (Esc)"
          >
            <X size={18} />
          </button>
        </div>
      </div>
      <div
        className="md-lightbox-stage"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <img src={image.src} alt={image.alt || "图片预览"} referrerPolicy="no-referrer" />
      </div>
    </div>,
    document.body,
  );
}

function MarkdownImage({ src, alt, title, onOpenLightbox }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src) return null;

  const rawCaption = String(alt || title || "").trim();
  const caption = rawCaption && !GENERIC_ALT_RE.test(rawCaption) ? rawCaption : "";

  if (failed) {
    return (
      <span className="md-img-wrap">
        <span className="md-img-error">
          <ImageOff size={15} />
          <span>图片加载失败{caption ? `：${caption}` : ""}</span>
          <a href={src} target="_blank" rel="noreferrer noopener">
            打开原图 <ExternalLink size={12} />
          </a>
        </span>
      </span>
    );
  }

  return (
    <span className="md-img-wrap">
      <button
        type="button"
        className="md-img-btn"
        onClick={() => onOpenLightbox({ src, alt: rawCaption, caption })}
        title="点击放大查看图片"
      >
        <img
          src={src}
          alt={rawCaption || "笔记图片"}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
        <span className="md-img-zoom-hint" aria-hidden="true">
          <ZoomIn size={14} />
        </span>
      </button>
      {caption ? <span className="md-img-caption">{caption}</span> : null}
    </span>
  );
}

export default function Markdown({ children, className = "" }) {
  const [lightboxImage, setLightboxImage] = useState(null);

  return (
    <div className={`markdown ${className}`}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={REHYPE_PLUGINS}
        components={{
          a: ({ href, children: linkChildren }) => (
            <a href={href} target="_blank" rel="noreferrer noopener">
              {linkChildren}
            </a>
          ),
          pre: CodeBlock,
          img: ({ src, alt, title }) => (
            <MarkdownImage
              src={src}
              alt={alt}
              title={title}
              onOpenLightbox={setLightboxImage}
            />
          ),
        }}
      >
        {normalizeMarkdown(children)}
      </ReactMarkdown>
      {lightboxImage ? (
        <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
      ) : null}
    </div>
  );
}
