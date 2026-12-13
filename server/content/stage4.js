export default {
  id: 4,
  title: "深度学习与 Transformer",
  tagline: "大模型的心脏",
  description: "从神经元、反向传播到 PyTorch 训练循环，再拆解 Transformer 的注意力机制与对齐训练。",
  level: "进阶",
  color: "#f472b6",
  icon: "network",
  lessons: [
    {
      id: "s4-l1",
      title: "神经网络与反向传播",
      subtitle: "一层层变换，一次次纠错",
      duration: 30,
      level: "进阶",
      objectives: [
        "理解神经元、激活函数与多层网络",
        "用链式法则解释反向传播",
        "说出梯度消失与残差连接的关系",
      ],
      content: `
## 从线性到非线性

单个神经元做加权和再加激活函数：**a = f(wᵀx + b)**。没有激活函数，多层线性变换叠加仍是线性变换，表达能力有限。

常见激活函数：

- **ReLU**：max(0, x)，计算简单，缓解梯度消失，是深度网络常用选择。
- **GELU**：更平滑的 ReLU 变体，Transformer 中常见。
- **Sigmoid / Tanh**：两端饱和，深层网络中容易导致梯度消失。

## 网络就是函数堆叠

输入 x 经过若干层：h₁ = f(W₁x+b₁)，h₂ = f(W₂h₁+b₂)，最后输出预测。每一层的 W、b 都是可学习参数。

深度带来层次化特征：浅层识别边缘/局部模式，深层组合成更抽象的语义。但更深不等于更好，训练难度、数据需求、计算成本都会上升。

## 损失与反向传播

前向传播算出预测和损失，反向传播用链式法则计算损失对每个参数的偏导：

**∂L/∂W₁ = ∂L/∂h₂ · ∂h₂/∂h₁ · ∂h₁/∂W₁**

框架（PyTorch/TensorFlow）通过自动微分记录计算图，自动完成这些计算。你只需要定义前向过程和损失。

## 梯度消失与残差

链式法则连乘很多层，若每层导数都小于 1，梯度会指数级衰减，浅层几乎学不动。残差连接让信息走捷径：

**输出 = F(x) + x**

梯度可以直接沿恒等路径回传，是训练超深网络的关键技术，Transformer 也大量使用。

## 训练的基本循环

1. 前向：计算预测。
2. 损失：与真实标签比较。
3. 清零梯度。
4. 反向：计算各参数梯度。
5. 更新：优化器按梯度调整参数。

这五步会贯穿下一课 PyTorch 实战。理解这个循环，比记住 API 更重要。
`,
      keyPoints: [
        "激活函数引入非线性，否则多层网络等价于单层线性变换。",
        "反向传播用链式法则计算梯度，框架通过自动微分实现。",
        "残差连接缓解梯度消失，是深层网络与 Transformer 的基础。",
      ],
      cards: [
        {
          front: "为什么神经网络需要激活函数？",
          back: "没有非线性激活，多层线性变换复合仍是线性函数，无法拟合复杂模式。",
        },
        {
          front: "反向传播的核心数学原理？",
          back: "链式法则：从损失开始，逐层向后计算损失对每个参数的偏导数。",
        },
        {
          front: "残差连接为什么有用？",
          back: "输出 = F(x)+x，为梯度提供恒等捷径，缓解深层网络梯度消失，让超深模型可训练。",
        },
      ],
      quiz: [
        {
          q: "两层线性网络如果不加激活函数，等价于？",
          options: ["一个更强的非线性模型", "一个单层线性变换", "无法训练", "卷积网络"],
          answer: 1,
          explain: "线性变换的复合仍是线性变换，W₂(W₁x) = (W₂W₁)x，表达能力没有本质提升。",
        },
        {
          q: "梯度消失最直接影响什么？",
          options: ["输入数据", "浅层参数难以获得有效更新", "输出类别数", "显存大小"],
          answer: 1,
          explain: "梯度逐层连乘后变得极小，靠近输入的层几乎学不到东西。",
        },
      ],
      practice: "手算一个只有两个神经元的网络的前向输出与损失，再用 PyTorch 自动求导验证你的梯度。",
      resources: [
        { label: "3Blue1Brown 神经网络系列", url: "https://www.3blue1brown.com/topics/neural-networks" },
        { label: "Deep Learning Book", url: "https://www.deeplearningbook.org/" },
      ],
    },
    {
      id: "s4-l2",
      title: "PyTorch 训练循环",
      subtitle: "亲手训练一个图像分类器",
      duration: 45,
      level: "进阶",
      objectives: [
        "掌握 Tensor、Dataset、DataLoader 的用法",
        "写标准的前向、损失、反向、更新循环",
        "在测试集上评估并保存模型",
      ],
      content: `
## 四个核心对象

- **Tensor**：GPU/CPU 上的多维数组，支持自动求导。
- **Dataset**：定义单条样本如何读取。
- **DataLoader**：批量、打乱、并行加载。
- **nn.Module**：模型容器，组织层与前向逻辑。

## 最小训练脚本

以下代码在合成数据上训练一个二分类网络，重点看循环结构：

~~~python
import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

torch.manual_seed(42)
X = torch.randn(1000, 10)
true_w = torch.randn(10, 1)
y = (X @ true_w + 0.5 * torch.randn(1000, 1) > 0).float()

loader = DataLoader(TensorDataset(X, y), batch_size=32, shuffle=True)

model = nn.Sequential(
    nn.Linear(10, 32), nn.ReLU(),
    nn.Linear(32, 1),
)
loss_fn = nn.BCEWithLogitsLoss()
optimizer = torch.optim.Adam(model.parameters(), lr=1e-2)

for epoch in range(10):
    model.train()
    total = 0.0
    for xb, yb in loader:
        logits = model(xb)
        loss = loss_fn(logits, yb)

        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
        total += loss.item() * len(xb)
    print(epoch, total / len(X))
~~~

## 关键细节

- **BCEWithLogitsLoss** 内含 sigmoid，数值更稳定；推理时再手动 sigmoid。
- **zero_grad()** 必须调用，否则梯度会累加。
- **model.train() / model.eval()** 切换训练与评估模式，影响 Dropout 和 BatchNorm。
- 评估时使用 **torch.no_grad()** 关闭梯度，省显存加速。

~~~python
model.eval()
with torch.no_grad():
    prob = torch.sigmoid(model(X)).squeeze()
    pred = (prob > 0.5).float()
    acc = (pred == y.squeeze()).float().mean()
print("accuracy:", acc.item())
~~~

## 真实项目还要做什么

1. 划分训练/验证/测试，验证集用于早停与调参。
2. 记录损失与指标，画曲线。
3. 保存最佳 checkpoint，而不是最后一个 epoch。
4. 固定随机种子，记录环境与超参数。
5. 检查数据加载是否成为瓶颈（num_workers、pin_memory）。

## 从玩具到真实数据

把 TensorDataset 换成自定义 Dataset，读取图片/文本并做预处理；把 nn.Sequential 换成更复杂的 Module。训练循环本身几乎不变。
`,
      keyPoints: [
        "PyTorch 训练循环固定五步：前向、损失、清梯度、反向、更新。",
        "评估时切换 eval 模式并使用 no_grad。",
        "真实项目必须划分验证集、保存最佳 checkpoint、记录实验配置。",
      ],
      cards: [
        {
          front: "PyTorch 训练循环的五个步骤？",
          back: "前向计算 → 计算损失 → optimizer.zero_grad() → loss.backward() → optimizer.step()。",
        },
        {
          front: "为什么评估时要调用 model.eval() 和 torch.no_grad()？",
          back: "eval 关闭 Dropout、固定 BatchNorm 统计；no_grad 不构建计算图，节省显存并加速推理。",
        },
        {
          front: "BCEWithLogitsLoss 相比先 sigmoid 再 BCE 的优势？",
          back: "把 sigmoid 与交叉熵合并，数值更稳定，避免极端概率导致溢出或梯度消失。",
        },
      ],
      quiz: [
        {
          q: "训练循环中 optimizer.zero_grad() 的作用是？",
          options: ["初始化模型参数", "清除上一轮累积的梯度", "打乱数据", "计算准确率"],
          answer: 1,
          explain: "PyTorch 默认累加梯度，每轮更新前必须清零，否则梯度会越积越大。",
        },
        {
          q: "验证集的主要用途是？",
          options: ["训练参数", "选择 checkpoint 与超参数", "最终对外报告", "增加训练数据"],
          answer: 1,
          explain: "验证集用于早停、选模型和调参；测试集保留到最终评估。",
        },
      ],
      practice: "运行上面的脚本，加入一个验证集、早停和最佳模型保存，观察训练/验证损失曲线。",
      resources: [
        { label: "PyTorch 官方教程", url: "https://pytorch.org/tutorials/beginner/basics/intro.html" },
        { label: "PyTorch 60 分钟入门", url: "https://pytorch.org/tutorials/beginner/deep_learning_60min_blitz.html" },
      ],
    },
    {
      id: "s4-l3",
      title: "从 CNN 到 Attention",
      subtitle: "为什么序列建模需要新架构",
      duration: 30,
      level: "进阶",
      objectives: [
        "理解 CNN 的局部性与权重共享",
        "理解 RNN 的序列建模与长依赖问题",
        "说清注意力机制解决了什么",
      ],
      content: `
## CNN：看见局部模式

卷积核在图像上滑动，提取边缘、纹理等局部特征。两个关键思想：

- **局部连接**：每个神经元只看一小块区域，符合图像的局部相关性。
- **权重共享**：同一个卷积核扫过整张图，大幅减少参数，并获得平移不变性。

池化层降低分辨率、扩大感受野。堆叠卷积后，深层能组合出物体部件乃至完整物体。

## RNN：按顺序读

循环神经网络维护一个隐藏状态，逐步读入序列：

**hₜ = f(Wxₜ + Uhₜ₋₁ + b)**

它适合文本、语音等变长序列，但有两个问题：

1. **长依赖困难**：早期信息要经过很多步传递，梯度容易消失。
2. **难以并行**：第 t 步依赖第 t-1 步，训练无法在时间维度并行。

LSTM、GRU 用门控机制缓解第一个问题，但没有解决并行问题。

## 注意力：直接看需要的地方

注意力让每个位置直接与序列中所有位置交互，按相关性加权汇总信息。它不再依赖逐步传递，路径长度变成常数，同时天然适合并行。

以机器翻译为例，生成某个词时，模型可以重点关注源句中的相关词，而不是被迫把整句压进一个固定向量。

## 自注意力与 Transformer

如果查询、键、值都来自同一个序列，就是**自注意力**。Transformer 完全用注意力和前馈网络搭建，抛弃了循环结构，带来两个革命性优势：

- **并行训练**：所有位置同时计算，充分利用 GPU。
- **长程依赖**：任意两个位置直接相连。

代价是计算量随序列长度呈平方增长，于是后续出现了稀疏注意力、FlashAttention、线性注意力等优化。

## 架构演进的主线

CNN 假设局部性，RNN 假设顺序性，Transformer 用注意力学习「谁和谁相关」。理解了归纳偏置的取舍，你就理解了架构演进的逻辑。
`,
      keyPoints: [
        "CNN 依靠局部连接与权重共享高效提取空间特征。",
        "RNN 顺序建模，长依赖和并行训练是主要瓶颈。",
        "注意力让任意位置直接交互，Transformer 因此可并行且擅长长程依赖。",
      ],
      cards: [
        {
          front: "CNN 的权重共享带来什么好处？",
          back: "同一卷积核扫描全图，大幅减少参数量，并获得一定的平移不变性。",
        },
        {
          front: "RNN 的两个主要瓶颈？",
          back: "长距离依赖导致梯度消失/信息衰减；时间步串行，难以并行训练。",
        },
        {
          front: "注意力机制相比 RNN 的核心优势？",
          back: "任意位置直接交互，路径短、适合长依赖；可并行计算，训练效率高。",
        },
      ],
      quiz: [
        {
          q: "Transformer 能高效训练的关键原因之一是？",
          options: ["使用循环结构", "所有位置可并行计算", "不需要训练数据", "参数量更少"],
          answer: 1,
          explain: "抛弃时间步循环后，序列所有位置可同时计算，充分利用 GPU 并行能力。",
        },
        {
          q: "注意力的计算量随序列长度如何增长？",
          options: ["线性", "对数", "平方", "不变"],
          answer: 2,
          explain: "标准自注意力需要计算所有位置两两之间的分数，复杂度为 O(n²)。",
        },
      ],
      practice: "用一张图比较 CNN、RNN、Transformer 的信息路径长度与并行性，并各写一个适用场景。",
      resources: [
        { label: "The Illustrated Transformer", url: "https://jalammar.github.io/illustrated-transformer/" },
        { label: "Attention Is All You Need", url: "https://arxiv.org/abs/1706.03762" },
      ],
    },
    {
      id: "s4-l4",
      title: "Transformer 拆解",
      subtitle: "QKV、多头、位置编码与残差",
      duration: 40,
      level: "高级",
      objectives: [
        "理解 Q、K、V 的直觉与缩放点积注意力",
        "说清多头注意力、残差、LayerNorm 与前馈层",
        "解释位置编码与因果掩码的作用",
      ],
      content: `
## 整体流程

文本先被 tokenizer 切成 token，查表得到 embedding 向量，加上位置信息，进入 N 层 Transformer Block，最后映射到词表概率。

每个 Block 包含：多头自注意力 → 残差与 LayerNorm → 前馈网络 → 残差与 LayerNorm。

## Q、K、V 的直觉

把每个 token 映射成三个向量：

- **Query（查询）**：我在找什么信息。
- **Key（键）**：我能提供什么信息的索引。
- **Value（值）**：我实际携带的内容。

用 Q 与所有 K 做点积得到相关性分数，softmax 归一化后，对 V 加权求和。公式：

**Attention(Q,K,V) = softmax(QKᵀ / √dₖ) V**

除以 √dₖ 是防止维度大时点积过大，softmax 进入饱和区导致梯度消失。

## 多头注意力

把 Q、K、V 投影到多个子空间并行计算注意力，再拼接。不同头可以关注不同关系：语法、指代、位置、语义。多头不是简单重复，而是提供多视角。

## 残差与 LayerNorm

每个子层外面套 **x + Sublayer(x)**，缓解深层梯度消失；LayerNorm 稳定激活分布，加速收敛。现代模型常用 Pre-Norm（先归一化再进子层），训练更稳定。

## 前馈网络

每个位置独立经过两层 MLP，通常先升维再降维，中间用 GELU。注意力负责「混合信息」，FFN 负责「加工信息」，二者交替。

## 位置编码

注意力本身对顺序不敏感，必须注入位置信息。早期用正弦位置编码，现代大模型多用 RoPE（旋转位置编码），能更好地表达相对位置并支持长度外推。

## 因果掩码

GPT 类模型训练时不能看见未来的 token，否则就是抄答案。因果掩码把未来位置的注意力分数设为负无穷，softmax 后权重为 0，保证每个位置只能看自己和左边。

## 一个常见误解

「注意力权重就是解释」并不严格成立。高权重说明信息被聚合，但不等于模型决策的唯一原因。可解释性需要更系统的分析。
`,
      keyPoints: [
        "注意力用 Q 与 K 算相关性，再对 V 加权求和；缩放因子防止 softmax 饱和。",
        "多头注意力从多个子空间捕捉不同关系，FFN 对每个位置独立加工。",
        "位置编码注入顺序信息，因果掩码保证自回归模型不偷看未来。",
      ],
      cards: [
        {
          front: "Q、K、V 分别代表什么？",
          back: "Query 是当前 token 想找的信息，Key 是各 token 的索引特征，Value 是实际被加权汇总的内容。",
        },
        {
          front: "缩放点积注意力为什么要除以 √dₖ？",
          back: "维度增大时点积方差变大，softmax 容易饱和、梯度变小；缩放可稳定训练。",
        },
        {
          front: "因果掩码的作用？",
          back: "把未来 token 的注意力分数屏蔽为负无穷，确保自回归模型生成第 t 个 token 时只能看到前 t-1 个。",
        },
      ],
      quiz: [
        {
          q: "多头注意力中不同「头」的主要意义是？",
          options: ["增加序列长度", "在不同表示子空间捕捉不同关系", "减少参数量", "替代位置编码"],
          answer: 1,
          explain: "每个头有独立的投影，可关注不同模式，拼接后获得更丰富的表示。",
        },
        {
          q: "GPT 训练时因果掩码防止了什么？",
          options: ["梯度爆炸", "模型看到未来的 token", "过拟合", "显存不足"],
          answer: 1,
          explain: "自回归训练目标是预测下一个 token，若能看到未来就是直接抄答案，学不到有用规律。",
        },
      ],
      practice: "用 PyTorch 实现一个最小单头自注意力，输入 3 个随机 token 向量，打印注意力权重矩阵并验证每行和为 1。",
      resources: [
        { label: "The Annotated Transformer", url: "https://nlp.seas.harvard.edu/annotated-transformer/" },
        { label: "Let's build GPT (Karpathy)", url: "https://www.youtube.com/watch?v=kCc8FmEb1nY" },
      ],
    },
    {
      id: "s4-l5",
      title: "预训练、微调与对齐",
      subtitle: "SFT、RLHF、DPO 分别在解决什么",
      duration: 35,
      level: "高级",
      objectives: [
        "区分预训练、指令微调与偏好对齐",
        "理解 RLHF 与 DPO 的基本思路",
        "判断何时该用提示词、RAG 还是微调",
      ],
      content: `
## 三个阶段

1. **预训练**：在海量文本上预测下一个 token，获得语言与世界知识。自监督，不需要人工标注，但成本极高。
2. **指令微调（SFT）**：用「指令-回答」数据训练，让模型学会按人类要求作答，而不是单纯续写。
3. **偏好对齐**：让输出更符合人类偏好，例如更有用、更诚实、更安全。常见方法有 RLHF 与 DPO。

## RLHF 的三步

1. 训练奖励模型：人类对多个回答排序，模型学习给回答打分。
2. 用强化学习（如 PPO）优化语言模型，使其获得更高奖励。
3. 加入 KL 惩罚，防止模型偏离原始语言能力太远。

RLHF 效果好，但流程复杂、训练不稳定、成本高。

## DPO：更直接的偏好优化

DPO 直接用「偏好回答 vs 拒绝回答」的成对数据优化模型，不需要显式奖励模型和强化学习循环。它把偏好学习转化为一个分类式损失，工程上更简单，已成为开源模型对齐的常用方法。

注意：DPO 不是「免费午餐」，数据质量仍是决定因素，且可能带来多样性下降等问题。

## LoRA：低成本微调

全量微调要更新所有参数，显存和存储成本高。LoRA 冻结原模型，只训练插入的低秩矩阵：

**W' = W + BA**

其中 A、B 是低秩小矩阵。可训练参数大幅减少，适合领域适配与风格定制。QLoRA 进一步把基座量化到 4-bit，让消费级显卡也能微调较大模型。

## 选择顺序：提示词 → RAG → 微调

- 先优化提示词与工作流，成本最低。
- 需要私有/最新知识，用 RAG，知识可更新、可引用。
- 需要改变行为风格、输出格式或领域能力，且已有足够高质量样本，再考虑微调。

微调不擅长注入频繁变化的事实知识，也不适合掩盖数据质量问题。
`,
      keyPoints: [
        "预训练学语言与知识，SFT 学遵循指令，偏好对齐学符合人类偏好。",
        "RLHF 依赖奖励模型与强化学习，DPO 用成对偏好数据直接优化。",
        "优先提示词与 RAG，只有行为/风格/领域能力不足时才考虑微调。",
      ],
      cards: [
        {
          front: "SFT 与 RLHF 的区别？",
          back: "SFT 用指令-回答示范教模型怎么答；RLHF 用人类偏好训练奖励模型，再通过强化学习优化回答偏好。",
        },
        {
          front: "LoRA 为什么能降低微调成本？",
          back: "冻结原权重，只训练插入的低秩矩阵 A、B，可训练参数和显存需求大幅减少。",
        },
        {
          front: "什么情况下应该优先用 RAG 而不是微调？",
          back: "需要接入私有、最新、可追溯的知识时，RAG 更新成本低且能给出引用；微调更适合改变行为与风格。",
        },
      ],
      quiz: [
        {
          q: "指令微调（SFT）的主要目的是？",
          options: ["压缩模型体积", "让模型学会按指令完成任务", "增加上下文长度", "替代 tokenizer"],
          answer: 1,
          explain: "预训练模型只会续写，SFT 用指令-回答数据教会它遵循人类要求。",
        },
        {
          q: "需要让客服机器人回答最新产品价格，最合适的方案是？",
          options: ["全量预训练", "RAG 检索产品文档", "只调高温度", "增加模型层数"],
          answer: 1,
          explain: "价格频繁变化且需要准确引用，RAG 可实时检索最新文档，避免把事实写死在参数里。",
        },
      ],
      practice: "为一个「公司内部知识助手」设计方案，分别写出提示词、RAG、微调各自负责什么，并说明为什么。",
      resources: [
        { label: "InstructGPT 论文", url: "https://arxiv.org/abs/2203.02155" },
        { label: "DPO 论文", url: "https://arxiv.org/abs/2305.18290" },
        { label: "LoRA 论文", url: "https://arxiv.org/abs/2106.09685" },
      ],
    },
  ],
};
