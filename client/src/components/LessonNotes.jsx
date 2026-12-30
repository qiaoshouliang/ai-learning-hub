import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Globe,
  ImagePlus,
  Loader2,
  Maximize2,
  NotebookPen,
  PencilLine,
  Save,
  X,
} from "lucide-react";
import Markdown from "./Markdown.jsx";
import RichNoteEditor from "./RichNoteEditor.jsx";

function countNoteImages(text) {
  const matches = String(text || "").match(/!\[[^\]]*\]\([^)]+\)/g);
  return matches ? matches.length : 0;
}

function plainNoteSnippet(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " [代码] ")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, " [图片] ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_`~|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatSavedTime(savedAt) {
  if (!savedAt) return "";
  try {
    return savedAt.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function LessonNotesRailCard({ note = "", dirty, saving, savedAt, onEditNote, onClipSupplement }) {
  const imageCount = countNoteImages(note);
  const snippet = plainNoteSnippet(note);

  return (
    <section className="card rail-card rail-notes-card">
      <div className="rail-notes-head">
        <div>
          <p className="eyebrow">读书札记</p>
          <h3>
            <NotebookPen size={15} /> 我的笔记
          </h3>
        </div>
        {saving ? (
          <Loader2 size={14} className="spin" />
        ) : dirty ? (
          <span className="rail-note-state dirty">未保存</span>
        ) : note.trim() ? (
          <span className="rail-note-state saved">
            {formatSavedTime(savedAt) || "已保存"}
          </span>
        ) : null}
      </div>

      {note.trim() ? (
        <>
          <p className="rail-notes-snippet">{snippet || "（包含图片内容）"}</p>
          <div className="rail-notes-stats">
            <span>{note.length.toLocaleString()} 字</span>
            {imageCount > 0 ? <span>{imageCount} 张图</span> : null}
          </div>
        </>
      ) : (
        <p className="rail-notes-empty">
          支持粘贴网页图文、截图上传与链接剪藏，完整编辑区在正文下方常驻。
        </p>
      )}

      <div className="rail-notes-actions">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onEditNote}>
          <PencilLine size={14} /> {note.trim() ? "编辑笔记" : "写笔记"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClipSupplement}>
          <Globe size={14} /> 网页补充讲义
        </button>
      </div>
    </section>
  );
}

export default function LessonNotes({
  lessonTitle = "",
  note = "",
  dirty = false,
  saving = false,
  savedAt = null,
  editing = false,
  wideOpen = false,
  openClipOnEdit = false,
  onNoteChange,
  onSave,
  onEditingChange,
  onWideOpenChange,
  onConsumeClipIntent,
  notify,
}) {
  const [openImagePicker, setOpenImagePicker] = useState(false);

  useEffect(() => {
    if (!wideOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event) {
      if (event.key === "Escape") onWideOpenChange(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [wideOpen, onWideOpenChange]);

  const imageCount = countNoteImages(note);
  const statusText = saving
    ? "正在自动保存…"
    : dirty
      ? "正在输入（将自动保存）"
      : savedAt
        ? `已保存于 ${formatSavedTime(savedAt)}`
        : "自动保存 · 支持图片与网页剪藏";

  return (
    <section className="lesson-notes-section" id="lesson-notes">
      <header className="lesson-notes-head">
        <div>
          <p className="eyebrow">读书札记 · 图文笔记</p>
          <h2>
            我的笔记
            {note.trim() ? (
              <span className="lesson-notes-count">
                {note.length.toLocaleString()} 字{imageCount > 0 ? ` · ${imageCount} 图` : ""}
              </span>
            ) : null}
          </h2>
        </div>

        <div className="lesson-notes-actions">
          <span className={`lesson-notes-status ${dirty ? "is-dirty" : ""}`}>
            {saving ? <Loader2 size={13} className="spin" /> : null}
            {statusText}
          </span>

          {editing ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onEditingChange(false)}
            >
              <Check size={14} /> 完成阅读
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onEditingChange(true)}
            >
              <PencilLine size={14} /> {note.trim() ? "编辑笔记" : "写笔记"}
            </button>
          )}

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onWideOpenChange(true)}
            title="在全宽分栏窗口中专注整理笔记"
          >
            <Maximize2 size={14} /> 宽屏编辑
          </button>
        </div>
      </header>

      {editing ? (
        <RichNoteEditor
          value={note}
          onChange={onNoteChange}
          onSave={() => onSave(note, { silent: false })}
          minRows={8}
          maxLength={100_000}
          autoFocus
          defaultView="edit"
          defaultClipOpen={openClipOnEdit}
          initialOpenImagePicker={openImagePicker}
          onConsumeImagePicker={() => setOpenImagePicker(false)}
          expandedTitle={`我的笔记 · ${lessonTitle}`}
          notify={notify}
          footerRight={
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onSave(note, { silent: false })}
              disabled={saving || !dirty}
            >
              {saving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
              立即保存
            </button>
          }
        />
      ) : note.trim() ? (
        <div
          className="lesson-notes-read"
          onDoubleClick={() => onEditingChange(true)}
          title="双击可快速进入编辑模式"
        >
          <Markdown className="lesson-notes-md">{note}</Markdown>
        </div>
      ) : (
        <div className="lesson-notes-empty">
          <p>
            这里可以记录你的总结、贴入截图或直接粘贴从公众号、知乎、博客看到的内容（会自动保留排版并转存图片到本地）。
          </p>
          <div className="lesson-notes-empty-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                onConsumeClipIntent?.();
                onEditingChange(true);
              }}
            >
              <PencilLine size={14} /> 开始写笔记
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                onConsumeClipIntent?.();
                setOpenImagePicker(true);
                onEditingChange(true);
              }}
            >
              <ImagePlus size={14} /> 贴图 / 传图
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                onEditingChange(true, { clip: true });
              }}
            >
              <Globe size={14} /> 剪藏网页内容
            </button>
          </div>
        </div>
      )}

      {wideOpen
        ? createPortal(
            <div
              className="note-studio-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label={`我的笔记 · ${lessonTitle}`}
              onClick={(event) => {
                if (event.target === event.currentTarget) onWideOpenChange(false);
              }}
            >
              <div className="note-studio-shell">
                <header className="note-studio-head">
                  <div>
                    <p className="eyebrow">读书札记 · 专注写作席</p>
                    <h3>我的笔记 · {lessonTitle}</h3>
                  </div>
                  <div className="note-studio-head-actions">
                    <span className={`lesson-notes-status ${dirty ? "is-dirty" : ""}`}>
                      {saving ? <Loader2 size={13} className="spin" /> : null}
                      {statusText}
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onSave(note, { silent: false })}
                      disabled={saving || !dirty}
                    >
                      {saving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
                      立即保存
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onWideOpenChange(false)}
                      aria-label="关闭宽屏笔记"
                      title="关闭 (Esc)"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </header>
                <div className="note-studio-body">
                  <RichNoteEditor
                    value={note}
                    onChange={onNoteChange}
                    onSave={() => onSave(note, { silent: false })}
                    minRows={20}
                    maxLength={100_000}
                    autoFocus
                    defaultView={
                      typeof window !== "undefined" && window.innerWidth >= 860 ? "split" : "edit"
                    }
                    defaultClipOpen={openClipOnEdit}
                    allowExpand={false}
                    expandedTitle={`我的笔记 · ${lessonTitle}`}
                    notify={notify}
                  />
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}
