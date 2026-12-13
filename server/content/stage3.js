export default {
  id: 3,
  title: "机器学习核心",
  tagline: "理解模型如何从数据中学到规律",
  description: "绕不开的基本功：特征、损失、训练、过拟合、评估。掌握这些，你才能判断一个 AI 项目是否真的有效。",
  level: "进阶",
  color: "#a78bfa",
  icon: "chart",
  lessons: [
    {
      id: "s3-l1",
      title: "机器学习是什么",
      subtitle: "特征、标签与训练/测试的完整流程",
      duration: 25,
      level: "进阶",
      objectives: [
        "区分监督学习、无监督学习与强化学习",
        "说清特征、标签、模型与泛化的含义",
        "跑通一个最小机器学习流程",
      ],
      content: `
## 核心问题：从例子中归纳

机器学习的输入是一批「样本」，每个样本包含**特征（features）**，有时还有**标签（label）**。模型要学到一个从特征到标签的映射，并把它用到没见过的新样本上。

例如预测房价：面积、楼层、地段是特征，成交价是标签。模型学到的不是某套房的价格，而是特征与价格之间的规律。

## 三大范式

- **监督学习**：有标签。分类（猫/狗）与回归（预测价格）。
- **无监督学习**：无标签。聚类、降维、异常检测。
- **强化学习**：智能体在环境中行动，根据奖励调整策略。下棋、机器人控制属于此类。

当前大多数商业 AI 应用（包括大模型）以监督学习、自监督学习和偏好优化为主。

## 一个完整流程

1. **定义问题**：预测什么？输出是类别还是数值？错误代价是什么？
2. **收集与清洗数据**：样本是否代表真实场景？标签是否可靠？
3. **划分数据集**：训练集学参数，验证集调超参数，测试集只用于最终评估。
4. **选择模型与训练**：从简单基线开始，不要一上来就用最复杂的模型。
5. **评估**：看业务指标与模型指标，检查不同子群体是否公平。
6. **部署与监控**：真实数据会漂移，上线不是终点。

## 泛化才是目标

在训练集上背答案没有意义。模型在**未见数据**上的表现叫泛化能力。为了估计泛化，测试集必须和训练过程完全隔离，不能反复用它调参。

## 一个最小例子

~~~python
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LogisticRegression

X, y = load_iris(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

model = LogisticRegression(max_iter=500)
model.fit(X_train, y_train)
print("测试集准确率:", model.score(X_test, y_test))
~~~

注意 random_state 固定随机性，stratify 保持类别比例。这两个细节能避免很多「结果不可复现」的问题。
`,
      keyPoints: [
        "监督学习需要标签，无监督学习不需要，强化学习依靠奖励信号。",
        "训练/验证/测试必须分离，测试集只用于最终评估。",
        "机器学习的目标是在未见数据上泛化，而不是记住训练集。",
      ],
      cards: [
        {
          front: "特征与标签分别是什么？",
          back: "特征是模型用来判断的输入信息；标签是监督学习中希望模型预测的目标答案。",
        },
        {
          front: "验证集和测试集的区别？",
          back: "验证集用于调超参数和选模型；测试集只在最后评估一次，避免信息泄漏和过拟合测试集。",
        },
        {
          front: "什么是泛化？",
          back: "模型在训练时未见过的新数据上的表现能力，是机器学习的真正目标。",
        },
      ],
      quiz: [
        {
          q: "给邮件标注「垃圾/正常」后训练分类器，属于？",
          options: ["无监督学习", "监督学习", "强化学习", "自监督学习"],
          answer: 1,
          explain: "有明确标签的类别预测属于监督学习中的分类任务。",
        },
        {
          q: "测试集最正确的使用方式是？",
          options: ["每轮训练都用来调参", "与训练集混合", "只用于最终评估，不参与调参", "用来生成标签"],
          answer: 2,
          explain: "反复用测试集调参会让模型间接拟合测试集，评估结果虚高。",
        },
      ],
      practice: "用 sklearn 的鸢尾花数据集跑通上面的例子，再改变测试集比例与随机种子，观察准确率变化。",
      resources: [
        { label: "scikit-learn 入门", url: "https://scikit-learn.org/stable/getting_started.html" },
        { label: "Google ML Crash Course", url: "https://developers.google.com/machine-learning/crash-course" },
      ],
    },
    {
      id: "s3-l2",
      title: "线性回归",
      subtitle: "第一个能「训练」的模型",
      duration: 30,
      level: "进阶",
      objectives: [
        "理解 y = wx + b 与均方误差",
        "用梯度下降直观理解参数如何更新",
        "实现并评估一个线性回归模型",
      ],
      content: `
## 模型形式

最简单的线性回归假设输出是输入的加权和：

**y = w₁x₁ + w₂x₂ + ... + b**

w 是权重，b 是偏置。训练的目标就是找到一组 w、b，让预测值尽量接近真实值。多维时通常写成向量形式 **ŷ = wᵀx + b**。

## 损失函数：衡量错得多离谱

均方误差（MSE）是最常用的回归损失：

**L = (1/n) Σ (ŷᵢ - yᵢ)²**

平方让正负误差都变成正数，并更严厉地惩罚大误差。训练就是最小化 L。

## 梯度下降：往低处走

梯度告诉你损失增长最快的方向，所以更新参数时往反方向走：

**w ← w - η · ∂L/∂w**

其中 η 是学习率。学习率太小收敛慢，太大可能震荡甚至发散。实践中会用 Adam 等自适应优化器，但理解梯度下降仍是基础。

~~~python
import numpy as np

# 构造 y = 3x + 2 附近的数据
rng = np.random.default_rng(0)
x = rng.uniform(0, 10, 100)
y = 3 * x + 2 + rng.normal(0, 1.5, 100)

w, b, lr = 0.0, 0.0, 0.01
for epoch in range(2000):
    pred = w * x + b
    error = pred - y
    dw = 2 * np.mean(error * x)
    db = 2 * np.mean(error)
    w -= lr * dw
    b -= lr * db

print(round(w, 2), round(b, 2))
~~~

运行后 w 接近 3、b 接近 2，说明模型从数据中恢复出了生成规律。

## sklearn 版本

~~~python
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_squared_error

model = LinearRegression().fit(X_train, y_train)
pred = model.predict(X_test)
print(mean_squared_error(y_test, pred))
~~~

## 什么时候不该用线性回归

- 关系明显非线性（如周期性、阈值效应）。
- 特征之间存在严重共线性，权重解释会失真。
- 存在强离群点，MSE 会被少数极端值主导。

线性回归的价值在于**简单、可解释、是可靠的基线**。任何复杂模型都应先和它比一比。
`,
      keyPoints: [
        "线性回归用加权和拟合目标，MSE 衡量预测误差。",
        "梯度下降沿损失下降方向迭代更新参数，学习率决定步长。",
        "复杂模型上线前，应先与线性基线比较。",
      ],
      cards: [
        {
          front: "均方误差（MSE）的公式与特点？",
          back: "L = (1/n)Σ(ŷ-y)²。正负误差抵消被消除，大误差被平方放大，对离群点敏感。",
        },
        {
          front: "学习率过大会发生什么？",
          back: "参数更新步长过大，损失可能震荡、来回跳跃甚至发散，无法收敛。",
        },
        {
          front: "线性回归中权重 w 的含义？",
          back: "在其他特征不变时，该特征每增加一个单位，预测输出平均变化 w 个单位。",
        },
      ],
      quiz: [
        {
          q: "梯度下降更新参数的方向是？",
          options: ["梯度方向", "梯度反方向", "随机方向", "始终增大参数"],
          answer: 1,
          explain: "梯度指向损失增长最快方向，最小化损失应沿负梯度方向更新。",
        },
        {
          q: "MSE 对哪类数据特别敏感？",
          options: ["类别标签", "离群点/极端值", "缺失值", "文本长度"],
          answer: 1,
          explain: "误差被平方放大，极端值会产生巨大损失，显著影响参数。",
        },
      ],
      practice: "用上面的 NumPy 代码训练直线拟合，分别把学习率改为 0.001、0.1，记录损失曲线并解释差异。",
      resources: [
        { label: "scikit-learn LinearRegression", url: "https://scikit-learn.org/stable/modules/linear_model.html" },
        { label: "Gradient Descent 可视化", url: "https://developers.google.com/machine-learning/crash-course/linear-regression/gradient-descent" },
      ],
    },
    {
      id: "s3-l3",
      title: "分类与逻辑回归",
      subtitle: "从分数到概率，再到决策",
      duration: 30,
      level: "进阶",
      objectives: [
        "理解 sigmoid 如何把线性输出变成概率",
        "理解交叉熵损失与决策阈值",
        "解释为什么准确率会误导人",
      ],
      content: `
## 分类不是回归

预测「是否点击」不能直接套线性回归，因为输出应限制在 0 到 1 之间。逻辑回归先算线性分数 z = wᵀx + b，再用 sigmoid 压缩：

**σ(z) = 1 / (1 + e⁻ᶻ)**

输出可解释为「属于正类的概率」。当概率大于阈值（默认 0.5）时判为正类。

## 决策边界

二分类时，σ(z)=0.5 对应 z=0，也就是一个线性边界。逻辑回归是**线性分类器**：它只能画出直线/平面来分隔类别。特征工程或核方法可以扩展它的表达能力。

## 交叉熵：惩罚自信的错误

二分类交叉熵：

**L = -[y·log(p) + (1-y)·log(1-p)]**

当真实标签为 1 而模型给出 p=0.99，损失接近 0；若给出 p=0.01，损失会非常大。它比 MSE 更适合概率输出，梯度性质也更好。

## 阈值是业务决策

0.5 不是铁律。疾病筛查宁可误报也要少漏诊，阈值应调低；垃圾邮件拦截怕误杀重要邮件，阈值可调高。**模型输出概率，阈值由业务代价决定。**

~~~python
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report

model = LogisticRegression(max_iter=1000)
model.fit(X_train, y_train)
proba = model.predict_proba(X_test)[:, 1]
pred = (proba >= 0.4).astype(int)
print(classification_report(y_test, pred))
~~~

## 多分类

常见做法是一对多（one-vs-rest）或 softmax。softmax 把多个分数转成总和为 1 的概率分布：

**softmax(zᵢ) = eᶻⁱ / Σⱼ eᶻʲ**

大模型预测下一个 token，最后一层就是在这个巨大的词表上做 softmax。
`,
      keyPoints: [
        "逻辑回归用 sigmoid 把线性分数转成概率，是线性分类器。",
        "交叉熵对「自信地答错」惩罚极重，适合概率分类。",
        "分类阈值应按业务代价设定，不应盲目使用 0.5。",
      ],
      cards: [
        {
          front: "sigmoid 函数的作用？",
          back: "把任意实数压缩到 (0,1)，使线性输出可以解释为正类概率。",
        },
        {
          front: "为什么分类任务常用交叉熵而不是 MSE？",
          back: "交叉熵直接衡量概率分布差异，对自信错误惩罚更强，梯度更适合分类训练。",
        },
        {
          front: "为什么分类阈值不一定取 0.5？",
          back: "阈值影响漏报与误报的权衡，应根据业务代价选择，例如筛查场景优先降低漏诊。",
        },
      ],
      quiz: [
        {
          q: "逻辑回归的输出经过 sigmoid 后，值域是？",
          options: ["(-∞, +∞)", "[0, 1]", "(0, 1)", "{-1, 1}"],
          answer: 2,
          explain: "sigmoid 输出严格在 0 到 1 之间，可解释为概率。",
        },
        {
          q: "疾病筛查场景通常应如何调整阈值？",
          options: ["调高，减少误报", "调低，减少漏诊", "保持 0.5 不变", "与阈值无关"],
          answer: 1,
          explain: "筛查更怕漏掉真正患者，降低阈值能提高召回率，代价是更多误报。",
        },
      ],
      practice: "在乳腺癌或信用卡欺诈数据集上训练逻辑回归，分别用 0.2、0.5、0.8 作为阈值，比较精确率与召回率。",
      resources: [
        { label: "scikit-learn 逻辑回归", url: "https://scikit-learn.org/stable/modules/linear_model.html#logistic-regression" },
        { label: "Google: Classification", url: "https://developers.google.com/machine-learning/crash-course/classification" },
      ],
    },
    {
      id: "s3-l4",
      title: "过拟合与正则化",
      subtitle: "模型太聪明，反而考不好",
      duration: 30,
      level: "进阶",
      objectives: [
        "用偏差-方差解释欠拟合与过拟合",
        "使用 L1/L2 正则化与早停控制复杂度",
        "用交叉验证获得稳定评估",
      ],
      content: `
## 两种失败

- **欠拟合**：模型太简单，训练集和测试集都差。好比用直线拟合抛物线。
- **过拟合**：模型把训练集的噪声也背下来，训练集很好，测试集明显变差。

偏差高通常欠拟合，方差高通常过拟合。增加数据、降低模型复杂度、正则化、早停，都是降低方差的手段。

## 看学习曲线

同时画训练损失与验证损失：

- 两条都高且接近 → 欠拟合，试试更强模型或更好特征。
- 训练低、验证高且差距扩大 → 过拟合，试试正则化、更多数据、早停。

不要只看某一个 epoch 的数字，趋势更重要。

## L1 与 L2 正则化

在损失中加入参数惩罚：

- **L2（权重衰减）**：λΣw²，让权重整体变小、更平滑，是最常用选择。
- **L1**：λΣ|w|，倾向于把部分权重压到 0，产生稀疏解，可用于特征选择。

λ 越大，正则化越强。它本质是在「拟合数据」和「保持模型简单」之间做权衡。

## 早停

训练时持续监控验证集指标，连续若干轮没有改善就停止，并恢复表现最好的参数。简单、便宜、非常有效。

## 交叉验证

把训练数据分成 K 份，轮流用其中一份验证、其余训练，最后取平均。K 通常取 5 或 10。它比单次划分更稳定，尤其适合小数据集。

~~~python
from sklearn.model_selection import cross_val_score
from sklearn.ensemble import RandomForestClassifier

model = RandomForestClassifier(
    n_estimators=200,
    max_depth=5,
    min_samples_leaf=3,
    random_state=42,
)
scores = cross_val_score(model, X, y, cv=5, scoring="f1")
print(scores.mean(), scores.std())
~~~

注意：交叉验证必须在训练数据内部做，测试集仍然只在最后使用一次。

## 正则化不是万能药

如果数据本身有泄漏、标签错误或分布偏移，正则化救不了。先检查数据，再谈模型复杂度。
`,
      keyPoints: [
        "欠拟合是偏差高，过拟合是方差高；看训练/验证损失趋势判断。",
        "L2 让权重变小更平滑，L1 倾向稀疏；早停是低成本的正则化。",
        "交叉验证提供更稳定的评估，但测试集仍只用于最终检验。",
      ],
      cards: [
        {
          front: "如何从损失曲线判断过拟合？",
          back: "训练损失持续下降，但验证损失先降后升，二者差距扩大，说明模型开始记忆训练集噪声。",
        },
        {
          front: "L1 与 L2 正则化的主要区别？",
          back: "L1 惩罚绝对值，倾向产生稀疏权重（可做特征选择）；L2 惩罚平方，让权重整体变小、更平滑。",
        },
        {
          front: "早停（early stopping）是什么？",
          back: "监控验证集指标，连续若干轮不再改善就停止训练，并恢复最佳 checkpoint，防止过拟合。",
        },
      ],
      quiz: [
        {
          q: "训练集准确率 99%，测试集 62%，最可能是？",
          options: ["欠拟合", "过拟合", "数据量太大", "学习率太小"],
          answer: 1,
          explain: "训练与测试差距巨大，模型记住了训练集但不能泛化，是典型过拟合。",
        },
        {
          q: "下列哪种方法不能直接缓解过拟合？",
          options: ["增加正则化强度", "使用早停", "增加更多训练数据", "增加模型层数与参数量"],
          answer: 3,
          explain: "增大模型容量通常会加剧过拟合，其余三项都能降低方差。",
        },
      ],
      practice: "用同一个数据集训练深树与浅树，画出训练/验证曲线，再尝试 L2 正则化与早停，记录测试指标变化。",
      resources: [
        { label: "scikit-learn 交叉验证", url: "https://scikit-learn.org/stable/modules/cross_validation.html" },
        { label: "Understanding Bias-Variance", url: "https://mlu-explain.github.io/bias-variance/" },
      ],
    },
    {
      id: "s3-l5",
      title: "评估指标与数据泄漏",
      subtitle: "准确率 99% 也可能是坏模型",
      duration: 30,
      level: "进阶",
      objectives: [
        "读懂混淆矩阵、精确率、召回率与 F1",
        "理解 ROC-AUC 与 PR-AUC 的适用场景",
        "识别常见数据泄漏及其后果",
      ],
      content: `
## 混淆矩阵

二分类有四种结果：真正例 TP、假正例 FP、真负例 TN、假负例 FN。所有分类指标都从这四个数推导。

- **精确率 Precision = TP / (TP + FP)**：预测为正的里有多少是真的。
- **召回率 Recall = TP / (TP + FN)**：真正的正例里找回了多少。
- **F1 = 2PR / (P + R)**：精确率与召回率的调和平均。

精确率和召回率通常此消彼长。提高阈值会减少误报、提高精确率，但可能漏掉更多正例。

## 准确率陷阱

如果 1000 个样本里只有 10 个欺诈，全部预测「正常」就有 99% 准确率，但召回率为 0，模型毫无价值。**类别不平衡时，不要只看 accuracy。**

## ROC-AUC 与 PR-AUC

- ROC 曲线横轴假正率、纵轴真正率，AUC 衡量模型排序能力，对类别比例不敏感。
- PR 曲线横轴召回率、纵轴精确率，在正类极少时更能反映实际效果。

如果一个模型用于「从百万商品中找少量相关项」，PR-AUC 通常比 ROC-AUC 更有参考价值。

## 数据泄漏的几种常见形式

1. **预处理泄漏**：用全量数据做标准化/填充，再划分数据集。
2. **时间泄漏**：用未来数据预测过去，例如随机划分时间序列。
3. **目标泄漏**：特征里含有标签的「事后信息」，如用「是否已还款」预测「是否会违约」。
4. **重复样本泄漏**：同一实体同时出现在训练集和测试集。
5. **调参泄漏**：反复用测试集选模型，测试集事实上变成了验证集。

泄漏的典型信号是「效果好得不真实」。上线后性能骤降，通常就是它在作祟。

## 正确划分时间序列

~~~python
# 按时间排序后，用过去训练、未来测试
df = df.sort_values("date")
split = int(len(df) * 0.8)
train, test = df.iloc[:split], df.iloc[split:]
~~~

分组数据（同一用户多条记录）要用 GroupKFold，确保同一组不会跨训练/测试。

## 业务指标优先

离线 AUC 很高，不代表业务有效。最终要看转化率、成本、人工审核负担等真实指标，并做 A/B 测试。
`,
      keyPoints: [
        "精确率关注「预测为正的有多准」，召回率关注「真正的正例找回多少」。",
        "类别不平衡时，准确率会严重误导，应看 F1、PR-AUC 等。",
        "数据泄漏常表现为异常好的离线指标，必须按时间/实体正确划分。",
      ],
      cards: [
        {
          front: "精确率与召回率的公式？",
          back: "Precision = TP/(TP+FP)，Recall = TP/(TP+FN)。前者看误报，后者看漏报。",
        },
        {
          front: "为什么类别不平衡时准确率不可靠？",
          back: "多数类占比极高时，全部预测为多数类也能得到高准确率，但少数类完全识别不出来。",
        },
        {
          front: "时间序列数据为什么不能随机划分？",
          back: "随机划分会让未来信息进入训练集，造成时间泄漏，离线评估虚高，线上失效。",
        },
      ],
      quiz: [
        {
          q: "癌症筛查模型最应优先关注哪个指标？",
          options: ["准确率", "召回率", "训练速度", "模型参数量"],
          answer: 1,
          explain: "漏诊代价高，应优先提高召回率，必要时接受更多误报。",
        },
        {
          q: "以下哪项是数据泄漏？",
          options: [
            "按时间顺序划分训练/测试集",
            "只用训练集计算标准化参数",
            "用「最终是否违约」作为预测「是否违约」的特征",
            "使用 GroupKFold 按用户分组",
          ],
          answer: 2,
          explain: "「最终是否违约」是标签的事后信息，预测时不可能获得，属于典型目标泄漏。",
        },
      ],
      practice: "在一个不平衡数据集上训练分类器，输出混淆矩阵、精确率、召回率、F1 与 ROC-AUC，并解释各指标差异。",
      resources: [
        { label: "scikit-learn 模型评估", url: "https://scikit-learn.org/stable/modules/model_evaluation.html" },
        { label: "Google: Imbalanced Data", url: "https://developers.google.com/machine-learning/data-prep/construct/sampling-splitting/imbalanced-data" },
      ],
    },
  ],
};
