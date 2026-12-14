# CrossPet Pi Bridge: Pi Coding Agent × CrossPet 多模型桌宠联动

为 [Pi Coding Agent](https://github.com/badlogic/pi-mono) 接入开源桌宠 [CrossPet](https://github.com/lokicorvus/crosspet)，按当前调用模型自动切换对应桌宠角色，并在 CrossPet「设置 → 接入 AI」中展示实时接入状态。

- **按模型自动换宠**：切换或调用不同厂商模型时自动切换 CrossPet 对应角色（未安装的角色平滑回退到 `current`）；
- **全状态动作联动**：覆盖 `listening`、`thinking`、`reading`、`writing`、`searching`、`drawing`、`delegating`、`asking`、`compact`、`happy`、`proud`、`oops`、`surprised`、`sleeping` 等完整状态；
- **多会话与多桌宠兼容**：同时写入 `<char>-state.json`、`<char>@pi-state.json`、`<char>-sessions.json`、`pi-host.json`、`seen-pi` 与事件账本 `events/pi.jsonl`；
- **零二进制修改**：设置页外挂仅向 `settings.html` 注入 1 行 `<script>` 标签，CrossPet 本体升级后重跑一次安装脚本即可恢复。

---

## 目录结构

```text
crosspet-pi-bridge/
├── extension/
│   └── crosspet-bridge.ts    # Pi Coding Agent 扩展（支持 Windows / macOS / Linux）
├── crosspet-web/
│   └── pi-settings.js        # CrossPet「设置 → 接入 AI」Pi 状态外挂（安装到 Programs\CrossPet\web\pi-bridge\）
└── scripts/
    ├── install.ps1           # Windows 一键安装 / CrossPet 升级恢复（PowerShell 5.1 兼容）
    └── uninstall.ps1         # Windows 一键卸载
```

---

## 模型到角色映射

| 模型 / Provider 关键词 | CrossPet 角色 ID |
| --- | --- |
| `gpt` / `codex` / `openai` / `chatgpt` / `o1`..`o9` | `gpt` |
| `claude` / `anthropic` | `claude` |
| `gemini` / `google` / `vertex` | `gemini` |
| `deepseek` | `deepseek` |
| `glm` / `zhipu` / `bigmodel` / `chatglm` / `z-ai` | `glm` |
| `qwen` / `dashscope` / `bailian` / `tongyi` | `qwen` |
| `kimi` / `moonshot` | `kimi` |
| `doubao` | `doubao` |
| `minimax` / `abab` | `minimax` |
| `grok` / `x-ai` / `xai` | `grok` |
| 其他或未安装角色 | `current` |

---

## 快速开始

### Windows 一键安装

在仓库根目录打开 PowerShell：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

可选参数：
- `-PiAgentDir "D:\PiAgent\agent"`：自定义 Pi 配置目录（默认优先读取 `$env:PI_CODING_AGENT_DIR`，其次 `~/.pi/agent`）
- `-CrossPetInstallDir "<路径>"`：手动指定 CrossPet 安装目录
- `-SkipCrossPetSettings`：仅安装 Pi 扩展，不向 CrossPet 设置页注入状态行
- `-SkipRestart`：安装完暂不自动重启 `CrossPet.exe`

### macOS / Linux 手动安装 Pi 扩展

将 [`extension/crosspet-bridge.ts`](./extension/crosspet-bridge.ts) 复制到 `~/.pi/agent/extensions/`（或 `$PI_CODING_AGENT_DIR/extensions/`）后重启 Pi 即可生效。

---

## 卸载（Windows）

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall.ps1
```

---

## 可选环境变量

| 环境变量 | 说明 |
| --- | --- |
| `CROSSPET_DATA_DIR` | 覆盖 CrossPet 数据目录 |
| `CROSSPET_STATE_DIR` | 覆盖 CrossPet 状态目录 |
| `CROSSPET_WEB_DIR` | 覆盖 CrossPet `web\` 目录（Windows 下用于同步写入设置页同源读取的 `pi-bridge/state.json`） |
| `CROSSPET_CUSTOM_QUOTA_DAEMON` | 可选：指定 `crosspet-custom-quota` 的 `custom-quota-daemon.mjs` 路径，在对话结束后自动触发一次额度刷新 |
| `PI_OFFLINE` | 设为 `1` 或 `true` 时跳过可选余额刷新触发 |

---

## 相关项目

- [crosspet-custom-quota](https://github.com/changtianyise12oj/crosspet-custom-quota)：CrossPet 通用自定义 API 额度查询插件（适用于各类小厂直连、聚合平台、自建网关或兼容接口，可与本项目独立安装或无缝共存；同时安装时本项目会在 Pi 每轮结束后自动触发一次额度刷新）。

---

## 许可协议

[MIT License](./LICENSE)
