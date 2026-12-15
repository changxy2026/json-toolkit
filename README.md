# JSON Toolkit

本地优先的 Chrome 扩展，在浏览器内完成 JSON 处理，数据不上传。基于 WXT + React + TypeScript。

## 功能

- 格式化、修复（jsonrepair）、压缩、转义/去转义
- 解析结果默认以文本视图（逐行、带行号与节点复制/下载）展示，可一键切换树形视图
- JSON 树形预览，点击字段复制 JSONPath
- TypeScript 接口 / Go 结构体 / Python Pydantic 模型生成
- JSON 差异对比：左右编辑器与左右 JSON 文本框双向同步，上下各占 50% 高度
- JSONPath 查询并导出 CSV
- 浏览 JSON 页面时自动替换为树形视图，支持复制原始 JSON 或字段路径
- 浅色主题，顶部按钮可切换左右 / 上下布局，默认左右布局
- 输入区使用 CodeMirror，支持语法高亮、自动换行、多行粘贴；点击末行下方空白区可直接输入

## 开发

```bash
npm install
npm run dev          # Chrome 开发模式
npm run dev:firefox  # Firefox 开发模式
npm run compile      # TypeScript 类型检查
npm run build        # 构建到 .output/chrome-mv3
npm run zip          # 生成可上传的压缩包
```

所有 JSON 处理均在本地执行，不涉及任何外部 API 请求。

## 发布到 Microsoft Edge 加载项

### 1. 打包

```bash
npm run compile
npm run build
npm run zip
```

产物为 `.output/json-toolkit-0.1.0-chrome.zip`（约 310 KB），`manifest.json` 位于压缩包根目录。Edge 加载项接受 Chrome 的 MV3 包，不需要额外改动，直接上传即可。

### 2. 本地验证

打开 `edge://extensions`，开启「开发人员模式」，点击「加载解压缩的扩展」，选择 `.output/chrome-mv3`，然后点击工具栏图标，扩展会在新标签页中打开工作台。

### 3. 提交步骤

1. 用 Microsoft 账号登录 Partner Center：<https://partner.microsoft.com/dashboard/microsoftedge/public/login?ref=dd>，按提示注册 Microsoft Edge 程序开发者账号（个人开发者免费）。
2. 「创建新扩展」→ 上传上一步的 zip。
3. 「商店一览」填写名称、说明、素材；类别选择「开发人员工具」；市场默认全部即可。
4. 「隐私」页按第 8 节填写，「提交」页填写认证说明（第 9 节）。
5. 提交后认证一般 7 个工作日内完成，通过即上架。

### 4. 商店素材

| 项目 | 文件 | 规格 |
| --- | --- | --- |
| 扩展徽标（必需） | `store/logo-300.png` | 300×300 PNG，圆角透明 |
| 截图（最多 6 张） | `store/screenshot-tree.png`、`screenshot-text.png`、`screenshot-code.png`、`screenshot-diff.png` | 1280×800 PNG |
| 大型促销磁贴（可选） | 未提供 | 1400×560 PNG |
| 小型促销磁贴（可选） | 未提供 | 440×280 PNG |

图标源文件是 `store/logo.svg`，扩展内各尺寸图标（`public/icon/*.png`）由它渲染而来。

> 扩展名称与「简短说明」在提交后为只读，取自 `wxt.config.ts` 的 `manifest.name` 与 `manifest.description`；要改必须改代码、重新打包并上传新版本。

### 5. 说明（每语言 250–10000 字符）

中文：

```
JSON Toolkit 是一个完全在浏览器本地运行的 JSON 工作台。点击扩展图标即可在新标签页打开，格式化、校验、修复、压缩、对比和转换 JSON，所有数据都留在本机，不会上传到任何服务器。

主要功能：
• 格式化与校验：一键排版为两空格缩进；「修复」可自动补全缺失的引号、括号和逗号，适合处理不完整或带注释的片段。
• 压缩与转义：压缩成单行，支持加转义 / 去转义，便于把 JSON 拼接进字符串、日志或配置。
• 树形视图与文本视图：树形视图逐层展开对象与数组，点击键名即可复制 JSONPath；文本视图按行显示，鼠标悬停即可复制或下载当前节点的值，面板右上角的复制与下载针对整份 JSON。
• 代码生成：根据 JSON 结构生成 TypeScript 接口、Go 结构体或 Python Pydantic 模型，重复结构自动复用。
• 差异对比：上方左右合并视图高亮显示两个 JSON 的增删改，下方左右文本框可继续编辑，三者双向同步，各占一半高度。
• JSONPath 查询与导出：输入 JSONPath 筛选节点，一键导出为 CSV。
• 页面 JSON 美化：直接打开 JSON 接口地址时，自动替换为可折叠的树形视图，点击字段可复制路径。
• 布局与主题：浅色主题，顶部按钮可切换左右 / 上下布局，默认左右布局。

隐私说明：没有账号体系、没有统计埋点、没有外部接口请求，扩展不收集、不存储、不上传任何数据。

适合前后端开发者、测试同学，以及需要临时查看或整理 JSON 的日常使用者。
```

English（可选，供其他市场使用）：

```
JSON Toolkit is a local-first JSON workbench that opens in its own browser tab. Format, validate, repair, minify, diff and convert JSON — nothing is uploaded anywhere.

Features:
• Format with two-space indentation and validate; repair automatically fixes missing quotes, brackets and commas.
• Minify, escape and unescape JSON for embedding in strings, logs or configuration.
• Tree view with collapsible nodes — click any key to copy its JSONPath. Text view shows one node per line with hover actions to copy or download that value, while the toolbar copies or downloads the whole document.
• Generate TypeScript interfaces, Go structs or Python Pydantic models from your JSON, reusing repeated shapes.
• Side-by-side diff with highlighted changes and synced editable panels below, each taking half of the height.
• Query with JSONPath and export the result as CSV.
• Open any JSON URL and get a readable, collapsible tree view instead of raw text.
• Light theme with switchable horizontal or vertical layout.

Privacy: no accounts, no analytics, no remote requests. Everything runs locally in your browser.
```

### 6. 单一用途说明

```
JSON Toolkit has a single purpose: to view, format, compare and convert JSON data locally in its own browser tab. Every feature (formatting, tree view, diff, code generation, JSONPath/CSV) operates on JSON the user provides, and no data leaves the device.
```

### 7. 权限理由

- 扩展未申请任何额外 API 权限（无 `sidePanel`、`storage`、`tabs` 等），点击工具栏图标用 `chrome.tabs.create` 打开扩展内的 `app.html`，该调用不需要权限。
- 内容脚本匹配 `http://*/*`、`https://*/*`：脚本只在页面 `document.contentType` 为 `application/json` 时生效，把原始 JSON 文本替换为可折叠的树形视图，便于阅读；其他页面不做任何处理。JSON 响应可能来自任意域名，因此需要全站匹配。读取的页面文本只在本地渲染，不会发送出去。

### 8. 隐私与数据使用

- 扩展不收集、不存储、不上传任何用户数据，不使用远程代码，不加载任何外部脚本或接口。
- 「你计划从用户收集哪些数据」全部选择「否」，并勾选数据披露真实性声明。
- 远程代码声明选择「否，我没有使用远程代码」。
- 隐私策略 URL：本扩展不收集个人数据，通常无需填写；如果 Partner Center 要求必填，需要提供一个公开可访问的链接，可把下面文本发布到任意静态托管（GitHub Gist / Pages、个人站点）后填入该链接。

```
隐私策略 · JSON Toolkit
最后更新：2026-12-14

JSON Toolkit 是一个在浏览器本地运行的工具，不会收集、存储、传输或分享任何个人数据、浏览记录或 JSON 内容。扩展没有账号体系、没有分析统计、没有广告，也不会向任何服务器发起网络请求。所有输入只在当前页面内存中处理，关闭页面即丢弃。扩展不读取与 JSON 无关的网页内容。如有疑问，可通过加载项商店页面上的联系邮箱与我们联系。
```

### 9. 认证测试说明

```
无需账号或登录，安装后点击工具栏图标，会在新标签页打开工作台。

1. 页面默认在「格式化 / 树视图」页，左侧输入框已有一行示例 JSON，右侧默认显示格式化后的文本视图。点击「树形视图」可切换为可折叠结构，点击键名复制 JSONPath；回到文本视图后鼠标悬停某一行可复制或下载该节点的值。
2. 切换到「代码生成」，点击「生成代码」，右侧生成 TypeScript 接口；下拉框可切换 Go / Python。
3. 切换到「差异对比」，上方显示左右两栏差异，下方左右文本框可编辑，修改任一侧会同步到合并视图。
4. 访问任意 JSON 地址（例如 https://api.github.com/users/octocat）验证页面美化：原始 JSON 会被替换为树形视图；普通网页不受影响。
5. 扩展不发起任何网络请求，可在断网状态下完成上述全部操作。
```

### 10. 可选信息

- 搜索词（最多 7 个）：`json formatter`、`json viewer`、`json diff`、`json to typescript`、`jsonpath`、`json validator`、`json repair`。
- 更新版本时，`package.json` 的 `version` 会写入 manifest，重新 `npm run zip` 后上传即可，商店会自动识别为新版本。

