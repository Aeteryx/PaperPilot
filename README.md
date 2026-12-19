# PaperPilot 3.3.0

PaperPilot 是一款由 AI 开发的离线 Markdown 与代码编辑器，在浏览器中运行。你可以直接编辑本地文件，在写 Markdown 时同步查看预览，也可以按 UTF-8 或 Shift_JIS 打开和保存文件。

界面支持简体中文和日语，可切换浅色或深色主题。建议使用桌面版 Edge 或 Chrome，以便直接读写本地文件和文件夹。

## 从源码运行

如果已有 `dist/` 文件夹，可以直接看下面的离线启动说明。

从源码运行需要 Node.js（20.x 从 20.19 起，或 22.12 及以上版本）和兼容的 pnpm。在包含 `package.json` 的项目根目录执行以下命令，首次安装依赖通常需要联网。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

在浏览器中打开终端显示的地址。要在另一台电脑上离线使用，请运行 `pnpm build`，再复制生成的 `dist/` 文件夹。

**重新构建会清空 `dist/`。** 如果你为双击启动准备了 Node.js，请在项目根目录的 `runtime/` 中保留一份，构建后再复制到 `dist/runtime/`。

## 离线启动

在目标电脑上保留完整的 `dist/` 文件夹。离线运行无需安装 pnpm 或开发依赖，但需要 Node.js。根据电脑上的环境选择一种启动方式。

### 已安装 Node.js

在 `dist/` 文件夹中打开终端，运行以下命令。

```sh
node start.mjs
```

用浏览器打开终端显示的地址，默认为 <http://127.0.0.1:8000/>。如果端口已被占用，可以改用 `node start.mjs 8080`。服务只接受本机连接，按 `Ctrl+C` 即可停止。

### 在 Windows 上双击启动

`Start-PaperPilot.bat` 只使用 `dist/runtime/` 下的 Node.js。压缩包不含这个目录。如果已有配套的 `runtime/` 文件夹，将它复制到 `dist/` 下即可。

如果自行准备运行环境，请从 Node.js 官方获取与目标电脑架构匹配的 Windows 版本，保留随附的许可文件，并按下表放置对应的可执行文件。只需准备目标电脑使用的那一个版本。

| Windows 架构 | 可执行文件路径 |
| --- | --- |
| x64 | `dist/runtime/node-win-x64.exe` |
| x86 | `dist/runtime/node-win-x86.exe` |
| ARM64 | `dist/runtime/node-win-arm64.exe` |

双击 `Start-PaperPilot.bat`，默认浏览器会自动打开编辑器。如果 8000 端口已被占用，脚本会自动选择可用端口。使用期间请保持启动窗口打开，关闭窗口即可停止服务。

更新前请保存文件并停止服务。替换 `dist/` 时，记得保留或重新复制 `runtime/`。

## 文件与工作区

点击「打开文件」或「打开文件夹」，按浏览器提示授权。也可以把文件或文件夹拖进页面。在左侧输入文件名即可筛选，右键点击文件或文件夹可以重命名、移动或删除。

### 在其他编辑器里改过同一个文件

页面在前台时，PaperPilot 通常每 2 秒检查一次文件列表和已打开的文件。切回浏览器或切换文件标签时也会检查。当前文件有变化会弹窗提示，其他文件先在标签上显示 ⚠，切换过去时再提示。

如果两边都有修改，可以选择以下操作。

- **保留编辑**　继续编辑当前内容。保存前，PaperPilot 仍会核对磁盘上的文件。
- **另存副本…**　把当前内容保存到另一个文件，保留磁盘上的原文件。
- **放弃修改并重载**　确认后丢弃未保存的修改，读入磁盘上的最新内容。

### 刷新页面后能恢复什么

**刷新或关闭页面前请先保存，未保存的文字无法恢复。** 在原浏览器标签页刷新时，PaperPilot 会尝试恢复上次打开的文件夹、展开的目录、文件标签、当前文件和编码设置。

浏览器可能要求重新授权。如果启动端口变了、站点数据已清除，或浏览器无法记住文件访问权限，可能需要重新选择文件或文件夹。

### 编码和换行符

新建文件时可以选择 UTF-8（带或不带 BOM）或 Shift_JIS，换行符可选 LF、CRLF 或 CR。Shift_JIS 没有 BOM 选项。

如果日文显示为乱码，请点击右下角的编码菜单，选择「用 Shift_JIS 重新打开」或「用 UTF-8 重新打开」。重新打开不会写入磁盘，但会替换编辑区内容。若有未保存的修改，请先另存副本。

如果某个字符无法用所选编码保存，PaperPilot 会中止写入并保留编辑内容。仅含 ASCII 字符且没有 BOM 的文件，无法单凭内容区分 UTF-8 和 Shift_JIS。如果文件里没有换行符，也就无法判断原先选用的是哪种换行格式。

### 大文件

打开 5 MiB 及以上的文件时，编辑器会先询问是否继续。行数特别多或单行特别长时也会提示。超过 50 MiB 的文件无法打开。

## 编辑与预览

| 文件类型 | 扩展名 | 编辑功能 | 预览 |
| --- | --- | --- | --- |
| Markdown | `.md`、`.markdown` | 格式工具栏、文内标题跳转 | 实时排版 |
| JSON | `.json`、`.webmanifest` | 验证、格式化、压缩 | 结构树 |
| XML | `.xml`、`.xsd`、`.xsl`、`.xslt` | 验证 | 结构树 |
| SVG | `.svg` | XML 编辑与验证 | 图形 |
| YAML | `.yaml`、`.yml` | 语法高亮、验证、格式化 | 多文档结构树 |
| JavaScript | `.js`、`.mjs`、`.cjs` | 语法高亮、格式化、代码片段 | — |
| CSS | `.css`，包括 `.module.css` 和 `.min.css` | 语法高亮、格式化 | — |
| Python | `.py`、`.pyw` | 语法高亮、代码片段 | — |
| 批处理 | `.bat`、`.cmd` | 语法高亮、代码片段 | — |

支持预览的文件可以切换到双栏，编辑区和预览区可分别缩放。其他文件只显示编辑区。

Markdown 预览会过滤 HTML，并限制远程媒体自动加载。点击文内链接可跳到对应标题，外部链接会在新标签页或窗口打开。可用[预览样稿](examples/markdown-preview.md)试一试标题跳转。

按 `Tab` 会在当前行行首插入四个空格。选中多行时，每一行都会增加四个空格的缩进。其他快捷键见「关于 → 键盘快捷键」。

<details>
<summary>日本語での起動方法と文字化けの対処</summary>

Node.js がインストールされている場合は、`dist/` で `node start.mjs` を実行し、ターミナルに表示されたアドレスをブラウザーで開きます。Windows で `Start-PaperPilot.bat` を使う場合は、別途 `dist/runtime/` にお使いの環境に合った Node.js の実行ファイルを用意してください。

画面上部の「日本語」をクリックすると、日本語表示に切り替わります。「ファイルを開く」または「フォルダーを開く」から編集するファイルを選択します。

文字化けした場合は、右下の文字コード欄から「Shift_JIS で開き直す」または「UTF-8 で開き直す」を選びます。未保存の変更がある場合は、先に別名で保存してください。ページを再読み込みしても、未保存の変更は復元されません。

ショートカットは「ヘルプ → キーボードショートカット」で確認できます。

</details>

## PaperPilot Community License 1.0

Copyright © 2026 Aeteryx. All rights reserved.

[简体中文](LICENSE.zh-CN.txt) · [日本語](LICENSE.ja-JP.txt) · [English](LICENSE)

个人、教育、研究和企业内部使用均免费，包括内部部署和定制。你可以销售用 PaperPilot 创作的独立成果。未经许可方事先书面授权，不得通过转售、收费捆绑、付费托管或广告等方式，利用 PaperPilot 本身、其实质性部分或衍生版本获利。

個人利用、教育、研究、社内業務には無償で利用できます。社内での導入やカスタマイズも可能です。PaperPilot で作成した独自の成果物は販売できます。PaperPilot 自体、その実質的な部分または派生版を再販売したり、有償製品への同梱、有料ホスティング、広告などで収益を得たりするには、事前に許諾者の書面による承諾が必要です。

PaperPilot is free for personal projects, education, research and internal business use, including in-house deployment and customization. You may sell independent work you create with PaperPilot. You need the licensor’s prior written permission to earn money from PaperPilot itself, substantial portions of it or derivative versions. This includes resale, paid bundles, paid hosting and advertising.

以上为摘要，完整条款见各语言版本的协议。PaperPilot 采用自定义源码可见许可（Source Available）。非商业目的的免费分享须保留署名和许可全文，分发修改版时须标明改动。第三方组件适用[各自的许可](THIRD_PARTY_NOTICES.md)。

点击「关于」底部的许可名称，可离线查看中、日、英三种文本。切换协议语言不会改变编辑器的界面语言。

## 目录与验证

| 目录或文件 | 内容 |
| --- | --- |
| `src/app.js` | 应用入口 |
| `src/editor/`、`src/filesystem/` | 编辑工具、语言支持、文件读写、变更检测和工作区恢复 |
| `src/preview/`、`src/ui/`、`src/utils/` | 预览、界面和通用工具 |
| `styles/`、`locales/` | 样式和中日文界面文案 |
| `public/` | 构建时复制到 `dist/` 的启动脚本 |
| `tests/`、`examples/` | 自动化测试和示例文件 |
| `dist/assets/` | 按用途分目录存放的 JavaScript、样式和第三方依赖 |

运行 `pnpm test` 可检查编码和换行符、文件变更检测、保存冲突、YAML 处理和第三方许可。浏览器授权、系统文件选择器和 Windows 双击启动需在目标电脑上另行验证。

历次改动见[更新记录](CHANGELOG.md)。

## 第三方许可维护

在「关于 → 第三方组件」中展开组件，可查看版本和许可原文。分发时请保留三份社区许可、`THIRD_PARTY_NOTICES.md` 和 `licenses/` 目录。

运行 `pnpm run licenses:check` 可核对实际打包的模块、依赖版本、锁文件、许可类型和上游原文。检查在内存中进行，不改动 `dist/`。`pnpm build` 也会在构建时执行这些检查。

升级依赖时，请先核对上游许可和内嵌组件。遇到新的许可类型，评估后再更新 `scripts/third-party.mjs` 中允许的类型。运行 `pnpm run licenses:update` 重新生成索引和许可副本，检查差异并清理不再引用的旧文件，最后重新检查和构建。

DOMPurify 引用的 Babel helpers 许可副本按上游 Git 文件标识校验。升级 DOMPurify 时请一并复核这份声明，自动检查无法覆盖所有内嵌代码的授权要求。
