# 《天坛雪霁》数字水墨论文精读

2026 年 12 月 18 日　·　随舟北京公开画面　·　对照源码版本 `d78ed22`

**最先要回答的问题是，同一笔在离线求解时和在浏览器落纸时，究竟相差多少。** 如果二者差别大，即使求解器完美地完成了目标，放到真实画面里也可能丢掉枝干走势或压暗积雪。第二个问题才是目标本身，例如让观者觉得“清幽”，同时避免“萧瑟”压过初晴的暖意。

[论文目录](references/README.md) · [28 项研究的综合述评](synthesis.md) · [研究目录](README.md) · [创作手记](../scenes/beijing/README.md)

下文的文件页码从 PDF 封面起计，可能与期刊页码不同。若阅读器没有自动跳页，请手动输入所标页码。

## 阅读边界

沿用原有两轮资料的顺序，首轮六项记为 A 至 F，次轮记为 01 至 22。首轮精读对 23 份论文 PDF 及 02、08 两项的在线正文按问题选读方法、实验、图表与讨论。归档时补齐 02 的期刊原件、04 的作者版和 08 的作者站存档，另读了 Jiaqi Chen 的早期报告。每条给出具体的回查位置。未逐页翻译，未运行作者代码，也未对本画做新的渲染实验。

- **03** 读到出版社摘要和部分正文转录，后者有双栏错位，仅取能核对的观察方法。
- **04** 已从香港科技大学课题组取得主文、两份实现说明、流程图和博士论文。主文第 7 页对计算开销的说明补足了早先只看水流更新的记录。
- **05** 核对期刊题录和摘要，另读同名三作者稿和魏德乐的博士论文。两份作者名单不同，区分引用。
- **09** 本次按同题同作者的公开稿 1911.08002 第 2 版阅读，列出原笔记链接以供核对。不把同题的其他版本或早期学位报告视为同一份实验记录。
- 02 的统计人数已与期刊原件第 9 至 11 页交叉核对。以预印本为依据的条目只代表所读版本。中文题名为译述，文中的“建议”“推断”和数值举例均为项目分析。公开仓库通过外部出处链接供查阅，本地留存原件清单见[本地原件清单](references/pdf/README.md)，各版本差异、校验清单与缺失项见[版本说明](references/README.md)。

## 一、先区分三种容易混淆的评判

| 要回答的问题 | 观看时给什么 | 允许得出的结论 | 对应研究 |
|---|---|---|---|
| 两幅哪里不同 | 原图与同位置的成对局部 | 差异大小、方向、是否容易觉察 | E、09、D |
| 少了几笔还能读出什么 | 原场景和匿名候选，先看全画 | 地标、空间与树干走势能否被读出 | 06、12、15 |
| 哪幅值得多看 | 先不给参考图和版本名，观看全画及一段动画 | 观看者的感受、选择和分歧 | 02、F、18、22 |

如果评审先看局部放大图，又被告知新版用了更复杂的算法，就很难判断正常观看时是否真的更好。先收集完整画面的判断，再把局部放大用于追查原因。

<a id="ref-01"></a>

### 01　从绘画六法看传统中国画的计算研究

[外部原文 PDF](https://jcst.ict.ac.cn/fileup/1000-9000/PDF/JCST-2024-2-4-3408-269.pdf) · [文件第 3 页 · 第 2 节，样本文献和分类方法](https://jcst.ict.ac.cn/fileup/1000-9000/PDF/JCST-2024-2-4-3408-269.pdf#page=3) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-ink.md#item-01)

Wei Zhang 等，2024 年。[正文第 2 节、第 6 节和结论](https://jcst.ict.ac.cn/fileup/1000-9000/PDF/JCST-2024-2-4-3408-269.pdf)

作者沿参考文献与引文扩展到 112 项，再依据研究范围选出 94 项，并与两位领域专家讨论分类。用研究对象、应用目的和技术方法交叉检索，可以发现只按算法名称分类容易忽略的问题。文末指出物象与笔触研究较多，情感和构图的研究相对少。筛选主动排除了部分理论、评价和独立书法研究，不能把 94 当成这一领域的论文总数。

**对本画的影响**　同一句“天坛不够清楚”要再问一次。是没认出建筑、看不清檐口，还是在近方形画幅里找不到远殿？分别考虑物象、用笔和位置。后两类尤其不能用同一次锐化回答。

<a id="ref-02"></a>

### 02　中国国画情感—美感数据库

[期刊页面（PDF 正文从第 5 页起；第 10 页表 4、5；第 11 页表 7）](https://www.cjig.cn/zh/article/doi/10.11834/jig.190102/) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-ink.md#item-02)

湛颖、高妍、谢凌云，2019 年。[中文正文第 1、2 节与表 4、表 7](https://www.cjig.cn/zh/article/doi/10.11834/jig.190102/)

中文正文把实验分成几步。40 人先筛词，另一个环节有 50 人给 40 个词做五级评价。研究先提取 9 个因子，再结合词义归并为气势、清幽、生机、雅致和萧瑟。对具体画作进行情感与美感标注的是 20 人，511 幅基础图中另插入 6 次重复呈现来检查反复评价的一致性。不能把筛词人数当成每幅画的评审人数。

**原件核对**　PDF 含 4 页前置内容，论文印刷页码为 2267 至 2278。文件第 10 页表 5 将美感类别和强度分开，类别从五项中选一，强度另按九级记录。文件第 11 页表 7 的山水样本有 255 幅，其中 44 幅归入清幽，30 幅归入萧瑟，另有 6 幅无法分类。这些数量描述该组样本，不给本画规定应当追求的分数。

**关键区别**　研究既记录某个词被多少人选择，也记录这种感受的强弱。一半人觉得非常清幽，和大家都觉得有些清幽，可能得到相近均值，却是两种不同的创作反馈。五类是描述，萧瑟没有天然的低分。

**用于本画**　无鸟、停枝、飞离分别问“天气像什么时候”“从哪里感到冷或暖”。之后再询问清幽和生机。若只有飞离瞬间被打断，先检查速度和对比度。静态国画数据无法证明某种扑翼节奏最好。

<a id="ref-e"></a>

### E　深度特征与人的感知相似性

[外部原文 PDF](https://openaccess.thecvf.com/content_cvpr_2018/papers/Zhang_The_Unreasonable_Effectiveness_CVPR_2018_paper.pdf) · [文件第 6 页 · 图 3、4，特征距离与人眼判断](https://openaccess.thecvf.com/content_cvpr_2018/papers/Zhang_The_Unreasonable_Effectiveness_CVPR_2018_paper.pdf#page=6) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round1-foundations.md#item-e)

Richard Zhang 等，2018 年。[原文第 2 节、图 4、表 5 与迁移实验](https://openaccess.thecvf.com/content_cvpr_2018/papers/Zhang_The_Unreasonable_Effectiveness_CVPR_2018_paper.pdf)

任务之一是在一幅参考局部旁，判断两个受扰动的 64 × 64 图块谁更接近它。另一项任务是判断两个局部是否可区分。测试还包括超分辨率、插帧等实际算法输出。不同网络的深层特征在这些任务上具有价值，但在特定失真上深入微调也可能降低跨任务表现。

**代码对照**　项目 `scripts/fit-tiantan-jiaomo.py:179–193、264–277` 对冻结的 VGG-16 三组激活做加权绝对差，另有像素、雪面和参数惩罚。它与论文的感知度量有渊源，不能直接冠以论文的完整指标名。尤其要注意，参考图由脚本自己把暗谷加深产生。这个量可以评估“执行得像不像”，无法判断“加深是否合适”。

<a id="ref-f"></a>

### F　个性化图像审美

[外部原文 PDF](https://openaccess.thecvf.com/content_ICCV_2017/papers/Ren_Personalized_Image_Aesthetics_ICCV_2017_paper.pdf) · [文件第 8 页 · 表 2，个体偏好预测的对照](https://openaccess.thecvf.com/content_ICCV_2017/papers/Ren_Personalized_Image_Aesthetics_ICCV_2017_paper.pdf#page=8) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round1-foundations.md#item-f)

Jian Ren 等，2017 年。[主动选择实验、图 5、图 6 与结论](https://openaccess.thecvf.com/content_ICCV_2017/papers/Ren_Personalized_Image_Aesthetics_ICCV_2017_paper.pdf)

作者学习个人评分对通用评分的偏移，同时利用画面内容和审美属性。图 5 看整本相册，图 6 剔除用于更新模型的图再看。作者也指出，不同主动选择策略会留下不同的测试图，因此后一种比较仍有不完全公平之处。

**用于本画**　保留完全相同的一组未参与筛选的候选作最终比较。不能把同一版相邻的飞鸟帧分别当作训练和验证样本。单幅作品只积累了几次选择时，保留评审原话比训练个性化模型更可靠。

## 二、笔锋、纸与颜料需要分别校准

<a id="ref-a"></a>

### A　三维毛笔的形变

[外部原文 PDF](https://www.cse.ust.hk/VCB/PG02.pdf) · [文件第 4 页 · 第 4.2 节，笔头动力学与分毫](https://www.cse.ust.hk/VCB/PG02.pdf#page=4) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round1-foundations.md#item-a)

Nelson S.-H. Chu、Chiew-Lan Tai，2002 年。[正文第 4.1、4.2、5.1、6 节](https://www.cse.ust.hk/VCB/PG02.pdf)

笔头用骨架和外表面近似，在每个时刻求满足约束的低能量形状。纸面阻挡、弹性、沿不同方向移动的摩擦共同改变笔腹，湿笔还会保留一部分前次变形。作者把纸面扩散列为后续集成工作。文章演示的笔头变形能力不能当成整套宣纸已经得到验证。

**可辨别的现象**　让同一宽度的笔画先向右再急转向下。若转向前后都只是横截面对着切线瞬间旋转，就不会有拖锋。项目 `craft/brush.ts:107–185` 以路径参数、法向、固定分毫和种子控制笔迹。要研究动态笔头，可先只加一个延迟的笔腹方向，对照急弯与直线，不必先模拟数百根毫毛。

<a id="ref-b"></a>

### B　计算机生成水彩

[外部原文 PDF](https://grail.cs.washington.edu/wp-content/uploads/2015/08/curtis-1997-cgw.pdf) · [文件第 5 页 · 第 4.5、4.6 节，颜料附着和水痕](https://grail.cs.washington.edu/wp-content/uploads/2015/08/curtis-1997-cgw.pdf#page=5) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round1-foundations.md#item-b)

Cassidy Curtis 等，1997 年。[图 3、分层模拟与未来工作](https://grail.cs.washington.edu/wp-content/uploads/2015/08/curtis-1997-cgw.pdf)

浅水层负责横向输运，沉积层负责颜料在纸上附着与再进入水流，毛细层控制湿区向外生长。独立薄色层叠加时，另用光学模型处理吸收和散射。文末承认回流与湿画过程仍分开处理，干笔也没有完全覆盖。

**用于本画**　宫墙发灰先拆出单层。单层就有块状污斑，查色斑分布。单层舒服、叠完才发脏，查色层组合。两色交界随先后顺序显著变化时，才有充分理由试水流与沉积。纸纹、流动、叠色需要三种不同的对照。

<a id="ref-03"></a>

### 03　纸墨模型与扩散边缘

[返回论文目录](references/README.md) · [选读与项目推论](notes/round2-ink.md#item-03)

Jintae Lee，2001 年。[出版社记录](https://doi.org/10.1016/S0097-8493%2800%2900132-1) · [原文转录，图 1、5 至 7](https://www.scribd.com/document/350324646/Lee-2001) · [后续论文第 2 页](https://www.scitepress.org/PublishedPapers/2007/20719/20719.pdf#page=2) · [魏德乐博士论文第 37 页](https://web.archive.org/web/20251205210407id_/https://ir.lib.nycu.edu.tw/bitstream/11536/64557/1/381201.pdf#page=37)

**从现有内容能确认什么。** 图 1 将同类墨迹放到不同基底上观察，图 5 至 7 依次涉及生成纤维、纸面单元之间的连接和扩散前沿。可把纸面理解为许多相邻的小格。相邻只说明位置近，格子之间的纤维连接还决定了墨迹往哪里继续。若只在画完的边缘加随机起伏，就没有表达这种位置之间的关联。

**两篇后续研究提供的旁证。** 魏德乐的学位论文第 4.1 节把纸张单元称为 papel，注明来源为参考文献 [20，即 Lee 的 2001 年论文](https://web.archive.org/web/20251205210407id_/https://ir.lib.nycu.edu.tw/bitstream/11536/64557/1/381201.pdf#page=98)。Wang 与 Rokne 在 [2007 年论文第 2 页](https://www.scitepress.org/PublishedPapers/2007/20719/20719.pdf#page=2)讨论这种波前传播的局限，随后在[第 3 页式（3）](https://www.scitepress.org/PublishedPapers/2007/20719/20719.pdf#page=3)用相邻节点间的压力差和连接属性求流量。压力求解属于后者，不能反推成 Lee 的公式。原转录的双栏和符号有错位，未据此抄录系数。

**用于本画。** 在同一块纸上画两次相近的雪檐灰笔。第一组固定纸面位置，只换笔触方向。第二组固定方向，平移纸面。保留笔心深度、边缘宽度和渗出位置三项观察。如果最深的缺口总跟着笔走，先检查笔刷。如果它总停在纸面的同一位置，再讨论纤维方向是否过强。此方法是项目诊断建议。

<a id="ref-04"></a>

### 04　MoXi 的纸内渗流

[返回论文目录](references/README.md) · [选读与项目推论](notes/round2-ink.md#item-04)

Nelson S.-H. Chu、Chiew-Lan Tai，2005 年。[作者版全文（课题组站点）](https://cse.hkust.edu.hk/visgraph/MoXi/moxi.pdf) · [论文题录](https://doi.org/10.1145/1073204.1073221) · [香港科技大学项目页](https://cse.hkust.edu.hk/visgraph/MoXi/)

**一笔墨落下后去了哪里。** [主文第 4 页](https://cse.hkust.edu.hk/visgraph/MoXi/moxi.pdf#page=4)区分纸面、流动和固着三层。纸面存下尚未吸收的余墨，纸内可用的容量限制每次渗入量。水在流动层中迁移，遇到纤维间空隙、施胶等差异时，各方向通行程度不同。颜料逐渐沉积到固着层。前景、远山等项目画层负责景物的远近关系，两者不能按层数一一对应。

**为什么墨边比简单模糊更难做。** [第 5 页第 5.3.3 节](https://cse.hkust.edu.hk/visgraph/MoXi/moxi.pdf#page=5)讨论湿润前沿的停滞和不规则性。[第 6 页](https://cse.hkust.edu.hk/visgraph/MoXi/moxi.pdf#page=6)分别处理刚湿的格子与已经湿润的格子。前者要从流入方向带入颜料，后者可以沿速度反向寻找上一步的颜料。作者在[博士论文第 61 页](https://cse.hkust.edu.hk/visgraph/MoXi/ChuPhDThesis2007.pdf#page=61)讨论观察到的分流和阻碍，在[第 76 页第 3.8.3 节](https://cse.hkust.edu.hk/visgraph/MoXi/ChuPhDThesis2007.pdf#page=76)说明干燥时单向固着的假设。这个假设限制了用该模型推演干墨再次遇水的能力。

**四张纹理与六次更新的范围。** [实现补充表 1、2](https://cse.hkust.edu.hk/visgraph/MoXi/MoXi_suppli.pdf#page=1)和[实现简报表 3](https://cse.hkust.edu.hk/visgraph/MoXi/implsketch_07_submitted.pdf#page=1)给出水流部分的安排。四张纹理保存静止分量、各方向分布、速度与水量等数据。六次更新涵盖存水、碰撞、迁移与流场更新。[主文第 7 页](https://cse.hkust.edu.hk/visgraph/MoXi/moxi.pdf#page=7)还列出颜料与胶的另外六次更新，边界修整另行计算。可用[渲染流程图](https://cse.hkust.edu.hk/visgraph/MoXi/RenderPassChart25.pdf#page=1)核对读写顺序。只按六次估算完整渲染会低估工作量。

**用于本画。** 先取一处柏皮接雪的位置。固定原曲线，分别保存刚落下、扩散中、干透后的局部。若笔心保持而灰边更自然，才有理由扩大离线试验。若只想得到干透的纹理，项目可以只保存最后一幅。后两句话是制作建议，尚未复现论文。

<a id="ref-09"></a>

### 09　机器人书法与动态笔刷

[外部原文 PDF](https://arxiv.org/pdf/1911.08002v2) · [文件第 7 页 · 图 8、9，字形和误差对照](https://arxiv.org/pdf/1911.08002v2#page=7) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-ink.md#item-09)

Sen Wang 等，2020 年。[所读稿图 3、4、7–9 和第七节](https://arxiv.org/pdf/1911.08002v2) · [前次收录地址](https://arxiv.org/abs/2003.01565)

宽度、拖长、偏移和方向共同决定笔头足迹。作者实测不同高度下的落笔，宽度和拖长近似线性，偏移却可能在中间达到最大。图 7 比较点和长钩，图 8、9 把虚拟与实体输出分开列示。论文承认仿真与真实落笔仍有差距，并未模拟所有主动分叉行为。

**最可迁移的方法**　固定一组路径，把离线预测和浏览器最终落笔并列，按笔型统计差异。先测直线、缓弧、急转、交叠和雪缘。用微小的正负参数变化检查两边是否连改善方向都相反。

<a id="chen-2019"></a>

### 补读　为什么模拟的字很像，落到纸上却走了样

本地留档原件：Jiaqi Chen，2019 年（`pdf/09-chen-伪谱最优控制与模拟毛笔的机器人书法-2019年报告.pdf`，见第 14 页图 7；校验值见 [SHA256SUMS](references/SHA256SUMS)） · [与 09 号公开稿分开阅读](#ref-09)

这份 18 页的报告研究用伪谱最优控制和模拟毛笔完成机器人书法。作者先从字形得到初始轨迹，再以单笔为单位寻找更合适的运动。第 5 节的图 7 把模拟结果和实际书写放在一起。简化模型中笔画已经可以辨认，机器人按相应轨迹书写时，毛笔形变却使落纸结果偏离预期。第 6 节和图 8 说明了剩下的差距。作者报告的 8% 至 16% 像素误差是这套设备上的经验范围，不能用作随舟的合格线。

**对本画的启发**　同样一条曲线，求解器输出的软覆盖与浏览器笔刷留下的分毫会有差别。可以在中檐只改变一次宽度，保存拟合预览、浏览器城景层和最后合成图。若前两幅变化方向已经相反，继续降低离线误差可能放大偏差。若前两幅一致，第三幅才偏，再查看纸纹和雾。具体例子见[从算稿到定稿](../scenes/beijing/notes/05-fitting.md)。

## 三、为什么树皮、山石、题款不能共用一个细节指标

<a id="ref-05"></a>

### 05　山石纹理的结构约束

[返回论文目录](references/README.md) · [选读与项目推论](notes/round2-ink.md#item-05)

Der-Lor Way、Zen-Chung Shih，2001 年。[两作者期刊版题录](https://doi.org/10.1111/1467-8659.00505) · [三作者同名稿存档](https://web.archive.org/web/20240610072628id_/http://dspace.fcu.edu.tw/bitstream/2377/3288/1/ce07ics002000000215.pdf) · [魏德乐博士论文存档](https://web.archive.org/web/20251205210407id_/https://ir.lib.nycu.edu.tw/bitstream/11536/64557/1/381201.pdf)

**版本关系。** 期刊署名两人。本地归档的 8 页稿件首页依次署名 Chih-Wei Hsu、Der-Lor Way、Zen-Chung Shih。102 页博士论文的作者是魏德乐，指导教授是施仁忠。博士论文[第 100 页文献 45](https://web.archive.org/web/20251205210407id_/https://ir.lib.nycu.edu.tw/bitstream/11536/64557/1/381201.pdf#page=100)单独列出 2001 年的期刊论文。以下具体做法均按实际读到的版本标注。

**三作者稿提供了一个可以画出来的步骤。** 先框定石面上需要皴擦的区域，使局部网格顺着轮廓变化。结点各自占据一块范围，再从范围边缘继续布点。图 12、13 见[第 5 页](https://web.archive.org/web/20240610072628id_/http://dspace.fcu.edu.tw/bitstream/2377/3288/1/ce07ics002000000215.pdf#page=5)，区域与成画示例见[第 7 页](https://web.archive.org/web/20240610072628id_/http://dspace.fcu.edu.tw/bitstream/2377/3288/1/ce07ics002000000215.pdf#page=7)，图 29、30 的原作和仿绘对照见[第 8 页](https://web.archive.org/web/20240610072628id_/http://dspace.fcu.edu.tw/bitstream/2377/3288/1/ce07ics002000000215.pdf#page=8)。排布疏密和笔路形状由此可以分开讨论。

**博士论文把二维网格和三维方向分开讲。** [第 64 至 67 页](https://web.archive.org/web/20251205210407id_/https://ir.lib.nycu.edu.tw/bitstream/11536/64557/1/381201.pdf#page=64)从四角、边界和内部结点建立局部绘画网格。[第 85 页](https://web.archive.org/web/20251205210407id_/https://ir.lib.nycu.edu.tw/bitstream/11536/64557/1/381201.pdf#page=85)用侧锋沿流线表现斧劈皴。同一条方向线可以承载不同笔形。不能把二维结点试验直接当成已验证的三维方案。

**用于本画。** 左下雪石先标上表面和背光面。保持积雪遮罩与总体暗部面积，第一轮只改笔向，第二轮才换侧锋。若第一轮就能看出石头转折，可以继续使用二维网格。若只是多了纹理，先复查石面分区。

<a id="ref-06"></a>

### 06　树皮为何应当围绕整根树干转向

[外部原文 PDF](https://naos-be.zcu.cz/server/api/core/bitstreams/e4e63a8f-240a-4525-a587-e7fe39bada2c/content) · [文件第 5 页 · 图 5，树皮单笔和结节](https://naos-be.zcu.cz/server/api/core/bitstreams/e4e63a8f-240a-4525-a587-e7fe39bada2c/content#page=5) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-ink.md#item-06)

Der-Lor Way、Yu-Ru Lin、Zen-Chung Shih，2002 年。[正文第 4.1、4.2.2 与第 6 节](https://naos-be.zcu.cz/server/api/core/bitstreams/e4e63a8f-240a-4525-a587-e7fe39bada2c/content)

深度突变可以发现轮廓，却可能漏掉深度接近的对象边界与同一表面的折痕。作者结合深度、法线、曲率和对象标识，决定纹理何处出现、向哪里旋转、远处缩小多少。纹理图样可围绕主方向加偏角，再通过已占区域控制重叠。文末仍把树骨架提取和繁多树种风格列作后续问题。

**对照本地**　`fit-tiantan-jiaomo.py:82–89、116–135` 已从明暗结构张量估计切向，先选显著位置，抑制附近候选，再设置起止点与弯曲。问题在于积雪边缘也能产生很强的图像方向。如果它和树皮纵向相交，只靠局部梯度可能沿着雪走。建议先在这类交叉处补一条手工主轴，比较“仅用局部方向”和“低置信度时采用主轴”两组，不必先建完整三维树。

<a id="ref-08"></a>

### 08　从楷书图像回推毛笔轨迹

[返回论文目录](references/README.md) · [选读与项目推论](notes/round2-ink.md#item-08)

Fenghui Yao、Guifeng Shao、Jianqiang Yi，2004 年。[田纳西州立大学作者站存档（14 页全文）](https://web.archive.org/web/20240429083818id_/https://faculty.tnstate.edu/ToBeDeleted_2014_0227/fyao/MyPaper-PDF/2004/EEAI%20paper.pdf) · [出版记录](https://doi.org/10.1016/j.engappai.2004.08.008)

**从字形到轨迹。** [文件第 6 页第 3.2 节](https://web.archive.org/web/20240429083818id_/https://faculty.tnstate.edu/ToBeDeleted_2014_0227/fyao/MyPaper-PDF/2004/EEAI%20paper.pdf#page=6)把纸面上的二维路径和笔头接触的变化分开。细化图像可以得到中心线，交叉处如何分段、沿哪条支路走，还要借助笔画类型与转折知识。提取出的二维线条本身无法交代整笔的轻重。

**看结果时对照两张图。** [第 13 页图 24、表 3](https://web.archive.org/web/20240429083818id_/https://faculty.tnstate.edu/ToBeDeleted_2014_0227/fyao/MyPaper-PDF/2004/EEAI%20paper.pdf#page=13)在同一撇画上改变倾斜系数，观察笔画变细或变粗的快慢。[第 14 页图 25](https://web.archive.org/web/20240429083818id_/https://faculty.tnstate.edu/ToBeDeleted_2014_0227/fyao/MyPaper-PDF/2004/EEAI%20paper.pdf#page=14)并排给出输入、笔顺、提取的路径和机器人实写。图 24 的系数与笔头沿高度方向的运动有关，不能直接拿来设置网页像素宽度。

**用于本画。** 若题款里的“霁”字在小屏幕上粘成一块，先检查字内的空隙，再检查相邻字的间距。当前 [题款实现](../../src/scenes/beijing/paper/inscription.ts)按字绘制，没有逐笔的压力轨迹。若只是字间太挤，改变整列步长就足以试验。若要再现书写过程，才需要单独处理笔顺和接触变化。

<a id="ref-10"></a>

### 10　InkDiffuser 的笔心、边界与过渡

[外部原文 PDF](https://arxiv.org/pdf/2605.05865v1) · [文件第 8 页 · 图 5、6，消融和参数变化](https://arxiv.org/pdf/2605.05865v1#page=8) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-ink.md#item-10)

Kunchong Shi、Jing Zhang，2026 年。[预印本第 4 节，消融与权重敏感性、图 5–6](https://arxiv.org/pdf/2605.05865)

模型用高频特征辅助保住复杂字形；另用可微形态约束，分别处理笔心、扩散范围和边界平滑。单独加强高频后，一些结构指标改善，感知距离却略变差。形态损失权重继续变大，也会出现感知距离与结构相似度方向相反的情况。这个分歧比挑一个最好的数字更值得注意。

**项目推论**　先用“雪”“霁”做两个字的对照。字内白缝是否连通、细横是否断开、整字边缘是否显硬要分别记录。保留拓扑可以借鉴这里的形态思路。生成模型中的“扩散”不能据以证明模拟了真实水墨渗流。

<a id="ref-11"></a>

### 11　历史书法风格理解与材料偏差

[外部原文 PDF](https://arxiv.org/pdf/2607.04147v1) · [文件第 13 页 · 表 4、5，真实样本与描述消融](https://arxiv.org/pdf/2607.04147v1#page=13) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-ink.md#item-11)

Yinsheng Yao 等，2026 年。[HCSU 预印本，表 4、表 5 及局限](https://arxiv.org/pdf/2607.04147)

把碑拓和墨迹分开之后，作者还比较原始图、改尺寸图和标准化图。相同探测模型在这些条件下的结果不同，专家描述的收益也没有在所有子集保持一致。论文承认字帖和字典来源会损失细微墨色，各书体数量也不平衡。

**用于本画**　模型说得出“飞白”“苍劲”，不说明它能看出屏幕上哪一横断了。比较两版时统一显示尺寸、底色和截图方式。题字与印章分别审看。原研究关注书法识别，不能用来替印章真伪或设计优劣背书。

## 四、从“把曲线画好”到“决定哪些曲线该画”

<a id="ref-c"></a>

### C　可微矢量光栅化能解决的范围

[外部原文 PDF](https://people.csail.mit.edu/tzumao/diffvg/diffvg.pdf) · [文件第 8 页 · 图 8，曲线边缘的预滤波](https://people.csail.mit.edu/tzumao/diffvg/diffvg.pdf#page=8) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round1-foundations.md#item-c)

Tzu-Mao Li 等，2020 年。[DiffVG 正文图 8、梯度验证与局限](https://people.csail.mit.edu/tzumao/diffvg/diffvg.pdf) · [作者绘画示例第 121–186 行](https://github.com/BachiLi/diffvg/blob/master/apps/painterly_rendering.py#L121-L186)

像素覆盖跨越路径边界会突然改变，作者通过预滤波求可用梯度。多重采样和解析近似有不同的代价。图 8 的近平行边问题对窄雪檐有启发，几条很近的边在解析近似下可能被错误地合并。其局限一节明确指出，路径的增删和顺序是离散选择，连续求导不会自动解决。

**项目判断**　屋檐脚本只在固定曲线族内微调，可以先用已有渲染器。若要测精度，选相距很近的一暗一亮两条檐线，比较两者交叠处的覆盖。先看浏览器输出，再决定是否需要 DiffVG 对照。不要只为“减少笔数”引入它。

<a id="ref-d"></a>

### D　神经绘画的非重叠问题

[外部原文 PDF](https://openaccess.thecvf.com/content/CVPR2021/papers/Zou_Stylized_Neural_Painting_CVPR_2021_paper.pdf) · [文件第 5 页 · 图 6，像素误差与输运距离](https://openaccess.thecvf.com/content/CVPR2021/papers/Zou_Stylized_Neural_Painting_CVPR_2021_paper.pdf#page=5) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round1-foundations.md#item-d)

Zhengxia Zou 等，2021 年。[论文图 6、图 13–14、表 1](https://openaccess.thecvf.com/content/CVPR2021/papers/Zou_Stylized_Neural_Painting_CVPR_2021_paper.pdf) · [优化与合成源码](https://github.com/jiupinjia/stylized-neural-painting/blob/main/painter.py#L211-L270)

设一小段细墨与目标完全错开，向目标移动一像素后仍然不相交。逐像素差可能几乎不变，求解器难以知道向哪边走。作者引入带熵正则的输运距离处理位置偏差，并分开预测着色与覆盖。表 1 比较的是渲染前景和透明度的复现精度。代码中输运损失由开关控制，不能假定每次运行都用了它。

**用于本画**　笔已经对准、只嫌浓淡不合适时，输运的优先级很低。若错位的细枝反复缩到消失，先检查是否缺少位置梯度。只在局部允许移动，防止把附近另一条枝当成目标。

<a id="ref-12"></a>

### 12　长笔如何转弯，什么时候停

[外部原文 PDF](https://mrl.cs.nyu.edu/publications/painterly98/hertzmann-siggraph98.pdf) · [文件第 3 页 · 曲线笔触的方向和长度](https://mrl.cs.nyu.edu/publications/painterly98/hertzmann-siggraph98.pdf#page=3) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-painting.md#item-12)

Aaron Hertzmann，1998 年。[正文第 2 节，长笔伪代码及讨论](https://mrl.cs.nyu.edu/publications/painterly98/hertzmann-siggraph98.pdf)

每一尺度以模糊后的参考图计算局部误差，先决定哪里值得补笔。笔沿梯度的垂直方向行走，挑选与前一步方向一致的一侧，混入前一步方向以控制弯曲。达到最短长度后，如果画布已有颜色比继续覆盖更接近参考，就可以收笔。梯度消失时也会停。

**用于本画**　这个停止条件很适合有留白的雪景。树皮长笔走到覆雪边缘时，先比较继续覆盖是否会破坏现存亮部。对天然空白区另外加保护。仅按高频误差补画会让枝叶比真正重要的殿顶得到更多注意。

<a id="ref-13"></a>

### 13　连续落笔的奖励与动作分组

[外部原文 PDF](https://openaccess.thecvf.com/content_ICCV_2019/papers/Huang_Learning_to_Paint_With_Model-Based_Deep_Reinforcement_Learning_ICCV_2019_paper.pdf) · [文件第 7 页 · 图 8，奖励与动作分组的消融](https://openaccess.thecvf.com/content_ICCV_2019/papers/Huang_Learning_to_Paint_With_Model-Based_Deep_Reinforcement_Learning_ICCV_2019_paper.pdf#page=7) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-painting.md#item-13)

Zhewei Huang 等，2019 年。[原文第 5.4 节、图 7–8](https://openaccess.thecvf.com/content_ICCV_2019/papers/Huang_Learning_to_Paint_With_Model-Based_Deep_Reinforcement_Learning_ICCV_2019_paper.pdf)

智能体把当前画布当成状态，用可微渲染近似评估接下来一组笔触的作用。文中消融比较了像素奖励与判别器奖励，后者在相应实验中甚至取得更低的测试像素误差。把多笔组成一步减少决策轮数，同时增加每步难度。作者设定下五笔一组效果好，换题材没有固定组数保证。

**项目推论**　先按共同任务成组，例如一条雪檐与一段阴影、一个树节与两片树皮。若整组开关比逐笔试错更能说明问题，即使不训练智能体也已获得这个启发。

<a id="ref-14"></a>

### 14　并行预测笔触时怎样避免重复

[外部原文 PDF](https://openaccess.thecvf.com/content/ICCV2021/papers/Liu_Paint_Transformer_Feed_Forward_Neural_Painting_With_Stroke_Prediction_ICCV_2021_paper.pdf) · [文件第 8 页 · 第 4.3 节，笔触预测消融](https://openaccess.thecvf.com/content/ICCV2021/papers/Liu_Paint_Transformer_Feed_Forward_Neural_Painting_With_Stroke_Prediction_ICCV_2021_paper.pdf#page=8) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-painting.md#item-14)

Songhua Liu 等，2021 年。[Paint Transformer 原文图 2、图 6、第 4.3 节及结论](https://openaccess.thecvf.com/content/ICCV2021/papers/Liu_Paint_Transformer_Feed_Forward_Neural_Painting_With_Stroke_Prediction_ICCV_2021_paper.pdf)

作者随机生成前景笔和背景笔，得到已知答案的中间画布与目标图。预测结果与目标笔触做集合匹配，另用置信度决定哪些笔真正落下。消融显示，去掉像素约束影响位置和颜色，去掉参数约束易重复，去掉尺度相关约束会削弱大笔的表现。原方法对跨块的细长区域仍有改进余地。

**用于本画**　可以用项目自己的浏览器笔刷生成成对样本。先检查给定笔迹能否找回等效宽度和浓淡，再谈训练。古柏长干跨越多块，先保持一条完整路径，不宜按方格切断后各自预测。

<a id="ref-15"></a>

### 15　CLIPascene 的简化损失与作者实现

[外部原文 PDF](https://openaccess.thecvf.com/content/ICCV2023/papers/Vinker_CLIPascene_Scene_Sketching_with_Different_Types_and_Levels_of_Abstraction_ICCV_2023_paper.pdf) · [文件第 5 页 · 图 8，简化与内容保持的关系](https://openaccess.thecvf.com/content/ICCV2023/papers/Vinker_CLIPascene_Scene_Sketching_with_Different_Types_and_Levels_of_Abstraction_ICCV_2023_paper.pdf#page=5) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-painting.md#item-15)

Yael Vinker 等，2023 年。[原文第 3.3 节、式（3）至（6）与表 3](https://openaccess.thecvf.com/content/ICCV2023/papers/Vinker_CLIPascene_Scene_Sketching_with_Different_Types_and_Levels_of_Abstraction_ICCV_2023_paper.pdf) · [笔触保留实现](https://github.com/yael-vinker/SceneSketch/blob/master/models/painter_params.py#L201-L207) · [损失实现](https://github.com/yael-vinker/SceneSketch/blob/master/models/loss.py#L342-L368)

论文分别控制位置和简化。保留概率缩放笔宽，优化中仍可恢复先前变弱的笔。作者把前景和背景分开处理。用户研究给出原图和两幅草图，允许平局，问的是前后景与语义有没有被保留。表 3 的偏好比例不能解释为哪张画更美。

**复现时最容易忽略的一处差异**　为便于比较，记稀疏项为 S，内容损失为 C，目标比为 r。以下只对比单个比例项，假设两边代入相同标量且 C 大于零。

| 版本 | 比例项 | 举例，S = 0.20，C = 0.10，r = 1 |
|---|---|---|
| 论文式（5） | (S / C − r)² | 1 |
| 仓库 RatioLoss 的标量形式 | (S − r × C)² | 0.01 |

第二式等于第一式乘 C²。两者都在 S = r × C 时为零，但 C 随训练改变，梯度和相对权重也会变。仓库还会汇总若干层的原始内容损失并单独处理其他权重，见[损失组装第 147–171 行](https://github.com/yael-vinker/SceneSketch/blob/master/models/loss.py#L147-L171)。上例没有比较整套训练效果，也不能单凭差异判定哪一版有错。

**对本画最重要的迁移边界**　细毫有最小线宽。直接把宽度乘零，不保证前端完全没有像素。想看“去掉一笔”的真实效果，按原始序号跳过该笔绘制，保留其余笔触的种子。先固定坐标，第二轮再允许位置变化。

<a id="ref-16"></a>

### 16　区域先行的笔触排序

[外部原文 PDF](https://arxiv.org/pdf/2506.09969v1) · [文件第 2 页 · 图 1，区域划分和落笔顺序](https://arxiv.org/pdf/2506.09969v1#page=2) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-painting.md#item-16)

Jeripothula Prudviraj、Vikram Jamwal，2025 年。[预印本第 2.2 节和图 3–4](https://arxiv.org/pdf/2506.09969)

先分区和矢量化，再用聚类与路径排序组织同一区域的笔触。要区分两种对象：可由多种曲线描述的区域轮廓，以及最终使用的带角度、宽高和颜色的矩形笔。文章用不同尺寸和题材展示生成过程，不能由此推断矩形笔能复现枯柏分毫。

**项目取舍**　现有画层已经提供了大部分语义边界。取分组与局部排序即可，先保留现有笔刷。树节附近按距离很近的两笔也可能分属树干与雪缘，需要对象约束。

## 五、把一笔画得好看，和把它放对位置

<a id="ref-17"></a>

### 17　可微重建中的落色、纹理和揉擦

[外部原文 PDF](https://arxiv.org/pdf/2511.13191v1) · [文件第 10 页 · 图 12，不同笔数下的重建](https://arxiv.org/pdf/2511.13191v1#page=10) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-painting.md#item-17)

Ying Jiang 等，2025 年。[预印本第 3 节、图 12、表 4、局限](https://arxiv.org/pdf/2511.13191) · [作品示例](https://yingjiang96.github.io/DiffPaintWebsite/)

同一套表示包含曲线、两端半径、两端颜色、透明度和风格参数。落色阶段处理几何和颜色，再按几何生成纹理。揉擦笔只调整几何，因为颜色来自画布。论文按 128、256、512 笔等预算比较，还请 14 人做两选一判断，其中 3 人为专业艺术家。作者承认分块内落色与揉擦顺序预设，开放曲线难以充分表现水墨的不规则渗化边界。

**对本画**　把宫墙内颜色过碎与雪檐边界发糊分开处理。试揉擦时只移动墙内已有颜色，禁止跨越雪线。在同一笔数、相同墙色下观察，别把整体降对比误判为颜色更自然。两选一排除了“没差别”，本画评审应保留这个选项。

<a id="ref-18"></a>

### 18　少量油画笔样能证明什么

[外部原文 PDF](https://arxiv.org/pdf/2603.01103v1) · [文件第 16 页 · 第 6.3 节，泛化限制](https://arxiv.org/pdf/2603.01103v1#page=16) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-painting.md#item-18)

Dantong Qin 等，2026 年。[StrokeDiff 预印本第 3.2、4.1、4.4.3、6.1–6.2 节](https://arxiv.org/pdf/2603.01103)

第 4.1 节说明原始数据为同一画师的 520 笔，470 笔训练、50 笔测试。训练增强后得到 9400 个样本，独立原笔仍只有 470。方法在训练时引入随机笔样提供形状先验，绘制位置另由下游预测器安排。51 人评价中，画风和纹理等方面的优势伴随内容保留的代价。

**重要限制**　作者明确写到未完成对水彩和水墨的泛化实验。论文提及在准备水墨笔样，不能推断已有可用水墨模型。先向外部模型索要更丰富的单笔，解决不了古柏长枝受分块截断的问题。以后若自建训练集，应先按原笔或书写者切分，再做旋转、翻转等增强。

<a id="ref-19"></a>

### 19　可控生成中国山水时，小目标会怎样

[外部原文 PDF](https://arxiv.org/pdf/2304.04156v2) · [文件第 5 页 · 图 4、5，条件控制与用户偏好](https://arxiv.org/pdf/2304.04156v2#page=5) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-painting.md#item-19)

Zhongqi Wang 等，2023 年。[CCLAP 公开稿图 4–7，失败案例与结论](https://arxiv.org/pdf/2304.04156)

内容生成和风格聚合分开，实验用四段文字与七张风格参考组合成 28 张图。另一项实验让 70 位志愿者判断作品是否出自人手。作者报告生成结果被判为人工的比例为 61.7%，人工作品为 69.6%。这测的是归因，和愿不愿意细看是不同的问题。

图 7 中的小人物难以生成，作者推测与样本占比和画面占比有关。**项目推断**　双鹊、金顶和朱印也都很小，整图评价可能对这些地方不敏感。继续把它们作为可分开检查的对象更稳妥，不能据这篇文章断言模型一定画不好这些对象。

## 六、画里的时间、作画的时间、观看的时间

<a id="ref-07"></a>

### 07　从成画整理一条合理笔序

[外部原文 PDF](https://d-nb.info/1172205442/34) · [文件第 11 页 · 第 6.3 节，推测笔序的局限](https://d-nb.info/1172205442/34#page=11) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-ink.md#item-07)

Fan Tang 等，2018 年。[作者页](https://graphics.uni-konstanz.de/publikationen/Tang2018AnimatedConstructionChinese/index.html) · [正文图 5、表 2、局限](https://d-nb.info/1172205442/34)

先组织结构、局部与装饰三个阶段，再让同组笔在位置、形状、墨色、干湿等方面尽量连贯。作者用 63 人的成对比较检验次序效果，另有受过艺术训练的评审评价准确程度。作者指出，单靠低层特征会拆散语义上应一起画的对象，大写意山水和精细画法也存在笔触提取困难。

**用于本画**　这适合组织可解释的中间画面。从已有分层导出“树干和主要空隙”“枝群与承雪位置”“焦墨与细枝”三步，观察主轴在哪一步被遮住。这是诊断办法，不代表历史上真实的作画次序。

<a id="ref-20"></a>

### 20　动画中的笔触依附与遮挡

[外部原文 PDF](https://www.eecs.umich.edu/courses/eecs498-2/papers/meier96.pdf) · [文件第 3 页 · 图 2，动画中笔触的绘制流程](https://www.eecs.umich.edu/courses/eecs498-2/papers/meier96.pdf#page=3) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-painting.md#item-20)

Barbara J. Meier，1996 年。[正文图 2、图 8 与遮挡讨论](https://www.eecs.umich.edu/courses/eecs498-2/papers/meier96.pdf)

将稳定的粒子锚定在物体表面，再投影成屏幕笔触。这样可以避免每帧重新抽样，或运动物体像隔着固定纹理的玻璃。即便每个粒子身份稳定，深度顺序交换时仍会出现跳变。作者讨论了背面粒子的渐入和透明度控制。

**用于本画**　固定在画幅的纸纹、随羽翼运动的肩斑、偶尔越过尾部的枝条属于三套坐标关系。若肩斑经过树枝时闪一次，逐帧核查遮挡先后。若在空白雪地也闪，再检查纸面采样和插值。此前没有实测到这个故障。

<a id="ref-21"></a>

### 21　一幅画的多种创作过程

[外部原文 PDF](https://arxiv.org/pdf/2001.01026v2) · [文件第 9 页 · 图 11，重建作画过程的失败案例](https://arxiv.org/pdf/2001.01026v2#page=9) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-painting.md#item-21)

Amy Zhao 等，2020 年。[公开稿表 1、图 11–12、附录问卷](https://arxiv.org/pdf/2001.01026)

方法以成画为条件，反复采样可能的画面变化。附录写明 150 名参与者先看真实样本再判断。真实视频总体仍更受偏好。一个值得注意的反例是，以单条真实轨迹做逐帧绝对差比较时，渐渐显影的模糊结果可能占优，因为合理但次序不同的另一种画法会被罚得更重。失败案例包括一步改动许多互不相干的细处。

**用于本画**　如果仅展示画中双鹊活动，就检查动作连贯性。若未来想展示从白纸到成画的过程，先标清真实记录、代码回放或推测性重建。三者不可互相代替。

<a id="ref-22"></a>

### 22　负山水与观看者的参与

[外部原文 PDF](https://arxiv.org/pdf/2508.16612v2) · [文件第 11 页 · 第 4 节，观众反馈和时间体验](https://arxiv.org/pdf/2508.16612v2#page=11) · [返回论文目录](references/README.md) · [选读与项目推论](notes/round2-painting.md#item-22)

Aven-Le Zhou，2025 年。[预印本第 4 节及结论](https://arxiv.org/pdf/2508.16612)

视线触发局部生成和过渡。作者通过展场半结构访谈，讨论共情、疏离、误读等不同反应。开放问题能发现作品传达了作者没有预料到的意思；它也不能隔离出视觉、声音、展场和交互各自的因果影响。

**用于本画**　把“哪一刻你愿意继续停留”放在“看见几只喜鹊”之前。观察者主动找鸟后，注意力分布已经改变。原作品探讨生态主题和注视交互，无法为本画新增追踪输入提供必要性证据。

## 七、回到源码：目前最划算的四个对照

下列是把研究方法用于随舟的推断。路径从项目根目录起算。所引数字来自本地文件和最近两次提交的静态比对，没有运行新实验。

### 1　先辨认求解器和画布之间的差别

`scripts/fit-tiantan-roof.py:125–148` 用每笔相对同一底色的亮度差累加近似结果。`src/scenes/beijing/temple/paint.ts:82–91` 依次画轮廓、薄洗、湿笔；`src/scenes/beijing/craft/brush.ts:50–99` 用有透明度的多边形落色。`src/scenes/beijing/pigments.ts:11–12` 还重映射了雪色和檐下暗色。

**手算一个示意例子。** 假设亮度在 0 至 1 之间，底色为 0.8，两笔同色均为 0.2，每笔在同一像素覆盖 30%。线性累加时为 0.8 + 2 × 0.3 × (0.2 − 0.8) = 0.44。按顺序覆盖，第一笔后为 0.62，第二笔后为 0.494。差 0.054。这里只说明合成规则可以产生差异，绝不是实测的天坛误差。

**最小验证**　同色单笔、同色交叠、深浅交叠、交换先后四组。统一颜色、底色和坐标，先比较无雾的建筑层，再比较最后着色。若单笔已偏，先查色表、笔宽和抗锯齿；若仅交叠时偏，先查合成。单笔的按压曲线已经相近，不应一开始就把笔刷重做。

### 2　古柏先查一笔实际留下多少墨

`scripts/fit-tiantan-jiaomo.py:235–277` 用半分辨率软覆盖累积单色焦墨，再上采样。浏览器的 `craft/brush.ts:271–299` 把同一组参数分给带状主笔与两根细毫，宽度系数分别为 0.82、0.96，透明度系数为 0.68、0.66。两部分重叠，系数不能直接相加。

提交 `bce30c6` 到 `d78ed22` 的 `src/scenes/beijing/cypress/jiaomo-data.ts` 从 71 笔变为 18 笔。按起点、控制点、终点匹配，18 条路径全部保留原坐标，全部变窄且提高了不透明度。原来这 18 条的平均名义宽度约为 4.51，现为 2.89。它们在数组里的序号也都变了。由于种子使用序号，两次提交直接比较并不能分离减笔、变窄、加浓和分毫纹理的影响。

**最小验证**　从旧版路径建立固定标识，分组比较“仅隐藏另外 53 笔”“再换宽度”“再换透明度”“最后才换种子”。所有组共用一版笔刷。这样才能判断哪一步保住了苍劲，哪一步产生了碎纹。现有 18 笔不再默认继续删。

### 3　用方向问题检验是否需要三维建模

抽出三处局部：一段直干、一处树节、一个雪与树皮相交的转折。先请人画出认为正确的主干方向。比较当前局部切向、手工主轴、二者在低置信度处混合的结果。如果只有交叉处改善，优先做局部引导。只有多个区域仍需要一致的空间朝向时，再投入三维曲率图。

### 4　让评审有机会选择原版

先匿名显示正常尺寸的全画，使用相同的字体、画幅、时刻、种子与观看距离。顺序随机并允许平局。记录第一眼看到什么、三重檐是否能分开、殿是否还隔着雪地、双鹊离开后是否仍想停留。最后再打开局部和误差图。若误差降低、画面却显得生硬，保留原版，同时记录数值改善为什么没有转化为观感改善。

## 建议执行顺序

第一轮只解决颜色、覆盖和种子能否对齐；第二轮再比较笔路与减笔；第三轮依据完整画面的偏好决定是否需要更复杂的求解器。除非结果明确指向纸面输运、三维曲率或大批量笔触选择，否则不急着训练模型。
