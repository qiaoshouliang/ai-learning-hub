import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  Globe2,
  Laptop,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { api, relativeTime } from "../api.js";

function compareVersions(left, right) {
  const a = String(left || "0").split(/[.+-]/).map((part) => Number.parseInt(part, 10) || 0);
  const b = String(right || "0").split(/[.+-]/).map((part) => Number.parseInt(part, 10) || 0);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const diff = (a[index] || 0) - (b[index] || 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

export default function VersionCard({ appVersion }) {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const params = new URLSearchParams(window.location.search);
  if (params.get("client") === "desktop") {
    sessionStorage.setItem("ai-client", "desktop");
    sessionStorage.setItem("ai-shell-version", params.get("shellVersion") || "");
  }
  if (params.get("platform")) {
    sessionStorage.setItem("ai-platform", params.get("platform"));
  }

  const isDesktop =
    params.get("client") === "desktop" || sessionStorage.getItem("ai-client") === "desktop";
  const shellVersion =
    params.get("shellVersion") || sessionStorage.getItem("ai-shell-version");
  const shellPlatform =
    params.get("platform") || sessionStorage.getItem("ai-platform") || "";
  const isWindowsClient =
    shellPlatform === "win32" ||
    (!shellPlatform && typeof navigator !== "undefined" && /Windows/i.test(navigator.userAgent));

  const current = isDesktop ? shellVersion || appVersion : info?.app || appVersion;
  const runtimeLabel = isDesktop
    ? isWindowsClient
      ? "Windows 桌面端"
      : "macOS 桌面端"
    : "网页 / PWA";

  const load = useCallback(async (refresh = false) => {
    setLoading(true);
    setError("");
    try {
      setInfo(await api(`/api/version${refresh ? "?refresh=1" : ""}`));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  const latest = info?.latest;
  const updateAvailable = latest && current && compareVersions(latest.version, current) > 0;
  const installedLabel = loading ? "检查中…" : current || "未知";
  const winAsset = latest?.assets?.x64?.exe;
  const macArmAsset = latest?.assets?.arm64?.dmg;
  const macX64Asset = latest?.assets?.x64?.dmg;

  return (
    <section className="card version-card">
      <div className="card-head compact">
        <div>
          <p className="eyebrow">VERSION & UPDATE</p>
          <h3>版本与更新</h3>
        </div>
        <span className={`version-state ${updateAvailable ? "has-update" : "latest"}`}>
          {updateAvailable ? `可升级到 ${latest.version}` : "已是最新"}
        </span>
      </div>
      <div className="version-grid">
        <div className="version-row">
          <span>{isDesktop ? <Laptop size={14} /> : <Globe2 size={14} />} 当前版本</span>
          <strong>v{installedLabel}</strong>
        </div>
        <div className="version-row">
          <span>运行方式</span>
          <strong>{runtimeLabel}</strong>
        </div>
        <div className="version-row">
          <span>最新桌面版</span>
          <strong>{loading ? "检查中…" : latest ? `v${latest.version}` : "暂时不可用"}</strong>
        </div>
        <div className="version-row">
          <span>发布时间</span>
          <strong>{latest?.publishedAt ? relativeTime(latest.publishedAt) : "—"}</strong>
        </div>
      </div>
      {updateAvailable ? (
        <div className="version-update-box">
          <CheckCircle2 size={17} />
          <div>
            <strong>发现新版本 {latest.version}</strong>
            <small>下载安装包覆盖安装即可，服务器上的账号与学习数据会保留。</small>
          </div>
        </div>
      ) : (
        <p className="version-note">
          {isDesktop
            ? "桌面端每 24 小时自动检查一次，也可从菜单「帮助 → 检查更新」手动触发。"
            : "网页版会随服务器部署自动更新；下方可直接下载 Windows 或 macOS 桌面端安装包。"}
        </p>
      )}
      {error ? <p className="inline-note">{error}</p> : null}
      <div className="version-actions">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => load(true)} disabled={loading}>
          {loading ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
          检查更新
        </button>
        {winAsset ? (
          <a
            className={`btn btn-sm ${isWindowsClient ? "btn-primary" : "btn-secondary"}`}
            href={winAsset.url}
            target="_blank"
            rel="noreferrer noopener"
          >
            <Download size={14} /> Windows (x64)
          </a>
        ) : null}
        {macArmAsset ? (
          <a
            className={`btn btn-sm ${!isWindowsClient ? "btn-primary" : "btn-ghost"}`}
            href={macArmAsset.url}
            target="_blank"
            rel="noreferrer noopener"
          >
            <Download size={14} /> Apple Silicon
          </a>
        ) : null}
        {macX64Asset ? (
          <a className="btn btn-ghost btn-sm" href={macX64Asset.url} target="_blank" rel="noreferrer noopener">
            <Download size={14} /> Intel Mac
          </a>
        ) : null}
        {latest?.releaseUrl ? (
          <a className="version-release-link" href={latest.releaseUrl} target="_blank" rel="noreferrer noopener">
            更新说明 <ArrowUpRight size={12} />
          </a>
        ) : null}
      </div>
    </section>
  );
}
