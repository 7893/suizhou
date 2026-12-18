# 《天坛雪霁》论文出处与中文总结

[研究目录](../README.md) · [按问题精读](../reading.md) · [28 项研究的综合述评](../synthesis.md) · [四组画面对照](../../scenes/beijing/experiments/next.md) · [项目方法总结](../../scenes/beijing/experiments/methods.md)

按作者、年份或关键词检索本页。[查看本地原件归档清单](pdf/README.md)与 [SHA256 校验清单](SHA256SUMS)。点击题名看中文精读和页码标注，点击编号看初读时的项目推论。所有第三方论文原件 PDF 仅保留在本地目录（`.gitignore` 忽略），不随仓库再分发；公开仓库通过下表提供完整外部出处、作者代码与版本核对说明。题名采用中文译名。

| 项目问题 | 建议先读 | 对应记录 |
|---|---|---|
| 误差下降，为什么整画反而生硬 | [E 感知相似性](../reading.md#ref-e)、[F 个人偏好](../reading.md#ref-f)、[02 国画情感](../reading.md#ref-02) | [中檐判断](../../scenes/beijing/notes/01-looking.md) |
| 让雪更亮，该改笔锋还是叠色 | [A 笔头形变](../reading.md#ref-a)、[B 水彩](../reading.md#ref-b)、[04 纸内渗流](../reading.md#ref-04) | [笔刷与色键](../../scenes/beijing/notes/02-strokes.md) |
| 树皮走向和焦墨疏密怎样分开调 | [06 树木](../reading.md#ref-06)、[12 长笔](../reading.md#ref-12)、[16 分区](../reading.md#ref-16) | [古柏的十八笔](../../scenes/beijing/notes/02-strokes.md) |
| 离线拟合能否代替浏览器回看 | [C 矢量光栅](../reading.md#ref-c)、[D 覆盖顺序](../reading.md#ref-d)、[15 简化](../reading.md#ref-15) | [从算稿到定稿](../../scenes/beijing/notes/05-fitting.md) |
| 鸟飞起来，笔触和遮挡如何保持一致 | [20 绘画动画](../reading.md#ref-20)、[07 笔序](../reading.md#ref-07) | [鸟、雪和遮挡](../../scenes/beijing/notes/04-dependencies.md) |

## 笔触、介质和视觉评价

| 编号 | 文献与精读 | 作者与年份 | 外部出处与作者代码 |
|---|---|---|---|
| [A](../notes/round1-foundations.md#item-a) | [用于物理绘画的高效三维笔刷模型](../reading.md#ref-a) | Nelson S.-H. Chu、Chiew-Lan Tai，2002 年 | [作者论文 PDF](https://www.cse.ust.hk/VCB/PG02.pdf) |
| [B](../notes/round1-foundations.md#item-b) | [计算机生成水彩](../reading.md#ref-b) | Cassidy Curtis 等，1997 年 | [论文 PDF](https://grail.cs.washington.edu/wp-content/uploads/2015/08/curtis-1997-cgw.pdf) |
| [C](../notes/round1-foundations.md#item-c) | [用于编辑与学习的可微矢量图形光栅化](../reading.md#ref-c) | Tzu-Mao Li 等，2020 年 | [论文 PDF](https://people.csail.mit.edu/tzumao/diffvg/diffvg.pdf) · [作者代码](https://github.com/BachiLi/diffvg/blob/master/apps/painterly_rendering.py#L121-L186) |
| [D](../notes/round1-foundations.md#item-d) | [风格化神经绘画](../reading.md#ref-d) | Zhengxia Zou 等，2021 年 | [CVF 论文 PDF](https://openaccess.thecvf.com/content/CVPR2021/papers/Zou_Stylized_Neural_Painting_CVPR_2021_paper.pdf) · [作者代码](https://github.com/jiupinjia/stylized-neural-painting/blob/main/painter.py#L211-L270) |
| [E](../notes/round1-foundations.md#item-e) | [深度特征作为感知度量的出色表现](../reading.md#ref-e) | Richard Zhang 等，2018 年 | [CVF 论文 PDF](https://openaccess.thecvf.com/content_cvpr_2018/papers/Zhang_The_Unreasonable_Effectiveness_CVPR_2018_paper.pdf) |
| [F](../notes/round1-foundations.md#item-f) | [个性化图像审美](../reading.md#ref-f) | Jian Ren 等，2017 年 | [CVF 论文 PDF](https://openaccess.thecvf.com/content_ICCV_2017/papers/Ren_Personalized_Image_Aesthetics_ICCV_2017_paper.pdf) |

## 数字水墨、树石与书法

| 编号 | 文献与精读 | 作者与年份 | 外部出处与版本说明 |
|---|---|---|---|
| [01](../notes/round2-ink.md#item-01) | [从绘画六法看中国传统绘画的计算研究](../reading.md#ref-01) | Wei Zhang 等，2024 年 | [JCST 论文 PDF](https://jcst.ict.ac.cn/fileup/1000-9000/PDF/JCST-2024-2-4-3408-269.pdf) |
| [02](../notes/round2-ink.md#item-02) | [中国国画情感—美感数据库](../reading.md#ref-02) | 湛颖、高妍、谢凌云，2019 年 | [期刊页面](https://www.cjig.cn/zh/article/doi/10.11834/jig.190102/)（期刊 PDF 正文从第 5 页起） |
| [03](../notes/round2-ink.md#item-03) | [用新的纸墨模型模拟水墨扩散](../reading.md#ref-03) | Jintae Lee，2001 年 | [出版摘要](https://doi.org/10.1016/S0097-8493%2800%2900132-1) · [后续研究第 2 页](https://www.scitepress.org/PublishedPapers/2007/20719/20719.pdf#page=2)，缺原文 PDF |
| [04](../notes/round2-ink.md#item-04) | [MoXi：吸水纸中墨的实时扩散](../reading.md#ref-04) | Nelson S.-H. Chu、Chiew-Lan Tai，2005 年 | [作者项目页](https://cse.hkust.edu.hk/visgraph/MoXi/) · [作者版全文](https://cse.hkust.edu.hk/visgraph/MoXi/moxi.pdf) · [实现说明](https://cse.hkust.edu.hk/visgraph/MoXi/MoXi_suppli.pdf) |
| [05](../notes/round2-ink.md#item-05) | [中国山水画中的山石纹理合成](../reading.md#ref-05) | Der-Lor Way、Zen-Chung Shih，2001 年 | [期刊记录](https://doi.org/10.1111/1467-8659.00505) · [三作者同名稿存档](https://web.archive.org/web/20240610072628id_/http://dspace.fcu.edu.tw/bitstream/2377/3288/1/ce07ics002000000215.pdf) · [魏德乐博士论文存档](https://web.archive.org/web/20251205210407id_/https://ir.lib.nycu.edu.tw/bitstream/11536/64557/1/381201.pdf)，缺期刊原件 |
| [06](../notes/round2-ink.md#item-06) | [用轮廓与纹理笔触合成中国山水画中的树木](../reading.md#ref-06) | Der-Lor Way、Yu-Ru Lin、Zen-Chung Shih，2002 年 | [论文 PDF](https://naos-be.zcu.cz/server/api/core/bitstreams/e4e63a8f-240a-4525-a587-e7fe39bada2c/content) |
| [07](../notes/round2-ink.md#item-07) | [中国水墨画绘制过程的动画重建](../reading.md#ref-07) | Fan Tang 等，2018 年 | [公开全文 PDF](https://d-nb.info/1172205442/34) |
| [08](../notes/round2-ink.md#item-08) | [从汉字书法中提取毛笔轨迹](../reading.md#ref-08) | Fenghui Yao、Guifeng Shao、Jianqiang Yi，2004 年 | [期刊记录](https://doi.org/10.1016/j.engappai.2004.08.008) · [作者站存档全文](https://web.archive.org/web/20240429083818id_/https://faculty.tnstate.edu/ToBeDeleted_2014_0227/fyao/MyPaper-PDF/2004/EEAI%20paper.pdf) |
| [09](../notes/round2-ink.md#item-09) | [结合伪谱最优控制与动态笔刷的机器人书法](../reading.md#ref-09) | Sen Wang 等，2020 年 | [arXiv 精读版本 PDF](https://arxiv.org/pdf/1911.08002v2) |
| [10](../notes/round2-ink.md#item-10) | [InkDiffuser：结合可微形态优化的单样本汉字书法生成](../reading.md#ref-10) | Kunchong Shi、Jing Zhang，2026 年 | [arXiv PDF](https://arxiv.org/pdf/2605.05865v1) |
| [11](../notes/round2-ink.md#item-11) | [HCSU：历史书法细粒度风格理解数据集与评测](../reading.md#ref-11) | Yinsheng Yao 等，2026 年 | [arXiv PDF](https://arxiv.org/pdf/2607.04147v1) |

## 数字绘画、简化与动画

| 编号 | 文献与精读 | 作者与年份 | 外部出处与作者代码 |
|---|---|---|---|
| [12](../notes/round2-painting.md#item-12) | [用多种尺寸的曲线笔触生成绘画效果](../reading.md#ref-12) | Aaron Hertzmann，1998 年 | [作者论文 PDF](https://mrl.cs.nyu.edu/publications/painterly98/hertzmann-siggraph98.pdf) |
| [13](../notes/round2-painting.md#item-13) | [用基于模型的深度强化学习学习绘画](../reading.md#ref-13) | Zhewei Huang 等，2019 年 | [CVF 论文 PDF](https://openaccess.thecvf.com/content_ICCV_2019/papers/Huang_Learning_to_Paint_With_Model-Based_Deep_Reinforcement_Learning_ICCV_2019_paper.pdf) |
| [14](../notes/round2-painting.md#item-14) | [用变换器并行预测笔触进行绘画](../reading.md#ref-14) | Songhua Liu 等，2021 年 | [CVF 论文 PDF](https://openaccess.thecvf.com/content/ICCV2021/papers/Liu_Paint_Transformer_Feed_Forward_Neural_Painting_With_Stroke_Prediction_ICCV_2021_paper.pdf) |
| [15](../notes/round2-painting.md#item-15) | [不同抽象类型与层级的场景速写](../reading.md#ref-15) | Yael Vinker 等，2023 年 | [CVF 论文 PDF](https://openaccess.thecvf.com/content/ICCV2023/papers/Vinker_CLIPascene_Scene_Sketching_with_Different_Types_and_Levels_of_Abstraction_ICCV_2023_paper.pdf) · [作者代码](https://github.com/yael-vinker/SceneSketch/blob/master/models/painter_params.py#L201-L207) |
| [16](../notes/round2-painting.md#item-16) | [基于矢量区域的艺术渲染笔触](../reading.md#ref-16) | Jeripothula Prudviraj、Vikram Jamwal，2025 年 | [arXiv PDF](https://arxiv.org/pdf/2506.09969v1) |
| [17](../notes/round2-painting.md#item-17) | [一幅画的诞生：可微笔触重建](../reading.md#ref-17) | Ying Jiang 等，2025 年 | [arXiv PDF](https://arxiv.org/pdf/2511.13191v1) |
| [18](../notes/round2-painting.md#item-18) | [面向油画的低样本扩散笔触生成](../reading.md#ref-18) | Dantong Qin 等，2026 年 | [arXiv PDF](https://arxiv.org/pdf/2603.01103v1) |
| [19](../notes/round2-painting.md#item-19) | [用潜空间扩散模型可控生成中国山水画](../reading.md#ref-19) | Zhongqi Wang 等，2023 年 | [arXiv PDF](https://arxiv.org/pdf/2304.04156v2) |
| [20](../notes/round2-painting.md#item-20) | [面向动画的绘画式渲染](../reading.md#ref-20) | Barbara J. Meier，1996 年 | [课程存档 PDF](https://www.eecs.umich.edu/courses/eecs498-2/papers/meier96.pdf) |
| [21](../notes/round2-painting.md#item-21) | [一幅画的多种过去：合成绘画延时视频](../reading.md#ref-21) | Amy Zhao 等，2020 年 | [arXiv PDF](https://arxiv.org/pdf/2001.01026v2) |
| [22](../notes/round2-painting.md#item-22) | [负山水：实时交互式水墨画合成](../reading.md#ref-22) | Aven-Le Zhou，2025 年 | [arXiv PDF](https://arxiv.org/pdf/2508.16612v2) |

## 原件与版本

文献编号沿用两轮选读的 A 至 F 和 01 至 22。本地已保存其中 26 项的完整论文，另有 8 份补读材料，共 34 份、588 页。03 和 05 尚缺目标版本。具体阅读范围见[精读说明](../reading.md)。引用这些研究时请保留编号、所读版本、具体图表或章节，并区分作者结论和本项目的判断。

出于版权许可（含部分注明禁止再分发的作者版副本）与仓库体积考虑，34 份 PDF 原件仅保存在本地 `docs/research/references/pdf/` 目录（已由 `.gitignore` 忽略），**不推送至远程仓库**。公开仓库保留全部原创中文笔记、外部下载出处、本地文件名索引（见[本地原件清单](pdf/README.md)）及 [SHA256 校验清单](SHA256SUMS)。

### 四项补查的版本和证据

2026 年 12 月 18 日补查。本地原件保留下载时的字节内容，文件名按研究编号整理。补读论文只支持其自身的方法与观察。

| 编号 | 本次取得的材料 | 与原目标的关系 |
|---|---|---|
| 03 | [Wang 与 Rokne 的压力模型，第 2 页](https://www.scitepress.org/PublishedPapers/2007/20719/20719.pdf#page=2)、[魏德乐博士论文，第 37 页](https://web.archive.org/web/20251205210407id_/https://ir.lib.nycu.edu.tw/bitstream/11536/64557/1/381201.pdf#page=37) | 两篇均讨论 Lee 的纸张单元或纤维模型。可回查原理，缺 Lee 的 2001 年全文文件 |
| 04 | [8 页作者版](https://cse.hkust.edu.hk/visgraph/MoXi/moxi.pdf)、[两页实现补充](https://cse.hkust.edu.hk/visgraph/MoXi/MoXi_suppli.pdf)、[实现简报](https://cse.hkust.edu.hk/visgraph/MoXi/implsketch_07_submitted.pdf)、[渲染流程图](https://cse.hkust.edu.hk/visgraph/MoXi/RenderPassChart25.pdf)、[作者博士论文](https://cse.hkust.edu.hk/visgraph/MoXi/ChuPhDThesis2007.pdf) | 主文首页标明为作者版。实现简报与补充材料有重合，博士论文为后续展开 |
| 05 | [三作者稿](https://web.archive.org/web/20240610072628id_/http://dspace.fcu.edu.tw/bitstream/2377/3288/1/ce07ics002000000215.pdf)、[魏德乐博士论文](https://web.archive.org/web/20251205210407id_/https://ir.lib.nycu.edu.tw/bitstream/11536/64557/1/381201.pdf) | 两作者期刊版为 2001 年第 20 卷第 3 期 C123 至 C131 页。博士论文[文献 45（第 100 页）](https://web.archive.org/web/20251205210407id_/https://ir.lib.nycu.edu.tw/bitstream/11536/64557/1/381201.pdf#page=100)也列出该文。两份补读均不计作期刊版 |
| 08 | [14 页全文存档](https://web.archive.org/web/20240429083818id_/https://faculty.tnstate.edu/ToBeDeleted_2014_0227/fyao/MyPaper-PDF/2004/EEAI%20paper.pdf) | 田纳西州立大学作者站历史存档。文件标有 Article in Press，作者、题名、DOI 和页码 631 至 644 都与目标记录相符 |

**下载出处与版本**

- 03 补读来自 [GRAPP 2007 会议论文，第 271 至 276 页](https://www.scitepress.org/PublishedPapers/2007/20719/20719.pdf)，DOI 为 [10.5220/0002071902710276](https://doi.org/10.5220/0002071902710276)。
- 04 来自[香港科技大学课题组](https://cse.hkust.edu.hk/visgraph/MoXi/)，包括[主文](https://cse.hkust.edu.hk/visgraph/MoXi/moxi.pdf)、[实现补充](https://cse.hkust.edu.hk/visgraph/MoXi/MoXi_suppli.pdf)、[实现简报](https://cse.hkust.edu.hk/visgraph/MoXi/implsketch_07_submitted.pdf)、[流程图](https://cse.hkust.edu.hk/visgraph/MoXi/RenderPassChart25.pdf)和[博士论文](https://cse.hkust.edu.hk/visgraph/MoXi/ChuPhDThesis2007.pdf)。[主文第一页](https://cse.hkust.edu.hk/visgraph/MoXi/moxi.pdf#page=1)注明仅供个人使用、禁止再分发，故公开仓库仅保留课题组链接，不随仓库分发原件副本。
- 05 三作者稿取自[逢甲大学机构库 2024 年 6 月 10 日存档](https://web.archive.org/web/20240610072628id_/http://dspace.fcu.edu.tw/bitstream/2377/3288/1/ce07ics002000000215.pdf)。学位论文取自[阳明交通大学机构库 2025 年 12 月 5 日存档](https://web.archive.org/web/20251205210407id_/https://ir.lib.nycu.edu.tw/bitstream/11536/64557/1/381201.pdf)，收录内容从摘要至作者简介，共 102 页。[原库另列封面](https://ir.lib.nycu.edu.tw/bitstream/11536/64557/2/381202.pdf)，标明 2005 年 12 月，未拼入文件。
- 08 取自[田纳西州立大学作者站 2024 年 4 月 29 日存档](https://web.archive.org/web/20240429083818id_/https://faculty.tnstate.edu/ToBeDeleted_2014_0227/fyao/MyPaper-PDF/2004/EEAI%20paper.pdf)。检索时可用[出版记录](https://doi.org/10.1016/j.engappai.2004.08.008)核对题名。

### 容易混淆的版本

- 05 的期刊题录和补读的同名稿作者不同。涉及图例时按实际阅读的同名稿署名。
- 09 的精读采用 1911.08002 第 2 版。另于本地留档的[早期独立报告](../reading.md#chen-2019)（`pdf/09-chen-伪谱最优控制与模拟毛笔的机器人书法-2019年报告.pdf`）是 Jiaqi Chen 于 2019 年 12 月 12 日完成的机器人书法报告，依据为该文件封面。它单独存放，不参与 28 条的统计，也不作为 09 的实验依据。详见[报告单独解读](../reading.md#chen-2019)。
- 预印本链接尽量固定到阅读时的版本。首次选读链接与精读版本不同的地方，保留两处出处供回查。
