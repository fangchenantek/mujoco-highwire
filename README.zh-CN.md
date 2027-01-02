[![Highwire · Fang Chen](docs/masthead.svg)](https://fangchenantek.github.io/mujoco-highwire/?lang=zh)

[English](README.md)　 ·　 **[ENDO-01 实验室](https://fangchenantek.github.io/mujoco-highwire/?lang=zh)**　 ·　 **[宇树 G1 实验室](https://fangchenantek.github.io/mujoco-highwire/g1/?lang=zh)**　 ·　 [ENDO 离线 HTML](https://github.com/fangchenantek/mujoco-highwire/releases/latest/download/Highwire.html)　 ·　 [观看跌落录像](https://github.com/fangchenantek/mujoco-highwire/releases/latest/download/Highwire-demo.mp4)

**Fang Chen**　 ·　 协作开发 GPT-6.3 ASTRA　 ·　 [Heuristic Learning](https://trinkle23897.github.io/learning-beyond-gradients/)

<table>
<tr><td width="50%"><a href="https://fangchenantek.github.io/mujoco-highwire/?lang=zh"><b>01　ENDO-01 ↗</b></a></td><td width="50%"><a href="https://fangchenantek.github.io/mujoco-highwire/g1/?lang=zh"><b>02　Unitree G1 ↗</b></a></td></tr>
<tr><td><a href="https://fangchenantek.github.io/mujoco-highwire/?lang=zh"><img src="docs/balance.jpg" alt="ENDO-01"></a></td><td><a href="https://fangchenantek.github.io/mujoco-highwire/g1/?lang=zh"><img src="docs/g1-zh.jpg" alt="Unitree G1"></a></td></tr>
<tr><td>双手握杆 · 20 轴 · 本体 112 kg ＋ 杆 6 kg</td><td>全身反馈 · 29 轴 · 本体 33.34 kg ＋ 杆 3 kg</td></tr>
</table>

**先试一次移重。** 在 [G1 页面](https://fangchenantek.github.io/mujoco-highwire/g1/?lang=zh)点击「向前步」，观察左脚的法向力降到 0 N，右脚接过载荷。等双脚重新落索后，试着横推 20 N，再重置并执行 165 N 失稳试验。一个勾选框决定机器人脱索时是否松杆。

G1 使用[独立设计的控制器](g1/README.md)，根据机身、关节和平衡杆的状态修正 29 路力矩。前进或后退一次，双脚依次迈步，目标位移约 4 厘米。实际位移由接触和摩擦决定。两台机器人的质量、控制器和默认推力不同，不能据此给机型排名。

[![从钢索失稳到地面碰撞](docs/demo.gif)](https://fangchenantek.github.io/mujoco-highwire/?lang=zh)

**20 米钢索　 ·　 2 毫秒积分　 ·　 20 / 29 路驱动　 ·　 MuJoCo 3.15 + Three.js**

双手握杆，腰踝联动，必要时向前或向后补步。外界扰动多大时，机器人会失去支撑？

### 问题从落地那一刻开始

反复回看跌落时，我们越来越在意最后一帧。有时机器人仰卧，有时侧倒，一条手臂压在身下，两腿交叠。如果每次落地都不一样，一段简短的控制程序，能让它从这些姿态站起来并站稳吗？

这成了 [RiseLab](https://github.com/fangchenantek/riselab) 的起点。两个实验由这个问题串在一起。起身实验重新定义了质量分布，独立生成倒姿，未直接导入这里的落地状态。

### 第一次实验

1. 点击身体部位施加短促推力，观察左右脚载荷怎样转移。再试试补步、油膜、横风和投掷物。
2. 点「执行失稳试验」施加侧向推力。镜头会跟随机器人下落，慢放只改变播放速度。
3. 触地后继续计算，静止后自动暂停。可以「回看跌落」、拖动时间轴、导出 CSV 或重置。回看不会改变最后的落地状态。

<table>
<tr><td width="50%"><a href="docs/balance.jpg"><img src="docs/balance.jpg" alt="01　平衡状态 · 双手握杆"></a></td><td width="50%"><a href="docs/release.jpg"><img src="docs/release.jpg" alt="02　失稳 · 足底载荷消失"></a></td></tr>
<tr><td><sub>01　平衡状态 · 双手握杆</sub></td><td><sub>02　失稳 · 足底载荷消失</sub></td></tr>
</table>

<table>
<tr><td width="50%"><a href="docs/fall.jpg"><img src="docs/fall.jpg" alt="03　自由跌落 · 镜头跟随"></a></td><td width="50%"><a href="docs/landing.jpg"><img src="docs/landing.jpg" alt="04　静止 · 查看最终接触位置"></a></td></tr>
<tr><td><sub>03　自由跌落 · 镜头跟随</sub></td><td><sub>04　静止 · 查看最终接触位置</sub></td></tr>
</table>

### 实验边界

ENDO-01 的 112 kg 本体和 6 kg 的平衡杆是独立刚体。固定钢索上的运动由[反馈系数](feedback.json)与[关节控制器](physics.js)驱动。[跌落记录器](flight.js)保留一小段失稳前画面，每 8 ms 采样一次，记录到首次触地后 0.8 秒。CSV 可查时间、躯干侧倾、杆角度、足底载荷、风力、摩擦、地面反力和关节力矩。

地面法向合力只统计本体，排除平衡杆。冲击峰值受积分步长、接触参数、碰撞形状影响，未标定材料破坏，不能推断真机是否能承受跌落。**本实验到落地静止为止。** 起身实验使用另一套本体，见 [RiseLab](https://github.com/fangchenantek/riselab)。

### 本地运行

[G1 构建与验证](g1/README.md) · 下载 ENDO-01 离线版，在支持 WebGL 2 的桌面 Chrome 或 Edge 打开。源码构建使用 Node.js 22+，依次执行 `npm ci`、`npm run build`，打开 `output/Highwire.html`。已安装 Chrome 时可用 `npm test` 检查跌落、回看、重置和语言切换。重新计算[反馈参数](design.py)才需要 `requirements.txt` 中的 Python 依赖。

### 致谢

[Fang Chen](https://github.com/fangchenantek) 提出实验问题、观察回放、质疑控制假设。**Codex 中的 GPT-6.3 ASTRA** 参与控制器编写、仿真接入、测试和数据分析。人的观察与代码修改反复交替，构成了我们这次**启发式学习（Heuristic Learning）**实践。

灵感来自 [Trinkle23897](https://github.com/Trinkle23897) 的实验。作者在 [Beating Neural Nets with Code](https://trinkle23897.github.io/beating-neural-nets/) 中说明使用了 6.2 和 6.3 Astra。这里的机器人实验由我们独立实现。

[Beating Neural Nets · Unitree](https://github.com/Trinkle23897/beating-neural-nets/tree/main/unitree) · [Learning Beyond Gradients](https://trinkle23897.github.io/learning-beyond-gradients/)

[MIT 代码许可](LICENSE)　 ·　 [第三方与美术资产说明](NOTICE.md)
