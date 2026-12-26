# PaperPilot 3.5.1

PaperPilot 是一款由 AI 开发的轻量级离线 Markdown 与代码编辑器，适用于项目文档编写、源码阅读、配置文件编辑及本地脚本维护。它在浏览器中运行，支持直接编辑本地文件、同步查看原文与预览，并按指定编码打开和保存文件。

界面支持简体中文、繁体中文、日语、英语、韩语、德语、法语、西班牙语、葡萄牙语（巴西）和俄语，可切换浅色或深色主题。建议使用桌面版 Edge 或 Chrome，以便直接读写本地文件和文件夹。

## 界面预览

打开 Markdown 文件后，可以在左侧切换文件，在中间编辑原文，在右侧实时查看排版。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/markdown-dark.png">
  <img src="docs/screenshots/markdown-light.png" alt="PaperPilot 的 Markdown 双栏视图，左侧为文件树，中间为观星指南原文，右侧显示表格和任务清单">
</picture>

[浅色主题](docs/screenshots/markdown-light.png) · [深色主题](docs/screenshots/markdown-dark.png)

<details>
<summary>首次启动时的界面</summary>

首次打开时，选择「打开文件夹」浏览本地项目，或把文件拖到编辑区。

![PaperPilot 首次启动，尚未选择文件夹或打开文件](docs/screenshots/start.png)

</details>

<details>
<summary>JSON 编辑与结构树预览</summary>

点击右侧的三角图标，可以逐层展开对象和数组。

![深色主题下的 JSON 编辑器，右侧展开了观测位置、目标和设备信息](docs/screenshots/json-dark.png)

</details>

<details>
<summary>Markdown 语法提醒与未保存标识</summary>

将鼠标移到波浪下划线处可查看提示。下图中，文件图标上的铅笔表示修改尚未保存。

![Markdown 波浪线提醒和修正菜单](docs/screenshots/markdown-hints.png)

</details>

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

### 文件夹与标签页

点击「打开文件」或「打开文件夹」，按浏览器提示授权。也可以把文件或文件夹拖进页面。在左侧输入文件名即可筛选，右键点击文件或文件夹可以重命名、移动或删除。

切换到其他文件夹时，原工作区的标签页会关闭。如有未保存的修改，可以全部保存、放弃修改或取消切换。保存中途失败或取消时，所有标签页都会保留，已成功保存的文件不会回退。首次打开文件夹时，之前单独打开且属于该文件夹的文件会继续保留。一次只能拖入一个文件夹。

点击标签栏最右侧的「关闭全部文件」可保留工作区、目录展开状态和搜索条件。右键点击标签页，还可以关闭当前文件、其他文件，或该标签左侧、右侧的文件。批量关闭时，仅列出即将关闭且有未保存修改的文件。取消或保存失败时，所有标签页都会保留。

文件列表和标签页中的铅笔表示有未保存的修改。保存成功或撤销到原始内容后，图标恢复原样。文件在磁盘上发生变化时，警告标识可以和铅笔同时出现。

### 在其他编辑器里改过同一个文件

页面在前台时，PaperPilot 通常每 2 秒检查一次文件列表和已打开的文件。切回浏览器或切换文件标签时也会检查。当前文件有变化会弹窗提示，其他文件先在标签上显示 ⚠，切换过去时再提示。

如果两边都有修改，可以选择以下操作。

- **保留编辑**　继续编辑当前内容。保存前，PaperPilot 仍会核对磁盘上的文件。
- **另存副本…**　把当前内容保存到另一个文件，保留磁盘上的原文件。
- **放弃修改并重载**　确认后丢弃未保存的修改，读入磁盘上的最新内容。

### 刷新页面后能恢复什么

**刷新或关闭页面前请先保存，未保存的文字无法恢复。** 在原浏览器标签页刷新时，PaperPilot 会尝试恢复上次打开的文件夹、展开的目录、文件标签、当前文件和编码设置。

浏览器可能要求重新授权。如果启动端口变了、站点数据已清除，或浏览器无法记住文件访问权限，可能需要重新选择文件或文件夹。

## 界面语言与主题

首次启动时，PaperPilot 会按浏览器的语言偏好选择界面语言，找不到匹配项时使用英语。点击顶部的地球图标可以切换语言，旁边的主题按钮可以切换浅色和深色。浏览器会记住你的选择。页面使用本机字体，编辑区使用等宽字体。中日韩共用汉字的字形取决于浏览器语言和已安装的字体。切换界面语言不会改变文件编码。

## 文件编码与换行符

### 支持的编码

新建文件时可以选择编码和换行符。只有 UTF-8 和 UTF-16 可以选择是否写入 BOM（字节顺序标记）。

| 类别 | 编码 |
| --- | --- |
| Unicode | UTF-8、UTF-16LE、UTF-16BE |
| 中文 | GBK、GB18030、Big5 |
| 日文 | Shift_JIS、EUC-JP |
| 韩文 | EUC-KR |
| 欧洲语言 | Windows-1252、Windows-1251、Windows-1250、ISO-8859-1 |

### 重新打开与编码转换

没有 BOM 的文件可能有多种读法。例如，纯 ASCII 文本通常无法区分 UTF-8 和多种传统编码。打开文件时，如果出现编码选择窗口，请先查看预览，再选择「打开文件」。预览只显示文件开头，打开时仍会检查完整内容。带 BOM 的文件若与标记的编码不符，编辑器会报错。

右下角的编码菜单提供两种操作。

- **按编码重新打开**　用指定编码重新读取原文件，不写入磁盘。若有未保存的修改，确认后会放弃这些修改。
- **转换并保存**　将当前编辑内容按目标编码写入文件。请先确认文字显示正确。遇到乱码时，应先按原编码重新打开，再转换。

状态栏中的「推测」表示编码尚未确认，保存前会再次提醒。没有 BOM 的 UTF-16 文件尤其容易误判。若文件需要跨工具使用，可考虑为 UTF-16 添加 BOM。

### 保存与内容完整性

新文件可选 LF、CRLF 或 CR。打开已有文件时，编辑器会记录每处换行符，尽量保留混合换行。新增行默认沿用文件的第一种换行符。没有换行符的文件无法单凭内容判断原来的换行格式。

保存前，PaperPilot 会按目标编码生成字节，再解码并与全文比较。无法无损转换时会停止写入。若某个字符无法表示，提示会给出字符、Unicode 码位及行列位置。你可以返回编辑，也可以另存为带 BOM 的 UTF-8 副本。

直接写入本地文件时，提交前会再次检查磁盘内容，写入后会读回文件并逐字节核对。若写后核对失败，请先检查磁盘文件，必要时另存副本。通过浏览器下载的文件无法自动读回核对。

### 大文件限制

打开大小达到 5 MiB 的文件，或遇到行数特别多、单行特别长的文件时，编辑器会询问是否继续。打开和保存的上限均为 50 MiB。保存时以转换后的实际字节数为准，包含换行符和 BOM。即使原文件未超限，转换编码后也可能超过限制，此时编辑器会停止写入并保留编辑内容。

## 编辑与预览

| 文件类型 | 扩展名 | 编辑功能 | 预览 |
| --- | --- | --- | --- |
| Markdown | `.md`、`.markdown` | 格式工具栏、自动折行、语法提醒、标题及文件跳转 | 实时排版 |
| JSON | `.json`、`.webmanifest` | 验证、格式化、压缩 | 结构树 |
| XML | `.xml`、`.xsd`、`.xsl`、`.xslt` | 验证 | 结构树 |
| SVG | `.svg` | XML 编辑与验证 | 图形 |
| YAML | `.yaml`、`.yml` | 语法高亮、验证、格式化 | 多文档结构树 |
| JavaScript | `.js`、`.mjs`、`.cjs` | 语法高亮、格式化、代码片段 | — |
| CSS | `.css`，包括 `.module.css` 和 `.min.css` | 语法高亮、格式化 | — |
| Python | `.py`、`.pyw`、`.pyi` | 语法高亮、代码片段 | — |
| 批处理 | `.bat`、`.cmd` | 语法高亮、代码片段 | — |

### 双栏预览与同步滚动

点击顶部的分栏按钮切换单栏和双栏。双栏下，旁边的链环按钮控制同步滚动。链环连接时，滚动任意一侧，另一侧会跟随。需要对照不同位置时，点击断开。Markdown、JSON、XML 和 YAML 默认开启，SVG 默认关闭。浏览器按格式分别记住你的选择。

两栏右下角的加减按钮分别调整缩放，点击百分比恢复到 100%。调整一侧的缩放时，另一侧保持原位。结构化文件有语法错误时会暂停同步，预览恢复后可继续使用。

### Markdown 编辑

编辑区的自动折行只影响显示，不向文件插入换行符。预览遵循 GitHub Flavored Markdown（GFM）的常用规则。段落内按一次回车通常不会强制换行。需要强制换行时，可在行尾加两个空格或一个反斜杠。表格后要另起一段，请先留一个空行。

例如，`1~5 行和 6~10 行` 中的两个半角波浪线可能被解析为删除线。将鼠标移到波浪下划线处，可以选择转义、改用全角波浪线或忽略。编辑器也会提示部分未闭合的代码标记、无效链接和表格列数问题。提示不会自动修改文件。

### 图片与链接

- 点击 `[安装](#安装说明)` 可跳到当前文档的标题。也支持直接写标题文字。若文件名恰好和标题相同，请用 `./` 明确指向文件。
- 先打开并授权文件夹，再用 `[指南](./docs/guide.md#安装)` 打开工作区内的文档并定位标题。路径相对于当前文件解析，不能越过工作区根目录。
- `![示例](images/example.png)` 可以显示工作区内的 PNG、JPEG、GIF、WebP、AVIF 和 BMP 图片，单张最大 50 MiB。无法读取时显示占位提示。SVG 文件可以单独预览，不能作为 Markdown 内嵌图片加载。
- 预览会过滤 HTML，不自动加载网络图片。HTTP、HTTPS 和支持的 IP 地址链接在新标签页或窗口打开，邮箱链接交给设备配置的邮件程序处理。

可用[预览样稿](examples/markdown-preview.md)试一试标题跳转。

### 键盘操作

按 `Tab` 会在当前行行首插入四个空格。选中多行时，每一行都会增加四个空格的缩进。其他快捷键见「关于 → 键盘快捷键」。

<details>
<summary>日本語での起動方法と文字化けの対処</summary>

Node.js がインストールされている場合は、`dist/` で `node start.mjs` を実行し、ターミナルに表示されたアドレスをブラウザーで開きます。Windows で `Start-PaperPilot.bat` を使う場合は、別途 `dist/runtime/` にお使いの環境に合った Node.js の実行ファイルを用意してください。

画面上部の地球アイコンから「日本語」を選びます。「ファイルを開く」または「フォルダーを開く」から編集するファイルを選択します。

文字化けした場合は、右下の文字コード欄から文字コードを指定して開き直してください。未保存の変更がある場合は、先に別名で保存してください。ページを再読み込みしても、未保存の変更は復元されません。

ショートカットは「ヘルプ → キーボードショートカット」で確認できます。

</details>

## PaperPilot Community License 1.0

Copyright © 2026 Aeteryx. All rights reserved.

[简体中文](LICENSE.zh-CN.txt) · [日本語](LICENSE.ja-JP.txt) · [English](LICENSE)

参考译文包括 [繁體中文](LICENSE.zh-TW.txt)、[한국어](LICENSE.ko-KR.txt)、[Deutsch](LICENSE.de-DE.txt)、[Français](LICENSE.fr-FR.txt)、[Español](LICENSE.es-ES.txt)、[Português (Brasil)](LICENSE.pt-BR.txt) 和 [Русский](LICENSE.ru-RU.txt)。

个人、教育、研究和企业内部使用均免费，包括内部部署和定制。你可以销售用 PaperPilot 创作的独立成果。未经许可方事先书面授权，不得通过转售、收费捆绑、付费托管或广告等方式，利用 PaperPilot 本身、其实质性部分或衍生版本获利。

個人利用、教育、研究、社内業務には無償で利用できます。社内での導入やカスタマイズも可能です。PaperPilot で作成した独自の成果物は販売できます。PaperPilot 自体、その実質的な部分または派生版を再販売したり、有償製品への同梱、有料ホスティング、広告などで収益を得たりするには、事前に許諾者の書面による承諾が必要です。

PaperPilot is free for personal projects, education, research and internal business use, including in-house deployment and customization. You may sell independent work you create with PaperPilot. You need the licensor’s prior written permission to earn money from PaperPilot itself, substantial portions of it or derivative versions. This includes resale, paid bundles, paid hosting and advertising.

以上为摘要，完整条款见各语言版本的协议。PaperPilot 采用自定义源码可见许可（Source Available）。非商业目的的免费分享须保留署名和许可全文，分发修改版时须标明改动。第三方组件适用[各自的许可](THIRD_PARTY_NOTICES.md)。

点击「关于」底部的许可名称，可离线查看 10 种语言的协议文本，默认使用当前界面语言。切换协议语言不会改变编辑器的界面语言。

## 目录与验证

| 目录或文件 | 内容 |
| --- | --- |
| `src/app.js` | 应用入口 |
| `src/editor/`、`src/filesystem/` | 编辑工具、语言支持、文件读写、变更检测和工作区恢复 |
| `src/preview/`、`src/ui/`、`src/utils/` | 预览、界面和通用工具 |
| `styles/`、`locales/` | 样式和多语言界面文案 |
| `public/` | 构建时复制到 `dist/` 的启动脚本 |
| `tests/`、`examples/` | 自动化测试和示例文件 |
| `dist/assets/` | 按用途分目录存放的 JavaScript、样式和第三方依赖 |

运行 `pnpm test` 可检查编码识别与转换、换行符、保存完整性与冲突处理、文件变更检测、工作区切换、批量关闭、YAML 处理、多语言资源、社区许可文本结构和第三方许可。浏览器授权、系统文件选择器和 Windows 双击启动需在目标电脑上另行验证。

Markdown 解析和语法提醒也纳入了 `pnpm test`。要在本地构建上验证文件交互、主题、同步定位和大型文档，可运行下列命令。需要 Edge 和可供 Node.js 加载的 Playwright。官方 GFM 示例对照还需 Python 3 和规范网页的本地副本，详见[回归检查记录](docs/gfm-regression.md)。

```sh
node scripts/preview-browser.cjs dist
node scripts/preview-browser.cjs dist --performance
```

历次改动见[更新记录](CHANGELOG.md)。

## 第三方许可维护

在「关于 → 第三方组件」中展开组件，可查看版本和许可原文。分发时请保留完整的社区许可协议及随附译文、`THIRD_PARTY_NOTICES.md` 和 `licenses/` 目录。

运行 `pnpm run licenses:check` 可核对实际打包的模块、依赖版本、锁文件、许可类型和上游原文。检查在内存中进行，不改动 `dist/`。`pnpm build` 也会在构建时执行这些检查。

升级依赖时，请先核对上游许可和内嵌组件。遇到新的许可类型，评估后再更新 `scripts/third-party.mjs` 中允许的类型。运行 `pnpm run licenses:update` 重新生成索引和许可副本，检查差异并清理不再引用的旧文件，最后重新检查和构建。

DOMPurify 引用的 Babel helpers 许可副本按上游 Git 文件标识校验。升级 DOMPurify 时请一并复核这份声明，自动检查无法覆盖所有内嵌代码的授权要求。
