import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bold,
  Code,
  Columns2,
  Eye,
  FileCode2,
  Globe,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Maximize2,
  Minimize2,
  PencilLine,
  Quote,
  Table2,
  Upload,
  X,
} from "lucide-react";
import { api, uploadImage } from "../api.js";
import {
  extractRemoteImageUrls,
  htmlToMarkdown,
  isRichHtmlClipboard,
  replaceImageUrls,
} from "../utils/htmlToMarkdown.js";
import Markdown from "./Markdown.jsx";

function countImages(markdown) {
  const matches = String(markdown || "").match(/!\[[^\]]*\]\([^)]+\)/g);
  return matches ? matches.length : 0;
}

function EditorSurface({
  value = "",
  onChange,
  placeholder = "支持 Markdown 排版：可直接粘贴网页图文、拖入或粘贴截图，或点上方「剪藏网页」导入链接…",
  minRows = 8,
  maxLength = 100_000,
  autoFocus = false,
  viewMode,
  onViewModeChange,
  canSplit,
  clipOpen,
  onClipOpenChange,
  showWebClip = true,
  onWebClipMeta,
  onSave,
  isExpanded = false,
  allowExpand = true,
  onToggleExpand,
  expandedTitle = "编辑笔记",
  footerLeft,
  footerRight,
  notify,
  smartPaste,
  onSmartPasteChange,
  sharedValueRef,
  triggerImagePickerRef,
}) {
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const dragDepthRef = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [busyMessage, setBusyMessage] = useState("");
  const [clipUrl, setClipUrl] = useState("");
  const [clipping, setClipping] = useState(false);

  const effectiveView = viewMode === "split" && !canSplit ? "edit" : viewMode;

  useEffect(() => {
    if (autoFocus && effectiveView !== "preview") {
      textareaRef.current?.focus();
    }
  }, [autoFocus, effectiveView, isExpanded]);

  useEffect(() => {
    if (triggerImagePickerRef) {
      triggerImagePickerRef.current = () => fileInputRef.current?.click();
    }
  }, [triggerImagePickerRef]);

  function applyChange(nextRaw) {
    const clipped = nextRaw.slice(0, maxLength);
    sharedValueRef.current = clipped;
    onChange(clipped);
  }

  function insertAtCursor(snippet, { selectStartOffset, selectEndOffset } = {}) {
    const textarea = textareaRef.current;
    const current = sharedValueRef.current;
    const start = textarea ? textarea.selectionStart : current.length;
    const end = textarea ? textarea.selectionEnd : current.length;
    const next = current.slice(0, start) + snippet + current.slice(end);
    applyChange(next);
    window.requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      const s = selectStartOffset !== undefined ? start + selectStartOffset : start + snippet.length;
      const e = selectEndOffset !== undefined ? start + selectEndOffset : s;
      textareaRef.current.setSelectionRange(
        Math.min(s, next.length),
        Math.min(e, next.length),
      );
    });
  }

  function wrapSelection(prefix, suffix, fallbackText) {
    const textarea = textareaRef.current;
    const current = sharedValueRef.current;
    const start = textarea ? textarea.selectionStart : current.length;
    const end = textarea ? textarea.selectionEnd : current.length;
    const selected = current.slice(start, end);
    const body = selected || fallbackText;
    const snippet = `${prefix}${body}${suffix}`;
    insertAtCursor(snippet, {
      selectStartOffset: prefix.length,
      selectEndOffset: prefix.length + body.length,
    });
  }

  function prefixLine(prefix, fallbackText) {
    const textarea = textareaRef.current;
    const current = sharedValueRef.current;
    const start = textarea ? textarea.selectionStart : current.length;
    const end = textarea ? textarea.selectionEnd : current.length;
    const selected = current.slice(start, end);
    const before = start > 0 && current[start - 1] !== "\n" ? "\n" : "";
    const content = selected
      ? selected
          .split("\n")
          .map((line) => `${prefix}${line}`)
          .join("\n")
      : `${prefix}${fallbackText}`;
    const snippet = `${before}${content}`;
    insertAtCursor(snippet, {
      selectStartOffset: before.length + prefix.length,
      selectEndOffset: snippet.length,
    });
  }

  async function localizeInsertedImages(urls) {
    if (!urls.length) return;
    setBusyMessage(`正在转存 ${urls.length} 张网页图片到本地…`);
    try {
      const result = await api("/api/media/localize", {
        method: "POST",
        body: { urls },
      });
      const count = Object.keys(result.mapping || {}).length;
      if (count > 0) {
        const latest = sharedValueRef.current;
        const swapped = replaceImageUrls(latest, result.mapping);
        if (swapped !== latest) {
          applyChange(swapped);
        }
        notify?.(
          result.failed?.length
            ? `已转存 ${count} 张图片到本地（${result.failed.length} 张外链受限保留原地址）`
            : `已自动转存 ${count} 张图片到本地`,
        );
      } else if (result.failed?.length) {
        notify?.(`${result.failed.length} 张外链图片转存受限，已保留原地址`, "info");
      }
    } catch (error) {
      notify?.(`外链图片转存失败：${error.message}`, "error");
    } finally {
      setBusyMessage("");
    }
  }

  async function handleImageFiles(fileList) {
    const files = Array.from(fileList || []).filter((file) => {
      if (file.type?.startsWith("image/")) return true;
      return /\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(file.name || "");
    });
    if (!files.length) return;

    setBusyMessage(`正在上传 ${files.length} 张图片…`);
    const snippets = [];
    let failedCount = 0;

    for (const file of files) {
      try {
        const uploaded = await uploadImage(file);
        const rawAlt = (file.name || "图片").replace(/\.[^.]+$/, "").replace(/[\[\]]/g, "").trim();
        const alt = rawAlt && !/^image$/i.test(rawAlt) ? rawAlt : "图片";
        snippets.push(`![${alt}](${uploaded.url})`);
      } catch (error) {
        failedCount += 1;
        notify?.(error.message || "图片上传失败", "error");
      }
    }

    setBusyMessage("");
    if (snippets.length) {
      const current = sharedValueRef.current;
      const textarea = textareaRef.current;
      const start = textarea ? textarea.selectionStart : current.length;
      const needLeading = start > 0 && !current.slice(0, start).endsWith("\n\n");
      const prefix = needLeading ? (current.slice(0, start).endsWith("\n") ? "\n" : "\n\n") : "";
      insertAtCursor(`${prefix}${snippets.join("\n\n")}\n\n`);
      if (effectiveView === "preview") onViewModeChange("edit");
      notify?.(
        failedCount
          ? `已插入 ${snippets.length} 张图片（${failedCount} 张失败）`
          : `已插入 ${snippets.length} 张图片`,
      );
    }
  }

  function handlePaste(event) {
    const cd = event.clipboardData;
    if (!cd) return;

    const imageFiles = [];
    for (const item of Array.from(cd.items || [])) {
      if (item.kind === "file" && item.type?.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) imageFiles.push(file);
      }
    }
    if (!imageFiles.length && cd.files?.length) {
      for (const file of Array.from(cd.files)) {
        if (file.type?.startsWith("image/")) imageFiles.push(file);
      }
    }
    if (imageFiles.length) {
      event.preventDefault();
      handleImageFiles(imageFiles);
      return;
    }

    if (!smartPaste) return;
    const html = cd.getData("text/html");
    if (!isRichHtmlClipboard(html)) return;

    const converted = htmlToMarkdown(html);
    if (!converted) return;

    event.preventDefault();
    const current = sharedValueRef.current;
    const textarea = textareaRef.current;
    const start = textarea ? textarea.selectionStart : current.length;
    const hasBlock = /\n/.test(converted) || converted.includes("![");
    const prefix =
      hasBlock && start > 0 && !current.slice(0, start).endsWith("\n\n")
        ? current.slice(0, start).endsWith("\n")
          ? "\n"
          : "\n\n"
        : "";
    const suffix = hasBlock ? "\n\n" : "";
    insertAtCursor(`${prefix}${converted}${suffix}`);

    const remoteUrls = extractRemoteImageUrls(converted);
    if (remoteUrls.length) {
      localizeInsertedImages(remoteUrls);
    }
  }

  function handleDragEnter(event) {
    if (!event.dataTransfer?.types?.includes("Files")) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setDragging(true);
  }

  function handleDragOver(event) {
    if (!event.dataTransfer?.types?.includes("Files")) return;
    event.preventDefault();
  }

  function handleDragLeave(event) {
    if (!event.dataTransfer?.types?.includes("Files")) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragging(false);
  }

  function handleDrop(event) {
    if (!event.dataTransfer?.files?.length) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setDragging(false);
    handleImageFiles(event.dataTransfer.files);
  }

  async function runWebClip(event) {
    event?.preventDefault();
    const url = clipUrl.trim();
    if (!url || clipping) return;
    setClipping(true);
    setBusyMessage("正在抓取网页正文并转存图片…");
    try {
      const result = await api("/api/clip", {
        method: "POST",
        body: { url, downloadImages: true },
      });
      if (effectiveView === "preview") onViewModeChange("edit");

      let block = result.markdown || "";
      if (onWebClipMeta) {
        onWebClipMeta({
          title: result.title,
          sourceUrl: result.sourceUrl || url,
          sourceTitle: result.sourceTitle || result.siteName || "",
          siteName: result.siteName || "",
        });
      } else if (result.sourceUrl && !sharedValueRef.current.includes(result.sourceUrl)) {
        const label = result.sourceTitle || result.title || result.siteName || "网页原文";
        block = `> 来源：[${label}](${result.sourceUrl})\n\n${block}`;
      }

      const current = sharedValueRef.current;
      const prefix = current.trim() ? (current.endsWith("\n\n") ? "" : current.endsWith("\n") ? "\n" : "\n\n") : "";
      insertAtCursor(`${prefix}${block}\n\n`);
      setClipUrl("");
      onClipOpenChange(false);

      const imgNote =
        result.imagesLocalized > 0
          ? `，已转存 ${result.imagesLocalized} 张图片${result.imagesFailed ? `（${result.imagesFailed} 张受限）` : ""}`
          : result.imagesFailed > 0
            ? `（${result.imagesFailed} 张图片转存失败，已保留原链）`
            : "";
      notify?.(`已剪藏「${result.title}」${imgNote}`);
    } catch (error) {
      notify?.(error.message || "网页剪藏失败", "error");
    } finally {
      setClipping(false);
      setBusyMessage("");
    }
  }

  function handleKeyDown(event) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      onSave?.();
    } else if (event.key === "Escape" && isExpanded && onToggleExpand) {
      event.stopPropagation();
      onToggleExpand(false);
    }
  }

  const imageCount = countImages(value);
  const charCount = value.length;

  return (
    <div
      className={`rne-shell ${isExpanded ? "is-expanded" : ""} ${dragging ? "is-dragging" : ""}`}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/avif,image/bmp"
        multiple
        hidden
        onChange={(event) => {
          handleImageFiles(event.target.files);
          event.target.value = "";
        }}
      />

      {dragging ? (
        <div className="rne-drop-overlay" aria-hidden="true">
          <Upload size={26} />
          <strong>松开上传图片并插入光标处</strong>
          <small>支持 PNG、JPEG、GIF、WebP、AVIF、BMP（单张最大 10MB）</small>
        </div>
      ) : null}

      <div className="rne-toolbar">
        <div className="rne-tool-group" role="toolbar" aria-label="Markdown 格式工具">
          <button
            type="button"
            title="二级标题"
            onClick={() => prefixLine("## ", "小标题")}
          >
            <Heading2 size={15} />
          </button>
          <button
            type="button"
            title="三级标题"
            onClick={() => prefixLine("### ", "子标题")}
          >
            <Heading3 size={15} />
          </button>
          <button
            type="button"
            title="加粗"
            onClick={() => wrapSelection("**", "**", "重点文字")}
          >
            <Bold size={15} />
          </button>
          <button
            type="button"
            title="斜体"
            onClick={() => wrapSelection("*", "*", "强调文字")}
          >
            <Italic size={15} />
          </button>
          <button
            type="button"
            title="行内代码"
            onClick={() => wrapSelection("`", "`", "code")}
          >
            <Code size={15} />
          </button>
          <button
            type="button"
            title="代码块"
            onClick={() => {
              const current = sharedValueRef.current;
              const textarea = textareaRef.current;
              const start = textarea ? textarea.selectionStart : current.length;
              const before = start > 0 && current[start - 1] !== "\n" ? "\n" : "";
              insertAtCursor(`${before}\`\`\`python\n# 在这里粘贴代码\n\`\`\`\n`, {
                selectStartOffset: before.length + 10,
                selectEndOffset: before.length + 19,
              });
            }}
          >
            <FileCode2 size={15} />
          </button>
          <button
            type="button"
            title="引用"
            onClick={() => prefixLine("> ", "引用内容")}
          >
            <Quote size={15} />
          </button>
          <button
            type="button"
            title="无序列表"
            onClick={() => prefixLine("- ", "列表项")}
          >
            <List size={15} />
          </button>
          <button
            type="button"
            title="有序列表"
            onClick={() => prefixLine("1. ", "步骤内容")}
          >
            <ListOrdered size={15} />
          </button>
          <button
            type="button"
            title="插入表格"
            onClick={() =>
              insertAtCursor(
                "\n\n| 列 1 | 列 2 | 列 3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |\n\n",
              )
            }
          >
            <Table2 size={15} />
          </button>
          <button
            type="button"
            title="插入链接"
            onClick={() => wrapSelection("[", "](https://)", "链接文字")}
          >
            <Link2 size={15} />
          </button>

          <span className="rne-divider" aria-hidden="true" />

          <button
            type="button"
            className="rne-accent-tool"
            title="上传图片（也支持直接粘贴截图或拖入图片）"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus size={15} />
            <span>图片</span>
          </button>

          {showWebClip ? (
            <button
              type="button"
              className={`rne-accent-tool ${clipOpen ? "active" : ""}`}
              title="输入网页链接自动剪藏图文正文"
              onClick={() => onClipOpenChange(!clipOpen)}
            >
              <Globe size={15} />
              <span>剪藏网页</span>
            </button>
          ) : null}
        </div>

        <div className="rne-toolbar-right">
          <div className="rne-view-switch" role="group" aria-label="编辑视图切换">
            <button
              type="button"
              className={effectiveView === "edit" ? "active" : ""}
              onClick={() => onViewModeChange("edit")}
              title="仅编辑"
            >
              <PencilLine size={13} /> <span>编辑</span>
            </button>
            {canSplit ? (
              <button
                type="button"
                className={effectiveView === "split" ? "active" : ""}
                onClick={() => onViewModeChange("split")}
                title="左右分栏实时预览"
              >
                <Columns2 size={13} /> <span>分栏</span>
              </button>
            ) : null}
            <button
              type="button"
              className={effectiveView === "preview" ? "active" : ""}
              onClick={() => onViewModeChange("preview")}
              title="预览排版效果"
            >
              <Eye size={13} /> <span>预览</span>
            </button>
          </div>

          {allowExpand && onToggleExpand ? (
            <button
              type="button"
              className="rne-expand-btn"
              onClick={() => onToggleExpand(!isExpanded)}
              title={isExpanded ? "退出全宽编辑 (Esc)" : "全宽专注编辑"}
              aria-label={isExpanded ? "退出全宽编辑" : "全宽专注编辑"}
            >
              {isExpanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          ) : null}
        </div>
      </div>

      {showWebClip && clipOpen ? (
        <div className="rne-clip-bar">
          <Globe size={15} className="rne-clip-icon" />
          <input
            type="url"
            className="rne-clip-input"
            value={clipUrl}
            onChange={(event) => setClipUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                runWebClip();
              }
            }}
            placeholder="粘贴公众号、知乎、博客或文档链接（自动提取正文与转存图片）…"
            disabled={clipping}
            autoFocus
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={runWebClip}
            disabled={clipping || !clipUrl.trim()}
          >
            {clipping ? <Loader2 size={14} className="spin" /> : null}
            {clipping ? "抓取中…" : "抓取并插入"}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => onClipOpenChange(false)}
            aria-label="关闭剪藏栏"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      <div className={`rne-body view-${effectiveView}`}>
        {effectiveView !== "preview" ? (
          <div className="rne-pane rne-editor-pane">
            <textarea
              ref={textareaRef}
              className="rne-textarea"
              value={value}
              onChange={(event) => applyChange(event.target.value)}
              onPaste={handlePaste}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              rows={isExpanded ? 20 : minRows}
              maxLength={maxLength}
              aria-label={expandedTitle}
            />
          </div>
        ) : null}

        {effectiveView !== "edit" ? (
          <div className="rne-pane rne-preview-pane">
            {value.trim() ? (
              <Markdown className="rne-preview-md">{value}</Markdown>
            ) : (
              <p className="rne-preview-empty">暂无内容，在左侧输入或粘贴网页内容后这里会实时排版预览。</p>
            )}
          </div>
        ) : null}
      </div>

      <footer className="rne-foot">
        <div className="rne-foot-left">
          <label className="rne-smart-paste" title="开启后粘贴网页图文自动转为 Markdown 并转存外链图片；按 Cmd/Ctrl+Shift+V 可粘贴纯文本">
            <input
              type="checkbox"
              checked={smartPaste}
              onChange={(event) => onSmartPasteChange(event.target.checked)}
            />
            <span>粘贴网页自动转格式+存图</span>
          </label>
          {busyMessage ? (
            <span className="rne-busy">
              <Loader2 size={13} className="spin" /> {busyMessage}
            </span>
          ) : (
            <span className="rne-meta">
              {charCount.toLocaleString()} 字{imageCount > 0 ? ` · ${imageCount} 图` : ""}
            </span>
          )}
          {footerLeft}
        </div>
        <div className="rne-foot-right">{footerRight}</div>
      </footer>
    </div>
  );
}

export default function RichNoteEditor({
  value = "",
  onChange,
  placeholder,
  minRows = 8,
  maxLength = 100_000,
  autoFocus = false,
  defaultView = "edit",
  defaultClipOpen = false,
  showWebClip = true,
  onWebClipMeta,
  onSave,
  allowExpand = true,
  expandedTitle = "编辑笔记",
  footerLeft,
  footerRight,
  notify,
  initialOpenImagePicker = false,
  onConsumeImagePicker,
}) {
  const [canSplit, setCanSplit] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 860 : true,
  );
  const [viewMode, setViewMode] = useState(defaultView);
  const [clipOpen, setClipOpen] = useState(defaultClipOpen);
  const [smartPaste, setSmartPaste] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [expandedViewMode, setExpandedViewMode] = useState("split");
  const sharedValueRef = useRef(value);
  const triggerImagePickerRef = useRef(null);

  useEffect(() => {
    sharedValueRef.current = value;
  }, [value]);

  useEffect(() => {
    if (defaultClipOpen) setClipOpen(true);
  }, [defaultClipOpen]);

  useEffect(() => {
    if (!initialOpenImagePicker) return;
    const timer = window.setTimeout(() => {
      triggerImagePickerRef.current?.();
      onConsumeImagePicker?.();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [initialOpenImagePicker, onConsumeImagePicker]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 860px)");
    const update = () => setCanSplit(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!expanded) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event) {
      if (event.key === "Escape") setExpanded(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [expanded]);

  const commonProps = {
    value,
    onChange,
    placeholder,
    minRows,
    maxLength,
    showWebClip,
    onWebClipMeta,
    onSave,
    allowExpand,
    expandedTitle,
    footerLeft,
    footerRight,
    notify,
    canSplit,
    clipOpen,
    onClipOpenChange: setClipOpen,
    smartPaste,
    onSmartPasteChange: setSmartPaste,
    sharedValueRef,
    triggerImagePickerRef,
  };

  if (expanded) {
    return (
      <>
        <div className="rne-expanded-placeholder">
          <span>正在全宽专注窗口中编辑…</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setExpanded(false)}
          >
            <Minimize2 size={14} /> 回到内嵌视图
          </button>
        </div>
        {createPortal(
          <div
            className="rne-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={expandedTitle}
            onClick={(event) => {
              if (event.target === event.currentTarget) setExpanded(false);
            }}
          >
            <div className="rne-modal-shell">
              <header className="rne-modal-head">
                <div>
                  <p className="eyebrow">专注写作席</p>
                  <h3>{expandedTitle}</h3>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setExpanded(false)}
                  aria-label="退出全宽编辑"
                  title="关闭 (Esc)"
                >
                  <X size={18} />
                </button>
              </header>
              <EditorSurface
                {...commonProps}
                autoFocus
                isExpanded
                viewMode={expandedViewMode}
                onViewModeChange={setExpandedViewMode}
                onToggleExpand={setExpanded}
              />
            </div>
          </div>,
          document.body,
        )}
      </>
    );
  }

  return (
    <EditorSurface
      {...commonProps}
      autoFocus={autoFocus}
      isExpanded={false}
      viewMode={viewMode}
      onViewModeChange={setViewMode}
      onToggleExpand={(next) => {
        if (next) setExpandedViewMode(canSplit ? "split" : "edit");
        setExpanded(next);
      }}
    />
  );
}
