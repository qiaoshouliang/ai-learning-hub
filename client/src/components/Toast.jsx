import { CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { useApp } from "../store.jsx";

export default function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  const Icon = toast.tone === "error" ? TriangleAlert : toast.tone === "info" ? Info : CheckCircle2;
  return (
    <div className={`toast toast-${toast.tone}`} role="status" key={toast.id}>
      <Icon size={18} />
      <span>{toast.message}</span>
    </div>
  );
}
