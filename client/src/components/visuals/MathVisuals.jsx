import { useState } from "react";
import { C, Label, Pill, SliderControl, StepTabs } from "./shared.jsx";

/* 1. SVD 奇异值分解几何：单位圆 -> V^T 旋转 -> Σ 沿轴拉伸 -> U 旋转 */
export function SvdGeometryVisual() {
  const [step, setStep] = useState(2);
  const [s1, setS1] = useState(1.75);
  const [s2, setS2] = useState(0.65);

  const scale = 36;
  const cxLeft = 148;
  const cyLeft = 132;
  const cxRight = 456;
  const cyRight = 132;

  const degToRad = (d) => (d * Math.PI) / 180;
  // Angle in input space for orthonormal V columns v1, v2
  const thetaIn = step >= 1 ? -26 : 0;
  // Angle in output space for orthonormal U columns u1, u2
  const thetaOut = step >= 3 ? 32 : step >= 1 ? -26 : 0;
  const curS1 = step >= 2 ? s1 : 1;
  const curS2 = step >= 2 ? s2 : 1;

  const pts = [];
  const stepsCount = 64;
  for (let i = 0; i <= stepsCount; i += 1) {
    const t = (i / stepsCount) * Math.PI * 2;
    const x0 = Math.cos(t);
    const y0 = Math.sin(t);
    // Project onto V^T rotated coordinates, scale by Σ, rotate by U
    const rx = curS1 * x0;
    const ry = curS2 * y0;
    const radOut = degToRad(thetaOut);
    const gx = cxRight + scale * (rx * Math.cos(radOut) - ry * Math.sin(radOut));
    const gy = cyRight - scale * (rx * Math.sin(radOut) + ry * Math.cos(radOut));
    pts.push(`${i === 0 ? "M" : "L"}${gx.toFixed(1)},${gy.toFixed(1)}`);
  }

  const v1Rad = degToRad(thetaIn);
  const u1Rad = degToRad(thetaOut);
  const u2Rad = degToRad(thetaOut + 90);

  const u1End = [cxRight + scale * curS1 * Math.cos(u1Rad), cyRight - scale * curS1 * Math.sin(u1Rad)];
  const u2End = [cxRight + scale * curS2 * Math.cos(u2Rad), cyRight - scale * curS2 * Math.sin(u2Rad)];
  const rank = (s1 > 0.05 ? 1 : 0) + (s2 > 0.05 ? 1 : 0);

  return (
    <>
      <svg viewBox="0 0 640 264" role="img" aria-label="SVD W = U Σ V^T 几何演示">
        <Label x={320} y={24} size={11} fill={C.dim}>
          SVD 矩阵三步几何拆解：W x = U · Σ · (Vᵀ x)
        </Label>

        {/* Left: Input Unit Circle */}
        <line x1={cxLeft - 72} y1={cyLeft} x2={cxLeft + 72} y2={cyLeft} stroke={C.line} />
        <line x1={cxLeft} y1={cyLeft - 72} x2={cxLeft} y2={cyLeft + 72} stroke={C.line} />
        <circle cx={cxLeft} cy={cyLeft} r={scale} fill="rgba(96,165,250,0.08)" stroke={C.blue} strokeWidth={1.6} />
        <line
          x1={cxLeft}
          y1={cyLeft}
          x2={cxLeft + scale * Math.cos(v1Rad)}
          y2={cyLeft - scale * Math.sin(v1Rad)}
          stroke={C.cyan}
          strokeWidth={2.5}
        />
        <circle cx={cxLeft + scale * Math.cos(v1Rad)} cy={cyLeft - scale * Math.sin(v1Rad)} r={4} fill={C.cyan} />
        <line
          x1={cxLeft}
          y1={cyLeft}
          x2={cxLeft - scale * Math.sin(v1Rad)}
          y2={cyLeft - scale * Math.cos(v1Rad)}
          stroke={C.amber}
          strokeWidth={2.2}
        />
        <circle cx={cxLeft - scale * Math.sin(v1Rad)} cy={cyLeft - scale * Math.cos(v1Rad)} r={4} fill={C.amber} />
        <Label x={cxLeft} y={222} size={10.5} fill={C.blue}>
          输入单位圆与正交基 (v₁, v₂)
        </Label>

        {/* Center arrow & formula */}
        <path d="M 232 132 L 344 132" stroke={C.violet} strokeWidth={2} strokeDasharray="5 5" className="cv-flow" />
        <Pill
          x={288}
          y={104}
          w={104}
          text={step === 0 ? "单位圆 I" : step === 1 ? "Vᵀ 正交旋转" : step === 2 ? "Σ 沿轴拉伸" : "U 再旋转对齐"}
          color={C.violet}
        />
        <Label x={288} y={160} size={10} fill={C.text} mono>
          uᵢ = (1/σᵢ) W vᵢ
        </Label>

        {/* Right: Transformed Ellipse */}
        <line x1={cxRight - 102} y1={cyRight} x2={cxRight + 102} y2={cyRight} stroke={C.line} />
        <line x1={cxRight} y1={cyRight - 84} x2={cxRight} y2={cyRight + 84} stroke={C.line} />
        <path
          d={pts.join(" ")}
          fill={rank < 2 ? "none" : "rgba(52,211,153,0.10)"}
          stroke={rank < 2 ? C.rose : C.green}
          strokeWidth={rank < 2 ? 2.8 : 1.9}
        />
        <line x1={cxRight} y1={cyRight} x2={u1End[0]} y2={u1End[1]} stroke={C.cyan} strokeWidth={2.6} />
        <circle cx={u1End[0]} cy={u1End[1]} r={4.5} fill={C.cyan} />
        <Label x={u1End[0] + 14} y={u1End[1] - 6} size={10} fill={C.cyan} mono>
          σ₁u₁
        </Label>
        <line x1={cxRight} y1={cyRight} x2={u2End[0]} y2={u2End[1]} stroke={C.amber} strokeWidth={2.2} />
        <circle cx={u2End[0]} cy={u2End[1]} r={4} fill={C.amber} />
        <Label x={u2End[0] - 18} y={u2End[1] - 6} size={10} fill={C.amber} mono>
          σ₂u₂
        </Label>
        <Label x={cxRight} y={224} size={10.5} fill={rank < 2 ? C.rose : C.green}>
          {rank < 2 ? "σ₂ = 0：平面塌缩为一维直线 (矩阵秩 rank = 1)" : `输出椭圆半轴 (σ₁=${s1.toFixed(2)}, σ₂=${s2.toFixed(2)}) · 秩=${rank}`}
        </Label>
      </svg>

      <div className="cv-controls">
        <StepTabs
          value={step}
          onChange={setStep}
          items={[
            { id: 0, label: "0. 输入单位圆" },
            { id: 1, label: "1. Vᵀ 旋转" },
            { id: 2, label: "2. Σ 沿轴拉伸" },
            { id: 3, label: "3. U 旋转输出" },
          ]}
        />
        <div className="cv-slider-row">
          <SliderControl
            label="第一奇异值 σ₁"
            value={s1}
            min={0.6}
            max={2.2}
            step={0.05}
            displayValue={s1.toFixed(2)}
            onChange={setS1}
          />
          <SliderControl
            label="第二奇异值 σ₂（拉到 0 看降维塌缩）"
            value={s2}
            min={0.0}
            max={1.8}
            step={0.05}
            displayValue={s2.toFixed(2)}
            onChange={setS2}
          />
        </div>
      </div>
    </>
  );
}

/* 2. Temperature & Top-p 核采样实时重分布 */
export function SamplingTempVisual() {
  const [temp, setTemp] = useState(0.8);
  const [topP, setTopP] = useState(0.9);

  const candidates = [
    { token: "北京", logit: 3.4 },
    { token: "北", logit: 2.3 },
    { token: "上海", logit: 1.5 },
    { token: "杭州", logit: 0.7 },
    { token: "深圳", logit: -0.3 },
    { token: "火星", logit: -1.6 },
  ];

  const scaled = candidates.map((c) => Math.exp(c.logit / temp));
  const sum = scaled.reduce((a, b) => a + b, 0);
  let cum = 0;
  const rows = candidates.map((c, idx) => {
    const p = scaled[idx] / sum;
    const prevCum = cum;
    cum += p;
    const inNucleus = prevCum < topP || idx === 0;
    return { ...c, p, cum, inNucleus };
  });

  const poolCount = rows.filter((r) => r.inNucleus).length;

  return (
    <>
      <svg viewBox="0 0 640 264" role="img" aria-label="Temperature 与 Top-p Softmax 概率重分布">
        <Label x={320} y={24} size={11} fill={C.dim}>
          P(wᵢ) = exp(zᵢ / T) / ∑ exp(zⱼ / T) · 实心青/绿为 Top-p 核采样保留池
        </Label>
        <rect x={36} y={42} width={568} height={184} rx={12} fill={C.panelDark} stroke={C.line} />
        {rows.map((r, i) => {
          const y = 68 + i * 25;
          const barW = Math.max(4, r.p * 330);
          const color = r.inNucleus ? (i === 0 ? C.green : C.cyan) : C.rose;
          return (
            <g key={r.token}>
              <Label x={96} y={y + 4} size={11.5} fill={r.inNucleus ? C.text : C.dim} anchor="end" weight={600}>
                {r.token}
              </Label>
              <Label x={118} y={y + 4} size={9.5} fill={C.dim} anchor="start" mono>
                z={r.logit.toFixed(1)}
              </Label>
              <rect x={164} y={y - 6} width={330} height={12} rx={6} fill="#1e293b" />
              <rect
                x={164}
                y={y - 6}
                width={barW}
                height={12}
                rx={6}
                fill={color}
                opacity={r.inNucleus ? 0.92 : 0.35}
              />
              <Label x={506} y={y + 4} size={10.5} fill={color} anchor="start" mono>
                {(r.p * 100).toFixed(1)}% {r.inNucleus ? "✓" : "截断"}
              </Label>
            </g>
          );
        })}
        <Label x={320} y={246} size={10} fill={C.subtext}>
          当前 T={temp.toFixed(2)}，Top-p={topP.toFixed(2)} → 入选候选词 {poolCount}/6 个（T 越低越尖锐确定，T 越高越发散随机）
        </Label>
      </svg>

      <div className="cv-controls">
        <div className="cv-slider-row">
          <SliderControl
            label="温度 Temperature (T)"
            value={temp}
            min={0.2}
            max={2.0}
            step={0.05}
            displayValue={temp.toFixed(2)}
            onChange={setTemp}
          />
          <SliderControl
            label="核采样阈值 Top-p"
            value={topP}
            min={0.45}
            max={0.99}
            step={0.01}
            displayValue={topP.toFixed(2)}
            onChange={setTopP}
          />
        </div>
      </div>
    </>
  );
}

/* 3. 信息论交叉熵 -ln(p) 惊讶度惩罚 */
export function CrossEntropyVisual() {
  const [p, setP] = useState(0.72);
  const loss = -Math.log(p);

  const x0 = 64;
  const y0 = 204;
  const w = 290;
  const h = 148;
  const maxLoss = 4.0;
  const curvePts = [];
  for (let i = 0; i <= 50; i += 1) {
    const px = 0.02 + (i / 50) * 0.98;
    const lx = Math.min(maxLoss, -Math.log(px));
    const sx = x0 + px * w;
    const sy = y0 - (lx / maxLoss) * h;
    curvePts.push(`${i === 0 ? "M" : "L"}${sx.toFixed(1)},${sy.toFixed(1)}`);
  }

  const curX = x0 + p * w;
  const curY = y0 - (Math.min(maxLoss, loss) / maxLoss) * h;
  const qOther = (1 - p) / 2;

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="交叉熵 -ln(p) 损失曲线">
        <Label x={320} y={24} size={11} fill={C.dim}>
          交叉熵惊讶度惩罚 L = -ln(p)：越自信地猜错（p → 0），损失指数飙升！
        </Label>

        {/* Left: -ln(p) curve */}
        <line x1={x0} y1={y0} x2={x0 + w + 10} y2={y0} stroke={C.line} />
        <line x1={x0} y1={y0 - h - 10} x2={x0} y2={y0} stroke={C.line} />
        <path d={curvePts.join(" ")} fill="none" stroke={C.cyan} strokeWidth={2.4} />
        <line x1={curX} y1={y0} x2={curX} y2={curY} stroke={C.amber} strokeDasharray="3 3" />
        <line x1={x0} y1={curY} x2={curX} y2={curY} stroke={C.amber} strokeDasharray="3 3" />
        <circle cx={curX} cy={curY} r={6} fill={loss > 1.5 ? C.rose : C.green} stroke="#fff" strokeWidth={1.5} />
        <Label x={x0 + w} y={y0 + 18} size={9.5} fill={C.dim} anchor="end">
          真值预测概率 p → 1.0
        </Label>
        <Label x={x0 - 8} y={y0 - h} size={9.5} fill={C.dim} anchor="end">
          Loss
        </Label>
        <Label x={curX} y={Math.max(54, curY - 12)} size={10.5} fill={loss > 1.5 ? C.rose : C.green} mono>
          L = {loss.toFixed(2)}
        </Label>

        {/* Right: P vs Q distribution comparison */}
        <rect x={392} y={54} width={212} height={154} rx={12} fill={C.panelDark} stroke={C.line} />
        <Label x={498} y={76} size={10.5} fill={C.text} weight={650}>
          真实 P=[1,0,0] vs 预测 Q
        </Label>
        {[
          { name: "真类 (猫)", val: p, target: 1, color: p < 0.3 ? C.rose : C.green },
          { name: "干扰项 A", val: qOther, target: 0, color: C.blue },
          { name: "干扰项 B", val: qOther, target: 0, color: C.violet },
        ].map((item, idx) => {
          const y = 104 + idx * 34;
          return (
            <g key={item.name}>
              <Label x={406} y={y + 4} size={9.5} fill={C.subtext} anchor="start">
                {item.name}
              </Label>
              <rect x={464} y={y - 5} width={96} height={10} rx={5} fill="#1e293b" />
              <rect x={464} y={y - 5} width={Math.max(2, item.val * 96)} height={10} rx={5} fill={item.color} />
              <Label x={594} y={y + 4} size={9.5} fill={item.color} anchor="end" mono>
                {(item.val * 100).toFixed(0)}%
              </Label>
            </g>
          );
        })}
        <Label x={320} y={236} size={10} fill={loss > 1.5 ? C.rose : C.subtext}>
          {loss > 1.5
            ? `重罚警报：p=${p.toFixed(2)} 时梯度骤增，倒逼模型大幅修正参数`
            : `H(P, Q) = H(P) + D_KL(P || Q) · 当前信息代价 ${loss.toFixed(2)} nats`}
        </Label>
      </svg>

      <div className="cv-controls">
        <SliderControl
          label="模型给真类分配的预测概率 p"
          value={p}
          min={0.03}
          max={0.99}
          step={0.01}
          displayValue={p.toFixed(2)}
          onChange={setP}
        />
      </div>
    </>
  );
}

/* 4. NumPy 末尾对齐广播 vs (N, 1) - (N,) 静默矩阵扩展陷阱 */
export function NumpyBroadcastVisual() {
  const [trap, setTrap] = useState(false);

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="NumPy 末尾对齐广播与静默扩展陷阱">
        <Label x={320} y={24} size={11} fill={trap ? C.rose : C.dim}>
          {trap ? "致命陷阱：(4, 1) - (4,) 右侧补齐后同时拉成 (4, 4) 交叉差值矩阵！" : "安全广播：(4, 3) + (3,) 先从末尾轴对齐，再沿第 0 轴复制 4 次"}
        </Label>

        {/* Left matrix A */}
        <Label x={112} y={56} size={10.5} fill={C.blue} mono>
          {trap ? "y_pred (4, 1)" : "X (4, 3)"}
        </Label>
        {[0, 1, 2, 3].map((r) =>
          (trap ? [0] : [0, 1, 2]).map((c) => (
            <rect
              key={`a-${r}-${c}`}
              x={(trap ? 98 : 68) + c * 28}
              y={68 + r * 28}
              width={24}
              height={24}
              rx={4}
              fill="rgba(96,165,250,0.22)"
              stroke={C.blue}
            />
          )),
        )}

        <Label x={182} y={130} size={18} fill={C.text} weight={700}>
          {trap ? "−" : "+"}
        </Label>

        {/* Middle vector B */}
        <Label x={256} y={56} size={10.5} fill={C.amber} mono>
          {trap ? "y_true (4,) -> (1, 4)" : "bias (3,) -> (1, 3)"}
        </Label>
        {(trap ? [0, 1, 2, 3] : [0, 1, 2]).map((c) => (
          <rect
            key={`b-${c}`}
            x={(trap ? 204 : 216) + c * 28}
            y={110}
            width={24}
            height={24}
            rx={4}
            fill="rgba(251,191,36,0.24)"
            stroke={C.amber}
            strokeDasharray="3 2"
          />
        ))}
        <path d="M 326 124 L 382 124" stroke={trap ? C.rose : C.green} strokeWidth={2} strokeDasharray="5 5" className="cv-flow" />

        {/* Result matrix */}
        <Label x={476} y={56} size={10.5} fill={trap ? C.rose : C.green} mono>
          {trap ? "结果 (4, 4) ❌ 全配对错算" : "结果 (4, 3) ✓ 逐样本加偏置"}
        </Label>
        {[0, 1, 2, 3].map((r) =>
          (trap ? [0, 1, 2, 3] : [0, 1, 2]).map((c) => {
            const isDiag = r === c;
            const cellColor = trap ? (isDiag ? C.green : C.rose) : C.green;
            return (
              <rect
                key={`o-${r}-${c}`}
                x={(trap ? 420 : 434) + c * 28}
                y={68 + r * 28}
                width={24}
                height={24}
                rx={4}
                fill={trap && !isDiag ? "rgba(251,113,133,0.18)" : "rgba(52,211,153,0.22)"}
                stroke={cellColor}
              />
            );
          }),
        )}

        <Label x={320} y={214} size={10} fill={C.subtext}>
          {trap
            ? "工程铁律：训练求损失前必须 assert y_pred.shape == y_true.shape，统一 keepdim=True / squeeze"
            : "右侧维度相同（3 == 3）或其中一方为 1，方可通过 strides=0 零内存复制广播"}
        </Label>
      </svg>

      <div className="cv-controls">
        <StepTabs
          value={trap ? "trap" : "safe"}
          onChange={(v) => setTrap(v === "trap")}
          items={[
            { id: "safe", label: "正常广播 (4, 3) + (3,)" },
            { id: "trap", label: "静默灾难 (4, 1) - (4,)" },
          ]}
        />
      </div>
    </>
  );
}

/* 5. 狭长峡谷梯度下降 vs Momentum 动量加速 */
export function GradientValleyVisual() {
  const [lrMode, setLrMode] = useState("good"); // "small" | "good" | "large"

  const sgdPaths = {
    small: "M 92 78 L 122 162 L 154 108 L 188 148 L 222 122 L 260 136 L 296 130",
    good: "M 92 78 L 138 182 L 194 86 L 254 166 L 316 102 L 382 146 L 446 118 L 496 132",
    large: "M 92 78 L 146 210 L 210 52 L 274 214 L 336 58 L 398 206 L 454 68",
  };

  const momPaths = {
    small: "M 92 78 Q 190 132 340 132",
    good: "M 92 78 C 148 148 240 132 496 132",
    large: "M 92 78 C 168 176 260 100 468 134",
  };

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="病态条件数峡谷中的 SGD 锯齿与 Momentum 加速">
        <Label x={320} y={24} size={11} fill={C.dim}>
          未经标准化时等高线呈狭长峡谷：红线原生 SGD 来回震荡，青线 Momentum 指数平均抵消垂直震荡直奔谷底
        </Label>

        {/* Elliptical contours centered at (496, 132) */}
        {[1, 0.72, 0.45, 0.22].map((s, idx) => (
          <ellipse
            key={idx}
            cx={496}
            cy={132}
            rx={220 * s}
            ry={62 * s}
            fill="none"
            stroke={C.line}
            strokeDasharray={idx === 0 ? "none" : "4 4"}
          />
        ))}
        <circle cx={496} cy={132} r={6} fill={C.green} />
        <Label x={516} y={136} size={10} fill={C.green} anchor="start">
          极小值 w*
        </Label>

        <path d={sgdPaths[lrMode]} fill="none" stroke={C.rose} strokeWidth={2.2} className="cv-draw" />
        <path d={momPaths[lrMode]} fill="none" stroke={C.cyan} strokeWidth={2.6} className="cv-draw" />
        <circle cx={92} cy={78} r={5} fill={C.amber} />
        <Label x={84} y={64} size={9.5} fill={C.amber}>
          起点 w₀
        </Label>

        <Label x={196} y={222} size={10} fill={C.rose}>
          ── 原生 SGD（垂直坡度陡导致剧烈锯齿）
        </Label>
        <Label x={460} y={222} size={10} fill={C.cyan}>
          ── Momentum（水平推力累计加速）
        </Label>
      </svg>

      <div className="cv-controls">
        <StepTabs
          value={lrMode}
          onChange={setLrMode}
          items={[
            { id: "small", label: "学习率过小 · 半路停滞" },
            { id: "good", label: "适中 · 动量平滑直达" },
            { id: "large", label: "学习率过大 · 峡谷发散震荡" },
          ]}
        />
      </div>
    </>
  );
}

/* 6. Sigmoid 概率与贝叶斯最优代价阈值 τ* = C_FP / (C_FP + C_FN) */
export function SigmoidCostVisual() {
  const [cFp, setCFp] = useState(50);
  const [cFn, setCFn] = useState(950);

  const tau = cFp / (cFp + cFn);
  const x0 = 64;
  const y0 = 198;
  const w = 310;
  const h = 136;

  const sigPts = [];
  for (let i = 0; i <= 60; i += 1) {
    const z = -6 + (i / 60) * 12;
    const p = 1 / (1 + Math.exp(-z));
    const sx = x0 + (i / 60) * w;
    const sy = y0 - p * h;
    sigPts.push(`${i === 0 ? "M" : "L"}${sx.toFixed(1)},${sy.toFixed(1)}`);
  }

  const tauY = y0 - tau * h;
  const naiveY = y0 - 0.5 * h;
  const zTau = Math.log(tau / (1 - tau));
  const tauX = x0 + ((Math.max(-6, Math.min(6, zTau)) + 6) / 12) * w;

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="Sigmoid 概率与贝叶斯最优决策阈值">
        <Label x={320} y={24} size={11} fill={C.dim}>
          概率校准输出后按业务损益定阈值：τ* = C_FP / (C_FP + C_FN)
        </Label>

        <line x1={x0} y1={y0} x2={x0 + w + 12} y2={y0} stroke={C.line} />
        <line x1={x0} y1={y0 - h - 10} x2={x0} y2={y0} stroke={C.line} />
        <path d={sigPts.join(" ")} fill="none" stroke={C.blue} strokeWidth={2.5} />

        {/* Naive 0.50 dashed */}
        <line x1={x0} y1={naiveY} x2={x0 + w} y2={naiveY} stroke={C.dim} strokeDasharray="4 4" />
        <Label x={x0 + w + 6} y={naiveY + 3} size={9} fill={C.dim} anchor="start">
          默认 0.50
        </Label>

        {/* Bayes optimal threshold */}
        <line x1={x0} y1={tauY} x2={x0 + w} y2={tauY} stroke={C.amber} strokeWidth={1.8} />
        <line x1={tauX} y1={tauY} x2={tauX} y2={y0} stroke={C.amber} strokeDasharray="3 3" />
        <circle cx={tauX} cy={tauY} r={5.5} fill={C.amber} />
        <Label x={x0 + 8} y={Math.max(66, tauY - 6)} size={10} fill={C.amber} anchor="start" mono>
          最优 τ* = {tau.toFixed(3)}
        </Label>

        {/* Cost breakdown card */}
        <rect x={412} y={56} width={196} height={150} rx={12} fill={C.panelDark} stroke={C.line} />
        <Label x={510} y={80} size={11} fill={C.text} weight={650}>
          损益矩阵与决策边界
        </Label>
        <Label x={510} y={108} size={10.5} fill={C.cyan} mono>
          C_FP = ¥{cFp}（误拦）
        </Label>
        <Label x={510} y={130} size={10.5} fill={C.rose} mono>
          C_FN = ¥{cFn}（漏放）
        </Label>
        <Label x={510} y={160} size={12} fill={C.amber} weight={700} mono>
          τ* = {(tau * 100).toFixed(1)}%
        </Label>
        <Label x={510} y={186} size={9.5} fill={C.subtext}>
          当预测 p ≥ {(tau * 100).toFixed(1)}% 即拦截
        </Label>

        <Label x={320} y={236} size={10} fill={C.dim}>
          只有当模型输出概率 p 经过严格校准，贝叶斯阈值公式才能算出最低总成本
        </Label>
      </svg>

      <div className="cv-controls">
        <div className="cv-slider-row">
          <SliderControl
            label="误报成本 C_FP (元)"
            value={cFp}
            min={10}
            max={250}
            step={10}
            displayValue={`¥${cFp}`}
            onChange={setCFp}
          />
          <SliderControl
            label="漏报赔偿 C_FN (元)"
            value={cFn}
            min={50}
            max={1200}
            step={25}
            displayValue={`¥${cFn}`}
            onChange={setCFn}
          />
        </div>
      </div>
    </>
  );
}

/* 7. L1 菱形稀疏角点 vs L2 正圆平滑相切 */
export function L1L2GeometryVisual() {
  const [normType, setNormType] = useState("l1");
  const [radius, setRadius] = useState(52);

  const cx = 196;
  const cy = 148;
  const optX = 286;
  const optY = 82;

  // Tangent point on L1 hits axis corner (cx, cy - radius) = (196, 148 - radius)
  // Tangent point on L2 lands in first quadrant
  const tx = normType === "l1" ? cx : cx + radius * 0.62;
  const ty = normType === "l1" ? cy - radius : cy - radius * 0.78;
  const dOpt = Math.hypot(optX - tx, optY - ty);

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="L1 Lasso 菱形稀疏性 vs L2 Ridge 正圆等值线几何">
        <Label x={320} y={24} size={11} fill={C.dim}>
          正则化约束几何：为什么 L1 菱形更容易在坐标轴尖点产生 w₁ = 0 稀疏解？
        </Label>

        {/* Axes */}
        <line x1={72} y1={cy} x2={342} y2={cy} stroke={C.line} strokeWidth={1.3} />
        <line x1={cx} y1={42} x2={cx} y2={228} stroke={C.line} strokeWidth={1.3} />
        <Label x={346} y={cy + 4} size={10} fill={C.dim} anchor="start" mono>
          w₁
        </Label>
        <Label x={cx + 6} y={48} size={10} fill={C.dim} anchor="start" mono>
          w₂
        </Label>

        {/* Constraint ball */}
        {normType === "l1" ? (
          <polygon
            points={`${cx},${cy - radius} ${cx + radius},${cy} ${cx},${cy + radius} ${cx - radius},${cy}`}
            fill="rgba(34,211,238,0.14)"
            stroke={C.cyan}
            strokeWidth={2}
          />
        ) : (
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="rgba(167,139,250,0.14)"
            stroke={C.violet}
            strokeWidth={2}
          />
        )}

        {/* Loss ellipses centered at OLS optimum */}
        {[0.55, 0.78, 1.0].map((k, idx) => (
          <ellipse
            key={idx}
            cx={optX}
            cy={optY}
            rx={dOpt * 1.12 * k}
            ry={dOpt * 0.85 * k}
            transform={`rotate(-18 ${optX} ${optY})`}
            fill="none"
            stroke={C.amber}
            strokeWidth={idx === 2 ? 1.8 : 1.1}
            strokeDasharray={idx === 2 ? "none" : "4 4"}
          />
        ))}
        <circle cx={optX} cy={optY} r={4.5} fill={C.amber} />
        <Label x={optX + 10} y={optY - 6} size={9.5} fill={C.amber} anchor="start">
          无约束最优 w_OLS
        </Label>

        {/* Tangent intersection point */}
        <circle cx={tx} cy={ty} r={6} fill={normType === "l1" ? C.green : C.violet} stroke="#fff" strokeWidth={1.5} />

        {/* Explanation card */}
        <rect x={378} y={58} width={228} height={150} rx={12} fill={C.panelDark} stroke={C.line} />
        <Label x={492} y={84} size={11.5} fill={C.text} weight={650}>
          {normType === "l1" ? "L1 正则 · Lasso 菱形尖点" : "L2 正则 · Ridge 正圆平滑"}
        </Label>
        <Label x={492} y={110} size={10.5} fill={normType === "l1" ? C.green : C.violet} mono>
          {normType === "l1" ? `相切点 w₁ = 0.00（精确置零！）` : `相切点 w₁ = ${(radius * 0.012).toFixed(2)}（整体缩小）`}
        </Label>
        <Label x={492} y={132} size={10.5} fill={C.subtext} mono>
          {`w₂ = ${(radius * 0.018).toFixed(2)}`}
        </Label>
        <Label x={492} y={166} size={9.5} fill={C.dim}>
          {normType === "l1" ? "适合高维稀疏特征自动筛选" : "共线性稳健、解析求导连续光滑"}
        </Label>
      </svg>

      <div className="cv-controls">
        <StepTabs
          value={normType}
          onChange={setNormType}
          items={[
            { id: "l1", label: "L1 菱形（诱导稀疏 w₁=0）" },
            { id: "l2", label: "L2 正圆（平滑收缩权重）" },
          ]}
        />
        <SliderControl
          label="正则化预算半径 (1/λ 越大惩罚越松)"
          value={radius}
          min={28}
          max={74}
          step={2}
          displayValue={`${radius}px`}
          onChange={setRadius}
        />
      </div>
    </>
  );
}

/* 8. 极度不平衡 0.5% 正样本下 ROC-AUC 虚高 vs PR-AUC 真相 */
export function PrRocImbalanceVisual() {
  const [thr, setThr] = useState(0.5);
  // 50 positives, 9950 negatives
  const tp = Math.max(4, Math.round(50 * Math.pow(1 - thr, 0.45)));
  const fp = Math.max(2, Math.round(9950 * Math.pow(1 - thr, 3.2) * 0.16));
  const recall = tp / 50;
  const precision = tp / (tp + fp);
  const fpr = fp / 9950;

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="极度不平衡数据下 ROC 曲线与 PR 曲线对比">
        <Label x={320} y={24} size={11} fill={C.dim}>
          正样本仅占 0.5%（50 正 vs 9,950 负）：ROC-AUC=0.98 看似完美，PR 曲线却揭露大量误报！
        </Label>

        {/* Left: ROC curve */}
        <rect x={48} y={48} width={236} height={154} rx={10} fill={C.panelDark} stroke={C.line} />
        <Label x={166} y={68} size={10.5} fill={C.cyan} weight={650}>
          ROC 曲线（被 9950 负例稀释假象）
        </Label>
        <line x1={74} y1={182} x2={264} y2={182} stroke={C.line} />
        <line x1={74} y1={84} x2={74} y2={182} stroke={C.line} />
        <path d="M 74 182 Q 78 90 264 84" fill="none" stroke={C.cyan} strokeWidth={2.4} />
        <circle
          cx={74 + Math.min(186, fpr * 900)}
          cy={182 - recall * 94}
          r={5.5}
          fill={C.amber}
          stroke="#fff"
          strokeWidth={1.3}
        />
        <Label x={170} y={196} size={9} fill={C.dim}>
          FPR = {(fpr * 100).toFixed(2)}% （分母 9950 极大）
        </Label>

        {/* Right: PR curve */}
        <rect x={356} y={48} width={236} height={154} rx={10} fill={C.panelDark} stroke={C.line} />
        <Label x={474} y={68} size={10.5} fill={C.rose} weight={650}>
          PR 曲线（真实 Precision = TP / (TP+FP)）
        </Label>
        <line x1={382} y1={182} x2={572} y2={182} stroke={C.line} />
        <line x1={382} y1={84} x2={382} y2={182} stroke={C.line} />
        <path d="M 382 94 Q 445 104 495 142 T 572 178" fill="none" stroke={C.rose} strokeWidth={2.4} />
        <circle
          cx={382 + recall * 186}
          cy={182 - precision * 94}
          r={5.5}
          fill={C.amber}
          stroke="#fff"
          strokeWidth={1.3}
        />
        <Label x={478} y={196} size={9} fill={C.dim}>
          Recall = {(recall * 100).toFixed(0)}%
        </Label>

        <Label x={320} y={232} size={10.5} fill={precision < 0.3 ? C.rose : C.green} mono>
          {`当前阈值 ${thr.toFixed(2)} -> TP=${tp}/50 · 误报 FP=${fp} · Recall=${(recall * 100).toFixed(0)}% · Precision=${(precision * 100).toFixed(1)}%`}
        </Label>
      </svg>

      <div className="cv-controls">
        <SliderControl
          label="移动分类判定阈值"
          value={thr}
          min={0.15}
          max={0.92}
          step={0.02}
          displayValue={thr.toFixed(2)}
          onChange={setThr}
        />
      </div>
    </>
  );
}

/* 9. GBDT 梯度提升逐轮残差逼近 */
export function GbdtResidualVisual() {
  const [stage, setStage] = useState(2);

  const points = [
    { x: 96, y: 162 },
    { x: 158, y: 146 },
    { x: 222, y: 102 },
    { x: 286, y: 84 },
    { x: 350, y: 112 },
    { x: 414, y: 74 },
    { x: 478, y: 66 },
    { x: 542, y: 90 },
  ];

  // Predicted y per stage: baseline constant -> piecewise step boosting closer each round
  const predsByStage = [
    [104, 104, 104, 104, 104, 104, 104, 104],
    [136, 136, 94, 94, 94, 80, 80, 80],
    [154, 144, 100, 88, 106, 76, 70, 86],
    [161, 146, 102, 85, 111, 74, 67, 89],
  ];
  const preds = predsByStage[stage];
  const rmse = Math.sqrt(
    points.reduce((acc, pt, i) => acc + (pt.y - preds[i]) ** 2, 0) / points.length,
  );

  // Build step path for piecewise tree ensemble
  const stepPath = points
    .map((pt, i) => {
      const left = pt.x - 32;
      const right = pt.x + 32;
      return `${i === 0 ? `M ${left} ${preds[i]}` : `L ${left} ${preds[i]}`} L ${right} ${preds[i]}`;
    })
    .join(" ");

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="GBDT 逐棵树拟合残差演进">
        <Label x={320} y={24} size={11} fill={C.dim}>
          GBDT 在函数空间梯度下降：每棵新决策树专门拟合前序集成留下的残差 (y − F_m)
        </Label>
        <line x1={54} y1={196} x2={586} y2={196} stroke={C.line} />
        <line x1={54} y1={46} x2={54} y2={196} stroke={C.line} />

        {/* Residual stems */}
        {points.map((pt, i) => (
          <g key={pt.x}>
            <line x1={pt.x} y1={pt.y} x2={pt.x} y2={preds[i]} stroke={C.rose} strokeWidth={1.8} strokeDasharray="3 2" />
            <circle cx={pt.x} cy={pt.y} r={5} fill={C.blue} />
          </g>
        ))}

        {/* Piecewise boosting curve */}
        <path d={stepPath} fill="none" stroke={C.green} strokeWidth={2.6} />

        <Label x={320} y={224} size={10.5} fill={C.green} mono>
          {`当前轮次 F_${stage}(x) · 红色竖线为待消减残差 · 均方根误差 RMSE = ${rmse.toFixed(1)}`}
        </Label>
      </svg>

      <div className="cv-controls">
        <StepTabs
          value={stage}
          onChange={setStage}
          items={[
            { id: 0, label: "F₀ 初始均值" },
            { id: 1, label: "+ 第 1 棵树" },
            { id: 2, label: "+ 第 2 棵树" },
            { id: 3, label: "+ 第 3 棵树 (收敛)" },
          ]}
        />
      </div>
    </>
  );
}
