# Mao 桌面宠物

一只住在 Windows 桌面上的 Live2D 猫（虹色猫 Mao），会聊天、点歌、看视频、报时、散步，还会随季节飘花瓣下雪。

> 源码公开，禁止商用。许可见 [LICENSE](LICENSE)（PolyForm Noncommercial 1.0.0）。

| 温湿度播报 | 右键菜单 | 设置面板 |
|---|---|---|
| ![温湿度播报](screenshots/env.jpg?v=2) | ![右键菜单](screenshots/menu.jpg?v=2) | ![设置面板](screenshots/settings.jpg?v=2) |

## 功能

- **聊天**：本地 Ollama 大模型（qwen3:4b），结构化长期记忆，按语气换表情
- **语音**：在线晓伊（edge-tts）优先，Piper 离线兜底，带口型同步
- **点歌**：网易云 + B站双源，5 首选歌列表，歌词显示，摇摆模式跟频谱晃
- **看视频**：B站视频小窗，点画面暂停、双击全屏、沉浸式自动隐藏控制栏
- **陪伴**：5 个官方形象切换、摸头爱心、视线跟随、闲置散步、整点/久坐提醒、季节与温湿度粒子特效、鼠标指针皮肤、设置面板
- **温湿度**（可选）：Arduino Uno + DHT11 串口桥接播报室内温湿度

## 运行

需要 Windows + Node.js。

```bat
npm install
npm start
```

首次运行前还需要准备模型文件（仓库不含，见下）。

### Live2D 模型（必需）

模型是 Live2D 官方免费示例角色，版权归 Live2D Inc. 所有，本仓库不分发模型文件。
到 [Live2D 官网示例模型页](https://www.live2d.com/download/sample-data/) 下载 Mao / Hiyori / Haru / Rice / Wanko，
按 `model/<名字>/` 结构放进项目根目录（每个模型一个文件夹，含 `.model3.json`）。

渲染库（PixiJS + pixi-live2d-display）放 `lib/` 目录。

### 可选依赖（没有也能跑，功能降级）

| 功能 | 需要 | 没有时 |
|---|---|---|
| 聊天 | [Ollama](https://ollama.com) + `qwen3:4b-instruct` 模型 | 聊天无回复 |
| 在线语音 | Python + `pip install edge-tts` | 退回 Piper 离线语音 |
| 离线语音 | `piper/piper.exe` + `voices/zh_CN-huayan-medium.onnx` | 无语音，只有气泡 |
| 温湿度 | Arduino Uno + DHT11 + `pip install pyserial` | 菜单默认隐藏 |

网易云/B站登录在设置面板里扫码，凭证只存本地 `netease-cookie.txt` / `bili-cookie.txt`，不要分享给任何人。

## 说明

- 点歌/看视频使用网易云、B站的非官方接口，仅供个人学习交流，请勿商用或大规模分发；接口随时可能失效。
- 本项目是个人作品，和 AI 一起慢慢打磨出来的，代码以能跑、好玩为先。
- Live2D 模型与角色版权归 Live2D Inc. 所有，使用请遵守其[示例模型使用条款](https://www.live2d.com/download/sample-data/)。

## 许可

代码采用 [PolyForm Noncommercial License 1.0.0](LICENSE)：可自由学习、修改、分享，**禁止任何商业用途**。
