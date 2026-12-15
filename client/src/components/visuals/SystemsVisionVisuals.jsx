import { useState } from "react";
import { Box, C, FlowLine, Label, Pill, SliderControl, StepTabs } from "./shared.jsx";

/* 17. Dense 语义 + BM25 稀疏混合检索与 RRF 倒数排名融合 */
export function HybridRrfVisual() {
  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="Dense 向量与 BM25 精确关键词混合检索与 RRF 融合">
      <Label x={320} y={22} size={11} fill={C.dim}>
        双路互补：Dense 懂同义改写，BM25 锁死型号「ERR-409」→ RRF ∑ 1/(k + rank) 无标度融合
      </Label>

      <Box x={28} y={96} w={104} h={58} label="用户 Query" sub='"报错 ERR-409 处理"' color={C.amber} />
      <FlowLine d="M 134 125 C 166 125 166 74 196 74" color={C.cyan} />
      <FlowLine d="M 134 125 C 166 125 166 176 196 176" color={C.violet} delay={0.2} />

      <rect x={198} y={42} width={174} height={68} rx={10} fill={C.panelDark} stroke={C.cyan} />
      <Label x={285} y={62} size={10.5} fill={C.cyan} weight={650}>
        Dense 稠密语义通道
      </Label>
      <Label x={285} y={82} size={9.5} fill={C.text} mono>
        #1 通用排障指南 · #2 文档D
      </Label>
      <Label x={285} y={98} size={9} fill={C.dim}>
        （易漏精确错误码！）
      </Label>

      <rect x={198} y={142} width={174} height={68} rx={10} fill={C.panelDark} stroke={C.violet} />
      <Label x={285} y={162} size={10.5} fill={C.violet} weight={650}>
        BM25 精确词袋通道
      </Label>
      <Label x={285} y={182} size={9.5} fill={C.text} mono>
        #1 ERR-409 手册 · #2 文档D
      </Label>
      <Label x={285} y={198} size={9} fill={C.dim}>
        （IDF 锁住稀有错误码）
      </Label>

      <FlowLine d="M 374 76 C 406 76 406 125 436 125" color={C.cyan} />
      <FlowLine d="M 374 176 C 406 176 406 125 436 125" color={C.violet} delay={0.2} />

      <rect x={438} y={76} width={174} height={98} rx={12} fill={C.panel} stroke={C.green} strokeWidth={1.6} />
      <Label x={525} y={98} size={11} fill={C.green} weight={650}>
        RRF 重排 Top-1
      </Label>
      <Label x={525} y={122} size={10} fill={C.text} mono>
        1/(60+rank_dense)
      </Label>
      <Label x={525} y={140} size={10} fill={C.text} mono>
        + 1/(60+rank_bm25)
      </Label>
      <Label x={525} y={162} size={9.5} fill={C.amber}>
        双命中「文档D」与精确手册登顶
      </Label>

      <Label x={320} y={244} size={9.5} fill={C.dim}>
        无需拍脑袋调节 Cosine 0.78 与 BM25 12.5 的分数权重，只看倒数名次即可稳健融合
      </Label>
    </svg>
  );
}

/* 18. 多轮 Agent Token 二次方膨胀 O(N^2 L) vs Prefix Cache 省钱对比 */
export function PrefixCacheVisual() {
  const [turns, setTurns] = useState(12);
  const sysTokens = 2500;
  const perTurn = 600;
  // Total cumulative input tokens across N turns
  const totalQuadratic = Array.from({ length: turns }, (_, i) => sysTokens + i * perTurn).reduce((a, b) => a + b, 0);
  const uncachedTokens = totalQuadratic;
  const cachedEffective = Math.round(sysTokens + (turns - 1) * sysTokens * 0.25 + (totalQuadratic - turns * sysTokens) * 0.4);
  const savingPct = Math.round((1 - cachedEffective / uncachedTokens) * 100);

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="多轮对话 Token 二次方膨胀与 Prefix Caching 成本对比">
        <Label x={320} y={22} size={11} fill={C.dim}>
          多轮 Agent 每轮全量重传历史：总输入 Token = N·S + N(N−1)L/2 = O(N²L)
        </Label>

        {/* Bar chart per turn growth */}
        <line x1={54} y1={194} x2={372} y2={194} stroke={C.line} />
        <line x1={54} y1={52} x2={54} y2={194} stroke={C.line} />
        {Array.from({ length: turns }, (_, i) => {
          const barW = Math.max(8, Math.floor(280 / turns) - 3);
          const x = 62 + i * (barW + 3);
          const sysH = 26;
          const histH = Math.min(108, i * (108 / Math.max(1, turns)));
          return (
            <g key={i}>
              <rect x={x} y={194 - sysH - histH} width={barW} height={histH} rx={2} fill={C.rose} opacity={0.8} />
              <rect x={x} y={194 - sysH} width={barW} height={sysH} rx={2} fill={C.cyan} opacity={0.85} />
            </g>
          );
        })}
        <Label x={210} y={214} size={9.5} fill={C.dim}>
          青=静态 System Prompt（可复用 KV） · 红=历史滚雪球 O(N²)
        </Label>

        {/* Cost comparison panel */}
        <rect x={392} y={54} width={212} height={154} rx={12} fill={C.panelDark} stroke={C.line} />
        <Label x={498} y={78} size={11} fill={C.text} weight={650}>
          连续 {turns} 轮累计算力账单
        </Label>
        <Label x={498} y={108} size={10.5} fill={C.rose} mono>
          无缓存重算: {(uncachedTokens / 1000).toFixed(1)}K Tokens
        </Label>
        <Label x={498} y={132} size={10.5} fill={C.green} mono>
          Prefix Cache: {(cachedEffective / 1000).toFixed(1)}K 等效
        </Label>
        <Label x={498} y={166} size={13} fill={C.amber} weight={700} mono>
          省下 ≈ {savingPct}% 费用与首字等待
        </Label>
        <Label x={498} y={192} size={9} fill={C.dim}>
          把时间戳等动态字段放到尾部！
        </Label>
      </svg>

      <div className="cv-controls">
        <SliderControl
          label="Agent 连续工具调用 / 对话轮数 N"
          value={turns}
          min={3}
          max={20}
          step={1}
          displayValue={`${turns} 轮`}
          onChange={setTurns}
        />
      </div>
    </>
  );
}

/* 19. 上下文腐烂 U 型注意力与分层记忆 */
export function ContextMemoryVisual() {
  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="Lost in the Middle U型注意力退化与三层 Agent 记忆">
      <Label x={320} y={22} size={11} fill={C.dim}>
        上下文注意力 U 型规律（左）+ JIT 按需加载与三元持久化记忆（右）
      </Label>

      {/* Left: U-shaped Lost in the Middle curve */}
      <rect x={38} y={44} width={274} height={184} rx={12} fill={C.panelDark} stroke={C.line} />
      <Label x={175} y={66} size={10.5} fill={C.amber} weight={650}>
        Lost in the Middle（中间迷失）
      </Label>
      <line x1={62} y1={192} x2={290} y2={192} stroke={C.line} />
      <path d="M 74 96 C 110 184, 240 184, 278 96" fill="none" stroke={C.rose} strokeWidth={2.6} className="cv-draw" />
      <Label x={84} y={88} size={9} fill={C.green}>
        首部强记忆
      </Label>
      <Label x={175} y={178} size={9.5} fill={C.rose}>
        中段指令被大量工具日志稀释！
      </Label>
      <Label x={264} y={88} size={9} fill={C.green}>
        尾部强记忆
      </Label>

      {/* Right: 3-tier Agent memory */}
      <Label x={476} y={58} size={10.5} fill={C.cyan} weight={650}>
        分层长期记忆（对抗单窗腐烂）
      </Label>
      <Box x={346} y={70} w={256} h={42} label="情景记忆 Episodic" sub="历史对话、过往用户事件回溯" color={C.blue} />
      <Box x={346} y={122} w={256} h={42} label="语义记忆 Semantic" sub="项目结构、稳定业务事实图谱" color={C.cyan} />
      <Box x={346} y={174} w={256} h={42} label="程序记忆 Procedural" sub="反思提炼出的规则与工具避坑经验" color={C.green} />

      <Label x={320} y={248} size={9.5} fill={C.dim}>
        长程任务铁律：用轻量文件/ID 索引取代全量塞入，定期裁剪旧工具输出并做结构化压缩
      </Label>
    </svg>
  );
}

/* 20. MCP (M + N 开放总线) 与 Skills 三级渐进披露 */
export function McpTopologyVisual() {
  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="MCP M+N 连接总线与 Skills 三级渐进式披露">
      <Label x={320} y={22} size={11} fill={C.dim}>
        MCP 终结 M×N 胶水代码（左）+ Agent Skills 渐进式披露节省 90% 上下文（右）
      </Label>

      {/* Left: M x N vs MCP M + N */}
      <rect x={36} y={44} width={274} height={184} rx={12} fill={C.panelDark} stroke={C.cyan} />
      <Label x={173} y={66} size={10.5} fill={C.cyan} weight={650}>
        MCP Host — Client — Server (M + N)
      </Label>
      {["Cursor", "Web App"].map((c, i) => (
        <Box key={c} x={52} y={86 + i * 62} w={74} h={42} label={c} color={C.blue} />
      ))}
      <rect x={162} y={88} width={28} height={104} rx={6} fill="rgba(34,211,238,0.18)" stroke={C.cyan} />
      <Label x={176} y={144} size={9.5} fill={C.cyan} weight={700}>
        MCP
      </Label>
      <FlowLine d="M 128 107 L 160 118" color={C.blue} />
      <FlowLine d="M 128 169 L 160 158" color={C.blue} delay={0.2} />
      {["GitHub", "Postgres", "本地文件"].map((s, i) => (
        <g key={s}>
          <FlowLine d={`M 192 140 L 214 ${92 + i * 48}`} color={C.green} delay={i * 0.15} />
          <Box x={216} y={74 + i * 44} w={80} h={34} label={s} color={C.green} />
        </g>
      ))}

      {/* Right: Skills Progressive Disclosure L1 -> L2 -> L3 */}
      <rect x={332} y={44} width={272} height={184} rx={12} fill={C.panelDark} stroke={C.violet} />
      <Label x={468} y={66} size={10.5} fill={C.violet} weight={650}>
        Skills 三级按需渐进加载
      </Label>
      <Box x={356} y={80} w={224} h={40} label="L1 元数据目录 (~100 Tokens)" sub="仅加载技能名称与触发描述" color={C.green} />
      <FlowLine d="M 468 121 L 468 134" color={C.amber} />
      <Box x={356} y={134} w={224} h={40} label="L2 命中时读完整 SOP 正文" sub="SKILL.md 规范与反例" color={C.amber} />
      <FlowLine d="M 468 175 L 468 186" color={C.rose} />
      <Box x={356} y={186} w={224} h={34} label="L3 脚本 / 资产零污染按需执行" color={C.rose} />

      <Label x={320} y={250} size={9.5} fill={C.dim}>
        主从多智能体（Orchestrator → 子代理）靠「隔离上下文传递结论」抑制长链路错误放大
      </Label>
    </svg>
  );
}

/* 21. 针孔成像畸变校正 + CNN vs ViT 骨干 */
export function CameraVitVisual() {
  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="高速快门相机成像、桶形畸变校正与 ViT 切块注意力">
      <Label x={320} y={22} size={11} fill={C.dim}>
        体育视觉底座：相机针孔内参去畸变（左）→ CNN 局部金字塔 vs ViT 全局 Patch 交互（右）
      </Label>

      {/* Left: Distortion grid -> Rectified grid */}
      <rect x={36} y={44} width={274} height={184} rx={12} fill={C.panelDark} stroke={C.blue} />
      <Label x={173} y={66} size={10.5} fill={C.blue} weight={650}>
        广角球馆机位去畸变 (K, D 内参)
      </Label>
      {/* Barrel-distorted box */}
      <path d="M 66 94 Q 108 82 148 94 Q 160 132 148 172 Q 108 184 66 172 Q 54 132 66 94 Z" fill="none" stroke={C.rose} strokeWidth={1.8} />
      <Label x={107} y={194} size={9} fill={C.rose}>
        原图：边线弯曲
      </Label>
      <FlowLine d="M 164 132 L 194 132" color={C.cyan} />
      <rect x={200} y={94} width={86} height={78} rx={2} fill="none" stroke={C.green} strokeWidth={2} />
      <line x1={200} y1={133} x2={286} y2={133} stroke={C.green} strokeDasharray="3 3" />
      <line x1={243} y1={94} x2={243} y2={172} stroke={C.green} strokeDasharray="3 3" />
      <Label x={243} y={194} size={9} fill={C.green}>
        校正：直线恢复
      </Label>

      {/* Right: ViT 16x16 Patches -> Global Attention */}
      <rect x={332} y={44} width={272} height={184} rx={12} fill={C.panelDark} stroke={C.violet} />
      <Label x={468} y={66} size={10.5} fill={C.violet} weight={650}>
        ViT / DINOv2：切分 16×16 Patch 序列
      </Label>
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => (
          <rect
            key={`${r}-${c}`}
            x={374 + c * 32}
            y={86 + r * 32}
            width={28}
            height={28}
            rx={4}
            fill={r === 1 && c === 1 ? "rgba(34,211,238,0.28)" : "rgba(167,139,250,0.16)"}
            stroke={r === 1 && c === 1 ? C.cyan : C.violet}
          />
        )),
      )}
      <FlowLine d="M 476 132 L 504 132" color={C.cyan} />
      <Box x={508} y={88} w={82} h={88} label="全局编码" sub="球与球拍跨图关联" color={C.cyan} />
      <Label x={468} y={206} size={9} fill={C.dim}>
        高帧率 + ≤1/1000s 快门防高速乒乓球拖影糊化
      </Label>
    </svg>
  );
}

/* 22. YOLO + SAHI 小目标切片 + 双人遮挡 NMS IoU 阈值交互 */
export function YoloSahiSamVisual() {
  const [nmsIou, setNmsIou] = useState(0.5);
  // Two doubles players overlapping with IoU = 0.69
  const pairIoU = 0.691;
  const suppressed = nmsIou < pairIoU;

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="SAHI 切片检测 8px 小球与双打 NMS 阈值调节">
        <Label x={320} y={22} size={11} fill={C.dim}>
          左边 SAHI 切片放大直径 8px 乒乓球；右边调节 NMS IoU 看双打队友是否被误删！
        </Label>

        {/* Left: SAHI tiling */}
        <rect x={42} y={46} width={220} height={156} rx={10} fill={C.panelDark} stroke={C.cyan} />
        <Label x={152} y={66} size={10.5} fill={C.cyan} weight={650}>
          SAHI 滑窗切片（重叠 20%）
        </Label>
        {[0, 1].map((r) =>
          [0, 1].map((c) => (
            <rect
              key={`${r}-${c}`}
              x={64 + c * 92}
              y={80 + r * 54}
              width={86}
              height={48}
              rx={5}
              fill="rgba(34,211,238,0.08)"
              stroke={C.cyan}
              strokeDasharray="4 3"
            />
          )),
        )}
        <circle cx={196} cy={104} r={4.5} fill={C.amber} className="cv-pulse" />
        <Label x={196} y={120} size={8.5} fill={C.amber}>
          微小乒乓球 0.89 ✓
        </Label>

        {/* Right: Doubles players NMS */}
        <rect x={300} y={46} width={298} height={156} rx={10} fill={C.panelDark} stroke={suppressed ? C.rose : C.green} />
        <Label x={449} y={66} size={10.5} fill={suppressed ? C.rose : C.green} weight={650}>
          {suppressed
            ? `NMS=${nmsIou.toFixed(2)} < 0.69 → 后排队友被误删 ❌`
            : `NMS=${nmsIou.toFixed(2)} > 0.69 → 成功保留双打两人 ✓`}
        </Label>

        {/* Player A box */}
        <rect x={372} y={84} width={78} height={100} rx={6} fill="rgba(52,211,153,0.16)" stroke={C.green} strokeWidth={2} />
        <Label x={411} y={102} size={9.5} fill={C.green}>
          球员 A (0.94)
        </Label>

        {/* Player B overlapping box (IoU=0.691) */}
        <rect
          x={392}
          y={88}
          width={78}
          height={100}
          rx={6}
          fill={suppressed ? "rgba(251,113,133,0.06)" : "rgba(34,211,238,0.18)"}
          stroke={suppressed ? C.rose : C.cyan}
          strokeWidth={2}
          strokeDasharray={suppressed ? "5 4" : "none"}
        />
        <Label x={442} y={178} size={9.5} fill={suppressed ? C.rose : C.cyan}>
          {suppressed ? "球员 B 被删!" : "球员 B (0.87)"}
        </Label>
        <Label x={534} y={136} size={10} fill={C.amber} mono>
          IoU=0.691
        </Label>

        <Label x={320} y={226} size={10} fill={C.dim}>
          配合 P2 (1/4 分辨率高密特征头) 与 SAM 2 时空记忆，解决高速微小球与遮挡痛点
        </Label>
      </svg>

      <div className="cv-controls">
        <SliderControl
          label="调节 NMS IoU 抑重阈值（实测默认 0.45 易误删交错球员）"
          value={nmsIou}
          min={0.4}
          max={0.85}
          step={0.02}
          displayValue={nmsIou.toFixed(2)}
          onChange={setNmsIou}
        />
      </div>
    </>
  );
}

/* 23. One-Euro 一欧元自适应滤波与挥拍生物力学 */
export function PoseOneEuroVisual() {
  const [beta, setBeta] = useState(0.08);

  // Synthetic 40 frames: frames 0..18 static idle (jitter), 19..27 explosive smash, 28..39 idle
  const rawPts = [];
  const filteredPts = [];
  let prev = 148;
  const smoothGain = Math.min(0.95, 0.14 + beta * 3.8);
  for (let i = 0; i < 40; i += 1) {
    const trueY = i < 18 ? 148 : i <= 26 ? 148 - Math.sin(((i - 18) / 8) * Math.PI) * 76 : 148;
    const jitter = Math.sin(i * 2.4) * 9.5 + Math.cos(i * 3.9) * 4.5;
    const raw = trueY + jitter;
    const fastDiff = Math.abs(raw - prev);
    const alpha = fastDiff > 16 ? smoothGain : 0.18;
    const filt = prev + alpha * (raw - prev);
    prev = filt;
    const x = 56 + i * 13.5;
    rawPts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)},${raw.toFixed(1)}`);
    filteredPts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)},${filt.toFixed(1)}`);
  }

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="One-Euro 一欧元自适应滤波波形对比">
        <Label x={320} y={22} size={11} fill={C.dim}>
          关键点高频抖动解法（One-Euro Filter）：静止靠低截止重度去噪，加速挥拍立刻抬高带宽零延迟！
        </Label>
        <line x1={48} y1={188} x2={592} y2={188} stroke={C.line} />
        <line x1={48} y1={48} x2={48} y2={188} stroke={C.line} />

        {/* Phase markers */}
        <rect x={54} y={48} width={242} height={138} fill="rgba(96,165,250,0.04)" />
        <Label x={175} y={64} size={9.5} fill={C.dim}>
          准备静止期（锯齿抖动消除）
        </Label>
        <rect x={296} y={48} width={118} height={138} fill="rgba(251,191,36,0.06)" />
        <Label x={355} y={64} size={9.5} fill={C.amber}>
          爆冲挥拍峰值（低延迟跟住）
        </Label>

        <path d={rawPts.join(" ")} fill="none" stroke={C.rose} strokeWidth={1.5} strokeOpacity={0.7} />
        <path d={filteredPts.join(" ")} fill="none" stroke={C.cyan} strokeWidth={2.6} />

        <Label x={196} y={214} size={10} fill={C.rose}>
          ── 原始骨架热图输出（抖动 ±3.3px → 算角速度噪音爆炸）
        </Label>
        <Label x={476} y={214} size={10} fill={C.cyan}>
          ── One-Euro 自适应平滑输出
        </Label>
      </svg>

      <div className="cv-controls">
        <SliderControl
          label="速度自适应系数 β（越大挥拍越零延迟，越小越稳）"
          value={beta}
          min={0.01}
          max={0.2}
          step={0.01}
          displayValue={beta.toFixed(2)}
          onChange={setBeta}
        />
      </div>
    </>
  );
}

/* 24. Rectified Flow 直线速度场 vs 传统弯曲扩散轨迹 */
export function RectifiedFlowVisual() {
  const [steps, setSteps] = useState(8);

  const odePts = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = 134 + t * 372;
    const y = 168 - t * 92;
    odePts.push([x, y]);
  }

  return (
    <>
      <svg viewBox="0 0 640 256" role="img" aria-label="Rectified Flow 直线插值与欧拉 ODE 积分步长">
        <Label x={320} y={22} size={11} fill={C.dim}>
          Flux / SD3 / Sora 生成底座：Rectified Flow 拉直路径 x_t = (1−t)x₀ + t·x₁，只需 {steps} 步欧拉积分抵达！
        </Label>

        <circle cx={134} cy={168} r={22} fill="rgba(251,113,133,0.14)" stroke={C.rose} strokeWidth={1.6} />
        <Label x={134} y={172} size={10} fill={C.rose} weight={650}>
          x₀ 噪声
        </Label>

        <circle cx={506} cy={76} r={24} fill="rgba(52,211,153,0.16)" stroke={C.green} strokeWidth={1.8} />
        <Label x={506} y={80} size={10} fill={C.green} weight={650}>
          x₁ 清晰图
        </Label>

        {/* Curved DDPM SDE path */}
        <path
          d="M 150 154 C 210 62, 310 218, 400 144 C 450 100, 468 90, 486 84"
          fill="none"
          stroke={C.amber}
          strokeWidth={1.7}
          strokeDasharray="5 5"
        />
        <Label x={294} y={196} size={9.5} fill={C.amber}>
          传统 DDPM 弯曲扩散轨迹（需 50–100 步）
        </Label>

        {/* Straight Rectified Flow path */}
        <line x1={134} y1={168} x2={506} y2={76} stroke={C.cyan} strokeWidth={2.4} />
        {odePts.map(([x, y], idx) => (
          <circle key={idx} cx={x} cy={y} r={4} fill={C.cyan} stroke="#0f172a" strokeWidth={1} />
        ))}
        <Label x={290} y={96} size={10} fill={C.cyan} weight={650}>
          Rectified Flow 恒定速度直线：{steps} 步欧拉到达 ✓
        </Label>
      </svg>

      <div className="cv-controls">
        <SliderControl
          label="欧拉 ODE 推理采样步数 Steps"
          value={steps}
          min={2}
          max={20}
          step={1}
          displayValue={`${steps} 步`}
          onChange={setSteps}
        />
      </div>
    </>
  );
}

/* 25. VLA 动作分块（Action Chunking）与时序集成 */
export function VlaChunkVisual() {
  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="具身 VLA 动作分块时空集成平抑抖动">
      <Label x={320} y={22} size={11} fill={C.dim}>
        具身控制：每步只预测 1 步易抖动卡顿 → VLA 一次输出未来 k=8 步 Chunk + 指数加权平抑震颤
      </Label>

      <Box x={32} y={88} w={106} h={64} label="视觉 + 语言指令" sub="VLA Backbone" color={C.violet} />
      <FlowLine d="M 140 120 L 182 120" color={C.violet} />

      <rect x={184} y={56} width={224} height={134} rx={12} fill={C.panelDark} stroke={C.cyan} />
      <Label x={296} y={76} size={10.5} fill={C.cyan} weight={650}>
        重叠动作块时间集成（Temporal Ensemble）
      </Label>
      {[0, 1, 2].map((row) => (
        <g key={row}>
          <Label x={198} y={108 + row * 28} size={9} fill={C.dim} anchor="start" mono>
            t-{2 - row}:
          </Label>
          {[0, 1, 2, 3, 4].map((step) => (
            <rect
              key={step}
              x={226 + (step + row * 0.4) * 30}
              y={96 + row * 28}
              width={24}
              height={18}
              rx={4}
              fill={step + row === 3 ? "rgba(52,211,153,0.32)" : "rgba(34,211,238,0.16)"}
              stroke={step + row === 3 ? C.green : C.cyan}
            />
          ))}
        </g>
      ))}
      <Label x={296} y={178} size={9} fill={C.green}>
        多个预测窗口加权平均 ∑ wᵢ aᵢ / ∑ wᵢ
      </Label>

      <FlowLine d="M 410 120 L 444 120" color={C.green} />
      <Box x={446} y={82} w={162} h={76} label="平滑 7DoF 机械臂" sub="高频丝滑轨迹 · 防关节超调" color={C.green} />

      <Label x={320} y={244} size={9.5} fill={C.dim}>
        配合 Sim-to-Real 域随机化与潜空间 World Model 物理反演，完成从数字比特到物理原子的闭环
      </Label>
    </svg>
  );
}

/* 26. vLLM PagedAttention KV 显存分页 */
export function PagedAttentionVisual() {
  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="传统连续 KV 显存碎片浪费 vs vLLM PagedAttention 分页机制">
      <Label x={320} y={22} size={11} fill={C.dim}>
        vLLM 高并发破局：Prefill 算力受限 vs Decode 显存带宽受限 + PagedAttention 消除 70% KV 碎片
      </Label>

      {/* Left: Traditional wasted contiguous reservation */}
      <rect x={36} y={46} width={262} height={176} rx={12} fill={C.panelDark} stroke={C.rose} />
      <Label x={167} y={68} size={10.5} fill={C.rose} weight={650}>
        传统连续分配（按 max_len 预留空洞）
      </Label>
      <rect x={58} y={90} width={54} height={24} rx={4} fill={C.blue} opacity={0.85} />
      <rect x={112} y={90} width={166} height={24} rx={4} fill="rgba(251,113,133,0.16)" stroke={C.rose} strokeDasharray="4 3" />
      <Label x={195} y={106} size={9} fill={C.rose}>
        请求1：闲置空洞 70%
      </Label>

      <rect x={58} y={132} width={78} height={24} rx={4} fill={C.cyan} opacity={0.85} />
      <rect x={136} y={132} width={142} height={24} rx={4} fill="rgba(251,113,133,0.16)" stroke={C.rose} strokeDasharray="4 3" />
      <Label x={207} y={148} size={9} fill={C.rose}>
        请求2：并发被迫卡死
      </Label>
      <Label x={167} y={196} size={9.5} fill={C.dim}>
        静态 Batch 还要陪跑最长输出用户
      </Label>

      {/* Right: PagedAttention Block Table -> Non-contiguous physical blocks */}
      <rect x={326} y={46} width={278} height={176} rx={12} fill={C.panelDark} stroke={C.green} />
      <Label x={465} y={68} size={10.5} fill={C.green} weight={650}>
        PagedAttention（按 16-Token 非连续分页）
      </Label>
      <Box x={342} y={88} w={94} h={52} label="Block Table" sub="逻辑→物理页表" color={C.amber} />
      <FlowLine d="M 438 114 L 474 96" color={C.cyan} />
      <FlowLine d="M 438 114 L 474 146" color={C.blue} delay={0.2} />
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => (
          <rect
            key={`${r}-${c}`}
            x={476 + c * 36}
            y={84 + r * 30}
            width={30}
            height={22}
            rx={4}
            fill={r === 2 && c === 2 ? "rgba(148,163,184,0.12)" : c % 2 === 0 ? "rgba(52,211,153,0.28)" : "rgba(34,211,238,0.28)"}
            stroke={r === 2 && c === 2 ? C.line : C.green}
          />
        )),
      )}
      <Label x={465} y={196} size={9.5} fill={C.green}>
        碎片率 &lt;4% · 支持共享前缀零拷贝 · 并发吞吐 ×5
      </Label>
    </svg>
  );
}

/* 27. 端侧 16.67ms 延迟预算与有界防积压流水线 */
export function EdgePipelineVisual() {
  const budget = [
    { name: "采集 1.5", w: 50, color: C.blue },
    { name: "NVDEC 1.5", w: 50, color: C.cyan },
    { name: "预处理 0.8", w: 32, color: C.violet },
    { name: "TRT FP16 5.5ms", w: 158, color: C.green },
    { name: "投影 1.2", w: 46, color: C.amber },
    { name: "HUD 2.0", w: 64, color: C.accent },
  ];
  let curX = 48;

  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="60fps 端侧 16.67ms 延迟预算拆解与双缓冲防积压">
      <Label x={320} y={22} size={11} fill={C.dim}>
        端侧 1080p@60fps 硬件流水线：压在 16.67 ms 帧周期死线内（决不逐帧转 Base64 传云端！）
      </Label>

      <rect x={44} y={44} width={552} height={74} rx={12} fill={C.panelDark} stroke={C.line} />
      <Label x={52} y={64} size={10} fill={C.green} anchor="start" weight={650}>
        总延迟 ≈ 12.5 ms ≤ 16.67 ms 预算 ✓
      </Label>
      {budget.map((seg) => {
        const x = curX;
        curX += seg.w + 4;
        return (
          <g key={seg.name}>
            <rect x={x} y={76} width={seg.w} height={26} rx={5} fill={seg.color} opacity={0.85} />
            <Label x={x + seg.w / 2} y={93} size={8.5} fill="#0f172a" weight={700}>
              {seg.name}
            </Label>
          </g>
        );
      })}
      <line x1={556} y1={52} x2={556} y2={112} stroke={C.rose} strokeWidth={2} strokeDasharray="4 3" />
      <Label x={556} y={64} size={9} fill={C.rose} anchor="end">
        16.67ms 上限
      </Label>

      {/* Bottom producer-consumer drop-oldest queue */}
      <Box x={44} y={146} w={122} h={58} label="硬件解码线程" sub="NVDEC / VideoToolbox" color={C.cyan} />
      <FlowLine d="M 168 175 L 222 175" color={C.cyan} />
      <Box x={224} y={142} w={172} h={66} label="有界队列 maxsize=2" sub="满载即丢最老帧 · 拒报延迟滞后" color={C.amber} />
      <FlowLine d="M 398 175 L 448 175" color={C.green} />
      <Box x={450} y={146} w={146} h={58} label="TensorRT FP16/INT8" sub="Conv+BN+SiLU 融合算子" color={C.green} />

      <Label x={320} y={240} size={9.5} fill={C.dim}>
        主干 INT8 榨取算力、最后微小球回归头强制保留 FP16 混合精度，保住 8px 小球召回率
      </Label>
    </svg>
  );
}

/* 28. AI 安全零信任网关与 PII 本地脱敏闭环 */
export function SafetyGuardrailVisual() {
  return (
    <svg viewBox="0 0 640 264" role="img" aria-label="PII 隐私脱敏占位符替换与服务端零信任权限隔离">
      <Label x={320} y={22} size={11} fill={C.dim}>
        生产红线：绝不把权限判断交给大模型！身份与租户过滤在服务端硬执行 + PII 占位符闭环
      </Label>

      <Box x={32} y={88} w={118} h={64} label="原始敏感文本" sub='"13800138000..."' color={C.rose} />
      <FlowLine d="M 152 120 L 194 120" color={C.rose} />
      <Box x={196} y={76} w={140} h={88} label="服务端脱敏与鉴权" sub="JWT租户隔离 · →[PHONE_1]" color={C.amber} />
      <FlowLine d="M 338 120 L 382 120" color={C.cyan} />
      <Box x={384} y={88} w={106} h={64} label="外部大模型" sub="只见 [PHONE_1]" color={C.blue} />
      <FlowLine d="M 492 120 L 520 120" color={C.green} />
      <Box x={522} y={88} w={88} h={64} label="本地还原" sub="审计日志零泄漏" color={C.green} />

      <path d="M 266 166 C 266 206 566 206 566 154" fill="none" stroke={C.amber} strokeDasharray="4 4" className="cv-flow" />
      <Label x={416} y={202} size={9.5} fill={C.amber}>
        内存中局部映射表还原给合规前端，外发模型零明文落盘
      </Label>
      <Label x={320} y={244} size={9.5} fill={C.dim}>
        向量库检索必须在 metadata filter 强制注入 WHERE tenant_id = ?，防止跨租户间接提示注入越权
      </Label>
    </svg>
  );
}
