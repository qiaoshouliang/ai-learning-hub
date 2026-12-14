import { useState } from "react";
import { Pause, Play } from "lucide-react";

const VISUALS = {
  "s1-l1": {
    type: "landscape",
    eyebrow: "AI LANDSCAPE",
    title: "AI 的三条路线",
    caption: "规则系统把人的知识写成条件；机器学习从数据里找规律；生成式 AI 则在预测下一个最可能的内容。",
    steps: ["规则：人写判断逻辑", "学习：数据决定参数", "生成：逐步预测下一个 token"],
  },
  "s1-l2": {
    type: "probability",
    eyebrow: "NEXT TOKEN",
    title: "大模型在预测下一个词",
    caption: "模型输出的不是「查到的答案」，而是一组概率分布。采样策略、上下文和训练数据共同影响结果。",
    steps: ["输入被切成 token", "模型计算候选概率", "采样出一个 token 并继续"],
  },
  "s1-l3": {
    type: "boundary",
    eyebrow: "HUMAN + AI",
    title: "能力边界与协作区",
    caption: "AI 擅长规模、速度和模式匹配；人负责目标、价值判断与最终责任。真正的价值在交集。",
    steps: ["先判断任务是否可验证", "高风险环节保留人工复核", "把 AI 当协作者而非权威"],
  },
  "s1-l4": {
    type: "prompt",
    eyebrow: "PROMPT CONTRACT",
    title: "把需求变成可执行任务契约",
    caption: "角色、任务、上下文分隔符、边界示例和验收标准越清晰，模型输出的条件概率分布就越收敛。",
    steps: ["隔离指令与原始数据", "提供含边界反例的 Few-shot", "约定输出格式与自检标准"],
  },
  "s1-l5": {
    type: "tokenizer",
    eyebrow: "TOKENIZATION & BPE",
    title: "文本如何被切成字节与子词 Token",
    caption: "大模型看不见单个字母，只能看见词表编号。UTF-8 字节流经 BPE 高频合并，决定了多语言压缩率与字符推理边界。",
    steps: ["文本编码为 UTF-8 字节序列", "BPE 迭代合并高频相邻对", "映射为整数 Token ID 送入模型"],
  },
  "s1-l6": {
    type: "vectors",
    eyebrow: "MATH INTUITION",
    title: "向量投影、交叉熵与梯度场",
    caption: "线性代数决定空间几何表示，信息论交叉熵衡量预测分布差距，微积分梯度指引参数沿最陡方向下降。",
    steps: ["点积衡量高维特征方向一致性", "交叉熵重罚自信的错误预测", "沿负梯度方向迭代逼近低谷"],
  },
  "s2-l1": {
    type: "code",
    eyebrow: "PYTHON",
    title: "从一行代码到可复用逻辑",
    caption: "变量保存状态，条件做分支，循环处理批量数据。AI 工程的第一层能力是把想法写成可重复运行的代码。",
    steps: ["先让代码跑起来", "再用函数封装逻辑", "最后补上异常与测试"],
  },
  "s2-l2": {
    type: "code",
    eyebrow: "FUNCTIONS",
    title: "用函数组织 AI 代码",
    caption: "输入、处理、输出。把数据加载、预处理、推理和评估拆成独立函数，才能定位问题和复用。",
    steps: ["一个函数只做一件事", "用参数替代硬编码", "让返回值可测试"],
  },
  "s2-l3": {
    type: "vectors",
    eyebrow: "VECTOR THINKING",
    title: "一次计算一整批数据",
    caption: "NumPy 把循环交给底层向量化实现。矩阵形状对齐，是所有深度学习代码的基本功。",
    steps: ["标量 → 向量 → 矩阵", "关注 shape 与广播", "避免 Python 层逐元素循环"],
  },
  "s2-l4": {
    type: "pipeline",
    eyebrow: "DATA PIPELINE",
    title: "真实数据永远是脏的",
    caption: "缺失值、重复、异常、类型错误和统计泄漏。先切分数据集再拟合统计量，是可靠建模的第一铁律。",
    steps: ["先做五步数据体检画像", "先切分训练/验证/测试集", "仅用训练集统计量变换全链路"],
  },
  "s2-l5": {
    type: "deploy",
    eyebrow: "ASYNC & STREAMING API",
    title: "异步并发限流与 SSE 流式解码",
    caption: "生产代码通过信号量控制并发吞吐，用 SSE 流式块压缩首字等待，并用指数退避抵御限流抖动。",
    steps: ["环境变量隔离密钥与端点", "SSE 流式增量渲染降低 TTFT", "Semaphore 并发限流 + 退避重试"],
  },
  "s3-l1": {
    type: "pipeline",
    eyebrow: "ML PIPELINE",
    title: "机器学习的一条完整流水线",
    caption: "数据 → 特征 → 模型 → 预测 → 评估。任何一环出问题，最终指标都不可信。",
    steps: ["定义标签与特征", "只在训练集上拟合", "用验证集调参、测试集验收"],
  },
  "s3-l2": {
    type: "regression",
    eyebrow: "LINEAR REGRESSION",
    title: "拟合一条能预测的线",
    caption: "训练就是不断调整参数，让预测值与真实值的误差变小。残差告诉你模型还差在哪里。",
    steps: ["初始化参数", "计算预测与损失", "沿梯度方向更新"],
  },
  "s3-l3": {
    type: "classification",
    eyebrow: "CLASSIFICATION",
    title: "从分数到概率再到决策",
    caption: "逻辑回归把线性分数压到 0–1，再用阈值做分类。阈值的选择取决于漏判和误判的代价。",
    steps: ["线性打分", "Sigmoid 转概率", "按业务代价选阈值"],
  },
  "s3-l4": {
    type: "overfit",
    eyebrow: "GENERALIZATION",
    title: "模型太聪明，反而考不好",
    caption: "过度灵活的模型会记住训练集的噪声。正则化、早停和更多数据，都是在约束这种记忆。",
    steps: ["观察训练/验证曲线", "验证集变差就停", "用正则化限制复杂度"],
  },
  "s3-l5": {
    type: "metrics",
    eyebrow: "CONFUSION MATRIX",
    title: "准确率 99% 也可能是坏模型",
    caption: "类别不平衡时，准确率与 ROC-AUC 都会掩盖误报。精确率、召回率、PR-AUC 与严格防泄漏才是试金石。",
    steps: ["极度不平衡优先看 PR-AUC", "按业务损益设定决策阈值", "排查时间穿越与同源实体泄漏"],
  },
  "s3-l6": {
    type: "classification",
    eyebrow: "GBDT & UNSUPERVISED",
    title: "梯度提升树与高维流形聚类",
    caption: "GBDT 在函数空间沿负梯度逐棵拟合残差，统治结构化表格；聚类与 UMAP/PCA 则揭示无标签数据的内在几何结构。",
    steps: ["决策树递归切分特征空间", "Boosting 逐轮修正前序残差", "SHAP 归因解释 + PCA/聚类探索"],
  },
  "s4-l1": {
    type: "neural",
    eyebrow: "NEURAL NETWORK",
    title: "前向传播与反向传播",
    caption: "前向传播算出预测，损失函数衡量差距，反向传播把误差按链式法则传回每一层参数。",
    steps: ["输入经过多层变换", "损失衡量预测差距", "梯度回传并更新权重"],
  },
  "s4-l2": {
    type: "training",
    eyebrow: "TRAINING LOOP",
    title: "一个训练循环的四个动作",
    caption: "前向、损失、反向、更新。每个 epoch 重复这套动作，模型才逐步从数据中学习。",
    steps: ["forward：计算输出", "loss：衡量误差", "backward + step：更新参数"],
  },
  "s4-l3": {
    type: "cnn",
    eyebrow: "CONVOLUTION",
    title: "卷积核在图像上滑动",
    caption: "同一个卷积核扫过整张图，提取局部特征。堆叠多层后，边缘会组合成纹理、部件和物体。",
    steps: ["卷积核提取局部模式", "池化降低空间尺寸", "多层堆叠形成语义特征"],
  },
  "s4-l4": {
    type: "attention",
    eyebrow: "SELF-ATTENTION",
    title: "每个 token 都在看其他 token",
    caption: "Query 与 Key 计算相关性，再对 Value 加权求和。注意力让模型直接建立长距离依赖。",
    steps: ["Q 与 K 计算相似度", "Softmax 得到权重", "对 V 加权求和"],
  },
  "s4-l5": {
    type: "alignment",
    eyebrow: "ALIGNMENT",
    title: "预训练之后，还要教它怎么回答",
    caption: "SFT 学会跟随指令格式，RLHF 与 DPO 对齐人类偏好，LoRA/QLoRA 则以低秩增量实现低显存领域适配。",
    steps: ["预训练海量语料压缩世界知识", "SFT 掩码训练遵循指令格式", "DPO/RLHF 对齐偏好与安全边界"],
  },
  "s4-l6": {
    type: "moe",
    eyebrow: "MODERN LLM ARCHITECTURE",
    title: "RoPE、GQA/KV Cache、FlashAttention 与 MoE",
    caption: "分组查询注意力压缩 KV 显存，FlashAttention 消除显存读写墙，稀疏 MoE 让总参数扩大而单次激活成本恒定。",
    steps: ["RoPE 旋转编码注入相对位置", "GQA/MLA 大幅压缩 KV Cache", "MoE 门控路由稀疏激活专家子网"],
  },
  "s4-l7": {
    type: "alignment",
    eyebrow: "REASONING & RLVR",
    title: "测试时计算扩展与 GRPO 强化推理",
    caption: "通过代码单测与数学真值提供零歧义可验证奖励（RLVR），GRPO 组内相对优势驱动模型自发涌现反思与回溯。",
    steps: ["同一问题采样一组推理轨迹", "用确定性验证器客观打分", "GRPO 组内归一化优势更新策略"],
  },
  "s5-l1": {
    type: "prompt",
    eyebrow: "PROMPT ENGINEERING",
    title: "结构化提示词与注入防御",
    caption: "把系统指令、用户输入和外部资料分层，明确不可信内容，才能降低提示词注入风险。",
    steps: ["系统规则与用户输入分离", "外部文档标注为不可信", "输出前做校验与兜底"],
  },
  "s5-l2": {
    type: "vectors",
    eyebrow: "EMBEDDING",
    title: "让机器理解「意思相近」",
    caption: "文本被映射成高维向量，语义相近的内容距离更近。检索就是在向量空间里找邻居。",
    steps: ["文本转向量", "计算余弦相似度", "返回 Top-K 邻居"],
  },
  "s5-l3": {
    type: "rag",
    eyebrow: "RAG",
    title: "先检索，再生成",
    caption: "RAG 把外部知识放进上下文：切分、向量化、召回、重排，最后让模型基于证据回答并给出引用。",
    steps: ["文档切分并建立索引", "按问题召回相关片段", "基于证据生成并标注引用"],
  },
  "s5-l4": {
    type: "agent",
    eyebrow: "AGENT LOOP",
    title: "规划 → 调用工具 → 观察结果",
    caption: "Agent 把模型从「会说」变成「会做」。关键是工具权限、失败重试和人类确认边界。",
    steps: ["拆解目标并规划步骤", "选择工具并传入参数", "观察结果后继续或停止"],
  },
  "s5-l5": {
    type: "metrics",
    eyebrow: "EVALUATION",
    title: "没有度量，就没有优化",
    caption: "离线评测集、在线指标、人工评审和失败案例库，共同构成 AI 产品的可观测性。",
    steps: ["建立覆盖真实任务的评测集", "记录延迟、成本与失败率", "把 bad case 回流成测试"],
  },
  "s5-l6": {
    type: "deploy",
    eyebrow: "COST & LATENCY",
    title: "在效果、成本与延迟之间取舍",
    caption: "静态指令置顶命中 Prefix Cache、大小模型级联路由与 INT4/FP8 量化，把昂贵原型变成可持续产品。",
    steps: ["固定系统前缀复用 KV Cache", "简单请求路由至轻量快模型", "量化压测并核算自托管盈亏点"],
  },
  "s5-l7": {
    type: "rag",
    eyebrow: "CONTEXT ENGINEERING",
    title: "稀缺注意力预算与分层记忆架构",
    caption: "上下文不是无限垃圾桶。即时按需检索、工具输出裁剪、结构化摘要压缩与长期三元记忆共同对抗上下文腐烂。",
    steps: ["轻量索引指引按需读取资料", "长链路定期裁剪工具冗余输出", "情景/语义/程序记忆分层持久化"],
  },
  "s5-l8": {
    type: "agent",
    eyebrow: "MCP & MULTI-AGENT",
    title: "MCP 开放连接协议与多智能体编排",
    caption: "MCP 统一 Host-Client-Server 工具与资源接口，Skills 按需渐进加载，多智能体以隔离上下文并行协作。",
    steps: ["MCP 标准化接入外部工具与资源", "Skills 元数据按需唤醒专业 SOP", "主从派单与独立验证抑制级联误差"],
  },
  "s7-l1": {
    type: "cnn",
    eyebrow: "VISION BACKBONES",
    title: "从相机高速成像到 ViT / DINOv2 特征",
    caption: "短快门高帧率锁住高速运动细节，卷积局部归纳偏置与 ViT 全局 Patch 注意力共同构建通用视觉表征。",
    steps: ["畸变校正与高帧率运动防糊", "CNN 局部金字塔或 ViT 切块编码", "几何增强同步变换框与关键点"],
  },
  "s7-l2": {
    type: "image",
    eyebrow: "DETECTION & SAM 2",
    title: "实时目标检测与流式视频记忆分割",
    caption: "YOLO 与 RT-DETR 高速定位球与球员，SAHI 切片攻克远景微小目标，SAM 2 记忆银行跨帧维持精确掩码。",
    steps: ["多尺度特征图回归框与类别", "CIoU 损失与匈牙利匹配/NMS", "SAM 2 时空记忆银行跨帧分割"],
  },
  "s7-l3": {
    type: "neural",
    eyebrow: "POSE & BIOMECHANICS",
    title: "人体骨骼关键点与挥拍生物力学",
    caption: "热图与 SimCC 子像素定位人体关节，一欧元自适应滤波平滑高速动作抖动，实时解算关节角度与重心转移。",
    steps: ["检测人体框并定位骨骼关键点", "One-Euro 滤波兼顾防抖与低延迟", "向量几何解算关节角速度与发力"],
  },
  "s7-l4": {
    type: "tracking",
    eyebrow: "MOT & BALL TRACKING",
    title: "卡尔曼预测、ByteTrack 与高速球路重建",
    caption: "卡尔曼滤波预测下一帧位置，ByteTrack 二次关联低分遮挡框锁住球员 ID，TrackNet 多帧热图捕捉微小球路。",
    steps: ["卡尔曼滤波外推运动状态先验", "高低分框两阶段匈牙利指派防丢 ID", "多帧时空热图 + 物理弧线拟合球路"],
  },
  "s7-l5": {
    type: "homography",
    eyebrow: "SPORTS TACTICAL ANALYTICS",
    title: "单应性球场俯视投影与自动回合切分",
    caption: "3×3 单应性矩阵把倾斜镜头坐标映射到标准球台/球场俯视图，融合球路、姿态与音频实现 Sportscode 式自动打标。",
    steps: ["球台/球场四角标定求解单应矩阵 H", "透视变换投影落点与站位热力图", "多模态状态机自动切分有效回合"],
  },
  "s7-l6": {
    type: "deploy",
    eyebrow: "EDGE TENSORRT PIPELINE",
    title: "硬件视频解码与端侧零阻塞实时推理",
    caption: "NVDEC 硬件解码配合 TensorRT/CoreML 算子融合与 FP16/INT8 量化，双缓冲流水线跑满 60–120fps 现场实时分析。",
    steps: ["PyTorch 导出 ONNX 并融合算子", "FP16/INT8 校准编译边缘推理引擎", "解码-推理-渲染异步双缓冲流水线"],
  },
  "s6-l1": {
    type: "deploy",
    eyebrow: "DEPLOYMENT",
    title: "从本地脚本到可访问服务",
    caption: "客户端 → HTTPS → API → 模型运行时。健康检查、超时、限流和日志缺一不可。",
    steps: ["容器化并固定依赖", "暴露健康检查接口", "加限流、超时和监控"],
  },
  "s6-l2": {
    type: "boundary",
    eyebrow: "SAFETY & PRIVACY",
    title: "能力越大，边界越重要",
    caption: "最小权限、数据脱敏、审计日志、内容安全和合规备案，是 AI 系统上线前的必答题。",
    steps: ["只收集必要数据", "敏感操作保留人工确认", "记录审计轨迹并定期演练"],
  },
  "s6-l3": {
    type: "image",
    eyebrow: "NATIVE MULTIMODAL & DIT",
    title: "跨模态对齐、动态高清切片与流匹配生成",
    caption: "AnyRes 动态分块让 VLM 看清高分辨图表，端到端音频 Token 实现低延迟语音，Rectified Flow + DiT 驱动视觉生成。",
    steps: ["动态高分辨图像切片投影入 LLM", "端到端语音流式编解码交互", "流匹配直线路径 + DiT 去噪生成"],
  },
  "s6-l6": {
    type: "agent",
    eyebrow: "EMBODIED AI & WORLD MODELS",
    title: "从比特走向原子：VLA 动作策略与世界模型",
    caption: "仿真环境域随机化训练物理直觉，视觉-语言-动作模型直接输出连续控制轨迹，世界模型推演行动物理后果。",
    steps: ["多模态传感器感知三维物理状态", "世界模型预测动作序列未来演化", "VLA 扩散策略输出高频关节控制"],
  },
  "s6-l4": {
    type: "radar",
    eyebrow: "FRONTIER RADAR",
    title: "在信息洪流中保持判断力",
    caption: "优先读一手来源：论文、模型卡、官方博客和发布说明。再用复现与基准验证宣传。",
    steps: ["跟踪一手来源", "区分演示与可复现结果", "每周整理一次技术判断"],
  },
  "s6-l5": {
    type: "pipeline",
    eyebrow: "CAPSTONE",
    title: "把学习变成一个可展示的作品",
    caption: "问题 → 数据 → 模型 → 评测 → 部署 → 复盘。作品集展示的是决策过程，而不只是一个 demo。",
    steps: ["选一个真实且可验证的问题", "记录基线与迭代", "上线并收集真实反馈"],
  },
};

const C = {
  blue: "#60a5fa",
  cyan: "#22d3ee",
  violet: "#a78bfa",
  green: "#34d399",
  amber: "#fbbf24",
  rose: "#fb7185",
  text: "#cbd5e1",
  dim: "#64748b",
  line: "#334155",
};

function Label({ x, y, children, size = 12, fill = C.text, anchor = "middle", weight = 500 }) {
  return (
    <text x={x} y={y} fontSize={size} fill={fill} textAnchor={anchor} fontWeight={weight}>
      {children}
    </text>
  );
}

function Box({ x, y, w, h, label, color = C.blue, sub }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={12} fill="rgba(15,23,42,.85)" stroke={color} strokeWidth={1.2} />
      <Label x={x + w / 2} y={y + (sub ? h / 2 - 3 : h / 2 + 4)} size={12} fill="#e2e8f0" weight={600}>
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

function FlowLine({ d, color = C.cyan, width = 1.6, delay = 0 }) {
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

function Probability() {
  const bars = [
    { label: "好", value: 0.62, color: C.green },
    { label: "不错", value: 0.18, color: C.blue },
    { label: "晴朗", value: 0.11, color: C.violet },
    { label: "热", value: 0.05, color: C.amber },
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        给定上下文，预测下一个 token
      </Label>
      {["今天", "天气", "真"].map((token, index) => (
        <g key={token}>
          <rect x={40 + index * 72} y={48} width={62} height={32} rx={9} fill="rgba(96,165,250,.12)" stroke={C.blue} />
          <Label x={71 + index * 72} y={69} size={12}>
            {token}
          </Label>
          {index < 2 ? <FlowLine d={`M104 ${64} L110 ${64}`} color={C.blue} width={1.2} /> : null}
        </g>
      ))}
      <g className="cv-pulse">
        <rect x={258} y={44} width={74} height={40} rx={10} fill="rgba(34,211,238,.16)" stroke={C.cyan} strokeWidth={1.6} />
        <Label x={295} y={69} size={13} fill="#e0f2fe" weight={700}>
          ?
        </Label>
      </g>
      <FlowLine d="M340 64 C390 64 390 128 424 128" color={C.cyan} />
      <rect x={430} y={40} width={168} height={168} rx={12} fill="rgba(2,6,23,.55)" stroke={C.line} />
      <Label x={514} y={60} size={9.5} fill={C.dim}>
        候选概率
      </Label>
      {bars.map((bar, index) => (
        <g key={bar.label}>
          <Label x={444} y={84 + index * 30} size={10.5} anchor="start">
            {bar.label}
          </Label>
          <rect x={476} y={75 + index * 30} width={96} height={10} rx={5} fill="#1e293b" />
          <rect
            x={476}
            y={75 + index * 30}
            width={96 * bar.value}
            height={10}
            rx={5}
            fill={bar.color}
            className="cv-bar"
            style={{ animationDelay: `${index * 0.15}s` }}
          />
          <Label x={588} y={84 + index * 30} size={9} fill={C.dim} anchor="end">
            {Math.round(bar.value * 100)}%
          </Label>
        </g>
      ))}
      <Label x={320} y={234} size={10} fill={C.dim}>
        温度、top-p 等采样参数会改变最终选择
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
    { text: "def predict(x):", color: C.violet },
    { text: "    z = w @ x + b", color: C.blue },
    { text: "    return sigmoid(z)", color: C.cyan },
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        可运行、可复用、可测试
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
        <rect x={92} y={170} width={78} height={18} rx={6} fill="rgba(52,211,153,.18)" />
        <Label x={131} y={183} size={9} fill={C.green}>
          shape ✓
        </Label>
      </g>
      <Label x={320} y={228} size={10} fill={C.dim}>
        输入 → 处理 → 输出：让每一步都能被验证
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
        语义向量空间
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
        越近 = 语义越相似
      </Label>
      <Label x={320} y={238} size={10} fill={C.dim}>
        检索 = 在向量空间里找 Top-K 邻居
      </Label>
    </>
  );
}

function Pipeline() {
  const nodes = ["数据", "特征", "模型", "预测", "评估"];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        END-TO-END PIPELINE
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
        评估结果回流：补数据、改特征、重训
      </Label>
      <Label x={320} y={238} size={10} fill={C.dim}>
        训练集拟合，验证集调参，测试集只验收一次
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
        最小化预测误差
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
        残差
      </Label>
      <Label x={320} y={238} size={10} fill={C.dim}>
        梯度下降：沿误差下降最快的方向调整参数
      </Label>
    </>
  );
}

function Classification() {
  const left = [
    [110, 90],
    [140, 130],
    [104, 160],
    [168, 100],
    [150, 166],
    [92, 124],
  ];
  const right = [
    [420, 76],
    [466, 108],
    [440, 150],
    [500, 84],
    [486, 154],
    [520, 120],
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        决策边界
      </Label>
      <line x1={60} y1={206} x2={586} y2={206} stroke={C.line} />
      <line x1={60} y1={46} x2={60} y2={206} stroke={C.line} />
      {left.map(([x, y]) => (
        <circle key={`l-${x}-${y}`} cx={x} cy={y} r={6} fill={C.blue} opacity={0.8} />
      ))}
      {right.map(([x, y]) => (
        <circle key={`r-${x}-${y}`} cx={x} cy={y} r={6} fill={C.rose} opacity={0.8} />
      ))}
      <path d="M300 60 C260 110 320 160 286 200" fill="none" stroke={C.amber} strokeWidth={2.4} className="cv-draw" />
      <Label x={258} y={78} size={9.5} fill={C.blue} anchor="end">
        类别 A
      </Label>
      <Label x={392} y={78} size={9.5} fill={C.rose} anchor="start">
        类别 B
      </Label>
      <g className="cv-pulse">
        <circle cx={236} cy={158} r={12} fill="none" stroke={C.amber} />
        <Label x={236} y={190} size={8.5} fill="#fde68a">
          阈值决定分界
        </Label>
      </g>
      <Label x={320} y={238} size={10} fill={C.dim}>
        概率 ≠ 决策：漏判和误判的代价决定阈值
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
        欠拟合 ↔ 过拟合
      </Label>
      <line x1={60} y1={204} x2={586} y2={204} stroke={C.line} />
      <line x1={60} y1={46} x2={60} y2={204} stroke={C.line} />
      <line x1={78} y1={150} x2={520} y2={84} stroke={C.green} strokeWidth={2} strokeDasharray="6 5" />
      <Label x={512} y={72} size={9} fill={C.green} anchor="end">
        正常拟合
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
        过拟合
      </Label>
      <Label x={320} y={238} size={10} fill={C.dim}>
        训练集分数很高，验证集却变差 = 记住了噪声
      </Label>
    </>
  );
}

function Metrics() {
  const cells = [
    { x: 206, y: 70, label: "TP", value: "真正例", color: C.green },
    { x: 342, y: 70, label: "FP", value: "假正例", color: C.rose },
    { x: 206, y: 132, label: "FN", value: "假负例", color: C.amber },
    { x: 342, y: 132, label: "TN", value: "真负例", color: C.blue },
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        混淆矩阵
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
        精确率 = TP / (TP + FP) · 召回率 = TP / (TP + FN)
      </Label>
      <Label x={320} y={238} size={10} fill={C.dim}>
        先问「错在哪」，再看单一数字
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
        前向传播 / 反向传播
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
        梯度回传
      </Label>
      <Label x={92} y={205} size={8.5} fill={C.dim}>
        输入
      </Label>
      <Label x={512} y={188} size={8.5} fill={C.dim}>
        输出
      </Label>
      <Label x={320} y={242} size={9.5} fill={C.dim}>
        每层都在学习更抽象的特征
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
      <Label x={280} y={80} size={9.5} fill={C.dim}>
        特征图
      </Label>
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
      <Box x={416} y={88} w={78} height={56} h={56} label="池化" sub="降采样" color={C.violet} />
      <FlowLine d="M498 118 L524 118" color={C.green} />
      <Box x={528} y={88} w={62} h={56} label="分类" sub="softmax" color={C.green} />
      <Label x={320} y={228} size={9.5} fill={C.dim}>
        局部感受野 → 参数共享 → 层级特征
      </Label>
    </>
  );
}

function Attention() {
  const tokens = [
    { x: 92, text: "我" },
    { x: 196, text: "喜欢" },
    { x: 316, text: "学习" },
    { x: 444, text: "AI" },
  ];
  const links = [
    { from: 92, to: 196, w: 1.2, o: 0.35 },
    { from: 92, to: 316, w: 1.4, o: 0.5 },
    { from: 196, to: 444, w: 1.8, o: 0.7 },
    { from: 316, to: 444, w: 2.6, o: 0.95 },
    { from: 316, to: 196, w: 1.6, o: 0.6 },
    { from: 444, to: 316, w: 2.2, o: 0.8 },
  ];
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        SELF-ATTENTION
      </Label>
      {links.map((link, index) => (
        <path
          key={`${link.from}-${link.to}`}
          d={`M${link.from} 178 C${link.from} 92 ${link.to} 92 ${link.to} 178`}
          fill="none"
          stroke={link.o > 0.7 ? C.cyan : C.violet}
          strokeWidth={link.w}
          opacity={link.o}
          strokeDasharray="5 6"
          className="cv-flow"
          style={{ animationDelay: `${index * 0.18}s` }}
        />
      ))}
      {tokens.map((token, index) => (
        <g key={token.text}>
          <rect
            x={token.x - 38}
            y={178}
            width={76}
            height={38}
            rx={10}
            fill={index === 2 ? "rgba(34,211,238,.18)" : "rgba(15,23,42,.9)"}
            stroke={index === 2 ? C.cyan : C.line}
          />
          <Label x={token.x} y={202} size={12} fill={index === 2 ? "#e0f2fe" : C.text}>
            {token.text}
          </Label>
        </g>
      ))}
      <Label x={316} y={244} size={9.5} fill={C.dim}>
        「学习」把更多注意力放在「AI」上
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
        从「会补全」到「会回答」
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
          <rect
            x={stage.x}
            y={142}
            width={154 * stage.width}
            height={8}
            rx={4}
            fill={stage.color}
            className="cv-bar"
          />
        </g>
      ))}
      <Label x={320} y={182} size={9.5} fill={C.dim}>
        计算与数据成本逐步下降，但都需要高质量偏好数据
      </Label>
      <Label x={320} y={224} size={10} fill={C.dim}>
        对齐不是「灌知识」，而是塑造行为与边界
      </Label>
    </>
  );
}

function Rag() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        RETRIEVAL-AUGMENTED GENERATION
      </Label>
      <Box x={28} y={96} w={92} h={58} label="问题" sub="query" color={C.amber} />
      <FlowLine d="M122 125 L162 125" color={C.amber} />
      <Box x={164} y={96} w={100} h={58} label="检索" sub="embedding" color={C.cyan} />
      <FlowLine d="M266 125 C294 125 294 72 322 72" color={C.cyan} />
      <FlowLine d="M266 125 L322 125" color={C.cyan} delay={0.2} />
      <FlowLine d="M266 125 C294 125 294 178 322 178" color={C.cyan} delay={0.4} />
      {[
        { y: 52, label: "文档 A" },
        { y: 105, label: "文档 B" },
        { y: 158, label: "文档 C" },
      ].map((doc) => (
        <g key={doc.label}>
          <rect x={326} y={doc.y} width={82} height={40} rx={8} fill="rgba(34,211,238,.10)" stroke={C.cyan} opacity={0.85} />
          <Label x={367} y={doc.y + 25} size={9.5}>
            {doc.label}
          </Label>
        </g>
      ))}
      <FlowLine d="M410 125 L444 125" color={C.violet} />
      <Box x={446} y={96} w={74} h={58} label="LLM" sub="生成" color={C.violet} />
      <FlowLine d="M522 125 L552 125" color={C.green} />
      <rect x={554} y={96} width={58} height={58} rx={10} fill="rgba(52,211,153,.12)" stroke={C.green} />
      <Label x={583} y={120} size={10} fill="#bbf7d0" weight={600}>
        答案
      </Label>
      <Label x={583} y={138} size={8} fill={C.dim}>
        + 引用
      </Label>
      <Label x={320} y={224} size={9.5} fill={C.dim}>
        答案必须能追溯到检索到的证据
      </Label>
      <Label x={320} y={244} size={9.5} fill={C.dim}>
        切分质量、召回率和重排决定 RAG 上限
      </Label>
    </>
  );
}

function Agent() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        AGENT LOOP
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
        { x: 232, y: 132, label: "记忆", color: C.blue },
      ].map((node) => (
        <g key={node.label}>
          <circle cx={node.x} cy={node.y} r={26} fill="rgba(15,23,42,.95)" stroke={node.color} />
          <Label x={node.x} y={node.y + 4} size={9.5} fill="#e2e8f0">
            {node.label}
          </Label>
        </g>
      ))}
      <g className="cv-orbit">
        <circle cx={320} cy={48} r={5} fill={C.cyan} />
      </g>
      <Label x={320} y={246} size={9} fill={C.dim}>
        权限、超时、重试、人工确认，一个都不能少
      </Label>
    </>
  );
}

function ImageVisual() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        OBJECT DETECTION
      </Label>
      <defs>
        <linearGradient id="cv-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0c4a6e" />
          <stop offset="100%" stopColor="#164e63" />
        </linearGradient>
        <linearGradient id="cv-road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      <rect x={96} y={44} width={448} height={168} rx={12} fill="url(#cv-sky)" stroke={C.line} />
      <path d="M96 150 L190 96 L262 148 L330 104 L420 150 L500 118 L544 150 L544 212 L96 212 Z" fill="#0f766e" opacity={0.55} />
      <rect x={96} y={170} width={448} height={42} fill="url(#cv-road)" opacity={0.9} />
      <rect x={300} y={186} width={40} height={6} rx={3} fill="#e2e8f0" opacity={0.5} />
      <rect x={244} y={186} width={26} height={5} rx={2.5} fill="#e2e8f0" opacity={0.3} />
      <rect x={372} y={186} width={26} height={5} rx={2.5} fill="#e2e8f0" opacity={0.3} />
      <g>
        <rect x={150} y={124} width={54} height={76} rx={6} fill="rgba(15,23,42,.8)" stroke={C.green} strokeWidth={1.8} />
        <rect x={150} y={106} width={54} height={26} rx={10} fill="rgba(52,211,153,.22)" stroke={C.green} strokeWidth={1.8} />
        <rect x={136} y={100} width={70} height={8} rx={4} fill={C.green} opacity={0.85} />
        <Label x={171} y={96} size={8.5} fill="#bbf7d0">
          person 0.96
        </Label>
      </g>
      <g>
        <rect x={384} y={150} width={92} height={46} rx={7} fill="rgba(251,191,36,.18)" stroke={C.amber} strokeWidth={1.8} />
        <rect x={396} y={162} width={68} height={20} rx={5} fill="rgba(251,191,36,.22)" stroke={C.amber} opacity={0.8} />
        <rect x={374} y={142} width={112} height={8} rx={4} fill={C.amber} opacity={0.85} />
        <Label x={430} y={138} size={8.5} fill="#fde68a">
          car 0.91
        </Label>
      </g>
      <rect x={96} y={44} width={448} height={2.5} fill={C.cyan} className="cv-scan" />
      <Label x={320} y={236} size={9} fill={C.dim}>
        框、类别、置信度 → NMS 后处理 → 业务规则
      </Label>
    </>
  );
}

function Deploy() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        SERVING PATH
      </Label>
      <Box x={26} y={92} w={92} h={62} label="手机 / 电脑" sub="client" color={C.blue} />
      <FlowLine d="M120 123 L166 123" color={C.blue} />
      <Box x={168} y={92} w={82} h={62} label="HTTPS" sub="Caddy" color={C.cyan} />
      <FlowLine d="M252 123 L292 123" color={C.cyan} />
      <Box x={294} y={92} w={92} h={62} label="API" sub="auth · limit" color={C.violet} />
      <FlowLine d="M388 123 L424 123" color={C.violet} />
      <Box x={426} y={92} w={92} h={62} label="推理" sub="GPU / CPU" color={C.amber} />
      <FlowLine d="M518 123 L546 123" color={C.green} />
      <rect x={548} y={92} width={64} height={62} rx={10} fill="rgba(52,211,153,.12)" stroke={C.green} />
      <Label x={580} y={120} size={9.5} fill="#bbf7d0">
        响应
      </Label>
      <Label x={580} y={136} size={8} fill={C.dim}>
        + 日志
      </Label>
      <path d="M340 156 C340 196 260 196 260 158" fill="none" stroke={C.rose} strokeDasharray="4 5" className="cv-flow" />
      <Label x={300} y={210} size={8.5} fill={C.rose}>
        超时 / 降级 / 重试
      </Label>
      <Label x={320} y={240} size={9.5} fill={C.dim}>
        先做健康检查，再做监控；先能回滚，再谈扩容
      </Label>
    </>
  );
}

function Radar() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        SIGNAL RADAR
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
        { x: 366, y: 96, label: "X", color: C.blue },
        { x: 274, y: 88, label: "论文", color: C.violet },
        { x: 286, y: 174, label: "发布", color: C.green },
        { x: 380, y: 170, label: "竞品", color: C.amber },
      ].map((blip, index) => (
        <g key={blip.label} className="cv-pulse" style={{ animationDelay: `${index * 0.4}s` }}>
          <circle cx={blip.x} cy={blip.y} r={6} fill={blip.color} />
          <Label x={blip.x} y={blip.y - 10} size={8} fill={blip.color}>
            {blip.label}
          </Label>
        </g>
      ))}
      <Label x={320} y={238} size={9.5} fill={C.dim}>
        一手来源优先，交叉验证，再做技术判断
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

function MoeVisual() {
  const experts = [
    { y: 48, name: "Expert 1 (代码)", active: true },
    { y: 96, name: "Expert 2 (闲聊)", active: false },
    { y: 144, name: "Expert 3 (数学)", active: true },
    { y: 192, name: "Expert 4 (多语)", active: false },
  ];
  return (
    <>
      <Box x={42} y={102} w={118} h={54} label="Token 隐状态" sub="GQA 压缩 KV Cache" color={C.cyan} />
      <FlowLine d="M 160 129 L 214 129" color={C.cyan} />
      <Box x={214} y={98} w={108} h={62} label="Router 门控" sub="Top-2 稀疏激活" color={C.amber} />
      {experts.map((ex, i) => (
        <g key={ex.name}>
          <path
            d={`M 322 129 C 356 129, 356 ${ex.y + 18}, 386 ${ex.y + 18}`}
            fill="none"
            stroke={ex.active ? C.green : C.line}
            strokeWidth={ex.active ? 2 : 1}
            strokeDasharray={ex.active ? "none" : "4 4"}
          />
          <Box
            x={386}
            y={ex.y}
            w={124}
            h={36}
            label={ex.name}
            color={ex.active ? C.green : C.line}
          />
          {ex.active ? (
            <FlowLine
              d={`M 510 ${ex.y + 18} C 538 ${ex.y + 18}, 538 129, 556 129`}
              color={C.green}
              delay={i * 0.25}
            />
          ) : null}
        </g>
      ))}
      <Box x={556} y={104} w={54} h={50} label="加权和" color={C.violet} />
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
      <path
        d="M 92 178 Q 296 12, 496 186"
        fill="none"
        stroke={C.amber}
        strokeWidth={2.2}
        strokeDasharray="6 4"
      />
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
      <polygon
        points="92,76 228,76 268,188 52,188"
        fill="rgba(34,211,238,.09)"
        stroke={C.cyan}
        strokeWidth={1.8}
      />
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

function DefaultVisual() {
  return (
    <>
      <Label x={320} y={26} size={11} fill={C.dim}>
        KNOWLEDGE GRAPH
      </Label>
      {[
        [320, 90],
        [220, 140],
        [420, 140],
        [160, 196],
        [280, 200],
        [400, 200],
        [500, 190],
      ].map(([x, y], index) => (
        <g key={`${x}-${y}`}>
          {index > 0 ? <line x1={320} y1={90} x2={x} y2={y} stroke={C.line} /> : null}
          <circle cx={x} cy={y} r={index === 0 ? 16 : 8} fill={index === 0 ? "rgba(34,211,238,.2)" : "rgba(96,165,250,.2)"} stroke={index === 0 ? C.cyan : C.blue} />
        </g>
      ))}
      <Label x={320} y={240} size={9.5} fill={C.dim}>
        概念之间靠前置依赖连接
      </Label>
    </>
  );
}

function renderVisual(type) {
  switch (type) {
    case "landscape":
      return <Landscape />;
    case "probability":
      return <Probability />;
    case "boundary":
      return <Boundary />;
    case "prompt":
      return <Prompt />;
    case "code":
      return <CodeVisual />;
    case "vectors":
      return <Vectors />;
    case "pipeline":
      return <Pipeline />;
    case "regression":
      return <Regression />;
    case "classification":
      return <Classification />;
    case "overfit":
      return <Overfit />;
    case "metrics":
      return <Metrics />;
    case "neural":
      return <Neural />;
    case "training":
      return <Training />;
    case "cnn":
      return <Cnn />;
    case "attention":
      return <Attention />;
    case "alignment":
      return <Alignment />;
    case "rag":
      return <Rag />;
    case "agent":
      return <Agent />;
    case "image":
      return <ImageVisual />;
    case "deploy":
      return <Deploy />;
    case "radar":
      return <Radar />;
    case "tokenizer":
      return <TokenizerVisual />;
    case "moe":
      return <MoeVisual />;
    case "tracking":
      return <TrackingVisual />;
    case "homography":
      return <HomographyVisual />;
    default:
      return <DefaultVisual />;
  }
}

export default function ConceptVisual({ lessonId }) {
  const visual = VISUALS[lessonId];
  const [playing, setPlaying] = useState(true);
  if (!visual) return null;

  return (
    <section className={`concept-visual ${playing ? "" : "cv-paused"}`} aria-label={visual.title}>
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
        <svg viewBox="0 0 640 260" role="img" aria-label={visual.title}>
          {renderVisual(visual.type)}
        </svg>
      </div>
      <p className="cv-caption">{visual.caption}</p>
      <ol className="cv-steps">
        {visual.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </section>
  );
}
