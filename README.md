[![Highwire · Fang Chen](docs/masthead.svg)](https://fangchenantek.github.io/mujoco-highwire/?lang=en)

[简体中文](README.zh-CN.md)　 ·　 **[ENDO-01 lab](https://fangchenantek.github.io/mujoco-highwire/?lang=en)**　 ·　 **[Unitree G1 lab](https://fangchenantek.github.io/mujoco-highwire/g1/?lang=en)**　 ·　 [ENDO offline HTML](https://github.com/fangchenantek/mujoco-highwire/releases/latest/download/Highwire.html)　 ·　 [HD video](https://github.com/fangchenantek/mujoco-highwire/releases/latest/download/Highwire-demo.mp4)

**Fang Chen**　 ·　 Developed with GPT-6.3 ASTRA　 ·　 [Heuristic Learning](https://trinkle23897.github.io/learning-beyond-gradients/)

<table>
<tr><td width="50%"><a href="https://fangchenantek.github.io/mujoco-highwire/?lang=en"><b>01　ENDO-01 ↗</b></a></td><td width="50%"><a href="https://fangchenantek.github.io/mujoco-highwire/g1/?lang=en"><b>02　Unitree G1 ↗</b></a></td></tr>
<tr><td><a href="https://fangchenantek.github.io/mujoco-highwire/?lang=en"><img src="docs/balance.jpg" alt="ENDO-01"></a></td><td><a href="https://fangchenantek.github.io/mujoco-highwire/g1/?lang=en"><img src="docs/g1-en.jpg" alt="Unitree G1"></a></td></tr>
<tr><td>20 axes · 112 kg body + 6 kg pole</td><td>29 axes · 33.34 kg body + 3 kg pole</td></tr>
</table>

**Watch the load transfer.** Choose **Step forward** in the [G1 lab](https://fangchenantek.github.io/mujoco-highwire/g1/?lang=en). As the left foot unloads to 0 N, the right foot carries the load. When both feet return to the cable, try a 20 N lateral push. Reset, then trigger a 165 N fall. Repeat with pole release disabled.

The [G1 controller](g1/README.md) uses the measured body, joint and pole state to correct 29 motor torques. Each command targets 4 cm of travel over two foot placements. Contact and friction determine the actual displacement. The masses, controllers and default pushes differ, so these demonstrations cannot rank the robots.

[![From loss of support to ground impact](docs/demo.gif)](https://fangchenantek.github.io/mujoco-highwire/?lang=en)

**20 m above ground　 ·　 2 ms integration　 ·　 20 / 29 driven axes　 ·　 MuJoCo 3.15 + Three.js**

How long can ankle and torso feedback, corrective steps and a two-handed pole keep a simulated humanoid on a wire?

### The question at ground level

We kept watching the last second of each fall. Sometimes the robot stopped on its back. Sometimes an arm was trapped underneath, or the knees crossed as it rolled onto one side. That last frame became the starting question for [RiseLab](https://github.com/fangchenantek/riselab). Could a compact controller get up from such different poses and stay upright?

The two labs share a research question. RiseLab generates new passive drops with its own mass distribution, so it does not replay these exact landings.

### Run a first experiment

1. Click a body part to apply a short push. Watch the left and right foot loads change. Try a step, an oil film, a crosswind or a projectile.
2. Choose **Trigger fall** to apply a lateral impulse. The follow camera descends with the robot. Slow fall changes playback speed only.
3. After impact, the simulation runs until the body settles. **Replay fall** scrubs through recorded states without altering the settled pose. Export CSV or reset for another trial.

<table>
<tr><td width="50%"><a href="docs/balance.jpg"><img src="docs/balance.jpg" alt="01　Balancing with a two-handed grip"></a></td><td width="50%"><a href="docs/release.jpg"><img src="docs/release.jpg" alt="02　Tipping and losing support"></a></td></tr>
<tr><td><sub>01　Balancing with a two-handed grip</sub></td><td><sub>02　Tipping and losing support</sub></td></tr>
</table>

<table>
<tr><td width="50%"><a href="docs/fall.jpg"><img src="docs/fall.jpg" alt="03　Free fall · tracking the descent"></a></td><td width="50%"><a href="docs/landing.jpg"><img src="docs/landing.jpg" alt="04　At rest · inspecting ground contacts"></a></td></tr>
<tr><td><sub>03　Free fall · tracking the descent</sub></td><td><sub>04　At rest · inspecting ground contacts</sub></td></tr>
</table>

### What the instruments measure

The 112 kg ENDO-01 humanoid and 6 kg pole are separate bodies. [Feedback](feedback.json) and [joint control](physics.js) drive an articulated model on a fixed cable. [Flight recording](flight.js) retains a short lead-in, samples the descent every 8 ms and records 0.8 s after first contact. CSV contains time, roll, pole angle, foot loads, wind, friction, floor force and motor torques.

Ground load sums normal forces on the robot, excluding the pole. Peak force is sensitive to integration, geometry and contact settings. This model has no validated material failure or injury model. It cannot predict hardware survivability. **The experiment ends at rest.** Get-up experiments use a different body in [RiseLab](https://github.com/fangchenantek/riselab).

### Reproduce locally

Download the offline file and open it in current desktop Chrome or Edge with WebGL 2. To rebuild with Node.js 22+ run `npm ci`, then `npm run build`. Open `output/Highwire.html`. Run `npm test` with Chrome installed for the fall, replay, reset and language checks. Optional Python dependencies for [controller synthesis](design.py) are in `requirements.txt`.

### Origins

[Fang Chen](https://github.com/fangchenantek) proposed the experiments, inspected replays and challenged assumptions. **GPT-6.3 ASTRA in Codex** collaborated on the controllers, simulator integration, tests and analysis. This iteration between human observation and code revision is our practice of **Heuristic Learning**.

Inspired by [Trinkle23897](https://github.com/Trinkle23897). The author’s [Beating Neural Nets with Code](https://trinkle23897.github.io/beating-neural-nets/) reports using 6.2 and 6.3 Astra. Our implementation is independent.

[Beating Neural Nets · Unitree](https://github.com/Trinkle23897/beating-neural-nets/tree/main/unitree) · [Learning Beyond Gradients](https://trinkle23897.github.io/learning-beyond-gradients/)

[MIT code](LICENSE)　 ·　 [Third-party notices and visual assets](NOTICE.md)
