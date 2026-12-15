export const C = {
  blue: "#60a5fa",
  cyan: "#22d3ee",
  violet: "#a78bfa",
  green: "#34d399",
  amber: "#fbbf24",
  rose: "#fb7185",
  accent: "#e06d44",
  text: "#e2e8f0",
  subtext: "#cbd5e1",
  dim: "#7c899b",
  line: "#334155",
  panel: "rgba(15, 23, 42, 0.88)",
  panelDark: "rgba(2, 6, 23, 0.68)",
};

export function Label({ x, y, children, size = 12, fill = C.subtext, anchor = "middle", weight = 500, mono = false }) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fill={fill}
      textAnchor={anchor}
      fontWeight={weight}
      fontFamily={mono ? "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" : undefined}
    >
      {children}
    </text>
  );
}

export function Box({ x, y, w, h, label, color = C.blue, sub, rx = 11, fill = C.panel }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} stroke={color} strokeWidth={1.3} />
      <Label x={x + w / 2} y={y + (sub ? h / 2 - 3 : h / 2 + 4)} size={12} fill={C.text} weight={650}>
        {label}
      </Label>
      {sub ? (
        <Label x={x + w / 2} y={y + h / 2 + 14} size={9.5} fill={C.dim}>
          {sub}
        </Label>
      ) : null}
    </g>
  );
}

export function FlowLine({ d, color = C.cyan, width = 1.7, delay = 0 }) {
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeDasharray="5 7"
      className="cv-flow"
      style={{ animationDelay: `${delay}s` }}
    />
  );
}

export function Pill({ x, y, w, h = 24, text, color = C.cyan }) {
  return (
    <g>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={h / 2} fill={C.panel} stroke={color} strokeWidth={1.1} />
      <Label x={x} y={y + 4} size={10} fill={color} weight={600}>
        {text}
      </Label>
    </g>
  );
}

export function SliderControl({ label, value, min, max, step, displayValue, onChange }) {
  return (
    <label className="cv-slider-group">
      <span className="cv-slider-head">
        <span>{label}</span>
        <strong>{displayValue ?? value}</strong>
      </span>
      <input
        type="range"
        className="cv-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

export function StepTabs({ items, value, onChange }) {
  return (
    <div className="cv-tabs" role="tablist">
      {items.map((item, idx) => (
        <button
          key={item.id ?? idx}
          type="button"
          role="tab"
          aria-selected={value === (item.id ?? idx)}
          className={`cv-tab ${value === (item.id ?? idx) ? "active" : ""}`}
          onClick={() => onChange(item.id ?? idx)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
