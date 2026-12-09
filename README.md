<div align="center">

<img src="Antigravity-Cat-Widget/assets/character-packs/gemini-star-v1/frames/idle.png" alt="猫猫壁纸 · Antigravity-maomao" width="140">

# 猫猫壁纸 · Antigravity-maomao

<p><a href="README.md"><b>简体中文</b></a> · <a href="README.en.md">English</a></p>

<p>
  <img alt="Status" src="https://img.shields.io/badge/Status-Maintained%20%7C%20%E5%B8%B8%E8%A7%84%E7%BB%B4%E6%8A%A4-1f6feb?style=flat-square">
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/License-MIT-2ea44f?style=flat-square"></a>
  <img alt="Platform" src="https://img.shields.io/badge/Platform-Windows%20x64-0078d4?style=flat-square">
  <img alt="Host" src="https://img.shields.io/badge/Antigravity-2.x%20Native%20Plugin-8A2BE2?style=flat-square">
</p>

<p><b>给 Antigravity 注入液态玻璃皮肤、4K 60fps 本地 MP4 动态壁纸与 Gemini 猫娘桌宠托管——原生插件架构，零 app.asar 补丁、升级不掉配置。</b></p>

</div>

> [!NOTE]
> **维护状态：常规维护（Maintained）** — 本项目持续跟进上游适配与关键功能完善。核心主力项目请见 [Fish-under-sea 主页](https://github.com/Fish-under-sea)。

> **支持原生 Antigravity 2.x 插件模式与独立桌面运行。Windows x64 本地项目，非 Google 官方产品。**

## ✨ 核心特性

- **Antigravity 原生插件架构**：随宿主启动，不修改 Antigravity 安装目录、`app.asar` 或桌面快捷方式，自动更新不掉配置。
- **液态玻璃皮肤 & 4K 本地 MP4 动态壁纸（Dream Skin）**：支持本地 `.mp4` / `.webm` 视频与 `.png` / `.jpg` / `.webp` / `.gif` 图片作为工作台背景；可调磨砂强度、遮罩、缩放（100%–200%）、全局字体色彩与会话栏边缘拖拽宽度；代码编辑器与终端保留保护背景，退出即自动还原。
- **喵言喵语 · Gemini 猫娘桌宠（Cat Widget）**：半身猫娘、按压 Q 弹、拖动、左右下角吸附转身（140–360px）、50 句中文傲娇台词、4 套 8 段音效（默认静音），以及 **Gemini Models 5 小时 / 1 周额度气泡**与近 90 天本地用量账本。
- **窗口跟随与双模式**：支持桌面模式与「仅在 Antigravity 窗口内显示」模式（0.2.14+ 优化拖动跟随、正常层级遮挡、宿主隐藏/最小化自动隐藏）、置顶、鼠标穿透与托盘唤回。

## 🚀 快速安装（猫猫壁纸原生插件 · 推荐）

### 方式一：Release 资产包一键安装（无需 git clone）

1. 前往本仓库 [Releases 页面](https://github.com/Fish-under-sea/Antigravity-maomao/releases) 下载最新发布的 **`antigravity-maomao-plugin.zip`**。
2. 解压后双击运行 **`一键安装猫猫壁纸插件.bat`**（或在终端执行 `powershell -ExecutionPolicy Bypass -File .\install.ps1`）。
3. 重启 Antigravity，在右侧插件面板（`AUX_PANE`）打开 **「猫猫壁纸」** 即可自由切换本地 MP4 动态视频、自定义图片、液态玻璃磨砂强度、全局字体色彩与会话栏边缘拖拽宽度。

### 方式二：源码仓库一键安装

```powershell
git clone https://github.com/Fish-under-sea/Antigravity-maomao.git
cd Antigravity-maomao
npm run install:plugin
```

该命令会自动将插件与运行时安装至 `~/.gemini/config/plugins/antigravity-star-suite/` 并在 `~/.gemini/config/config.json` 中启用。详细插件说明见 [Antigravity-Plugin/README.md](Antigravity-Plugin/README.md)。

### 方式三：独立桌面模式（从源码运行）

需要 Windows 10/11 x64、Node.js 22+（原生辅助程序使用系统自带 .NET Framework 4.x C# 编译器），当前实机适配基于 **Antigravity 2.28.0**：

```powershell
git clone https://github.com/Fish-under-sea/Antigravity-maomao.git
cd Antigravity-maomao
npm ci
npm run build:native
npm run start:widget
npm run start:skin
```

> 独立 Windows 安装包说明与卸载边界见 [docs/INSTALLERS.md](docs/INSTALLERS.md)（上游独立安装版参考 [v0.2.13 发布页](https://github.com/Monokumakuki/Antigravity-Star-Suite/releases/tag/v0.2.13)）。`npm ci` 会下载锁定的 Electron 运行时，请勿使用 `--ignore-scripts` 后直接启动。

## 📖 模块与使用说明

### 喵言喵语 · Cat Widget

<p align="center"><img src="docs/images/widget-quota.png" width="300" alt="桌宠额度气泡，手动演示数据"></p>

> 图中 14% / 68% 为隔离测试手动填写的演示数据，非公开账号额度。

- **四页气泡**：默认收起、点击展开、空闲约 6.5 秒自动收起（悬停暂停），四页依次为 *Gemini Models*（5 小时 / 1 周两根额度条，≤30% 琥珀色、≤10% 玫红色）、*喵言喵语*、*今日用量*、*最近步骤*。
- **后台额度读取**：启动后通过已登录宿主本机 CDP 与内部后台服务查询剩余比例（不自动打开 Settings → Models，不读取或导出 API 密钥、令牌与聊天正文），成功后每 30 秒轮询，失败按 3 / 6 / 12 / 24 / 30 秒退避重试；也支持手动记录。
- **快捷键**：`Ctrl+Alt+G` 唤回挂件；`Ctrl+Alt+Shift+G` 关闭鼠标穿透；右键角色或通过系统托盘打开设置。
- **已知边界**：后台额度依赖未公开宿主内部服务，宿主升级可能失配；状态提示「等待连接 / 查询失败 / 接口不兼容」不等于余额为零。

### 织梦皮肤 · Dream Skin

<p align="center"><img src="Antigravity-Dream-Skin/assets/wallpapers/gemini-character-sheet-v1/wallpaper.png" width="900" alt="Gemini 蓝紫设定集壁纸"></p>

- 蓝紫设定集壁纸与整窗配色，覆盖主内容、侧栏、标题与控件；同时支持本地 `.mp4` / `.webm` 动态视频与常见图片格式。
- 对话正文可选透明或分段玻璃，输入区使用圆角半透明玻璃，真实代码编辑器与终端保留保护背景。
- 自动重连；关闭开关或从托盘选择「退出并恢复原样」会彻底撤销自有节点与样式。

### 配置、隐私与数据位置

| 数据 | 位置 |
| --- | --- |
| 插件统一配置、遥测增量索引与配额缓存 | `%USERPROFILE%/.gemini/antigravity/plugin_data/antigravity-star-suite/` |
| 本机原始会话与日志（只读） | `%USERPROFILE%/.gemini/antigravity/brain/`、`conversations/` |

> **自动迁移**：全部插件与桌宠配置统一收口于官方插件数据目录 `plugin_data/antigravity-star-suite/`（与 `plugin.json` 的 `name` 一致，防止 Antigravity 宿主启动时误删）；升级安装或首次启动时会自动原子迁移旧目录（`~/.antigravity-dream-skin/`、`~/.antigravity-cat-widget/`、`~/.gemini/antigravity/plugin_data/maomao-wallpaper/`）内的数据并在校验无误后清理旧目录。

项目不向外部上传会话内容，不存储 API 密钥或登录令牌。强制结束导致临时样式残留时，刷新或重开宿主即可清除。

## 🛠️ 开发与验证

```powershell
npm test
npm run verify:runtime
```

```text
Antigravity-Cat-Widget/   桌宠、气泡、额度与数值日志适配器
Antigravity-Dream-Skin/   控制面板、动态壁纸（支持本地 MP4 / 图片）与可撤回宿主样式
Antigravity-Plugin/       Antigravity 2.x 原生插件（Sidecar 托管桌宠 + 侧栏壁纸控制台）
shared/                   本地 CDP、持久化与第三方 ws
tools/                    启动、原生编译、插件安装与隔离验证
```

单元测试覆盖额度缓存、去重与增量日志、异常数值、状态机、配置、宿主几何和连接生命周期等；`verify:runtime` 需要本机 Microsoft Edge，在隔离窗口中执行且不发送模型请求。

## 🤝 致谢与许可

- **上游致谢**：本项目基于 [Monokumakuki/Antigravity-Star-Suite](https://github.com/Monokumakuki/Antigravity-Star-Suite)（星语 · Antigravity Star Suite）深度重构与扩展，由衷感谢原作者 **Monokumakuki** 在星语猫娘桌宠、额度状态机与初代织梦皮肤上的优秀设计与开源贡献。
- **美术与灵感**：角色设计参考署名 **ZipZipPipe**（图片由 AI 辅助生成，不宣称 Google 官方授权或原设再许可权）；交互与产品灵感致谢 [codex-maid-widget](https://github.com/Feeesack/codex-maid-widget) 与 [DeepSeek-Balance-Whale-Widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)。
- **许可说明**：原创软件代码采用 [MIT](LICENSE)。**MIT 不覆盖角色、美术、品牌标识及第三方音频**——美术来源与范围见 [ASSETS.md](ASSETS.md)，依赖与音效见 [NOTICE.md](NOTICE.md)。
