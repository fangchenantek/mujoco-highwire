<p align="center">
  <strong>H I G H W I R E</strong> &nbsp; / &nbsp; HUMANOID DYNAMICS
</p>

<h1 align="center">Highwire · Humanoid Balance Lab</h1>

<p align="center">
  <strong>Give a robot a balancing pole. Then give it a shove.</strong><br>
  A 6 kg pole, a 46 mm cable and 500 balance decisions per second.
</p>

<p align="center">
  <a href="https://github.com/fangchenantek/mujoco-highwire/releases/latest/download/Highwire.html"><img alt="Download HTML" src="https://img.shields.io/badge/Download-HTML-1f9eaa?style=for-the-badge&amp;labelColor=10263c"></a>
  <a href="https://github.com/google-deepmind/mujoco"><img alt="MuJoCo 3.15" src="https://img.shields.io/badge/MuJoCo-3.15-6dcbe6?style=for-the-badge&amp;labelColor=10263c"></a>
  <a href="https://threejs.org/"><img alt="Three.js r180" src="https://img.shields.io/badge/Three.js-r180-f4aa54?style=for-the-badge&amp;labelColor=10263c"></a>
  <a href="LICENSE"><img alt="MITNC-1.0" src="https://img.shields.io/badge/License-MITNC--1.0-bac9e2?style=for-the-badge&amp;labelColor=10263c"></a>
</p>

<p align="center">
  <a href="README.md">中文</a> &nbsp; · &nbsp;
  <a href="docs/guide.zh-CN.md">Lab notes (中文)</a> &nbsp; · &nbsp;
  <a href="https://github.com/fangchenantek/mujoco-highwire/releases/latest">Releases</a> &nbsp; · &nbsp;
  <a href="#inspiration-and-credits">Credits</a>
</p>

<p align="center">
  <a href="docs/images/balance.png"><img src="docs/images/balance.png" width="49%" alt="Side view of the two-handed grip, joint loads and foot support in a 2.7 N gust"></a>
  <a href="docs/images/crosswind.png"><img src="docs/images/crosswind.png" width="49%" alt="Front view of the stance and center of mass in a 4.6 N gust"></a>
  <br>
  <sub>Two views from the simulation with random wind enabled. Select either image to inspect the force readings.</sub>
</p>

## First push

[Download Highwire.html](https://github.com/fangchenantek/mujoco-highwire/releases/latest/download/Highwire.html) and open it in Chrome or Edge with WebGL 2. The single file includes the physics engine, character and scene. It runs offline without a server or Python. The simulation UI is in Chinese.

Press <kbd>W</kbd> to turn off the wind and <kbd>Home</kbd> to reset. Wait half a second, then press <kbd>→</kbd> for a **55 N push lasting 0.14 s**. Press <kbd>S</kbd> for quarter speed. Watch the left foot.

As its load drops to zero, the right foot takes nearly the full weight. The robot tips the pole, bends its knees and plants the left foot again. Reset, drag the force slider to **165 N** and try again.

## Experiments

| Question | Try this | Watch for |
| --- | --- | --- |
| Does the point of impact matter? | With wind off, click the helmet, reset, then click a boot with the same force. | How the lever arm changes torso tilt. |
| Do the hands support the pole? | Press <kbd>C</kbd> to show the combined center of mass. Check the hand loads, then push one end of the pole. | Each palm carries about 29.5 N at rest. The two readings diverge during recovery. |
| Can the same wind knock it down? | Set a steady 6 N crosswind at 0°. Observe for 6 s. Reset and press <kbd>6</kbd> about 0.4 s later. | Oil reduces the friction coefficient from 1.14 to 0.012 for 7 s. Follow the load on each foot. |

Press <kbd>G</kbd> for shifting gusts. Use <kbd>1</kbd> for the hand or <kbd>2</kbd>–<kbd>5</kbd> for a banana, baseball, basketball or bowling ball. Click to aim. <kbd>Space</kbd> pauses physics, <kbd>D</kbd> toggles the force labels, and <kbd>K</kbd> opens the controller source. Drag to orbit and scroll to zoom.

## A quarter of a second

Push the torso right with 120 N and then left with the same force. Change only the delay between the starts of the two pushes.

| Delay | 0.50 s | 1.00 s | 1.25 s |
| :--- | :---: | :---: | :---: |
| Outcome | Recovered | Recovered | Fell |

[Reproduce this run](test-balance.mjs) with wind off and the first push at 0.6 s. These results describe one simulated posture and contact model. They cannot establish safe operating limits for real hardware.

## Inside the 500 Hz control loop

- [State estimation](physics.js) tracks body roll, waist angle and the slope of the line between the wrists. The combined center of mass includes the free pole. Estimated total mass is 118 kg.
- A [linear quadratic regulator](design.py) requests waist torque and a couple at the hands. The [arm controller](recovery.js) maps opposing wrist forces to shoulder and elbow torques. The handles sit 91 cm apart. The pole has no motor or torso mount.
- Fourteen torque-limited motors shift weight, crouch and attempt a corrective step. MuJoCo resolves gravity, contact and friction with a free base and unpinned feet.
- [Three.js](walk.js) follows the simulated body frames. [Telemetry](telemetry.js) anchors 16 labels to the body and pole and plots the last six seconds of foot support.

**Scope** — The cable is rigid, wind is a horizontal load and rain is visual. Both hands stay constrained to the pole even during a fall. Corrective steps preserve the order of the feet.

## Build

Use Node.js 22 and npm. The generated model and feedback gains are included.

```sh
git clone https://github.com/fangchenantek/mujoco-highwire.git
cd mujoco-highwire
npm ci
npm run build
```

Open `老方走钢丝.html` in the project root. The release uses the same build under the filename `Highwire.html`.

<details>
<summary><strong>Test the physics or change the model</strong></summary>

```sh
npm run test:physics
npm run test:browser
```

Browser tests launch an installed copy of Chrome. To regenerate the model and feedback gains, use a Python 3.12 virtual environment.

```sh
python -m pip install -r requirements.txt
python design.py
python verify-play.py
npm test
```

Edit [rig.json](rig.json) for masses, centers of mass and dimensions. [design.py](design.py) generates [balance.xml](balance.xml), [feedback.json](feedback.json) and [play.py](play.py). The compact Python policy computes the two lateral commands. [recovery.js](recovery.js) handles the articulated limbs and corrective steps.

</details>

## Inspiration and credits

[Trinkle23897’s Unitree pen-spinning experiment](https://github.com/Trinkle23897/beating-neural-nets/tree/main/unitree) chooses where to start an eight-pose cycle from a single observation of a falling pen. It inspired a question for Highwire. **When the next push can come at any time, how does a robot decide which foot should carry its weight?**

Highwire uses a new physical model and feedback controller. The pen-spinning policy, model and evaluation data are not bundled.

- **Development environment** — GPT 6.3 Astra, as credited by the project author
- **Character and procedural modeling** — E9 and FANG CHEN, *Signal Lost · The Tenth Heartbeat* V61
- **Physics and rendering** — [MuJoCo WASM](https://github.com/google-deepmind/mujoco/tree/main/wasm) and [Three.js](https://threejs.org/)

## License

The original work uses [MIT + NO CLAUDE, MITNC-1.0](LICENSE). Section 2 excludes Anthropic and the other parties it defines. This makes the project **source-available** under a license that falls outside the [OSI Open Source Definition, section 5](https://opensource.org/osd).

Existing V61 code and third-party components retain their respective licenses. Rights in the character design, models, E9 branding and screenshots are reserved. See [credits and rights](NOTICE.md).
