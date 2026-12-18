# 从数字绘画研究回到《天坛雪霁》

[研究目录](../../../research/README.md) · [28 项研究的综合述评](../../../research/synthesis.md) · [原文与中文精读](../../../research/references/README.md) · [创作手记](../README.md)

2026 年 12 月 18 日整理，项目基线为 `d78ed22`。下文用四个画面问题串起论文方法、当前代码和取舍依据。每节的试画建议都尚未执行。文中的 PDF 页码按文件顺序计算。

## 一、画面清幽，为什么还要留一点生机

按[竖屏观察记录](../evaluation.md)，殿在雪色中间，天空里留着几只极淡的远禽。我的判断是，雪地的空和禽鸟的动可以同时成立。若直接问“哪幅更美”，喜欢安静的人和喜欢热闹的人很可能给出相反答案，却都说不清原因。

[《中国国画情感—美感数据库》第 10 至 11 页](https://www.cjig.cn/zh/article/doi/10.11834/jig.190102/)（[精读核对](../../../research/reading.md#ref-02)）分别记录感受的类别和强度。[感知度量研究第 6 页](https://openaccess.thecvf.com/content_cvpr_2018/papers/Zhang_The_Unreasonable_Effectiveness_CVPR_2018_paper.pdf#page=6)比较人是否容易看出图块差异。[个性化图像审美第 8 页](https://openaccess.thecvf.com/content_ICCV_2017/papers/Ren_Personalized_Image_Aesthetics_ICCV_2017_paper.pdf#page=8)涉及个体偏好的预测。把这三件事分开，才能解释为什么一次肉眼可见的增强仍可能不讨人喜欢。

我会同一画幅看三次。在双鹊未出现时先说天气，在落坡时说第一眼被哪个动作吸引，离场后再说目光去了哪里。最后再问愿意多留在哪一段。记录原话，允许没有差别。若第一次观看就告诉观者去找鸟，得到的结果会混入寻找任务。

**具体取舍**　只有鸟经过时才觉得纷扰，先看鸟身和雪地的反差。鸟离开后仍觉得压抑，再查天光和暗部面积。两种情况下调整的层不同。见[鸟与雪的叠放顺序](../notes/04-dependencies.md)。

## 二、为什么加深檐影，殿反而可能更远

亮雪和冷灰相邻，观者可以凭这一小段明暗交代屋檐的转折。若只让这段转折清楚，檐角仍可融进薄雾。若整条暗边一样重，三重檐会像剪好后贴到画面上。这里提出的是审美假设，依据来自[馆藏中的雪景对读](../../../research/notes/art-collections.md)。

[水彩论文第 5 页](https://grail.cs.washington.edu/wp-content/uploads/2015/08/curtis-1997-cgw.pdf#page=5)把颜料附着和水的移动分开。[可微矢量绘制论文第 8 页](https://people.csail.mit.edu/tzumao/diffvg/diffvg.pdf#page=8)讨论如何处理曲线边缘的覆盖。两者合起来给出一个排查顺序。先看颜色落在哪里，再看相邻笔如何叠合，最后看雾和光怎样改变明暗。

| 观察位置 | 若此处第一次出现问题 | 下一步只动一件事 |
|---|---|---|
| [城景层](../../../../src/scenes/beijing/temple/paint.ts)的轮廓与薄洗 | 花青本身已盖住转折 | 单独看中檐的薄洗范围 |
| [中檐湿笔](../../../../src/scenes/beijing/temple/data.ts)叠上去以后 | 暗边连成一道硬线 | 固定笔宽和弧度，只试一笔透明度 |
| [整幅合成](../../../../src/scenes/beijing/render/main-shader.ts)以后 | 局部能辨，合成后才变灰 | 对照同一时刻的雾、暖光与纸色 |

[中檐两条曲线的推算](../notes/01-looking.md)给出一个实际尺度。两个中点的纵向距离在横屏约 8.4 个 CSS 像素，在手机约 4.0 个。两点横坐标不同，数字只用于找位置。试画时先看原尺寸，避免把放大的局部当成最终判断。

## 三、古柏减到十八笔，怎么知道哪几笔有用

[树木纹理论文第 5 页](https://naos-be.zcu.cz/server/api/core/bitstreams/e4e63a8f-240a-4525-a587-e7fe39bada2c/content#page=5)提示我们辨认树皮的单笔和结节。[多尺度绘画论文第 3 页](https://mrl.cs.nyu.edu/publications/painterly98/hertzmann-siggraph98.pdf#page=3)把笔触方向和停止条件联系起来。[场景速写研究第 5 页](https://openaccess.thecvf.com/content/ICCV2023/papers/Vinker_CLIPascene_Scene_Sketching_with_Different_Types_and_Levels_of_Abstraction_ICCV_2023_paper.pdf#page=5)讨论笔数与内容保留。应用到古柏时，我会按一笔在画里承担的作用分类。

| 这笔在交代什么 | 暂时拿掉它，看哪里 | 支持保留的证据 |
|---|---|---|
| 树干转向 | 雪缘横过树皮的交叉处 | 树干的纵向走势断掉 |
| 树节体积 | 暗部两侧留下的纸色 | 两块树皮合成平面 |
| 积雪厚度 | 雪下方一小截暗缝 | 雪层失去承托，像浮在树外 |

现有[笔刷](../../../../src/scenes/beijing/craft/brush.ts)用数组下标参与分毫扰动。先删除数组元素会连带改变后面的笔。对照时保留序号，跳过选定的绘制，再回看整株树。可按[旧版 71 笔与当前 18 笔的配对表](../notes/02-strokes.md)复查。若只有局部纹理更丰富，树干的方向却更难辨，我会保留较少的那版。

## 四、什么时候值得把任务交给 GPU

[机器人书法报告第 14 页](../../../research/reading.md#chen-2019)呈现了虚拟笔头表现与实物落笔之间的差异。[神经绘画论文第 5 页](https://openaccess.thecvf.com/content/CVPR2021/papers/Zou_Stylized_Neural_Painting_CVPR_2021_paper.pdf#page=5)讨论笔触与目标没有重叠时的优化困难。对随舟而言，先要分清两种失败。

- **算稿像，浏览器里不像。** 同一组参数依次看单笔、两笔交叠和整幅。若单笔已偏，查色键、笔宽与分毫。若交叠才偏，查合成顺序。在把握偏差之前，加长训练可能让算稿更贴近参考，实际落笔仍然偏离。
- **算稿和浏览器都没对准。** 先确认底稿和目标使用同一画框。若一条细枝始终和目标错开且不断缩小，再考虑允许局部移动或改变位置误差的计算方式。禁止跨越雪线寻找另一条枝。

一个可交给算力的任务是，固定画师已经选好的檐口弧度，在同一组瓦缝中搜索多个疏密方案，保留每组原始笔序、遮掉的笔、执行时间和浏览器原尺寸截图。比较时加入原版。第一次用多少算力，取决于能否回答这一个具体问题。

实现见[屋檐拟合](../../../../scripts/fit-tiantan-roof.py)、[焦墨拟合](../../../../scripts/fit-tiantan-jiaomo.py)。输入、导出和人工取舍的记录格式见[从算稿到定稿](../notes/05-fitting.md)。
