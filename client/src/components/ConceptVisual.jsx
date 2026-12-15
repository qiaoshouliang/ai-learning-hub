import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { Box, C, FlowLine, Label } from "./visuals/shared.jsx";
import {
  CrossEntropyVisual,
  GbdtResidualVisual,
  GradientValleyVisual,
  L1L2GeometryVisual,
  NumpyBroadcastVisual,
  PrRocImbalanceVisual,
  SamplingTempVisual,
  SigmoidCostVisual,
  SvdGeometryVisual,
} from "./visuals/MathVisuals.jsx";
import {
  AmpAccumVisual,
  DepthwiseConvVisual,
  GrpoRlvrVisual,
  LoraDpoVisual,
  QkvCausalVisual,
  ResidualBackpropVisual,
  RopeGqaMoeVisual,
} from "./visuals/DeepLlmVisuals.jsx";
import {
  CameraVitVisual,
  ContextMemoryVisual,
  EdgePipelineVisual,
  HybridRrfVisual,
  McpTopologyVisual,
  PagedAttentionVisual,
  PoseOneEuroVisual,
  PrefixCacheVisual,
  RectifiedFlowVisual,
  SafetyGuardrailVisual,
  VlaChunkVisual,
  YoloSahiSamVisual,
} from "./visuals/SystemsVisionVisuals.jsx";

export const VISUAL_CATALOG = {
  // === Stage 1 ===
  landscape: {
    type: "landscape",
    eyebrow: "AI LANDSCAPE",
    title: "AI 的三条演进路线",
    caption: "规则系统把专家经验写成条件；机器学习从数据里拟合边界；生成式 AI 在高维分布里逐 Token 预测与创造。",
    steps: ["规则系统：人工编写逻辑", "机器学习：从样本学出参数", "生成式 AI：逐词条件概率采样"],
  },
  "sampling-temp": {
    type: "sampling-temp",
    eyebrow: "DECODING & SAMPLING",
    title: "Temperature 与 Top-p 实时采样模拟",
    caption: "模型输出的不是唯一死答案，而是经 Softmax 归一化后的概率分布。拖动滑块直观感受温度重塑与核采样截断。",
    steps: ["Logits 经除以 T 缩放锐化或拉平", "Softmax 转为归一化概率", "Top-p 仅保留累计概率核心候选池"],
  },
  boundary: {
    type: "boundary",
    eyebrow: "HUMAN + AI",
    title: "人机协作区与能力锯齿边界",
    caption: "AI 擅长规模、速度与模式匹配；人类把握目标定义、价值权衡与最终责任，真正的生产力落在交叉协作区。",
    steps: ["先评估生成-验证成本对称性", "高风险决策保留人工审计闸门", "用人机闭环取代盲目全自动"],
  },
  prompt: {
    type: "prompt",
    eyebrow: "PROMPT CONTRACT",
    title: "结构化提示契约：从模糊意图到可验证接口",
    caption: "用系统指令、边界分隔符、边界正反例（Few-shot）与 Rubric 先证后评准则，收紧模型输出概率分布。",
    steps: ["隔离指令与不可信原文数据", "提供带反例的边界示例", "约定先拆证据后打分的格式契约"],
  },
  tokenizer: {
    type: "tokenizer",
    eyebrow: "TOKENIZATION & BPE",
    title: "UTF-8 字节流与 BPE 高频子词合并",
    caption: "大模型看不见单个字母，只能看见整数 Token ID。BPE 高频合并机制解释了拼写盲区与中英文压缩率差异。",
    steps: ["UTF-8 字节序列初始化", "迭代合并出现频次最高的相邻字节对", "查词表映射为整数 Token ID 序列"],
  },
  "svd-geometry": {
    type: "svd-geometry",
    eyebrow: "LINEAR ALGEBRA & SVD",
    title: "SVD 奇异值分解几何动画：W = U Σ Vᵀ",
    caption: "任何矩阵乘法都等价于三次优雅几何动作：Vᵀ 正交旋转对齐 → Σ 沿正交轴拉伸 → U 旋转输出；当 σ₂→0 即发生降维塌缩。",
    steps: ["Vᵀ 先将单位圆正交旋转对齐（不改长度）", "Σ 沿坐标轴按奇异值 σᵢ 独立拉伸成椭圆", "U 旋转到输出正交基 uᵢ = (1/σᵢ) W vᵢ"],
  },
  "cross-entropy": {
    type: "cross-entropy",
    eyebrow: "INFORMATION THEORY",
    title: "信息论交叉熵 -ln(p)：越自信地猜错，惩罚越大",
    caption: "拖动真值预测概率 p，直观看到 -ln(p) 惊讶度曲线如何在 p→0 时骤增，从而倒逼反向传播大幅修正错误权重。",
    steps: ["信息量 -ln(p) 衡量稀罕事件惊讶度", "交叉熵 H(P,Q) = H(P) + D_KL(P||Q)", "自信错判产生极大梯度纠偏"],
  },
  vectors: {
    type: "vectors",
    eyebrow: "SEMANTIC SPACE",
    title: "高维向量空间与余弦相似度检索",
    caption: "文本、图像或行为特征被嵌入同一单位球面；方向夹角越一致、点积越接近 1，语义越相近。",
    steps: ["高维特征做 L2 单位向量归一化", "内积 cos θ 衡量方向一致性", "向量索引返回 Top-K 最近邻"],
  },

  // === Stage 2 ===
  code: {
    type: "code",
    eyebrow: "PYTHON ENGINEERING",
    title: "结构化 Python、哈希查重与流式吞吐",
    caption: "隔离虚拟环境、用 O(1) 集合哈希替代 O(N) 线性查找、用 yield 生成器以恒定低内存吞吐 GB 级语料。",
    steps: ["uv / venv 锁定可复现依赖", "set / dict 实现 O(1) 去重", "生成器按行流式处理防内存 OOM"],
  },
  functions: {
    type: "code",
    eyebrow: "TYPES & PYDANTIC",
    title: "纯函数边界、Pydantic 运行时契约与引用安全",
    caption: "用纯函数解耦数据读写与模型计算，用 Pydantic 在入口把脏 JSON 拦死，并用 copy.deepcopy 杜绝状态跨请求污染。",
    steps: ["数据契约在系统入口强校验", "禁写可变默认参数 = [] / {}", "跨样本复制状态一律 deepcopy"],
  },
  "numpy-broadcast": {
    type: "numpy-broadcast",
    eyebrow: "NUMPY BROADCASTING",
    title: "末尾对齐广播机制 vs (N, 1) − (N,) 静默灾难",
    caption: "切换两种形状，亲眼看到缺失 keepdims / shape 校验如何在不报错的情况下把向量相减扩成 N×N 错误矩阵。",
    steps: ["维度从右向左逐轴对比对齐", "维度相等或任一方为 1 才可扩展", "算损失前必加 shape 断言并防 exp 上溢"],
  },
  "data-pipeline": {
    type: "pipeline",
    eyebrow: "DATA LEAKAGE GUARD",
    title: "防数据泄漏铁律：先切分，再拟合统计量",
    caption: "缺失值填补、归一化均值/方差以及滚动时间窗口只能从训练集严格拟合，否则验证集虚高上线必崩。",
    steps: ["先切分 Train / Val / Test", "时间序列严禁跨未来窗口填充", "用训练集参数 transform 验证/测试集"],
  },
  "async-api": {
    type: "deploy",
    eyebrow: "ASYNC & SSE STREAMING",
    title: "SSE 流式首字加速与 Semaphore 并发限流重试",
    caption: "流式解码把用户感知首字等待压到百毫秒级；批处理用异步信号量控并发，并用含抖动指数退避对抗 429 限流。",
    steps: ["环境变量零信任隔离 API Key", "stream=True SSE 逐字增量输出", "Semaphore + Jitter 指数退避稳态跑批"],
  },

  // === Stage 3 ===
  "ml-pipeline": {
    type: "pipeline",
    eyebrow: "SKLEARN PIPELINE",
    title: "经验风险最小化与零泄漏 Pipeline 闭环",
    caption: "将缺失填充、缩放、编码打包进 ColumnTransformer + Pipeline，并在每一折交叉验证内部独立重拟合预处理。",
    steps: ["Simple Baseline 确立效果下限", "预处理封装进 Pipeline 防测试集偷看", "交叉验证逐折独立拟合评估泛化"],
  },
  regression: {
    type: "regression",
    eyebrow: "LINEAR REGRESSION",
    title: "最小二乘直线拟合与残差误差",
    caption: "预测直线穿过样本散点，红线代表每个真实样本到拟合面的垂直残差；训练就是把残差平方和拉到最小。",
    steps: ["正交投影求残差最小", "大离群点场景切换 Huber / MAE", "观察残差分布诊断特征遗漏"],
  },
  "gradient-valley": {
    type: "gradient-valley",
    eyebrow: "OPTIMIZATION DYNAMICS",
    title: "病态峡谷中的 SGD 锯齿 vs Momentum 动量加速",
    caption: "当特征尺度相差百倍时等高线变窄长峡谷。切换不同学习率，观察 Momentum 如何抵消垂直锯齿直冲谷底。",
    steps: ["尺度悬殊制造狭长病态等高线", "原生 SGD 垂直陡壁来回剧烈震荡", "标准化 + Momentum 平滑加速收敛"],
  },
  "sigmoid-cost": {
    type: "sigmoid-cost",
    eyebrow: "CALIBRATION & COST",
    title: "概率校准 + 贝叶斯最优代价阈值 τ*",
    caption: "拖动误报与漏报代价，看最优决策阈值 τ* = C_FP / (C_FP + C_FN) 如何远低于盲目的默认 0.50。",
    steps: ["欠采样后先做先验对数几率校准", "Isotonic / Platt 确保预测值等于真实频率", "按误报/漏报业务代价设定 τ*"],
  },
  "l1-l2-geometry": {
    type: "l1-l2-geometry",
    eyebrow: "REGULARIZATION GEOMETRY",
    title: "L1 菱形尖点稀疏解 vs L2 正圆平滑收缩",
    caption: "切换 L1 与 L2 并拖动约束半径：L1 的菱形尖角恰落在坐标轴上天然产生 w₁=0，自动淘汰无用特征。",
    steps: ["误差等高线向外扩张接触约束域", "L1 菱形尖点高概率落在轴上置零", "L2 正圆光滑相切将共线权重均匀缩小"],
  },
  overfit: {
    type: "overfit",
    eyebrow: "BIAS & VARIANCE",
    title: "偏差-方差权衡与过拟合曲线弯曲",
    caption: "模型复杂度过高会死记训练样本里的随机噪声（红线剧烈蛇形穿点），导致验证集泛化误差飙升。",
    steps: ["高偏差表现为欠拟合，训练集也差", "高方差表示为过拟合，死记噪声", "用正则化、早停与严格分组 CV 约束"],
  },
  "pr-roc-imbalance": {
    type: "pr-roc-imbalance",
    eyebrow: "IMBALANCED METRICS",
    title: "极度不平衡 0.5% 正样本下：ROC 虚高 vs PR 曲线真相",
    caption: "9,950 个负样本稀释了假正率 FPR 使 ROC 高达 0.98；拖动阈值看海量误报如何在 PR 曲线上让精确率暴跌。",
    steps: ["海量负样本让 FPR 看似极小", "Precision 对误报数量 FP 极度敏感", "极度不平衡任务优先盯紧 PR-AUC"],
  },
  metrics: {
    type: "metrics",
    eyebrow: "CONFUSION MATRIX",
    title: "混淆矩阵四象限与精确率 / 召回率拆解",
    caption: "把总分拆成 TP、FP、FN、TN 四个真实错误槽位，区分「报得准不准」与「漏没漏掉真阳性」。",
    steps: ["TP 真阳性与 FP 误报决定 Precision", "TP 与 FN 漏报决定 Recall", "业务损益决定宁可错杀还是宁可放过"],
  },
  "gbdt-residual": {
    type: "gbdt-residual",
    eyebrow: "GRADIENT BOOSTING",
    title: "GBDT 梯度提升：逐棵树拟合剩余残差",
    caption: "点击轮次标签，直观查看每棵新决策树如何在前序集成的误差残差（红线）上继续拟合逼近真实曲线。",
    steps: ["初始树用全局均值给出平线 F₀", "计算每样本当前残差（负梯度）", "小步长学习率累加新树逐步收敛"],
  },

  // === Stage 4 ===
  "residual-backprop": {
    type: "residual-backprop",
    eyebrow: "RESNET & BACKPROP",
    title: "链式法则梯度连乘衰减 vs ResNet +1 恒等高速路",
    caption: "对比普通 8 层深网的梯度逐层消失与 ResNet 跳跃连接 y = x + F(x) 如何让梯度绕过阻塞层直通底层。",
    steps: ["SwiGLU 门控非线性打破线性坍缩", "反向传播对普通连乘容易指数衰减", "残差连接带来恒等项 +1 稳住百层梯度"],
  },
  neural: {
    type: "neural",
    eyebrow: "NEURAL NETWORK",
    title: "多层感知机前向传播与反向传播链式法则",
    caption: "信号从输入层逐层经线性变换与激活函数前向算出误差，再按计算图局部导数沿反方向累积回传更新权重。",
    steps: ["前向逐层提取高阶组合特征", "损失函数算出最终预测偏差", "反向沿计算图乘局部梯度回传"],
  },
  "amp-accum": {
    type: "amp-accum",
    eyebrow: "BF16 & GRADIENT ACCUM",
    title: "BF16 宽指数防溢出与微批次梯度累积流水线",
    caption: "BF16 以牺牲极少量尾数为代价换取与 FP32 一致的 8 位指数动态范围，彻底摆脱 FP16 频繁上溢与 Loss Scaler 麻烦。",
    steps: ["BF16 8位指数抗住大模型数值尖峰", "微批次 loss 除以步数多次 backward", "聚满等效大 Batch 统一裁剪再 step()"],
  },
  training: {
    type: "training",
    eyebrow: "TRAINING LOOP",
    title: "PyTorch 现代训练循环四步闭环",
    caption: "清零旧梯度 → 混合精度前向计算损失 → 反向累积梯度 → 裁剪范数并更新参数，缺一步即训练失控。",
    steps: ["zero_grad(set_to_none=True)", "autocast 前向算出 Loss", "backward + clip_grad_norm_ + step"],
  },
  "depthwise-conv": {
    type: "depthwise-conv",
    eyebrow: "CNN & SEQUENCE",
    title: "深度可分离卷积 88.5% 降参与 O(1) 注意力路径跃迁",
    caption: "MobileNet 把空间卷积与 1×1 通道混合解耦压缩近 9 倍参数；而自注意力打碎 RNN O(T) 串行壁垒实现全局直连。",
    steps: ["空间 3×3 分通道滤波 + 1×1 跨通道融合", "RNN 隐状态随步长遗忘且难并行", "Attention 任意两个词一步直连 O(1)"],
  },
  cnn: {
    type: "cnn",
    eyebrow: "CONVOLUTION",
    title: "二维卷积核滑动提取局部空间归纳偏置",
    caption: "小尺寸卷积核在特征图上参数共享扫描，底层捕捉边缘角点，高层逐级组合成纹理、部件与目标语义。",
    steps: ["局部感受野扫描捕获平移不变特征", "多通道叠加聚合空间形态", "高分辨率保留微小目标细节"],
  },
  "qkv-causal": {
    type: "qkv-causal",
    eyebrow: "CAUSAL SELF-ATTENTION",
    title: "Transformer 因果掩码下三角 (-∞) 与 √d_k 方差缩放",
    caption: "点击矩阵中任意词行，或切换是否除以 √d_k：看到上三角 −∞ 屏蔽未来答案，以及少除 √d_k 如何引爆 Softmax 锁死。",
    steps: ["点积方差 d_k 除以标准差 √d_k 拉回 1", "Softmax 前将上三角未来打分置 −∞", "对历史 Value 向量概率加权汇总"],
  },
  "lora-dpo": {
    type: "lora-dpo",
    eyebrow: "LORA & ALIGNMENT",
    title: "LoRA 低秩微调旁路 W₀ + (α/r)B·A（支持切换秩 r）",
    caption: "冻结数十亿主权重 W₀，仅训练极小低秩矩阵 A 和 B；切换秩数 r=4/8/16/64 直观查看可训练参数比例变化。",
    steps: ["冻结基座大模型权重节省优化器显存", "B 矩阵全 0 初始化保证起步恒等输出", "上线后可无损加回主干零推理开销"],
  },
  alignment: {
    type: "alignment",
    eyebrow: "POST-TRAINING ALIGNMENT",
    title: "三阶段对齐路径：预训练 → SFT → RLHF / DPO",
    caption: "预训练灌入世界知识底座，SFT 通过 Assistant Masking 教会对话格式，DPO/RLHF 则抑制谄媚与幻觉完成对齐。",
    steps: ["预训练海量语料压缩知识", "SFT 仅对回答部分算交叉熵", "DPO 直接用胜负偏好对优化对数几率"],
  },
  "rope-gqa-moe": {
    type: "rope-gqa-moe",
    eyebrow: "MODERN LLM ENGINE",
    title: "RoPE 旋转编码 · GQA/MLA 显存压缩 · Sparse MoE",
    caption: "三标签切换深入 Llama 3 / Qwen 3 / DeepSeek-V3 心脏：拖动 RoPE 词间距体会旋转内积不变性，对比显存与稀疏专家路由。",
    steps: ["RoPE 把绝对坐标转为向量旋转角度差", "GQA/MLA 压缩 KV 头部拯救长文显存墙", "Sparse MoE 扩大总参同时锁定激活算力"],
  },
  "grpo-rlvr": {
    type: "grpo-rlvr",
    eyebrow: "REASONING & RLVR",
    title: "GRPO 组内相对优势 + 可验证奖励 (DeepSeek-R1)",
    caption: "用代码单测或数学标准答案给出客观零歧义奖励，在一组并行推理轨迹中比出相对优劣，直接省掉庞大的 Critic 模型。",
    steps: ["同一问题采样一组完整 CoT 轨迹", "用可确定验证器给出客观奖励", "组内均值标准差归一化相对优势更新"],
  },

  // === Stage 5 ===
  "prompt-guard": {
    type: "prompt",
    eyebrow: "STRUCTURED PROMPT",
    title: "提示词工程化接口：受限解码与注入隔离",
    caption: "用 JSON Schema / Grammar FSM 锁死结构输出，并通过指令-数据双区隔离抵御网页/文档中的间接提示注入。",
    steps: ["Constrained Decoding 保证 100% 合法 JSON", "区分不可信外部检索正文边界", "敏感副作用工具交由确定代码门控"],
  },
  "hybrid-rrf": {
    type: "hybrid-rrf",
    eyebrow: "HYBRID SEARCH & RRF",
    title: "稠密语义 + BM25 稀疏混合检索与 RRF 融合",
    caption: "解决纯向量检索搜不准产品型号与报错码的问题：两路分别召回后，通过无量纲 RRF 倒数排名分数稳健重排。",
    steps: ["Dense 通道捕获近义词与长句语义", "BM25 精确锁定稀有专有名词/型号", "RRF ∑ 1/(60+rank) 免标定融合升序"],
  },
  rag: {
    type: "rag",
    eyebrow: "PRODUCTION RAG",
    title: "Contextual Retrieval 上下文切块与精排漏斗",
    caption: "通过上下文前缀增强、粗排多路召回 + Cross-Encoder 精排与行内溯源引用，彻底打通可验证企业知识问答。",
    steps: ["切片前注入章节语境消除代词歧义", "检索后 Cross-Encoder 二次语义精排", "强制行内引用片段编号便于人工核验"],
  },
  agent: {
    type: "agent",
    eyebrow: "AGENT WORKFLOW",
    title: "Tool Use 工具防呆调用、规划观察闭环与死循环熔断",
    caption: "区分确定性工作流与自治循环：工具参数 Schema 防呆设计、幂等键保护、步数预算硬上限与人工审批卡点。",
    steps: ["Schema 显式描述约束防模型填错参", "服务端独立校验权限并赋幂等键", "连续错误或步数触顶立即优雅熔断"],
  },
  evals: {
    type: "metrics",
    eyebrow: "LLM EVALS & OTEL",
    title: "评测驱动开发 (EDD)：三层断言与去偏差裁判",
    caption: "硬代码断言保格式零报错，交叉换位评判消除 LLM-as-a-Judge 位置与长度偏差，把线上坏例持续回流到黄金集。",
    steps: ["确定代码断言 > 引用一致性 > LLM 裁判", "随机对调 AB 顺序消除位置偏置", "Bad Case 回流形成飞轮回归门禁"],
  },
  "prefix-cache": {
    type: "prefix-cache",
    eyebrow: "INFERENCE ECONOMICS",
    title: "多轮 Agent 二次方膨胀 O(N²L) 与 Prefix Caching",
    caption: "拖动多轮对话轮数 N：观察无缓存时历史全量重传导致的 O(N²) 算力账单，及把静态前缀置顶后的 KV 缓存巨额省钱。",
    steps: ["静态系统提示与工具定义永久置顶", "时间戳等易变字段一律后置防缓存击穿", "简单意图走轻量模型实现成本极小化"],
  },
  "context-memory": {
    type: "context-memory",
    eyebrow: "CONTEXT ENGINEERING",
    title: "Lost in the Middle U 型曲线与 Agent 三层记忆",
    caption: "模型对窗口首尾记得牢、中间大片工具日志易失明。按需即时读取 JIT + 定期裁剪压缩 + 三元长期记忆保持百步清醒。",
    steps: ["首尾放核心指令，拒绝冗余工具输出占坑", "JIT 即时用路径索引检索按需读入", "情景/语义/程序记忆分级落库复用"],
  },
  "mcp-topology": {
    type: "mcp-topology",
    eyebrow: "MCP & AGENT SKILLS",
    title: "MCP (M+N) 开放工具总线与 Skills 渐进式披露",
    caption: "MCP 把 M×N 私有胶水代码化简为 M+N 标准接口；Skills 用 L1 目录触发再按需加载 L2 规范与 L3 脚本，避免提示爆炸。",
    steps: ["MCP 统一 Host / Client / Server 协议", "Skills L1~L3 渐进披露省 90% 上下文", "隔离多子代理上下文抑制错误级联放大"],
  },

  // === Stage 7 ===
  "camera-vit": {
    type: "camera-vit",
    eyebrow: "SPORTS VISION BACKBONE",
    title: "高速快门成像、相机畸变校正与 ViT 全局切块",
    caption: "体育视觉必须短快门防球拖影、先用相机内参把弯曲球馆边线校正拉直；数据增强时框和关键点必须严格同步变换。",
    steps: ["高速快门 ≤1/1000s 锁住乒乓球轮廓", "标定矩阵去桶形畸变还原几何直线", "ViT 全局 Patch 自注意力感知长距离关系"],
  },
  "yolo-sahi-sam": {
    type: "yolo-sahi-sam",
    eyebrow: "DETECTION · SAHI · SAM 2",
    title: "SAHI 微小乒乓球切片 + 双打遮挡 NMS IoU 阈值调控",
    caption: "拖动 NMS 阈值到 0.7 以上试试！默认 NMS=0.45 会把交错双打的队友当成重复框直接删掉；SAHI 则专治 8 像素超小球。",
    steps: ["SAHI 重叠滑窗保住 8px 小球分辨率", "针对密集同框合理调高 NMS IoU 阈值", "SAM 2 时空记忆银行跨帧锁稳掩码"],
  },
  "pose-one-euro": {
    type: "pose-one-euro",
    eyebrow: "POSE & ONE-EURO FILTER",
    title: "人体骨架关键点与 One-Euro 一欧元自适应平滑波形",
    caption: "调节速度敏感系数 β：看一欧元滤波如何在静止准备期把 ±3.3px 锯齿抖动抚平，同时在快速拉球爆发期依然紧跟零滞后。",
    steps: ["热图 / SimCC 提取 17 个骨骼关节", "静止低速时重滤波抑制骨架微颤", "高速爆发发力时自适应抬升截止频率"],
  },
  tracking: {
    type: "tracking",
    eyebrow: "MOT & BALL TRACKING",
    title: "卡尔曼状态预测 + ByteTrack 二次关联 + 高速球路弧线",
    caption: "卡尔曼滤波器先预测高速球与球员下一帧所在区间；ByteTrack 则利用被遮挡的「低分检测框」完成二次关联找回丢失 ID。",
    steps: ["卡尔曼滤波按运动速度外推位置先验", "ByteTrack 先配高分框再用低分框找回遮挡 ID", "TrackNet 多帧输入预测高抛物线/旋转弧"],
  },
  homography: {
    type: "homography",
    eyebrow: "HOMOGRAPHY ANALYTICS",
    title: "平面单应性矩阵 H (3×3)：斜拍镜头 → 2D 球台战术俯视图",
    caption: "标定球台 4 个台角后求解 3×3 单应矩矩阵 H，瞬间把变形的电视转播斜拍落点映射成物理毫米级九宫格战术图。",
    steps: ["球台 4 角对应真实物理坐标求解 H", "透视投影纠正近大远小像素畸变", "串联声音与轨迹突变自动切分每个回合"],
  },
  "edge-pipeline": {
    type: "edge-pipeline",
    eyebrow: "EDGE TENSORRT PIPELINE",
    title: "1080p@60fps 端侧 16.67ms 延迟预算与双缓冲流水线",
    caption: "逐帧 Base64 上云必死！本地靠硬件解码 + TensorRT Conv-BN-SiLU 算子融合 + maxsize=2 丢弃旧帧，压在 12.5ms 闭环完成。",
    steps: ["NVDEC / VideoToolbox 硬件零拷贝解码", "TensorRT 主干 INT8 + 小球回归头保 FP16", "有界队列满载丢陈旧帧确保实时播报"],
  },

  // === Stage 6 ===
  "paged-attention": {
    type: "paged-attention",
    eyebrow: "VLLM & SERVING",
    title: "Prefill/Decode 分相瓶颈与 PagedAttention KV 显存分页",
    caption: "把连续大块预留改成操作系统式的 16-Token 物理块映射表，彻底消灭 70% KV Cache 内部碎片并支持共享前缀零拷贝。",
    steps: ["Continuous Batching 单步插拔防长请求拖垮", "PagedAttention 非连续块映射压碎片 <4%", "Liveness 与 Readiness 双探针隔离开关"],
  },
  "safety-guardrail": {
    type: "safety-guardrail",
    eyebrow: "AI SAFETY & COMPLIANCE",
    title: "OWASP 防线、租户硬隔离与 PII 本地脱敏还原闭环",
    caption: "身份权限与向量库 tenant_id 过滤全在确定性后端强执行，手机号/身份证出站前自动置换占位符，回传本地内存还原。",
    steps: ["服务端强校验身份与向量库 metadata filter", "出站脱敏替换 [PHONE_1] 防模型见明文", "全链路保留不可篡改合规审计追踪"],
  },
  "rectified-flow": {
    type: "rectified-flow",
    eyebrow: "DIFFUSION & RECTIFIED FLOW",
    title: "Rectified Flow 直线速度场生成 vs 传统曲线扩散",
    caption: "Flux / SD3 / Sora 的速度奥秘：直接在噪声 x₀ 和清晰潜变量 x₁ 间拉直线，拖动步数滑块体会 4–10 步欧拉积分高效抵达。",
    steps: ["3D 时空 VAE 把视频压缩进紧凑潜空间", "直线插值 x_t = (1−t)x₀ + t x₁ 消除弯路", "DiT 预测恒定速度场实现极少步高质量生成"],
  },
  radar: {
    type: "radar",
    eyebrow: "RESEARCH RADAR",
    title: "高信噪比一手信源金字塔与三遍精读过滤雷达",
    caption: "剔除二手夸大营销切片：先三遍读原论文与消融表审计真实贡献，再用极简自建评测集跑真机基准核验效果。",
    steps: ["锁定官方博客、论文原文与 GitHub 发布", "三遍读法直指消融实验与边界条件", "自建验证集复现拒绝榜单刷榜幻觉"],
  },
  capstone: {
    type: "pipeline",
    eyebrow: "EVAL-DRIVEN CAPSTONE",
    title: "30 天评测驱动 (EDD) 四周期工程交付蓝图",
    caption: "从第 1 周建评测黄金集开始，第 2 周跑通基线与 RAG/视觉闭环，第 3 周压测错误博物馆回归，第 4 周容器上线。",
    steps: ["周1：建评测金标基线", "周2：跑通核心推理链", "周3–4：压测错误回归+上线"],
  },
  "vla-chunk": {
    type: "vla-chunk",
    eyebrow: "EMBODIED AI & VLA",
    title: "具身 VLA 动作分块 (Action Chunking) 时序平滑集成",
    caption: "单步输出容易让机械臂高频抖动；VLA 一次预测未来 k=8 步连续轨迹并与历史窗口加权融合，实现流畅抓握与物理世界预测。",
    steps: ["Sim-to-Real 域随机化跨越仿真到真机鸿沟", "扩散策略应对多峰合理抓取路线", "重叠 Chunk 时序加权平滑 7DoF 控制"],
  },
};

const VISUALS = {
  "s1-l1": VISUAL_CATALOG.landscape,
  "s1-l2": VISUAL_CATALOG["sampling-temp"],
  "s1-l3": VISUAL_CATALOG.boundary,
  "s1-l4": VISUAL_CATALOG.prompt,
  "s1-l5": VISUAL_CATALOG.tokenizer,
  "s1-l6": VISUAL_CATALOG["svd-geometry"],

  "s2-l1": VISUAL_CATALOG.code,
  "s2-l2": VISUAL_CATALOG.functions,
  "s2-l3": VISUAL_CATALOG["numpy-broadcast"],
  "s2-l4": VISUAL_CATALOG["data-pipeline"],
  "s2-l5": VISUAL_CATALOG["async-api"],

  "s3-l1": VISUAL_CATALOG["ml-pipeline"],
  "s3-l2": VISUAL_CATALOG["gradient-valley"],
  "s3-l3": VISUAL_CATALOG["sigmoid-cost"],
  "s3-l4": VISUAL_CATALOG["l1-l2-geometry"],
  "s3-l5": VISUAL_CATALOG["pr-roc-imbalance"],
  "s3-l6": VISUAL_CATALOG["gbdt-residual"],

  "s4-l1": VISUAL_CATALOG["residual-backprop"],
  "s4-l2": VISUAL_CATALOG["amp-accum"],
  "s4-l3": VISUAL_CATALOG["depthwise-conv"],
  "s4-l4": VISUAL_CATALOG["qkv-causal"],
  "s4-l5": VISUAL_CATALOG["lora-dpo"],
  "s4-l6": VISUAL_CATALOG["rope-gqa-moe"],
  "s4-l7": VISUAL_CATALOG["grpo-rlvr"],

  "s5-l1": VISUAL_CATALOG["prompt-guard"],
  "s5-l2": VISUAL_CATALOG["hybrid-rrf"],
  "s5-l3": VISUAL_CATALOG.rag,
  "s5-l4": VISUAL_CATALOG.agent,
  "s5-l5": VISUAL_CATALOG.evals,
  "s5-l6": VISUAL_CATALOG["prefix-cache"],
  "s5-l7": VISUAL_CATALOG["context-memory"],
  "s5-l8": VISUAL_CATALOG["mcp-topology"],

  "s7-l1": VISUAL_CATALOG["camera-vit"],
  "s7-l2": VISUAL_CATALOG["yolo-sahi-sam"],
  "s7-l3": VISUAL_CATALOG["pose-one-euro"],
  "s7-l4": VISUAL_CATALOG.tracking,
  "s7-l5": VISUAL_CATALOG.homography,
  "s7-l6": VISUAL_CATALOG["edge-pipeline"],

  "s6-l1": VISUAL_CATALOG["paged-attention"],
  "s6-l2": VISUAL_CATALOG["safety-guardrail"],
  "s6-l3": VISUAL_CATALOG["rectified-flow"],
  "s6-l4": VISUAL_CATALOG.radar,
  "s6-l5": VISUAL_CATALOG.capstone,
  "s6-l6": VISUAL_CATALOG["vla-chunk"],
};

function Landscape() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        AI 能力地图
      </Label>
      {[
        { y: 66, label: "规则系统", color: C.amber, desc: "专家知识" },
        { y: 120, label: "机器学习", color: C.blue, desc: "从数据学习" },
        { y: 174, label: "生成式 AI", color: C.violet, desc: "预测与创作" },
      ].map((item, index) => (
        <g key={item.label}>
          <Box x={42} y={item.y} w={128} h={40} label={item.label} sub={item.desc} color={item.color} />
          <FlowLine d={`M170 ${item.y + 20} C220 ${item.y + 20} 240 130 282 130`} color={item.color} delay={index * 0.3} />
        </g>
      ))}
      <g className="cv-pulse">
        <circle cx={312} cy={130} r={34} fill="rgba(34,211,238,.12)" stroke={C.cyan} strokeWidth={1.4} />
        <Label x={312} y={135} size={16} fill="#e0f2fe" weight={700}>
          AI
        </Label>
      </g>
      <FlowLine d="M348 130 C392 130 404 130 446 130" color={C.green} />
      {[
        { y: 52, label: "识别 / 预测", color: C.green },
        { y: 110, label: "生成内容", color: C.violet },
        { y: 168, label: "自主行动", color: C.rose },
      ].map((item) => (
        <g key={item.label}>
          <Box x={450} y={item.y} w={146} h={38} label={item.label} color={item.color} />
        </g>
      ))}
      <Label x={320} y={240} size={10} fill={C.dim}>
        越往右，系统自主性越强，对评测与安全的要求越高
      </Label>
    </>
  );
}

function Boundary() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        人机能力分工
      </Label>
      <circle cx={232} cy={128} r={82} fill="rgba(96,165,250,.10)" stroke={C.blue} strokeWidth={1.3} />
      <circle cx={392} cy={128} r={82} fill="rgba(52,211,153,.10)" stroke={C.green} strokeWidth={1.3} />
      <Label x={196} y={104} size={11} fill="#bfdbfe" weight={600}>
        AI 擅长
      </Label>
      <Label x={196} y={124} size={9.5} fill={C.dim}>
        规模 · 速度
      </Label>
      <Label x={196} y={140} size={9.5} fill={C.dim}>
        模式匹配
      </Label>
      <Label x={440} y={104} size={11} fill="#bbf7d0" weight={600}>
        人负责
      </Label>
      <Label x={440} y={124} size={9.5} fill={C.dim}>
        目标 · 价值
      </Label>
      <Label x={440} y={140} size={9.5} fill={C.dim}>
        责任 · 例外
      </Label>
      <g className="cv-pulse">
        <ellipse cx={316} cy={128} rx={42} ry={58} fill="rgba(251,191,36,.16)" stroke={C.amber} strokeDasharray="4 4" />
        <Label x={316} y={124} size={10} fill="#fde68a" weight={700}>
          协作区
        </Label>
        <Label x={316} y={140} size={8.5} fill={C.dim}>
          人审 + AI 加速
        </Label>
      </g>
      <Label x={320} y={232} size={10} fill={C.dim}>
        可验证、低风险的任务可以多交给 AI
      </Label>
    </>
  );
}

function Prompt() {
  const blocks = ["角色", "任务", "上下文", "约束", "输出格式"];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        结构化提示词
      </Label>
      {blocks.map((block, index) => (
        <g key={block}>
          <rect
            x={40}
            y={44 + index * 32}
            width={150}
            height={26}
            rx={8}
            fill="rgba(167,139,250,.12)"
            stroke={index === 3 ? C.rose : C.violet}
          />
          <Label x={115} y={62 + index * 32} size={11}>
            {block}
          </Label>
          <FlowLine d={`M196 ${57 + index * 32} C238 ${57 + index * 32} 244 128 268 128`} color={C.violet} delay={index * 0.12} />
        </g>
      ))}
      <g className="cv-pulse">
        <rect x={272} y={92} width={92} height={72} rx={14} fill="rgba(34,211,238,.12)" stroke={C.cyan} strokeWidth={1.4} />
        <Label x={318} y={124} size={12} fill="#e0f2fe" weight={700}>
          模型
        </Label>
        <Label x={318} y={142} size={9} fill={C.dim}>
          理解 + 推理
        </Label>
      </g>
      <FlowLine d="M368 128 C410 128 418 128 448 128" color={C.green} />
      <rect x={452} y={94} width={146} height={68} rx={12} fill="rgba(52,211,153,.10)" stroke={C.green} />
      <Label x={525} y={120} size={11} fill="#bbf7d0" weight={600}>
        可验收的输出
      </Label>
      <Label x={525} y={138} size={9} fill={C.dim}>
        格式 · 引用 · 边界
      </Label>
      <Label x={320} y={232} size={10} fill={C.dim}>
        模糊需求 → 明确输入 → 可检验结果
      </Label>
    </>
  );
}

function CodeVisual() {
  const lines = [
    { text: "def predict(x: float) -> float:", color: C.violet },
    { text: "    z = w @ x + b", color: C.blue },
    { text: "    return sigmoid(z)", color: C.cyan },
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        纯函数、可校验、可复现实验
      </Label>
      <rect x={70} y={46} width={500} height={150} rx={12} fill="rgba(2,6,23,.72)" stroke={C.line} />
      <circle cx={90} cy={64} r={4} fill={C.rose} />
      <circle cx={104} cy={64} r={4} fill={C.amber} />
      <circle cx={118} cy={64} r={4} fill={C.green} />
      {lines.map((line, index) => (
        <text
          key={line.text}
          x={92}
          y={100 + index * 30}
          fontSize={14}
          fill={line.color}
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          className="cv-type"
          style={{ animationDelay: `${index * 0.45}s` }}
        >
          {line.text}
        </text>
      ))}
      <g className="cv-pulse">
        <rect x={92} y={170} width={88} height={18} rx={6} fill="rgba(52,211,153,.18)" />
        <Label x={136} y={183} size={9} fill={C.green}>
          Pydantic ✓
        </Label>
      </g>
      <Label x={320} y={228} size={10} fill={C.dim}>
        隔离环境 + 运行时数据契约：让 AI 代码稳定上线
      </Label>
    </>
  );
}

function Vectors() {
  const points = [
    [420, 78],
    [462, 104],
    [446, 148],
    [388, 108],
    [500, 132],
    [412, 166],
    [510, 82],
    [356, 152],
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        语义向量空间（余弦相似找邻居）
      </Label>
      <line x1={60} y1={206} x2={586} y2={206} stroke={C.line} />
      <line x1={60} y1={46} x2={60} y2={206} stroke={C.line} />
      <Label x={52} y={52} size={9} fill={C.dim} anchor="end">
        dim 2
      </Label>
      <Label x={586} y={224} size={9} fill={C.dim} anchor="end">
        dim 1
      </Label>
      {points.map(([x, y], index) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={5} fill={index < 3 ? C.cyan : C.blue} opacity={index < 3 ? 1 : 0.55} />
      ))}
      <g className="cv-pulse">
        <circle cx={318} cy={110} r={7} fill={C.amber} />
        <circle cx={318} cy={110} r={22} fill="none" stroke={C.amber} strokeDasharray="4 5" opacity={0.8} />
        <Label x={318} y={88} size={10} fill="#fde68a" weight={600}>
          查询
        </Label>
      </g>
      {[
        [420, 78],
        [388, 108],
        [462, 104],
      ].map(([x, y], index) => (
        <line
          key={`link-${x}-${y}`}
          x1={318}
          y1={110}
          x2={x}
          y2={y}
          stroke={C.cyan}
          strokeWidth={1.2}
          strokeDasharray="3 4"
          className="cv-flow"
          style={{ animationDelay: `${index * 0.25}s` }}
        />
      ))}
      <Label x={500} y={196} size={9.5} fill={C.dim}>
        夹角越小 = 语义越相近
      </Label>
      <Label x={320} y={238} size={10} fill={C.dim}>
        向量检索 = 在归一化超球面上找 Top-K 最近邻
      </Label>
    </>
  );
}

function Pipeline() {
  const nodes = ["切分/数据", "特征拟合", "训练模型", "验证调参", "上线评估"];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        END-TO-END ZERO-LEAKAGE PIPELINE
      </Label>
      {nodes.map((node, index) => {
        const x = 36 + index * 118;
        const colors = [C.blue, C.cyan, C.violet, C.amber, C.green];
        return (
          <g key={node}>
            <Box x={x} y={86} w={92} h={64} label={node} sub={`step ${index + 1}`} color={colors[index]} />
            {index < nodes.length - 1 ? (
              <FlowLine d={`M${x + 94} 118 L${x + 114} 118`} color={colors[index + 1]} delay={index * 0.2} />
            ) : null}
          </g>
        );
      })}
      <path d="M128 150 C128 206 512 206 512 150" fill="none" stroke={C.rose} strokeDasharray="5 6" className="cv-flow" />
      <Label x={320} y={202} size={9.5} fill={C.rose}>
        评估坏例回流：增补标注、修正特征、重测基线
      </Label>
      <Label x={320} y={238} size={10} fill={C.dim}>
        仅在训练集内部拟合统计量，验证集调参、测试集只验收一次
      </Label>
    </>
  );
}

function Regression() {
  const pts = [
    [96, 178],
    [132, 164],
    [162, 152],
    [196, 146],
    [226, 128],
    [262, 118],
    [292, 106],
    [330, 96],
    [364, 82],
    [402, 76],
    [438, 62],
    [476, 54],
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        最小化预测残差平方和
      </Label>
      <line x1={60} y1={204} x2={586} y2={204} stroke={C.line} />
      <line x1={60} y1={46} x2={60} y2={204} stroke={C.line} />
      {pts.map(([x, y], index) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={4.5} fill={C.blue} opacity={0.8} style={{ animationDelay: `${index * 0.05}s` }} className="cv-fade" />
      ))}
      <line x1={78} y1={190} x2={520} y2={42} stroke={C.cyan} strokeWidth={2.4} className="cv-draw" strokeDasharray="460" />
      {[
        [196, 146, 196, 158],
        [330, 96, 330, 118],
        [438, 62, 438, 84],
      ].map(([x1, y1, x2, y2]) => (
        <line key={`${x1}-${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.rose} strokeDasharray="3 3" opacity={0.7} />
      ))}
      <Label x={460} y={120} size={9.5} fill={C.rose}>
        残差 e = y − ŷ
      </Label>
      <Label x={320} y={238} size={10} fill={C.dim}>
        最小二乘残差向量与特征子空间严格正交
      </Label>
    </>
  );
}

function Overfit() {
  const pts = [
    [110, 156],
    [150, 128],
    [188, 140],
    [226, 104],
    [264, 118],
    [302, 92],
    [342, 106],
    [382, 78],
    [420, 96],
    [462, 72],
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        偏差（欠拟合）↔ 方差（过拟合）权衡
      </Label>
      <line x1={60} y1={204} x2={586} y2={204} stroke={C.line} />
      <line x1={60} y1={46} x2={60} y2={204} stroke={C.line} />
      <line x1={78} y1={150} x2={520} y2={84} stroke={C.green} strokeWidth={2} strokeDasharray="6 5" />
      <Label x={512} y={72} size={9} fill={C.green} anchor="end">
        泛化规律
      </Label>
      {pts.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={4.5} fill={C.blue} />
      ))}
      <path
        d="M92 160 C110 120 120 180 140 132 C158 92 170 176 190 138 C208 100 218 158 238 104 C254 64 268 150 288 116 C304 84 314 138 334 100 C350 68 362 136 382 84 C398 54 410 124 430 92 C448 62 458 100 470 76"
        fill="none"
        stroke={C.rose}
        strokeWidth={2}
        className="cv-draw cv-wiggle"
      />
      <Label x={508} y={116} size={9} fill={C.rose} anchor="end">
        死记噪声过拟合
      </Label>
      <Label x={320} y={238} size={10} fill={C.dim}>
        训练集分很高、验证集却变差 = 方差过大记住了随机噪声
      </Label>
    </>
  );
}

function Metrics() {
  const cells = [
    { x: 206, y: 70, label: "TP", value: "真正例", color: C.green },
    { x: 342, y: 70, label: "FP", value: "假正例 (误报)", color: C.rose },
    { x: 206, y: 132, label: "FN", value: "假负例 (漏报)", color: C.amber },
    { x: 342, y: 132, label: "TN", value: "真负例", color: C.blue },
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        混淆矩阵四象限拆解
      </Label>
      <Label x={272} y={54} size={9.5} fill={C.dim}>
        预测为正
      </Label>
      <Label x={408} y={54} size={9.5} fill={C.dim}>
        预测为负
      </Label>
      <Label x={180} y={106} size={9.5} fill={C.dim} anchor="end">
        实际为正
      </Label>
      <Label x={180} y={168} size={9.5} fill={C.dim} anchor="end">
        实际为负
      </Label>
      {cells.map((cell, index) => (
        <g key={cell.label} className="cv-fade" style={{ animationDelay: `${index * 0.15}s` }}>
          <rect x={cell.x} y={cell.y} width={124} height={50} rx={10} fill="rgba(15,23,42,.85)" stroke={cell.color} strokeWidth={1.3} />
          <Label x={cell.x + 62} y={cell.y + 22} size={13} fill={cell.color} weight={700}>
            {cell.label}
          </Label>
          <Label x={cell.x + 62} y={cell.y + 39} size={9} fill={C.dim}>
            {cell.value}
          </Label>
        </g>
      ))}
      <Label x={320} y={216} size={10} fill={C.dim}>
        Precision = TP / (TP + FP) · Recall = TP / (TP + FN)
      </Label>
      <Label x={320} y={238} size={10} fill={C.dim}>
        不要看单个虚高 Accuracy，先看误报与漏报分布
      </Label>
    </>
  );
}

function Neural() {
  const layers = [
    { x: 92, ys: [70, 118, 166], color: C.blue },
    { x: 232, ys: [54, 96, 138, 180], color: C.violet },
    { x: 372, ys: [70, 118, 166], color: C.cyan },
    { x: 512, ys: [96, 150], color: C.green },
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        前向计算与误差反向传播
      </Label>
      {layers.slice(0, -1).map((layer, layerIndex) =>
        layer.ys.map((y1) =>
          layers[layerIndex + 1].ys.map((y2) => (
            <line
              key={`${layerIndex}-${y1}-${y2}`}
              x1={layer.x + 14}
              y1={y1}
              x2={layers[layerIndex + 1].x - 14}
              y2={y2}
              stroke={C.line}
              strokeWidth={0.8}
              opacity={0.75}
            />
          )),
        ),
      )}
      {layers.map((layer, layerIndex) => (
        <g key={`layer-${layerIndex}`}>
          {layer.ys.map((y, nodeIndex) => (
            <g key={`${layerIndex}-${y}`}>
              <circle
                cx={layer.x}
                cy={y}
                r={13}
                fill="rgba(15,23,42,.95)"
                stroke={layer.color}
                strokeWidth={1.6}
                className={layerIndex === 1 && nodeIndex === 2 ? "cv-pulse" : ""}
              />
              <circle cx={layer.x} cy={y} r={4} fill={layer.color} />
            </g>
          ))}
        </g>
      ))}
      <path d="M92 166 C160 210 240 210 320 190 C400 170 460 130 512 150" fill="none" stroke={C.rose} strokeDasharray="5 6" className="cv-flow" opacity={0.7} />
      <Label x={302} y={220} size={9.5} fill={C.rose}>
        梯度链式回传
      </Label>
      <Label x={320} y={242} size={9.5} fill={C.dim}>
        逐层非线性变换抽象出高阶语义特征
      </Label>
    </>
  );
}

function Training() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        TRAINING LOOP
      </Label>
      <circle cx={320} cy={132} r={78} fill="none" stroke={C.line} strokeDasharray="5 8" />
      {[
        { x: 320, y: 54, label: "前向", color: C.blue },
        { x: 398, y: 132, label: "损失", color: C.amber },
        { x: 320, y: 210, label: "反向", color: C.rose },
        { x: 242, y: 132, label: "更新", color: C.green },
      ].map((node) => (
        <g key={node.label}>
          <circle cx={node.x} cy={node.y} r={27} fill="rgba(15,23,42,.95)" stroke={node.color} strokeWidth={1.4} />
          <Label x={node.x} y={node.y + 4} size={10.5} fill="#e2e8f0" weight={600}>
            {node.label}
          </Label>
        </g>
      ))}
      <g className="cv-orbit">
        <circle cx={320} cy={54} r={5} fill={C.cyan} />
      </g>
      <Label x={320} y={136} size={11} fill={C.dim}>
        每个 step 重复
      </Label>
      <Label x={320} y={242} size={9.5} fill={C.dim}>
        optimizer.zero_grad → forward → loss → backward → step
      </Label>
    </>
  );
}

function Cnn() {
  const cells = [];
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const shade = (row * 8 + col) % 5;
      cells.push(
        <rect
          key={`${row}-${col}`}
          x={48 + col * 18}
          y={62 + row * 18}
          width={16}
          height={16}
          rx={2}
          fill={["#1e3a8a", "#1d4ed8", "#2563eb", "#3b82f6", "#60a5fa"][shade]}
          opacity={0.75}
        />,
      );
    }
  }
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        CONVOLUTION
      </Label>
      {cells}
      <g className="cv-kernel">
        <rect x={46} y={60} width={56} height={56} rx={4} fill="none" stroke={C.amber} strokeWidth={2.4} />
        <rect x={48} y={62} width={16} height={16} fill={C.amber} opacity={0.25} />
        <rect x={66} y={62} width={16} height={16} fill={C.amber} opacity={0.25} />
        <rect x={84} y={62} width={16} height={16} fill={C.amber} opacity={0.25} />
      </g>
      <FlowLine d="M214 118 L250 118" color={C.cyan} />
      {[0, 1, 2, 3, 4].map((index) => (
        <rect
          key={index}
          x={262 + index * 22}
          y={94}
          width={18}
          height={48}
          rx={3}
          fill={["#0891b2", "#06b6d4", "#22d3ee", "#67e8f9", "#a5f3fc"][index]}
          opacity={0.7}
        />
      ))}
      <FlowLine d="M376 118 L410 118" color={C.violet} />
      <Box x={416} y={88} w={78} h={56} label="池化" sub="降采样" color={C.violet} />
      <FlowLine d="M498 118 L524 118" color={C.green} />
      <Box x={528} y={88} w={62} h={56} label="分类" sub="softmax" color={C.green} />
      <Label x={320} y={228} size={9.5} fill={C.dim}>
        局部感受野 → 参数共享 → 层级特征
      </Label>
    </>
  );
}

function Alignment() {
  const stages = [
    { x: 58, label: "预训练", sub: "世界知识", color: C.blue, width: 0.9 },
    { x: 232, label: "SFT", sub: "跟随指令", color: C.violet, width: 0.72 },
    { x: 406, label: "RLHF / DPO", sub: "人类偏好", color: C.green, width: 0.56 },
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        从「会补全」到「会安全准确回答」
      </Label>
      {stages.map((stage, index) => (
        <g key={stage.label}>
          <rect x={stage.x} y={54} width={154} height={62} rx={12} fill="rgba(15,23,42,.9)" stroke={stage.color} />
          <Label x={stage.x + 77} y={80} size={12} fill="#e2e8f0" weight={600}>
            {stage.label}
          </Label>
          <Label x={stage.x + 77} y={98} size={9.5} fill={C.dim}>
            {stage.sub}
          </Label>
          {index < stages.length - 1 ? <FlowLine d={`M${stage.x + 158} 85 L${stage.x + 168} 85`} color={stage.color} /> : null}
        </g>
      ))}
      {stages.map((stage) => (
        <g key={`bar-${stage.label}`}>
          <rect x={stage.x} y={142} width={154} height={8} rx={4} fill="#1e293b" />
          <rect x={stage.x} y={142} width={154 * stage.width} height={8} rx={4} fill={stage.color} className="cv-bar" />
        </g>
      ))}
      <Label x={320} y={208} size={10} fill={C.dim}>
        对齐不是「灌新知识」，而是塑造风格、拒绝边界与可靠性
      </Label>
    </>
  );
}

function Rag() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        CONTEXTUAL RETRIEVAL & TWO-STAGE RERANKING
      </Label>
      <Box x={28} y={96} w={92} h={58} label="问题" sub="query" color={C.amber} />
      <FlowLine d="M122 125 L162 125" color={C.amber} />
      <Box x={164} y={96} w={100} h={58} label="语境检索" sub="上下文增强块" color={C.cyan} />
      <FlowLine d="M266 125 C294 125 294 72 322 72" color={C.cyan} />
      <FlowLine d="M266 125 L322 125" color={C.cyan} delay={0.2} />
      <FlowLine d="M266 125 C294 125 294 178 322 178" color={C.cyan} delay={0.4} />
      {[
        { y: 52, label: "证据 A" },
        { y: 105, label: "证据 B" },
        { y: 158, label: "证据 C" },
      ].map((doc) => (
        <g key={doc.label}>
          <rect x={326} y={doc.y} width={82} height={40} rx={8} fill="rgba(34,211,238,.10)" stroke={C.cyan} opacity={0.85} />
          <Label x={367} y={doc.y + 25} size={9.5}>
            {doc.label}
          </Label>
        </g>
      ))}
      <FlowLine d="M410 125 L444 125" color={C.violet} />
      <Box x={446} y={96} w={74} h={58} label="Rerank" sub="+ LLM" color={C.violet} />
      <FlowLine d="M522 125 L552 125" color={C.green} />
      <rect x={554} y={96} width={58} height={58} rx={10} fill="rgba(52,211,153,.12)" stroke={C.green} />
      <Label x={583} y={120} size={10} fill="#bbf7d0" weight={600}>
        答案
      </Label>
      <Label x={583} y={138} size={8} fill={C.dim}>
        [1][2]引用
      </Label>
      <Label x={320} y={232} size={9.5} fill={C.dim}>
        切块前置语境 + Cross-Encoder 精排 + 强制行内证据标注决定 RAG 上限
      </Label>
    </>
  );
}

function Agent() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        AGENT TOOL LOOP & CIRCUIT BREAKER
      </Label>
      <circle cx={320} cy={132} r={82} fill="none" stroke={C.line} strokeDasharray="5 8" />
      <g className="cv-pulse">
        <circle cx={320} cy={132} r={38} fill="rgba(167,139,250,.14)" stroke={C.violet} strokeWidth={1.5} />
        <Label x={320} y={128} size={12} fill="#ede9fe" weight={700}>
          LLM
        </Label>
        <Label x={320} y={145} size={8.5} fill={C.dim}>
          规划
        </Label>
      </g>
      {[
        { x: 320, y: 48, label: "目标", color: C.amber },
        { x: 408, y: 132, label: "调用工具", color: C.cyan },
        { x: 320, y: 216, label: "观察结果", color: C.green },
        { x: 232, y: 132, label: "熔断边界", color: C.rose },
      ].map((node) => (
        <g key={node.label}>
          <circle cx={node.x} cy={node.y} r={26} fill="rgba(15,23,42,.95)" stroke={node.color} />
          <Label x={node.x} y={node.y + 4} size={9} fill="#e2e8f0">
            {node.label}
          </Label>
        </g>
      ))}
      <g className="cv-orbit">
        <circle cx={320} cy={48} r={5} fill={C.cyan} />
      </g>
      <Label x={320} y={248} size={9} fill={C.dim}>
        Schema 防呆、幂等键保护、步数上限熔断、人工确认一个不能少
      </Label>
    </>
  );
}

function Deploy() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        SSE STREAMING & CONCURRENCY RETRY
      </Label>
      <Box x={26} y={92} w={92} h={62} label="客户端" sub="SSE 流式接收" color={C.blue} />
      <FlowLine d="M120 123 L166 123" color={C.blue} />
      <Box x={168} y={92} w={104} h={62} label="Semaphore" sub="并发信号量上限" color={C.cyan} />
      <FlowLine d="M274 123 L318 123" color={C.cyan} />
      <Box x={320} y={92} w={106} h={62} label="抖动退避" sub="防 429 惊群重试" color={C.violet} />
      <FlowLine d="M428 123 L468 123" color={C.amber} />
      <Box x={470} y={92} w={132} h={62} label="大模型 API" sub="极低 TTFT 首字" color={C.green} />
      <Label x={320} y={214} size={9.5} fill={C.dim}>
        环境变量隔离 Key，异步限流跑批 + 逐字流式渲染降等待感
      </Label>
    </>
  );
}

function Radar() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        HIGH-SIGNAL RESEARCH RADAR
      </Label>
      {[82, 58, 34].map((r) => (
        <circle key={r} cx={320} cy={132} r={r} fill="none" stroke={C.line} />
      ))}
      <line x1={320} y1={50} x2={320} y2={214} stroke={C.line} />
      <line x1={238} y1={132} x2={402} y2={132} stroke={C.line} />
      <g className="cv-radar">
        <path d="M320 132 L320 50 A82 82 0 0 1 378 74 Z" fill="rgba(34,211,238,.22)" stroke={C.cyan} strokeWidth={1} />
      </g>
      {[
        { x: 366, y: 96, label: "代码仓", color: C.blue },
        { x: 274, y: 88, label: "论文", color: C.violet },
        { x: 286, y: 174, label: "消融", color: C.green },
        { x: 380, y: 170, label: "实测", color: C.amber },
      ].map((blip, index) => (
        <g key={blip.label} className="cv-pulse" style={{ animationDelay: `${index * 0.4}s` }}>
          <circle cx={blip.x} cy={blip.y} r={6} fill={blip.color} />
          <Label x={blip.x} y={blip.y - 10} size={8} fill={blip.color}>
            {blip.label}
          </Label>
        </g>
      ))}
      <Label x={320} y={238} size={9.5} fill={C.dim}>
        三遍精读论文，盯死消融实验与实机复现，拒绝二手营销焦虑
      </Label>
    </>
  );
}

function TokenizerVisual() {
  return (
    <>
      <Label x={320} y={24} size={10.5} fill={C.dim}>
        UTF-8 BYTES → BPE MERGES → TOKEN IDS
      </Label>
      <Box x={44} y={62} w={132} h={52} label='"strawberry"' sub="原始字符串 (10 字符)" color={C.blue} />
      <FlowLine d="M 176 88 L 236 88" color={C.cyan} />
      <Box x={236} y={54} w={172} h={68} label="[str] [aw] [berry]" sub="BPE 高频子词合并 (3 Tokens)" color={C.amber} />
      <FlowLine d="M 408 88 L 466 88" color={C.violet} />
      <Box x={466} y={62} w={130} h={52} label="[496, 675, 15717]" sub="词表整数 ID 序列" color={C.violet} />
      {[
        { x: 130, text: "英文 ~4 字符/Token", color: C.green },
        { x: 320, text: "中文 ~0.6-1.2 字/Token", color: C.cyan },
        { x: 510, text: "模型只见 ID 不见字母", color: C.rose },
      ].map((pill) => (
        <g key={pill.text}>
          <rect x={pill.x - 76} y={162} width={152} height={34} rx={17} fill="rgba(15,23,42,.82)" stroke={pill.color} />
          <Label x={pill.x} y={183} size={10} fill={pill.color}>
            {pill.text}
          </Label>
        </g>
      ))}
      <Label x={320} y={236} size={9.5} fill={C.dim}>
        分词粒度直接决定算术表现、多语言成本与上下文有效容量
      </Label>
    </>
  );
}

function TrackingVisual() {
  const pts = [
    [92, 178],
    [158, 134],
    [228, 102],
    [300, 92],
    [372, 106],
    [442, 144],
    [496, 186],
  ];
  return (
    <>
      <Label x={320} y={24} size={10.5} fill={C.dim}>
        KALMAN PREDICTION + BYTETRACK + BALL TRAJECTORY
      </Label>
      <rect x={54} y={44} width={532} height={164} rx={12} fill="rgba(15,23,42,.6)" stroke={C.line} />
      <line x1={84} y1={188} x2={556} y2={188} stroke={C.blue} strokeWidth={2} />
      <line x1={320} y1={164} x2={320} y2={188} stroke={C.cyan} strokeWidth={2.5} />
      <path d="M 92 178 Q 296 12, 496 186" fill="none" stroke={C.amber} strokeWidth={2.2} strokeDasharray="6 4" className="cv-flow" />
      {pts.map(([x, y], idx) => (
        <circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r={idx === pts.length - 1 ? 7 : 4.5}
          fill={idx === 3 ? "none" : C.amber}
          stroke={C.rose}
          strokeWidth={1.6}
        />
      ))}
      <rect x={96} y={108} width={48} height={76} rx={6} fill="none" stroke={C.green} strokeWidth={1.6} />
      <Label x={120} y={101} size={9.5} fill={C.green}>
        ID #1 (0.94)
      </Label>
      <rect x={476} y={104} width={50} height={80} rx={6} fill="none" stroke={C.violet} strokeWidth={1.6} />
      <Label x={501} y={97} size={9.5} fill={C.violet}>
        ID #2 (遮挡重联)
      </Label>
      <Label x={320} y={236} size={9.5} fill={C.dim}>
        卡尔曼状态外推补全高速漏检帧，高低置信度二次匹配锁定运动员身份
      </Label>
    </>
  );
}

function HomographyVisual() {
  return (
    <>
      <Label x={160} y={32} size={10.5} fill={C.cyan}>
        广播斜拍视角 (像素坐标 u, v)
      </Label>
      <polygon points="92,76 228,76 268,188 52,188" fill="rgba(34,211,238,.09)" stroke={C.cyan} strokeWidth={1.8} />
      <line x1={72} y1={132} x2={248} y2={132} stroke={C.line} strokeWidth={1.4} />
      <circle cx={196} cy={156} r={6} fill={C.amber} />
      <circle cx={124} cy={98} r={5} fill={C.rose} />

      <FlowLine d="M 278 132 L 366 132" color={C.amber} width={2} />
      <Box x={286} y={82} w={72} h={34} label="H (3×3)" color={C.amber} />

      <Label x={482} y={32} size={10.5} fill={C.green}>
        2D 战术俯视图 (真实球台坐标 X, Y)
      </Label>
      <rect x={392} y={56} width={180} height={144} rx={6} fill="rgba(52,211,153,.09)" stroke={C.green} strokeWidth={1.8} />
      <line x1={392} y1={128} x2={572} y2={128} stroke={C.green} strokeDasharray="4 3" />
      <line x1={482} y1={56} x2={482} y2={200} stroke={C.line} />
      <circle cx={518} cy={162} r={6.5} fill={C.amber} />
      <circle cx={444} cy={88} r={5.5} fill={C.rose} />
      <Label x={320} y={236} size={9.5} fill={C.dim}>
        单应性矩阵消除透视畸变，精确产出落点九宫格热力图与回合路线
      </Label>
    </>
  );
}

const SVG_ONLY_RENDERERS = {
  landscape: Landscape,
  boundary: Boundary,
  prompt: Prompt,
  code: CodeVisual,
  vectors: Vectors,
  pipeline: Pipeline,
  regression: Regression,
  overfit: Overfit,
  metrics: Metrics,
  neural: Neural,
  training: Training,
  cnn: Cnn,
  alignment: Alignment,
  rag: Rag,
  agent: Agent,
  deploy: Deploy,
  radar: Radar,
  tokenizer: TokenizerVisual,
  tracking: TrackingVisual,
  homography: HomographyVisual,
};

const RICH_RENDERERS = {
  "svd-geometry": SvdGeometryVisual,
  "sampling-temp": SamplingTempVisual,
  "cross-entropy": CrossEntropyVisual,
  "numpy-broadcast": NumpyBroadcastVisual,
  "gradient-valley": GradientValleyVisual,
  "sigmoid-cost": SigmoidCostVisual,
  "l1-l2-geometry": L1L2GeometryVisual,
  "pr-roc-imbalance": PrRocImbalanceVisual,
  "gbdt-residual": GbdtResidualVisual,
  "residual-backprop": ResidualBackpropVisual,
  "amp-accum": AmpAccumVisual,
  "depthwise-conv": DepthwiseConvVisual,
  "qkv-causal": QkvCausalVisual,
  "lora-dpo": LoraDpoVisual,
  "rope-gqa-moe": RopeGqaMoeVisual,
  "grpo-rlvr": GrpoRlvrVisual,
  "hybrid-rrf": HybridRrfVisual,
  "prefix-cache": PrefixCacheVisual,
  "context-memory": ContextMemoryVisual,
  "mcp-topology": McpTopologyVisual,
  "camera-vit": CameraVitVisual,
  "yolo-sahi-sam": YoloSahiSamVisual,
  "pose-one-euro": PoseOneEuroVisual,
  "rectified-flow": RectifiedFlowVisual,
  "vla-chunk": VlaChunkVisual,
  "paged-attention": PagedAttentionVisual,
  "edge-pipeline": EdgePipelineVisual,
  "safety-guardrail": SafetyGuardrailVisual,
};

export function isSupportedVisualType(type) {
  return Boolean(SVG_ONLY_RENDERERS[type] || RICH_RENDERERS[type]);
}

function VisualBody({ visual }) {
  const RichComp = RICH_RENDERERS[visual.type];
  if (RichComp) return <RichComp />;

  const SvgComp = SVG_ONLY_RENDERERS[visual.type];
  if (!SvgComp) return null;
  return (
    <svg viewBox="0 0 640 260" role="img" aria-label={visual.title}>
      <SvgComp />
    </svg>
  );
}

function VisualCard({ visual, inline = false }) {
  const [playing, setPlaying] = useState(true);
  if (!visual) return null;

  return (
    <section
      className={`concept-visual ${inline ? "is-inline" : ""} ${playing ? "" : "cv-paused"}`.trim()}
      aria-label={visual.title}
    >
      <div className="cv-head">
        <div>
          <p className="eyebrow">{visual.eyebrow}</p>
          <h3>{visual.title}</h3>
        </div>
        <button
          type="button"
          className="cv-toggle"
          onClick={() => setPlaying((value) => !value)}
          aria-label={playing ? "暂停动画" : "播放动画"}
        >
          {playing ? <Pause size={13} /> : <Play size={13} />}
          {playing ? "暂停动画" : "播放动画"}
        </button>
      </div>
      <div className="cv-stage">
        <VisualBody visual={visual} />
      </div>
      <p className="cv-caption">{visual.caption}</p>
      {visual.steps?.length ? (
        <ol className="cv-steps">
          {visual.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

export function InlineConceptVisual({ visualKey }) {
  const visual = VISUAL_CATALOG[String(visualKey || "").trim()];
  if (!visual) return null;
  return <VisualCard visual={visual} inline />;
}

export { VISUALS };

export default function ConceptVisual({ lessonId }) {
  const visual = VISUALS[lessonId];
  if (!visual) return null;
  return <VisualCard visual={visual} />;
}
