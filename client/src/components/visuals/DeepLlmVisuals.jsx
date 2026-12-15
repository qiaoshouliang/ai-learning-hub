import { useState } from "react";
import { Box, C, FlowLine, Label, Pill, SliderControl, StepTabs } from "./shared.jsx";

/* 10. 残差高速公路：普通深网梯度连乘消失 vs ResNet +1 恒等通路 */
export function ResidualBackpropVisual() {
  const nodesPlain = [86, 196, 306, 416, 526];
  const gradsPlain = ["0.06", "0.12", "0.25", "0.50", "1.00"];

  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="普通深层网络梯度消失与 ResNet 残差恒等高速公路对比">
      <Label x={320} y={22} size={11} fill={C.dim}>
        反向传播梯度对比：连乘衰减 vs y = x + F(x) 的「+1 恒等高速路」
      </Label>

      {/* Top track: plain chain attenuation */}
      <Label x={46} y={56} size={10} fill={C.rose} anchor="start" weight={650}>
        普通 8 层串行：∂L/∂x ∝ ∏ Wᵢ（连乘衰减趋近 0）
      </Label>
      {nodesPlain.map((x, idx) => (
        <g key={`plain-${x}`}>
          <rect
            x={x}
            y={68}
            width={68}
            height={36}
            rx={8}
            fill={C.panelDark}
            stroke={C.rose}
            strokeOpacity={0.25 + idx * 0.18}
          />
          <Label x={x + 34} y={90} size={10} fill={idx === 0 ? C.dim : C.text} mono>
            ∇≈{gradsPlain[idx]}
          </Label>
          {idx > 0 ? (
            <line
              x1={x - 2}
              y1={86}
              x2={nodesPlain[idx - 1] + 70}
              y2={86}
              stroke={C.rose}
              strokeWidth={1 + idx * 0.45}
              strokeOpacity={0.25 + idx * 0.16}
              strokeDasharray="4 4"
            />
          ) : null}
        </g>
      ))}

      {/* Bottom track: ResNet skip highway */}
      <Label x={46} y={142} size={10} fill={C.green} anchor="start" weight={650}>
        ResNet 残差块：梯度沿捷径无损直达浅层（1 + ∂F/∂x）
      </Label>
      <path d="M 560 156 L 116 156" fill="none" stroke={C.green} strokeWidth={3} strokeDasharray="6 5" className="cv-flow" />
      <Pill x={338} y={156} w={164} text="恒等捷径 ∂x/∂x = 1.00 无损回传" color={C.green} />

      {nodesPlain.map((x, idx) => (
        <g key={`res-${x}`}>
          <rect x={x} y={180} width={68} height={36} rx={8} fill={C.panel} stroke={C.cyan} />
          <Label x={x + 34} y={202} size={10} fill={C.cyan} mono>
            F_{idx + 1}(x)
          </Label>
          <line x1={x + 34} y1={180} x2={x + 34} y2={158} stroke={C.green} strokeWidth={1.2} />
        </g>
      ))}

      <Label x={320} y={244} size={10} fill={C.dim}>
        哪怕 F(x) 分支梯度接近 0，主干「+1」仍保住底层特征更新能力，百层大模型不再梯度消失
      </Label>
    </svg>
  );
}

/* 11. BF16 vs FP16 动态范围与梯度累积 */
export function AmpAccumVisual() {
  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="BF16 混合精度指数位与梯度累积示意图">
      <Label x={320} y={22} size={11} fill={C.dim}>
        混合精度位宽对比 + 小显存梯度累积 Equivalent Batch
      </Label>

      {/* FP16 vs BF16 bit bars */}
      <rect x={44} y={42} width={552} height={84} rx={12} fill={C.panelDark} stroke={C.line} />
      <Label x={108} y={68} size={11} fill={C.rose} anchor="end" weight={650} mono>
        FP16
      </Label>
      <rect x={118} y={56} width={22} height={18} rx={3} fill={C.dim} />
      <Label x={129} y={69} size={9} fill="#fff">
        1
      </Label>
      <rect x={144} y={56} width={104} height={18} rx={3} fill={C.rose} opacity={0.85} />
      <Label x={196} y={69} size={9.5} fill="#fff" weight={600}>
        5 位指数 (易上溢 65504)
      </Label>
      <rect x={252} y={56} width={170} height={18} rx={3} fill={C.blue} opacity={0.75} />
      <Label x={337} y={69} size={9.5} fill="#fff">
        10 位尾数 · 需 Loss Scaler
      </Label>

      <Label x={108} y={106} size={11} fill={C.green} anchor="end" weight={650} mono>
        BF16
      </Label>
      <rect x={118} y={94} width={22} height={18} rx={3} fill={C.dim} />
      <Label x={129} y={107} size={9} fill="#fff">
        1
      </Label>
      <rect x={144} y={94} width={174} height={18} rx={3} fill={C.green} opacity={0.85} />
      <Label x={231} y={107} size={9.5} fill="#042f2e" weight={700}>
        8 位指数 (同 FP32 范围 ±3.4e38!)
      </Label>
      <rect x={322} y={94} width={100} height={18} rx={3} fill={C.blue} opacity={0.75} />
      <Label x={372} y={107} size={9.5} fill="#fff">
        7 位尾数 · 免缩放
      </Label>
      <Label x={508} y={88} size={10} fill={C.amber}>
        主权重仍存 FP32
      </Label>

      {/* Bottom: Gradient accumulation 4 micro-batches */}
      <Label x={320} y={150} size={10.5} fill={C.text} weight={650}>
        4 步微批次（micro_batch=8）累积 ∇Loss/4 → 等效 Batch=32 一次更新权重
      </Label>
      {[0, 1, 2, 3].map((step) => {
        const x = 48 + step * 110;
        return (
          <g key={step}>
            <Box x={x} y={164} w={86} h={42} label={`Step ${step + 1}`} sub="backward()" color={C.cyan} />
            <FlowLine d={`M ${x + 88} 185 L ${x + 108} 185`} color={C.cyan} delay={step * 0.2} />
          </g>
        );
      })}
      <Box x={492} y={160} w={106} h={50} label="step() 更新" sub="clip_grad + clear" color={C.amber} />
      <Label x={320} y={240} size={9.5} fill={C.dim}>
        切勿忘记 loss / accum_steps；梯度裁剪必须在 scaler.unscale_() 之后、step() 之前执行
      </Label>
    </svg>
  );
}

/* 12. 深度可分离卷积 vs RNN 序列墙 vs Attention O(1) 全局路径 */
export function DepthwiseConvVisual() {
  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="深度可分离卷积降参原理与 Attention 全局 O(1) 路径对比">
      <Label x={320} y={22} size={11} fill={C.dim}>
        空间高效卷积拆解（上）与长程序列信息直连（下）
      </Label>

      {/* Top: Standard Conv vs Depthwise Separable */}
      <rect x={38} y={38} width={262} height={92} rx={10} fill={C.panelDark} stroke={C.rose} />
      <Label x={169} y={58} size={10.5} fill={C.rose} weight={650}>
        标准 3×3 卷积：空间+通道混合一锅炖
      </Label>
      <Label x={169} y={82} size={10} fill={C.text} mono>
        参数量 = 3×3 × C_in × C_out
      </Label>
      <Label x={169} y={108} size={11} fill={C.amber} weight={700} mono>
        例 128→256：294,912 参数
      </Label>

      <rect x={340} y={38} width={262} height={92} rx={10} fill={C.panelDark} stroke={C.green} />
      <Label x={471} y={58} size={10.5} fill={C.green} weight={650}>
        深度可分离卷积：空间滤波 + 1×1 通道融合
      </Label>
      <Label x={471} y={82} size={10} fill={C.text} mono>
        3×3×C_in + 1×1×C_in×C_out
      </Label>
      <Label x={471} y={108} size={11} fill={C.green} weight={700} mono>
        仅 33,920 参数（压降至 11.5%！）
      </Label>

      {/* Bottom: RNN O(T) vs Attention O(1) */}
      <rect x={38} y={146} width={262} height={90} rx={10} fill={C.panelDark} stroke={C.line} />
      <Label x={169} y={166} size={10.5} fill={C.amber} weight={650}>
        RNN：串行接力路径 O(T) 难并行
      </Label>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <circle cx={78 + i * 58} cy={198} r={12} fill={C.panel} stroke={C.amber} />
          <Label x={78 + i * 58} y={202} size={9.5} mono>
            h{i + 1}
          </Label>
          {i < 3 ? <FlowLine d={`M ${92 + i * 58} 198 L ${122 + i * 58} 198`} color={C.amber} /> : null}
        </g>
      ))}

      <rect x={340} y={146} width={262} height={90} rx={10} fill={C.panelDark} stroke={C.cyan} />
      <Label x={471} y={166} size={10.5} fill={C.cyan} weight={650}>
        Self-Attention：任意两词直连 O(1)
      </Label>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <circle cx={380 + i * 58} cy={208} r={11} fill={C.panel} stroke={C.cyan} />
          <Label x={380 + i * 58} y={212} size={9.5} mono>
            t{i + 1}
          </Label>
        </g>
      ))}
      <path d="M 380 197 Q 467 166 554 197" fill="none" stroke={C.cyan} strokeWidth={2.2} className="cv-flow" />
      <path d="M 380 197 Q 438 176 496 197" fill="none" stroke={C.violet} strokeWidth={1.6} />

      <Label x={320} y={252} size={9.5} fill={C.dim}>
        端侧图像选轻量化卷积/混合骨干；长距离语义理解与并行预训练归属 Transformer 注意力
      </Label>
    </svg>
  );
}

/* 13. Transformer 因果掩码下三角 (-inf) 与 √d_k 方差缩放交互 */
export function QkvCausalVisual() {
  const [scaled, setScaled] = useState(true);
  const [selectedRow, setSelectedRow] = useState(3);
  const tokens = ["The", "cat", "slept", "early", "."];

  // Raw scores for causal rows; unscaled * 8 pushes Softmax to one-hot collapse
  const baseScores = [0.4, 1.2, 0.7, 1.9, 0.3];
  const rowScores = tokens.slice(0, selectedRow + 1).map((_, j) => baseScores[j] * (scaled ? 1 : 9));
  const maxS = Math.max(...rowScores);
  const exps = rowScores.map((s) => Math.exp(s - maxS));
  const sumExp = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map((e) => e / sumExp);

  return (
    <>
      <svg viewBox="0 0 640 264" role="img" aria-label="因果注意力下三角掩码与除以 √d_k 方差缩放效果">
        <Label x={320} y={22} size={11} fill={C.dim}>
          点击矩阵行选择当前 Query Token：未来位置在 Softmax 前填 −∞ → 概率严格为 0.00
        </Label>

        {/* Left: 5x5 Causal Mask Matrix */}
        <Label x={164} y={48} size={10.5} fill={C.cyan} weight={650}>
          下三角因果注意力矩阵（T×T）
        </Label>
        {tokens.map((t, j) => (
          <Label key={`col-${t}`} x={94 + j * 38} y={68} size={9.5} fill={C.dim} mono>
            {t}
          </Label>
        ))}
        {tokens.map((rowTok, i) => {
          const isActiveRow = i === selectedRow;
          return (
            <g key={`row-${rowTok}`} style={{ cursor: "pointer" }} onClick={() => setSelectedRow(i)}>
              <Label
                x={66}
                y={96 + i * 30}
                size={9.5}
                fill={isActiveRow ? C.amber : C.subtext}
                anchor="end"
                weight={isActiveRow ? 700 : 500}
                mono
              >
                {rowTok}
              </Label>
              {tokens.map((_, j) => {
                const masked = j > i;
                return (
                  <g key={`cell-${i}-${j}`}>
                    <rect
                      x={76 + j * 38}
                      y={78 + i * 30}
                      width={34}
                      height={24}
                      rx={4}
                      fill={
                        masked
                          ? "rgba(251,113,133,0.12)"
                          : isActiveRow
                            ? "rgba(34,211,238,0.28)"
                            : "rgba(52,211,153,0.16)"
                      }
                      stroke={isActiveRow && !masked ? C.cyan : masked ? "rgba(251,113,133,0.35)" : C.line}
                    />
                    <Label
                      x={93 + j * 38}
                      y={94 + i * 30}
                      size={8.5}
                      fill={masked ? C.rose : C.text}
                      mono
                    >
                      {masked ? "-∞" : isActiveRow ? (probs[j] ?? 0).toFixed(2) : "✓"}
                    </Label>
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* Right: Softmax distribution bar for selected row */}
        <rect x={306} y={54} width={296} height={174} rx={12} fill={C.panelDark} stroke={scaled ? C.green : C.rose} />
        <Label x={454} y={76} size={10.5} fill={scaled ? C.green : C.rose} weight={650}>
          {scaled
            ? `已除以 √d_k（方差归一，健康多词聚焦）`
            : `未除 √d_k（点积方差=d_k → Softmax 坍缩！）`}
        </Label>
        <Label x={454} y={96} size={9.5} fill={C.dim}>
          当前 Query = "{tokens[selectedRow]}" 对前文 Attention 权重
        </Label>
        {tokens.map((t, j) => {
          const masked = j > selectedRow;
          const p = masked ? 0 : probs[j];
          const y = 118 + j * 21;
          return (
            <g key={`bar-${t}`}>
              <Label x={352} y={y + 3} size={9.5} fill={masked ? C.dim : C.text} anchor="end" mono>
                {t}
              </Label>
              <rect x={362} y={y - 6} width={160} height={11} rx={5} fill="#1e293b" />
              {!masked ? (
                <rect
                  x={362}
                  y={y - 6}
                  width={Math.max(2, p * 160)}
                  height={11}
                  rx={5}
                  fill={scaled ? C.cyan : C.rose}
                />
              ) : null}
              <Label x={532} y={y + 3} size={9} fill={masked ? C.rose : C.subtext} anchor="start" mono>
                {masked ? "未来屏蔽 0.00" : `${(p * 100).toFixed(1)}%`}
              </Label>
            </g>
          );
        })}

        <Label x={320} y={248} size={9.5} fill={C.dim}>
          {scaled
            ? "点积除以 √d_k 把方差拉回 1，避免梯度 p(1−p)→0 锁死"
            : "最大打分独吞 99.9% 概率，其余 Token 梯度全部归零无法学习！"}
        </Label>
      </svg>

      <div className="cv-controls">
        <StepTabs
          value={scaled ? "scaled" : "unscaled"}
          onChange={(v) => setScaled(v === "scaled")}
          items={[
            { id: "scaled", label: "正常：QKᵀ / √d_k 缩放" },
            { id: "unscaled", label: "故障：不除 √d_k（Softmax 梯度锁死）" },
          ]}
        />
      </div>
    </>
  );
}

/* 14. LoRA 低秩旁路微调 W + (α/r)BA */
export function LoraDpoVisual() {
  const ranks = [4, 8, 16, 64];
  const [rank, setRank] = useState(16);
  const dModel = 4096;
  const baseParams = dModel * dModel; // 16,777,216 per Linear
  const loraParams = 2 * dModel * rank;
  const ratio = ((loraParams / baseParams) * 100).toFixed(2);

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="LoRA 低秩适配器冻结主权重 W + B*A">
        <Label x={320} y={22} size={11} fill={C.dim}>
          LoRA 微调原理：主干权重 W（雪花冻结）+ 低秩分解旁路 B·A（火焰训练），上线零延迟合并
        </Label>

        <Box x={44} y={96} w={76} h={48} label="输入 x" sub="d=4096" color={C.cyan} />
        <FlowLine d="M 120 120 L 208 120" color={C.blue} />
        <path d="M 152 120 C 180 120 180 182 222 182" fill="none" stroke={C.amber} strokeWidth={1.8} strokeDasharray="4 4" className="cv-flow" />

        {/* Left branch: Frozen base W */}
        <Box x={212} y={54} w={184} h={84} label="预训练权重 W₀ (4096×4096)" sub="❄️ 冻结不算梯度 · 16.78M 参数" color={C.blue} />

        {/* Right branch: LoRA A -> B */}
        <rect x={224} y={156} width={78} height={46} rx={9} fill={C.panel} stroke={C.amber} strokeWidth={1.6} />
        <Label x={263} y={176} size={11} fill={C.amber} weight={650}>
          A (4096×{rank})
        </Label>
        <Label x={263} y={193} size={8.5} fill={C.dim}>
          高斯初始化
        </Label>
        <FlowLine d="M 304 179 L 328 179" color={C.amber} />
        <rect x={330} y={156} width={78} height={46} rx={9} fill={C.panel} stroke={C.rose} strokeWidth={1.6} />
        <Label x={369} y={176} size={11} fill={C.rose} weight={650}>
          B ({rank}×4096)
        </Label>
        <Label x={369} y={193} size={8.5} fill={C.dim}>
          全 0 初始化 (ΔW=0)
        </Label>

        <FlowLine d="M 398 96 C 430 96 436 122 464 122" color={C.blue} />
        <FlowLine d="M 410 179 C 438 179 440 126 464 126" color={C.amber} />

        <circle cx={484} cy={124} r={18} fill={C.panel} stroke={C.green} strokeWidth={1.8} />
        <Label x={484} y={129} size={16} fill={C.green} weight={700}>
          +
        </Label>

        <FlowLine d="M 504 124 L 534 124" color={C.green} />
        <Box x={536} y={96} w={74} h={56} label="输出 h" sub="可无损合并" color={C.green} />

        <Label x={320} y={232} size={10.5} fill={C.amber} mono>
          {`当前秩 r=${rank} | 可训练旁路仅 ${(loraParams / 1000).toFixed(1)}K 参数（占原层 ${ratio}%）· 推理期 W_new = W₀ + (α/r)BA`}
        </Label>
      </svg>

      <div className="cv-controls">
        <StepTabs
          value={rank}
          onChange={setRank}
          items={ranks.map((r) => ({ id: r, label: `秩 rank r = ${r}` }))}
        />
      </div>
    </>
  );
}

/* 15. 现代 LLM 三大进化：RoPE 旋转编码 / GQA-MLA 显存压缩 / Sparse MoE */
export function RopeGqaMoeVisual() {
  const [tab, setTab] = useState("rope");
  const [delta, setDelta] = useState(3);

  const degM = 20;
  const degN = degM + delta * 18;
  const radM = (degM * Math.PI) / 180;
  const radN = (degN * Math.PI) / 180;
  const rVec = 64;
  const cx = 190;
  const cy = 136;

  return (
    <>
      {tab === "rope" ? (
        <svg viewBox="0 0 640 256" role="img" aria-label="RoPE 旋转位置编码相对角度原理">
          <Label x={320} y={22} size={11} fill={C.dim}>
            RoPE 旋转位置编码：给向量乘旋转角度 mθ，点积 q_m · k_n 天然只取决于相对距离 (m − n)
          </Label>
          <circle cx={cx} cy={cy} r={rVec} fill="rgba(34,211,238,0.06)" stroke={C.line} strokeDasharray="4 4" />
          <line x1={cx - 82} y1={cy} x2={cx + 82} y2={cy} stroke={C.line} />
          <line x1={cx} y1={cy - 82} x2={cx} y2={cy + 82} stroke={C.line} />
          <line
            x1={cx}
            y1={cy}
            x2={cx + rVec * Math.cos(radM)}
            y2={cy - rVec * Math.sin(radM)}
            stroke={C.cyan}
            strokeWidth={2.6}
          />
          <Label x={cx + rVec * Math.cos(radM) + 18} y={cy - rVec * Math.sin(radM)} size={10} fill={C.cyan} mono>
            q_m
          </Label>
          <line
            x1={cx}
            y1={cy}
            x2={cx + rVec * Math.cos(radN)}
            y2={cy - rVec * Math.sin(radN)}
            stroke={C.amber}
            strokeWidth={2.6}
          />
          <Label x={cx + rVec * Math.cos(radN) - 10} y={cy - rVec * Math.sin(radN) - 10} size={10} fill={C.amber} mono>
            k_n
          </Label>

          <rect x={322} y={58} width={274} height={144} rx={12} fill={C.panelDark} stroke={C.line} />
          <Label x={459} y={84} size={11} fill={C.text} weight={650}>
            旋转矩阵正交不变性
          </Label>
          <Label x={459} y={114} size={11.5} fill={C.cyan} mono>
            夹角 Δφ = (n − m)θ = {delta * 18}°
          </Label>
          <Label x={459} y={142} size={10.5} fill={C.green} mono>
            cos(Δφ) = {Math.cos(((delta * 18) * Math.PI) / 180).toFixed(3)}
          </Label>
          <Label x={459} y={176} size={9.5} fill={C.dim}>
            哪怕整句话后移 1000 词，相对距离不变、内积分毫不差
          </Label>
        </svg>
      ) : tab === "gqa" ? (
        <svg viewBox="0 0 640 256" role="img" aria-label="MHA vs GQA vs MLA KV Cache 显存压缩对比">
          <Label x={320} y={22} size={11} fill={C.dim}>
            自回归推理 KV Cache 显存瓶颈进化：减少每个 Token 需要从 HBM 搬运的 KV 头数
          </Label>
          {[
            { x: 42, title: "MHA (传统)", kv: "8 组独立 K/V", ratio: 1.0, note: "每词 KV 100% 占用 · 显存炸裂", color: C.rose },
            { x: 238, title: "GQA (Llama3/Qwen3)", kv: "分组共享 2 组 K/V", ratio: 0.25, note: "KV 显存骤降 75% · 无损精度", color: C.cyan },
            { x: 434, title: "MLA (DeepSeek-V3)", kv: "低秩潜向量 c_KV", ratio: 0.08, note: "吸收矩阵压至 <10% 极致并发", color: C.green },
          ].map((item) => (
            <g key={item.title}>
              <rect x={item.x} y={48} width={166} height={172} rx={12} fill={C.panelDark} stroke={item.color} />
              <Label x={item.x + 83} y={72} size={11.5} fill={item.color} weight={650}>
                {item.title}
              </Label>
              <Label x={item.x + 83} y={96} size={10} fill={C.text}>
                {item.kv}
              </Label>
              <rect x={item.x + 22} y={120} width={122} height={14} rx={7} fill="#1e293b" />
              <rect x={item.x + 22} y={120} width={Math.max(10, 122 * item.ratio)} height={14} rx={7} fill={item.color} />
              <Label x={item.x + 83} y={156} size={10} fill={C.amber} mono>
                KV 占比 {(item.ratio * 100).toFixed(0)}%
              </Label>
              <Label x={item.x + 83} y={190} size={9} fill={C.dim}>
                {item.note}
              </Label>
            </g>
          ))}
        </svg>
      ) : (
        <svg viewBox="0 0 640 256" role="img" aria-label="稀疏 MoE 混合专家门控路由">
          <Label x={320} y={22} size={11} fill={C.dim}>
            Sparse MoE 混合专家：总参 671B 知识库，每个 Token 仅稀疏激活 Top-2 专家 (仅 37B 计算量)
          </Label>
          <Box x={40} y={96} w={112} h={56} label="Token 向量" sub="当前输入词" color={C.cyan} />
          <FlowLine d="M 154 124 L 204 124" color={C.cyan} />
          <Box x={206} y={92} w={106} h={64} label="Router 门控" sub="Top-2 路由得分" color={C.amber} />
          {[
            { y: 44, name: "Expert 1 (代码)", active: true },
            { y: 90, name: "Expert 2 (闲聊)", active: false },
            { y: 136, name: "Expert 3 (数学)", active: true },
            { y: 182, name: "Expert 4 (多语)", active: false },
          ].map((ex, i) => (
            <g key={ex.name}>
              <path
                d={`M 312 124 C 350 124, 350 ${ex.y + 16}, 380 ${ex.y + 16}`}
                fill="none"
                stroke={ex.active ? C.green : C.line}
                strokeWidth={ex.active ? 2.2 : 1}
                strokeDasharray={ex.active ? "none" : "4 4"}
              />
              <Box x={380} y={ex.y} w={128} h={32} label={ex.name} color={ex.active ? C.green : C.line} />
              {ex.active ? <FlowLine d={`M 510 ${ex.y + 16} C 538 ${ex.y + 16}, 538 124, 554 124`} color={C.green} delay={i * 0.2} /> : null}
            </g>
          ))}
          <Box x={556} y={98} w={54} h={52} label="加权和" color={C.violet} />
        </svg>
      )}

      <div className="cv-controls">
        <StepTabs
          value={tab}
          onChange={setTab}
          items={[
            { id: "rope", label: "RoPE 旋转编码" },
            { id: "gqa", label: "MHA → GQA → MLA" },
            { id: "moe", label: "Sparse MoE 专家路由" },
          ]}
        />
        {tab === "rope" ? (
          <SliderControl
            label="Token 相对距离 Δm = n − m"
            value={delta}
            min={1}
            max={9}
            step={1}
            displayValue={`间隔 ${delta} 词`}
            onChange={setDelta}
          />
        ) : null}
      </div>
    </>
  );
}

/* 16. 推理大模型 RLVR + GRPO 组内相对策略优化 */
export function GrpoRlvrVisual() {
  const rollouts = [
    { name: "轨迹 o₁", reward: 1.0, adv: "+1.09", ok: true },
    { name: "轨迹 o₂", reward: 0.0, adv: "-1.31", ok: false },
    { name: "轨迹 o₃", reward: 1.0, adv: "+1.09", ok: true },
    { name: "轨迹 o₄", reward: 0.2, adv: "-0.87", ok: false },
  ];
  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="RLVR 可验证奖励与 GRPO 组内归一化优势更新">
      <Label x={320} y={22} size={11} fill={C.dim}>
        GRPO (DeepSeek-R1 核心)：一题采样一组轨迹，靠确定性单测对比出「相对优势」——砍掉 Critic 省一半显存！
      </Label>
      <Box x={32} y={100} w={92} h={56} label="题目 Prompt" sub="代码 / 数学" color={C.blue} />

      {rollouts.map((r, i) => {
        const y = 44 + i * 48;
        return (
          <g key={r.name}>
            <FlowLine d={`M 126 128 C 154 128 154 ${y + 18} 182 ${y + 18}`} color={C.cyan} delay={i * 0.15} />
            <Box x={184} y={y} w={106} h={36} label={`${r.name} 推理链`} color={r.ok ? C.cyan : C.line} />
            <FlowLine d={`M 292 ${y + 18} L 330 ${y + 18}`} color={r.ok ? C.green : C.rose} delay={i * 0.15} />
            <rect x={332} y={y + 2} width={116} height={32} rx={8} fill={C.panelDark} stroke={r.ok ? C.green : C.rose} />
            <Label x={390} y={y + 22} size={10} fill={r.ok ? C.green : C.rose} mono>
              验证分 r={r.reward.toFixed(1)}
            </Label>
            <FlowLine d={`M 450 ${y + 18} L 488 ${y + 18}`} color={r.ok ? C.green : C.rose} />
            <rect x={490} y={y + 2} width={114} height={32} rx={8} fill={C.panel} stroke={r.ok ? C.green : C.amber} />
            <Label x={547} y={y + 22} size={10} fill={r.ok ? C.green : C.amber} weight={700} mono>
              优势 A={r.adv}
            </Label>
          </g>
        );
      })}

      <Label x={320} y={248} size={9.5} fill={C.dim}>
        Aᵢ = (rᵢ − mean(r)) / std(r)：比同组平均更对的轨迹被拉高概率，涌现自我检查与回溯
      </Label>
    </svg>
  );
}
