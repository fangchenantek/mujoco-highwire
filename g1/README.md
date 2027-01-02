# Highwire · Unitree G1

[Launch in English](https://fangchenantek.github.io/mujoco-highwire/g1/?lang=en) · [中文实验室](https://fangchenantek.github.io/mujoco-highwire/g1/?lang=zh) · [Project overview](../README.md)

| Weight transfer | Ground contact |
| --- | --- |
| ![Left foot off the cable, right foot supporting the robot](../docs/g1-step.jpg) | ![Landing after the pole is released](../docs/g1-landing.jpg) |

## What keeps it upright?

The [Unitree G1 29-DOF Rev 1.0](https://github.com/unitreerobotics/unitree_ros/tree/247d4bb35c692b82bd83e39a9ef710d6747c9c53/robots/g1_description) contributes masses, inertia tensors, joint ranges, torque limits and meshes. The [manifest](sources.json) pins the source files. The [BSD license](UNITREE-LICENSE.txt) accompanies the browser assets.

- **Equilibrium.** [Model synthesis](design.py) solves for both feet on a fixed 46 mm cable and both palms on a 3 kg pole. The floating pelvis and pole are free bodies. Two releasable site welds approximate a grasp without simulating individual fingers. The feet use unilateral contact with friction. The solver finds a loaded equilibrium and the joint torques needed to hold it.
- **Feedback.** A discrete linear quadratic regulator (LQR) is computed from MuJoCo's local transition derivatives. The [browser controller](controller.js) uses 41 pose errors in tangent coordinates and 41 velocities to correct all 29 torques at 500 Hz. It assumes full state information. No learned policy or floating-base actuator is used.
- **Steps.** [Reference generation](stride.py) moves weight to one foot and plans a short swing for the other. Inverse dynamics estimates the required torque. At runtime the model follows these references through torque control. One command targets 4 cm over two placements in 3.6 seconds. The measured displacement can differ. A landing counts only after unloading, clearance and renewed contact. Try a push during single support.
- **Impact.** Loss of support disables active control. Pole release is optional. The simulation uses a 2 ms step and six shorter substeps per control period near ground impact. Floor reaction excludes the pole. CSV samples the state every 20 ms and includes the running peak. The experiment ends at rest. [RiseLab G1](https://fangchenantek.github.io/riselab/g1/?lang=en) samples independent initial states.

The contact proxies, reflected rotor inertia, damping, speed envelope, grip and cable are modeling assumptions. The system has no validated hardware damage, thermal or battery model. A controller that recovers from a push here has not been validated on a physical G1.

## Reproduce

From the repository root with Node.js 22+ and Python 3.11 or 3.12, use the following commands.

```sh
npm ci
python -m pip install -r requirements.txt
python g1/fetch_model.py
python g1/design.py
node g1/check.mjs
npm run build
node pages.mjs
node g1/build.mjs
python -m http.server 5192 --bind 127.0.0.1 --directory output/site
```

Open [localhost](http://127.0.0.1:5192/g1/?lang=en). For UI tests with Chrome, set `TEST_URL` to `http://127.0.0.1:5192/g1/` and run `node check.mjs` in a second terminal.

The [physics checks](check.mjs) cover both 20 N push directions, consecutive forward and backward steps, sustained wind, a basketball hit, pole release and retention during falls, and a low-friction fall. They are regression cases at specific settings. They do not establish a maximum recoverable force.

## 中文说明

G1 机身约 33.34 kg，平衡杆 3 kg。双手各有一个可解除的握持约束，手指没有独立驱动。钢索固定在离地 20 米处，脚底完全依靠摩擦和接触支撑。控制器每 2 毫秒读取机身、杆和各关节状态，计算 29 路电机力矩。没有用外力托住身体。

每次点击前进或后退，双脚依次换重、抬起、落索，目标用 3.6 秒移动约 4 厘米。面板中的沿索位移是骨盆相对初始位置的变化，移重时可能短暂反向。失足后可以松杆或保持握杆。接近地面时每个控制周期细分六步求解碰撞，落稳即结束。接触、驱动和材料参数未经过真机标定，冲击峰值仅用于仿真观察。
