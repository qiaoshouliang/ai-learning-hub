import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";

export default function UpdateBanner() {
  const [registration, setRegistration] = useState(null);
  const [ready, setReady] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    function onUpdate(event) {
      setRegistration(event.detail || null);
      setReady(true);
    }
    window.addEventListener("swupdate", onUpdate);
    return () => window.removeEventListener("swupdate", onUpdate);
  }, []);

  if (!ready) return null;

  function applyUpdate() {
    if (updating) return;
    setUpdating(true);
    const waiting = registration?.waiting;
    if (!waiting || !("serviceWorker" in navigator)) {
      window.location.reload();
      return;
    }
    let reloaded = false;
    const reloadOnce = () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", reloadOnce, { once: true });
    waiting.postMessage({ type: "SKIP_WAITING" });
  }

  return (
    <div className="update-banner" role="status">
      <span className="update-banner-icon">
        <RefreshCw size={16} className={updating ? "spin" : ""} />
      </span>
      <div>
        <strong>新版本已就绪</strong>
        <small>刷新后即可使用最新功能，学习进度不会丢失。</small>
      </div>
      <button type="button" className="btn btn-primary btn-sm" onClick={applyUpdate} disabled={updating}>
        {updating ? "更新中…" : "立即更新"}
      </button>
      <button
        type="button"
        className="update-dismiss"
        aria-label="稍后更新"
        onClick={() => setReady(false)}
      >
        <X size={15} />
      </button>
    </div>
  );
}
