export default {
  id: 2,
  title: "Python 与数据基本功",
  tagline: "把想法变成能运行的代码",
  description: "从零写出第一段 Python，掌握 AI 工程最常用的数据结构、NumPy 向量运算和 Pandas 数据处理。",
  level: "入门",
  color: "#60a5fa",
  icon: "code",
  lessons: [
    {
      id: "s2-l1",
      title: "Python 起步",
      subtitle: "环境、变量、条件与循环",
      duration: 25,
      level: "入门",
      objectives: [
        "安装并运行 Python，理解脚本与交互式环境",
        "掌握变量、列表、字典、条件与循环",
        "写出一个能处理成绩列表的小程序",
      ],
      content: `
## 先跑起来

安装 Python 3.11+ 后，在终端输入 **python --version** 确认成功。建议用 VS Code 或 Cursor 写代码，并安装 Python 插件。

两个基本入口：

- 交互式：终端输入 **python**，逐行执行，适合试验。
- 脚本：新建 **hello.py**，写好后运行 **python hello.py**，适合保存项目。

## 变量与类型

~~~python
name = "小明"
age = 20
score = 88.5
is_student = True

print(f"{name} 今年 {age} 岁，成绩 {score}")
~~~

常见类型：字符串 str、整数 int、浮点数 float、布尔值 bool。Python 是动态类型，但变量的值仍有明确类型。

## 列表与字典

列表存有序的一组值，字典存键值对。它们几乎出现在每个 AI 项目里：样本列表、配置字典、API 返回的 JSON。

~~~python
scores = [72, 88, 95, 61]
student = {"name": "小明", "score": 88}

print(scores[0])          # 72，下标从 0 开始
print(student["name"])    # 小明
print(len(scores))        # 4
~~~

## 条件与循环

~~~python
for score in scores:
    if score >= 90:
        level = "优秀"
    elif score >= 75:
        level = "良好"
    else:
        level = "继续加油"
    print(score, level)
~~~

缩进在 Python 中是语法的一部分。冒号表示一个代码块开始，下一行必须缩进。

## 列表推导式

把「对每个元素做处理」写得更紧凑：

~~~python
passed = [s for s in scores if s >= 60]
adjusted = [min(100, s + 5) for s in scores]
~~~

第一次看不懂没关系，先会读，再慢慢会写。

## 函数

把重复逻辑封装起来：

~~~python
def average(values):
    if not values:
        return 0
    return sum(values) / len(values)

print(average(scores))
~~~

函数让代码可复用、可测试。后面的模型训练、数据处理，都是大量函数的组合。
`,
      keyPoints: [
        "Python 用缩进表示代码块，冒号开启一个块。",
        "列表有序、字典按键访问，是 AI 项目中最常用的容器。",
        "函数把逻辑封装起来，便于复用与测试。",
      ],
      cards: [
        {
          front: "Python 列表和字典的区别？",
          back: "列表用整数下标访问、强调顺序；字典用键访问、强调映射关系。",
        },
        {
          front: "列表推导式的作用？",
          back: "用一行表达式完成「遍历 + 筛选 + 变换」，生成新列表，例如 [x*2 for x in nums if x>0]。",
        },
        {
          front: "Python 中缩进为什么重要？",
          back: "缩进是语法的一部分，用来划分代码块；缩进错误会直接导致程序报错或逻辑错误。",
        },
      ],
      quiz: [
        {
          q: "scores = [72, 88, 95]，scores[1] 的值是？",
          options: ["72", "88", "95", "报错"],
          answer: 1,
          explain: "Python 下标从 0 开始，scores[1] 是第二个元素 88。",
        },
        {
          q: "下面哪个写法能生成只包含及格分数的列表？",
          options: ["[s for s in scores if s >= 60]", "[s if s >= 60]", "for s in scores: s >= 60", "scores.filter(60)"],
          answer: 0,
          explain: "列表推导式 [表达式 for 元素 in 可迭代对象 if 条件] 是标准写法。",
        },
      ],
      practice: "写一个脚本：给定成绩列表，输出平均分、最高分、及格人数，以及每个人的等级。",
      resources: [
        { label: "Python 官方教程（中文）", url: "https://docs.python.org/zh-cn/3/tutorial/" },
        { label: "Automate the Boring Stuff", url: "https://automatetheboringstuff.com/" },
      ],
    },
    {
      id: "s2-l2",
      title: "函数与数据结构",
      subtitle: "用模块化思维组织 AI 代码",
      duration: 25,
      level: "入门",
      objectives: [
        "熟练使用列表、字典、集合与元组",
        "写出带参数、返回值与默认值的函数",
        "理解不可变对象与可变对象的常见坑",
      ],
      content: `
## 为什么 AI 代码离不开容器

一条训练样本通常是字典：文本、标签、来源。一个批次是列表。去重统计用集合。配置用嵌套字典。把这些用熟，读开源代码会轻松很多。

## 四种常用容器

~~~python
# 列表：有序、可修改
docs = ["第一篇文章", "第二篇文章"]
docs.append("第三篇文章")

# 元组：有序、不可修改，适合固定结构
point = (0.5, 0.2)

# 集合：自动去重，适合查找与集合运算
tags = {"RAG", "Agent", "RAG"}
print(tags)  # {'RAG', 'Agent'}

# 字典：键值映射
sample = {"text": "你好", "label": 1, "source": "x.com"}
~~~

## 函数：输入、处理、输出

~~~python
def clean_text(text, max_len=200):
    text = text.strip().replace("\\n", " ")
    return text[:max_len]

def make_sample(text, label=0):
    return {
        "text": clean_text(text),
        "label": label,
        "tokens": len(clean_text(text)),
    }

print(make_sample("  这是一段文本  "))
~~~

好函数通常只做一件事，名字能说清意图。参数用默认值表达常用配置，返回值保持结构稳定。

## 类型提示让协作更稳

~~~python
def average(values: list[float]) -> float:
    return sum(values) / len(values) if values else 0.0
~~~

Python 不会在运行时强制检查类型，但类型提示能帮助编辑器和队友发现错误，也是现代 AI 代码库的常见风格。

## 可变对象的坑

~~~python
def add_item(item, bucket=[]):
    bucket.append(item)
    return bucket

print(add_item("a"))  # ['a']
print(add_item("b"))  # ['a', 'b'] 默认列表被复用了
~~~

默认参数只在函数定义时求值一次。正确写法是用 None 表示「未提供」，在函数内部创建新列表：

~~~python
def add_item(item, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(item)
    return bucket
~~~

## 读开源代码的方法

先找入口函数，再顺着数据流看：输入是什么 → 经过哪些变换 → 输出是什么。不要从第一行开始逐行读，先建立全局结构。
`,
      keyPoints: [
        "列表、元组、集合、字典各有适用场景，读代码时先判断容器的意图。",
        "函数应单一职责，参数与返回值结构要稳定。",
        "默认参数不要使用可变对象，避免跨调用共享状态。",
      ],
      cards: [
        {
          front: "集合（set）最适合什么场景？",
          back: "去重和成员判断，例如统计唯一标签、求交集/并集。集合无序，不能按下标访问。",
        },
        {
          front: "为什么函数默认参数不能直接写空列表？",
          back: "默认值只在定义时创建一次，多次调用会共享同一个列表；应使用 None 并在函数内部新建。",
        },
        {
          front: "阅读陌生 AI 代码的第一原则？",
          back: "先找入口与数据流：输入是什么、经过哪些变换、输出是什么，再深入细节。",
        },
      ],
      quiz: [
        {
          q: "需要统计一组文本里出现了哪些不重复的标签，最适合用？",
          options: ["列表", "元组", "集合", "字符串"],
          answer: 2,
          explain: "集合自动去重，并支持快速的成员判断。",
        },
        {
          q: "def f(x, cache={}): 这种写法的主要风险是？",
          options: ["语法错误", "默认字典被所有调用共享", "不能传参", "运行速度太慢"],
          answer: 1,
          explain: "默认参数在定义时只求值一次，cache 会被多次调用共享，导致状态污染。",
        },
      ],
      practice: "把上一课的成績脚本拆成三个函数：清洗数据、计算统计、格式化输出，并加上类型提示。",
      resources: [
        { label: "Real Python: Data Structures", url: "https://realpython.com/python-data-structures/" },
        { label: "Python Type Hints", url: "https://docs.python.org/3/library/typing.html" },
      ],
    },
    {
      id: "s2-l3",
      title: "NumPy：向量思维",
      subtitle: "AI 计算为什么不用 for 循环",
      duration: 30,
      level: "进阶",
      objectives: [
        "理解数组的形状（shape）与广播机制",
        "用向量化运算替代逐元素循环",
        "实现标准化与余弦相似度",
      ],
      content: `
## 从标量到张量

NumPy 的核心是 ndarray：同类型元素组成的多维数组。标量是 0 维，向量是 1 维，矩阵是 2 维，更高维统称张量。PyTorch 的张量在概念上几乎一样。

~~~python
import numpy as np

x = np.array([1, 2, 3])          # 形状 (3,)
W = np.array([[1, 0], [0, 1], [1, 1]])  # 形状 (3, 2)
y = x @ W                         # 矩阵乘法，形状 (2,)
print(y)  # [4 5]
~~~

**形状不匹配是 AI 代码最常见的报错来源之一**。遇到错误先打印 shape。

## 向量化：整块计算

~~~python
prices = np.array([100, 200, 300])
discounted = prices * 0.8 + 5
mask = discounted > 200
print(discounted[mask])
~~~

同样的操作如果对一百万个元素写 Python 循环，会慢很多。NumPy 把循环下沉到 C 层，并利用 SIMD 并行，这就是「向量化」。

## 广播机制

形状不同的数组做运算时，NumPy 会在兼容的维度上自动扩展：

~~~python
matrix = np.array([[1, 2, 3], [4, 5, 6]])  # (2, 3)
bias = np.array([10, 20, 30])               # (3,)
print(matrix + bias)
# [[11 22 33]
#  [14 25 36]]
~~~

规则从末尾维度对齐：维度相等，或其中一个为 1，就可以广播。不要依赖过于复杂的隐式广播，显式 reshape 更易读。

## 两个必会操作

标准化让不同量纲的特征可比：

~~~python
x = np.array([2.0, 4.0, 6.0])
z = (x - x.mean()) / (x.std() + 1e-8)
~~~

余弦相似度衡量两个向量的方向接近程度，是 embedding 检索的基础：

~~~python
def cosine(a, b):
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-8))

print(cosine(np.array([1, 0]), np.array([0.9, 0.1])))
~~~

## 随机数与可复现

训练模型前固定随机种子，才能比较实验：

~~~python
rng = np.random.default_rng(42)
noise = rng.normal(0, 0.1, size=10)
~~~

新代码推荐 default_rng，而不是旧的 np.random.seed。
`,
      keyPoints: [
        "ndarray 的核心属性是形状；遇到计算错误先检查 shape。",
        "向量化把循环下沉到底层，是 AI 计算性能的基础。",
        "广播从末尾维度对齐；标准化与余弦相似度是必会操作。",
      ],
      cards: [
        {
          front: "NumPy 广播机制的基本规则？",
          back: "从末尾维度开始对齐：维度相等，或其中一个为 1 时可扩展；否则报错。",
        },
        {
          front: "为什么 AI 代码偏好向量化而不是 for 循环？",
          back: "向量化把批量运算交给底层优化代码（C/SIMD/GPU），速度远高于 Python 逐元素循环。",
        },
        {
          front: "余弦相似度衡量什么？",
          back: "两个向量方向的接近程度，与长度无关；常用于 embedding 语义检索。",
        },
      ],
      quiz: [
        {
          q: "形状为 (2,3) 的矩阵与形状为 (3,) 的向量相加，结果是？",
          options: ["报错", "形状 (2,3)，每行加上该向量", "形状 (3,2)", "形状 (2,)"],
          answer: 1,
          explain: "向量在行方向广播，等价于每一行都加上同一个向量。",
        },
        {
          q: "标准化 (x - mean) / std 的主要目的是？",
          options: ["增加数据量", "让不同特征的尺度可比，利于模型训练", "删除异常值", "把数据变成整数"],
          answer: 1,
          explain: "标准化把特征缩放到均值 0、标准差 1，避免量纲大的特征主导模型。",
        },
      ],
      practice: "生成两组随机向量，分别计算欧氏距离与余弦相似度，观察长度不同但方向相近的向量结果差异。",
      resources: [
        { label: "NumPy 官方快速入门", url: "https://numpy.org/doc/stable/user/quickstart.html" },
        { label: "NumPy Broadcasting", url: "https://numpy.org/doc/stable/user/basics.broadcasting.html" },
      ],
    },
    {
      id: "s2-l4",
      title: "Pandas：数据清洗",
      subtitle: "真实数据永远是脏的",
      duration: 30,
      level: "进阶",
      objectives: [
        "用 DataFrame 读取、筛选、分组与聚合数据",
        "处理缺失值、重复值与类型错误",
        "画出第一张探索性图表",
      ],
      content: `
## DataFrame 是什么

可以把 DataFrame 想成一张带索引的表格：每列有名字和类型，每行是一条记录。AI 项目里，加载数据集、检查分布、构造特征，几乎都从它开始。

~~~python
import pandas as pd

df = pd.DataFrame({
    "text": ["很好用", "太差了", None, "还不错"],
    "label": [1, 0, 1, 1],
    "likes": [12, 3, None, 8],
})
print(df.head())
print(df.info())
~~~

## 先体检，再分析

拿到数据先做四件事：

1. **看形状与类型**：df.shape、df.dtypes。
2. **看缺失**：df.isna().sum()。
3. **看重复**：df.duplicated().sum()。
4. **看分布**：数值列 describe()，类别列 value_counts()。

~~~python
print(df.isna().sum())
print(df["label"].value_counts())
print(df.describe())
~~~

## 清洗的常见动作

~~~python
# 删除文本为空的行
df = df.dropna(subset=["text"])

# 数值缺失用中位数填充
df["likes"] = df["likes"].fillna(df["likes"].median())

# 去重
df = df.drop_duplicates(subset=["text"])

# 文本清洗
df["text"] = df["text"].str.strip()

# 类型转换
df["label"] = df["label"].astype(int)
~~~

处理缺失值没有万能答案：删除会损失样本，填均值会缩小方差，填特殊值会引入人为模式。要结合业务含义选择，并在报告中说明。

## 筛选与分组

~~~python
positive = df[df["label"] == 1]
stats = df.groupby("label")["likes"].agg(["count", "mean", "median"])
print(stats)
~~~

## 画图检查直觉

~~~python
import matplotlib.pyplot as plt

df["label"].value_counts().plot(kind="bar")
plt.title("Label distribution")
plt.show()
~~~

图表的第一价值不是好看，而是帮你发现异常：类别极度不平衡、长尾分布、离群点、时间断层。

## 一个真实提醒

**数据泄漏**往往在清洗阶段埋下。例如用全量数据的均值填充缺失值，再划分训练/测试集，测试集信息就漏进了训练过程。正确顺序是：先划分，再只用训练集统计量处理两边。
`,
      keyPoints: [
        "拿到数据先体检：形状、类型、缺失、重复、分布。",
        "缺失值处理要结合业务含义，并在报告中说明策略。",
        "先划分训练/测试集，再计算填充统计量，避免数据泄漏。",
      ],
      cards: [
        {
          front: "Pandas 数据体检的四个基本检查？",
          back: "shape/dtypes 看结构，isna 看缺失，duplicated 看重复，describe/value_counts 看分布。",
        },
        {
          front: "为什么不能先用全量数据算均值再划分数据集？",
          back: "测试集信息会泄漏到训练过程，导致评估虚高。应先划分，只用训练集统计量处理数据。",
        },
        {
          front: "类别不平衡会带来什么问题？",
          back: "模型可能偏向多数类，准确率看起来高但对少数类识别差；需要看精确率、召回率、F1 等指标。",
        },
      ],
      quiz: [
        {
          q: "查看每列缺失值数量的写法是？",
          options: ["df.isna().sum()", "df.dropna()", "df.info", "df.fillna(0)"],
          answer: 0,
          explain: "df.isna() 生成布尔表，sum() 按列统计 True 的数量。",
        },
        {
          q: "下列关于数据泄漏的说法，正确的是？",
          options: [
            "先划分训练/测试集，再只用训练集统计量处理缺失值，可以避免统计信息泄漏",
            "用全量数据计算均值再划分数据集，是推荐做法",
            "只要数据量大，就不会发生数据泄漏",
            "数据泄漏只会影响训练速度，不影响评估结果",
          ],
          answer: 0,
          explain: "正确顺序是先划分，再只用训练集计算填充值、标准化参数等；用全量统计量会让测试信息漏进训练，导致评估虚高。",
        },
      ],
      practice: "找一份公开 CSV（如 Kaggle 数据集），完成数据体检、缺失值处理、按类别分组统计，并画一张分布图。",
      resources: [
        { label: "Pandas 官方 10 分钟入门", url: "https://pandas.pydata.org/docs/user_guide/10min.html" },
        { label: "Kaggle Datasets", url: "https://www.kaggle.com/datasets" },
      ],
    },
  ],
};
