<p align="center">
  <strong>H I G H W I R E</strong> &nbsp; / &nbsp; HUMANOID DYNAMICS
</p>

<h1 align="center">人形机器人动态平衡仿真系统</h1>

<p align="center">
  <strong>给老方一根平衡杆，再推他一把。</strong><br>
  6 公斤的杆，46 毫米粗的钢索，每 2 毫秒一次的平衡决策。
</p>

<p align="center">
  <a href="https://github.com/fangchenantek/mujoco-highwire/releases/latest/download/Highwire.html"><img alt="下载离线版 HTML" src="https://img.shields.io/badge/%E4%B8%8B%E8%BD%BD%E7%A6%BB%E7%BA%BF%E7%89%88-HTML-1f9eaa?style=for-the-badge&amp;labelColor=10263c"></a>
  <a href="https://github.com/google-deepmind/mujoco"><img alt="MuJoCo 3.15" src="https://img.shields.io/badge/MuJoCo-3.15-6dcbe6?style=for-the-badge&amp;labelColor=10263c"></a>
  <a href="https://threejs.org/"><img alt="Three.js r180" src="https://img.shields.io/badge/Three.js-r180-f4aa54?style=for-the-badge&amp;labelColor=10263c"></a>
  <a href="LICENSE"><img alt="MITNC-1.0" src="https://img.shields.io/badge/License-MITNC--1.0-bac9e2?style=for-the-badge&amp;labelColor=10263c"></a>
</p>

<p align="center">
  <a href="README.en.md">English</a> &nbsp; · &nbsp;
  <a href="docs/guide.zh-CN.md">实验手册</a> &nbsp; · &nbsp;
  <a href="https://github.com/fangchenantek/mujoco-highwire/releases/latest">版本下载</a> &nbsp; · &nbsp;
  <a href="#灵感与制作">灵感与制作</a>
</p>

<p align="center">
  <a href="docs/images/balance.png"><img src="docs/images/balance.png" width="49%" alt="随机风 2.7 N，侧视老方双手握杆，查看手掌受力与足底支撑"></a>
  <a href="docs/images/crosswind.png"><img src="docs/images/crosswind.png" width="49%" alt="随机风 4.6 N，正面观察双脚着力和重心投影"></a>
  <br>
  <sub>随机风下的两幅仿真画面。点击任一张图，放大查看双手、小腿和脚底的读数。</sub>
</p>

## 先推一下

[下载 Highwire.html](https://github.com/fangchenantek/mujoco-highwire/releases/latest/download/Highwire.html)，保存到本地，用支持 WebGL 2 的 Chrome 或 Edge 打开。物理引擎、模型和场景都在这一个文件里。断网也能玩，无需安装 Python 或启动服务器。

按 <kbd>W</kbd> 关风，<kbd>Home</kbd> 重置，等半秒，按 <kbd>→</kbd>。默认的 **55 N** 推力只持续 **0.14 秒**。按 <kbd>S</kbd> 切到四分之一速，盯住左脚。

它的支撑力会先降到零，右脚接住几乎全部重量。老方一手抬杆、一手压杆，屈膝、弯腰，再把左脚落回钢索。把推力调到 **165 N**，重试一次，看看哪一步来不及了。

## 三个值得试的实验

| 想知道什么 | 怎么试 | 观察哪里 |
| --- | --- | --- |
| 推头和推脚，差别有多大？ | 关风，选「手推」，用相同力度分别点头盔和靴子。每次先重置。 | 看躯干倾角。施力位置改变了力臂。 |
| 双手真的在托杆吗？ | 按 <kbd>C</kbd> 打开重心，静止时先看左右手，再点杆的一端。 | 静止时每手约 29.5 N。受力后看两侧读数怎样分开。 |
| 同一阵风能吹倒他吗？ | 设横风 0°、6 N，关闭随机风。重置观察 6 秒，再重置并在约 0.4 秒时泼油。 | 看钢索摩擦系数从 1.14 降到 0.012，比较双脚支撑和重心偏移。 |

想制造更意外的干扰，可以按 <kbd>G</kbd> 开随机风，或选香蕉、棒球、篮球、保龄球，点击目标投出。按 <kbd>空格</kbd> 暂停，拖动镜头，滚轮拉近。<kbd>D</kbd> 收起受力标注，<kbd>K</kbd> 打开实际运行的控制代码。

## 差四分之一秒，结局就变了

在同一份无风仿真里，给躯干一次 **120 N** 的右推，再用同样力度往回推。只改两次施力的起始时间差。

| 间隔 | 0.50 秒 | 1.00 秒 | 1.25 秒 |
| :--- | :---: | :---: | :---: |
| 这次实验的结果 | 站稳 | 站稳 | 跌落 |

[复现实验](test-balance.mjs)从重置后的第 0.6 秒开始。结果取决于当时的姿态、接触和控制参数。它们是这个模型的回归样例，不能用来推断真实机器人的安全极限。

## 每 2 毫秒发生了什么

1. **感知姿态。** [物理循环](physics.js)读取机身侧倾、腰角、双腕连线的倾角与角速度，并计算机器人和独立平衡杆的组合重心。总质量估计为 118 kg。
2. **决定怎样调杆。** [线性二次型调节器](design.py)给出腰部力矩和双手的目标力矩。[双臂控制](recovery.js)把后一项分成一对方向相反的力，映射到左右肩肘。杆上没有电机，两个握把相距 91 cm。
3. **移重、屈膝、补步。** 14 路电机有各自的力矩上限。MuJoCo 根据重力、外力、接触和摩擦求解下一步。双脚可以离索，控制器不会把身体拉回指定位置。
4. **把受力画出来。** [Three.js 骨架](walk.js)跟随仿真姿态。[16 处独立标注](telemetry.js)区分外力、传力、峰值，脚下的曲线保留最近 6 秒的支撑力。

**模型边界**　钢索是刚性圆索。风用水平合力近似，雨是视觉效果。双手通过腕关节和掌心约束持续握杆，跌落时也不会松手。补步沿索小幅调整落点，双脚保持前后次序。

## 从源码运行

建议使用 Node.js 22 和 npm。仓库已包含可运行的物理模型与反馈系数。

```sh
git clone https://github.com/fangchenantek/mujoco-highwire.git
cd mujoco-highwire
npm ci
npm run build
```

打开项目根目录生成的 `老方走钢丝.html`。它和发行版 `Highwire.html` 使用同一套构建流程。

<details>
<summary><strong>测试、修改质量分布、重新求解控制器</strong></summary>

```sh
npm run test:physics
npm run test:browser
```

浏览器测试使用本机 Chrome。要改变质量、惯量或关节几何，可在 Python 3.12 虚拟环境中安装依赖并重新生成模型。

```sh
python -m pip install -r requirements.txt
python design.py
python verify-play.py
npm test
```

[rig.json](rig.json) 给出部件质量、质心和尺寸。[design.py](design.py) 写出 [balance.xml](balance.xml)、[feedback.json](feedback.json) 和 [play.py](play.py)。一行版只计算两路侧向指令。完整补步和肩肘控制见 [recovery.js](recovery.js)。

</details>

## 灵感与制作

灵感来自 [Trinkle23897 / beating-neural-nets · Unitree 转笔实验](https://github.com/Trinkle23897/beating-neural-nets/tree/main/unitree)。一个机械手只观察一次下落的笔，就能选定八个手势循环的起点。这让我们想到另一个问题。**如果外力随时会变，机器人怎样判断下一刻该把重量交给哪只脚？**

Highwire 为钢索场景独立设计了物理模型和实时反馈控制器。仓库没有打包原项目的转笔策略、手部模型或评测数据。

- **开发环境（作者记录）**　GPT 6.3 Astra
- **角色与程序化建模**　易玖智能科技（E9）与老方（FANG CHEN），《深空失联 · 第十个心跳》V61
- **物理与渲染**　[MuJoCo WASM](https://github.com/google-deepmind/mujoco/tree/main/wasm) · [Three.js](https://threejs.org/)

## 许可

项目新增代码采用 [MIT + NO CLAUDE（MITNC-1.0）](LICENSE)，按第 2 条排除 Anthropic 及条款所定义的相关主体。由于这项限制，本项目属于**源码公开（source-available）**，不符合 [OSI 开源定义第 5 条](https://opensource.org/osd)。

V61 程序代码和第三方依赖沿用各自许可。角色形象、模型、E9 标识和截图的权利单独保留，详见 [署名与权利说明](NOTICE.md)。
