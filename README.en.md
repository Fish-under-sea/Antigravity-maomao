<div align="center">

<img src="Antigravity-Cat-Widget/assets/character-packs/gemini-star-v1/frames/idle.png" alt="Antigravity-maomao" width="140">

# Antigravity-maomao

<p><a href="README.md">简体中文</a> · <a href="README.en.md"><b>English</b></a></p>

<p>
  <img alt="Status" src="https://img.shields.io/badge/Status-Maintained%20%7C%20%E5%B8%B8%E8%A7%84%E7%BB%B4%E6%8A%A4-1f6feb?style=flat-square">
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/License-MIT-2ea44f?style=flat-square"></a>
  <img alt="Platform" src="https://img.shields.io/badge/Platform-Windows%20x64-0078d4?style=flat-square">
  <img alt="Host" src="https://img.shields.io/badge/Antigravity-2.x%20Native%20Plugin-8A2BE2?style=flat-square">
</p>

<p><b>Liquid Glass skin, 4K 60fps local MP4 live wallpapers, and a Gemini catgirl desktop pet for Antigravity—native plugin architecture with zero app.asar patches.</b></p>

</div>

> [!NOTE]
> **Maintenance Status: Maintained** — Actively maintained for upstream compatibility and key improvements. For flagship projects, visit [Fish-under-sea](https://github.com/Fish-under-sea).

> **Supports both Antigravity 2.x native plugin mode and standalone desktop mode. Local Windows x64 project—not an official Google product.**

## ✨ Highlights

- **Native Antigravity Plugin Architecture**: Launches with the host without touching Antigravity's install directory, `app.asar`, or desktop shortcuts; upgrades preserve your configuration.
- **Liquid Glass Skin & 4K Local MP4 Live Wallpapers (Dream Skin)**: Use local `.mp4` / `.webm` videos or `.png` / `.jpg` / `.webp` / `.gif` images as your workbench background; tune blur, scrim, zoom (100%–200%), global text tint, and sidebar edge width. Real code editors and terminals keep protective backgrounds, and exiting reverts all injected styles cleanly.
- **Cat Widget (Gemini Companion)**: Half-body catgirl with squishy click bounce, drag, corner snapping & turning (140–360px), 50 Chinese tsundere lines, 4 paired sound packs (muted by default), **Gemini Models 5h / 1w quota bars**, and a 90-day local numeric usage ledger.
- **Window-Follow & Dual Display Modes**: Desktop mode or Antigravity-window-only mode (0.2.14+ improves drag tracking, proper z-order occlusion, and auto-hide when the host minimizes/hides), always-on-top, click-through, and tray recall.

## 🚀 Quick Install (Native Plugin · Recommended)

### Option 1: One-Click Release Bundle (No `git clone` needed)

1. Download the latest **`antigravity-maomao-plugin.zip`** from [Releases](https://github.com/Fish-under-sea/Antigravity-maomao/releases).
2. Extract and run **`一键安装猫猫壁纸插件.bat`** (or `powershell -ExecutionPolicy Bypass -File .\install.ps1`).
3. Restart Antigravity and open **「猫猫壁纸」** in the right plugin panel (`AUX_PANE`) to configure local MP4 wallpapers, custom images, Liquid Glass blur, typography colors, and sidebar width.

### Option 2: Install from Source

```powershell
git clone https://github.com/Fish-under-sea/Antigravity-maomao.git
cd Antigravity-maomao
npm run install:plugin
```

This installs the plugin and runtime to `~/.gemini/config/plugins/antigravity-star-suite/` and enables it in `~/.gemini/config/config.json`. See [Antigravity-Plugin/README.md](Antigravity-Plugin/README.md) for details.

### Option 3: Standalone Desktop Mode (From Source)

Requires Windows 10/11 x64, Node.js 22+, and the built-in .NET Framework 4.x C# compiler. Tested against **Antigravity 2.28.0**:

```powershell
git clone https://github.com/Fish-under-sea/Antigravity-maomao.git
cd Antigravity-maomao
npm ci
npm run build:native
npm run start:widget
npm run start:skin
```

> For standalone Windows installer details and uninstall boundaries, see [docs/INSTALLERS.md](docs/INSTALLERS.md) (upstream standalone installers are hosted on [v0.2.13 Release](https://github.com/Monokumakuki/Antigravity-Star-Suite/releases/tag/v0.2.13)). Do not bypass Electron installation with `npm ci --ignore-scripts`.

## 📖 Modules & Usage

### Cat Widget

<p align="center"><img src="docs/images/widget-quota.png" width="300" alt="Widget quota bubble with manual demo values"></p>

> The 14% / 68% values shown are manual isolated test inputs, not live account data.

- **4-Page Bubble**: Collapsed by default, expands on click, auto-hides after ~6.5s idle (pauses on hover): *Gemini Models* (5-hour & 1-week bars; amber ≤30%, rose ≤10%), *Lines*, *Today's Usage*, and *Recent Steps*.
- **Background Quota Query**: Queries the logged-in host's internal quota service via localhost CDP (never opens Settings → Models, never reads/exports API keys, tokens, or chat content). Polls every 30s on success, backs off at 3 / 6 / 12 / 24 / 30s on failure; manual entry is also supported.
- **Shortcuts**: `Ctrl+Alt+G` recalls the widget; `Ctrl+Alt+Shift+G` disables click-through; right-click the character or use the system tray for settings.
- **Known Boundaries**: Background quota relies on undisclosed internal host services and may break across host updates. Connection/query errors never mean zero balance.

### Dream Skin

<p align="center"><img src="Antigravity-Dream-Skin/assets/wallpapers/gemini-character-sheet-v1/wallpaper.png" width="900" alt="Gemini blue-violet character sheet wallpaper"></p>

- Blue-violet character-sheet theme plus support for local `.mp4` / `.webm` live videos and `.png` / `.jpg` / `.webp` / `.gif` images across main content, sidebar, title bar, and controls.
- Choose transparent or segmented glass for conversation text; code editors and terminals preserve readable protective backgrounds.
- Auto-reconnects; toggling off or exiting cleanly from the tray removes all injected DOM nodes and styles.

### Configuration, Privacy & Storage

| Data | Location |
| --- | --- |
| Unified plugin settings, telemetry index & quota cache | `%USERPROFILE%/.gemini/antigravity/plugin_data/antigravity-star-suite/` |
| Local host conversations & logs (read-only) | `%USERPROFILE%/.gemini/antigravity/brain/`, `conversations/` |

> **Automatic Migration**: All plugin and pet settings are consolidated under Antigravity's official plugin data directory `plugin_data/antigravity-star-suite/` (matching `plugin.json` `name` so the host never purges it on startup). Installing or upgrading atomically migrates any legacy directories (`~/.antigravity-dream-skin/`, `~/.antigravity-cat-widget/`, `~/.gemini/antigravity/plugin_data/maomao-wallpaper/`) and removes them once verified.

No conversation content is ever uploaded, and no API keys or auth tokens are stored. If a forced kill leaves temporary styles behind, reloading or restarting Antigravity clears them.

## 🛠️ Development & Verification

```powershell
npm test
npm run verify:runtime
```

```text
Antigravity-Cat-Widget/   Desktop pet, quota bubble, and numeric log adapter
Antigravity-Dream-Skin/   Control panel, MP4/image live wallpaper, reversible host skin
Antigravity-Plugin/       Antigravity 2.x native plugin (sidecar pet host + sidebar workbench)
shared/                   Localhost CDP, persistence, and vendored ws
tools/                    Launchers, native C# builder, plugin installer, isolated verification
```

Unit tests cover quota cache, deduplication, incremental logs, state machines, host geometry, and connection lifecycles. `verify:runtime` uses local Microsoft Edge in an isolated window without making model API requests.

## 🤝 Credits & License

- **Upstream Attribution**: Deeply refactored and extended from [Monokumakuki/Antigravity-Star-Suite](https://github.com/Monokumakuki/Antigravity-Star-Suite). Heartfelt thanks to **Monokumakuki** for the original Gemini Star pet, quota state machine, and Dream Skin design.
- **Artwork & Inspiration**: Character design reference credited to **ZipZipPipe** (AI-assisted visuals; no Google endorsement or upstream relicensing implied). Interaction and product inspiration from [codex-maid-widget](https://github.com/Feeesack/codex-maid-widget) and [DeepSeek-Balance-Whale-Widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget).
- **License**: Original software code is licensed under [MIT](LICENSE). **MIT does not cover characters, artwork, brand marks, or third-party audio**—see [ASSETS.md](ASSETS.md) and [NOTICE.md](NOTICE.md).
