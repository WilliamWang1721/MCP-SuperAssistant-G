# MCP SuperAssistant G — Safari Web Extension 移植与构建指南

本项目已完整适配为 **Safari Web Extension（macOS Safari 16.4+）**，保留了原 Chrome/Firefox 版本的全部核心能力：

- **MCP 协议全传输支持**：SSE (`http://localhost:3006/sse`)、Streamable HTTP (`http://localhost:3006`)、WebSocket (`ws://localhost:3006/message`)。
- **全平台 AI 站点适配**：ChatGPT、Claude、Gemini、AI Studio、Perplexity、Grok/X、DeepSeek、Kagi、T3 Chat、Mistral、GitHub Copilot、Kimi、Z.ai、Qwen、OpenRouter。
- **Browser Tools（浏览器标签页读写与控制）**：`browser_list_tabs`、`browser_read_tab`、`browser_snapshot_tab`、`browser_get_selection`、`browser_wait`、`browser_interact_tab`、`browser_open_tab`、`browser_navigate`、`browser_focus_tab`、`browser_close_tab`。
- **快捷键页面抓取 (`capture-page`)**、侧边栏 UI、Shadow DOM 样式隔离、工具权限管理与多语言（中/英）。

## Safari 专属兼容性改造清单

1. **Manifest V3 Safari 适配 (`CLI_CEB_SAFARI=true`)**
   - 后台使用非持久化模块页面 `background: { page: "background.html", persistent: false }`，在 Safari 15.4–26+ 下完整提供 ES Module 与 WebKit `EventSource`/`WebSocket`/`fetch` 能力。
   - `host_permissions` 自动补充 `http://localhost/*`、`http://127.0.0.1/*`、`https://localhost/*`、`https://127.0.0.1/*` 及 `*://*.kagi.com/*`，避免 Safari 拦截本地 MCP 代理请求。
   - 启用工具栏 `action` 图标（点击直接打开/聚焦扩展设置页），移除 Chrome 专属 `version_name` 字段，采用 `options_ui.open_in_tab: true`，声明 `browser_specific_settings.safari.strict_min_version: "16.4"`。
2. **存储与权限 API 兼容**
   - `packages/storage`：兼容 Safari < 18.4 缺失 `chrome.storage.local.onChanged` 的问题，自动回退到全局 `chrome.storage.onChanged` 并按 `areaName` 过滤；同时对 `storage.session.setAccessLevel` 进行安全守卫。
   - `pages/options/src/access.ts`：守卫 `chrome.permissions.onAdded/onRemoved`，并监听窗口 `focus`/`visibilitychange`，在 Safari 设置中修改网站权限后切回即刻刷新状态。
3. **后台与选项页 API 兼容**
   - `chrome-extension/utils/telemetry.ts`：守卫 Safari 不支持的 `chrome.management.getSelf()`，补充 Safari UA 识别与 `getPlatformInfo()` 容错。
   - `chrome-extension/src/background/index.ts`：为 Safari 工具栏点击添加设置页跳转；授权弹窗在 Safari 下自动回退为普通标签页（避免 `chrome.windows.create({ type: 'popup' })` 失败）。
   - `chrome-extension/src/background/browser-tools/`：对 `tabs.query({ windowType: 'normal' })` 与 `windows.update({ focused: true })` 增加 Safari 容错。
   - `pages/options/src/Options.tsx`：Safari 下隐藏无效的 `chrome://extensions/shortcuts` 按钮，改为提示在 Safari 设置或 macOS 键盘快捷键中查看。
4. **macOS App 宿主与 ATS 本地网络配置**
   - `scripts/safari/build-safari-app.sh` 自动调用 `xcrun safari-web-extension-converter` 生成 Xcode 工程，并自动向所有 `Info.plist` 写入 `NSAppTransportSecurity.NSAllowsLocalNetworking = true`，确保本地 HTTP/WS MCP 代理不被 macOS ATS 拦截。

## 在 macOS 上编译与安装

> 说明：由于 Safari Web Extension 必须封装为 macOS `.app` 并由 Xcode/macOS 签名，请在你的 Mac 上执行以下步骤（已预编译好 `dist/` 的压缩包可直接跳过 `pnpm build:safari`）。

### 方式 A：使用预编译好的 `dist/` 直接生成 Xcode 工程并编译（最快）

```bash
bash scripts/safari/build-safari-app.sh --skip-web --build
```

或者打开 Xcode 图形界面自行签名运行（推荐，可配置个人 Apple ID Team 签名）：

```bash
bash scripts/safari/build-safari-app.sh --skip-web --open
```

### 方式 B：从源码重新构建并生成 Xcode 工程

```bash
pnpm install
pnpm build:safari
pnpm safari:xcode -- --open
```

### 在 Safari 中启用扩展

1. 在 Xcode 中选中 **MCP SuperAssistant G (macOS)** Scheme，点击 **Run (`⌘R`)** 启动宿主 App。
2. 若使用本地临时签名（无付费开发者账号），在 Safari 顶部菜单开启 **开发 → 允许未签名的扩展**（若未显示“开发”菜单，先在 **Safari 设置 → 高级** 中勾选“显示网页开发者功能”）。
3. 打开 **Safari 设置 → 扩展**，勾选 **MCP SuperAssistant G**。
4. 点击扩展右侧的 **网站权限**，对常用 AI 站点或所有网站选择 **始终允许**（使用 Browser Tools 跨标签页读写时建议授权“所有网站”）。
5. 启动本地 MCP 代理（如 `npx @srbhptl39/mcp-superassistant-proxy@latest --config ./config.json` 或 WebCodex），点击 Safari 工具栏中的扩展图标打开设置页即可验证连接状态。
