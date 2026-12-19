# PaperPilot 3.3.0 第三方声明

本清单依据构建时的实际模块、已安装依赖和 pnpm-lock.yaml 生成，包含 36 个前端包及 Vite。上游许可仅适用于相应组件。PaperPilot 自有部分适用 [PaperPilot Community License 1.0](LICENSE)（[简体中文](LICENSE.zh-CN.txt) · [日本語](LICENSE.ja-JP.txt)）。

## 使用与分发

- 分发时请将本文件和同级的 licenses/ 目录一起保留。构建会自动附带两者。完全相同的上游许可原文共用一个文件。
- 前端模块经 Vite 构建，可能经过模块拆分、语法转换和未使用代码移除。Prettier 和 Vite 附带的声明可能包含本次未使用的功能。
- DOMPurify © Cure53 and other contributors，附两份上游许可原文。其内嵌的 regenerator-runtime 另附 [Babel helpers 的 MIT 许可](https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE)。
- Node.js 运行环境另行提供。分发运行环境时请保留对应版本的许可及声明。本清单不覆盖所有仅在开发环境使用的工具。

## 组件与许可

| 组件 | 版本 | 用途 | 上游声明 | 原文 |
| --- | --- | --- | --- | --- |
| `@codemirror/autocomplete` | 6.20.4 | 间接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/commands` | 6.11.2 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/lang-css` | 6.3.1 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/lang-html` | 6.4.12 | 间接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/lang-javascript` | 6.2.5 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/lang-json` | 6.0.2 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/lang-markdown` | 6.5.3 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/lang-python` | 6.2.1 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/lang-xml` | 6.1.0 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/lang-yaml` | 6.1.3 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-lang-yaml-LICENSE.txt) |
| `@codemirror/language` | 6.13.1 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/lint` | 6.9.8 | 间接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/search` | 6.7.3 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/state` | 6.7.6 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/streamparser` | 6.0.0 | 间接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@codemirror/view` | 6.44.2 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `@lezer/common` | 1.5.7 | 间接依赖 | MIT | [LICENSE](licenses/lezer-common-LICENSE.txt) |
| `@lezer/css` | 1.3.9 | 间接依赖 | MIT | [LICENSE](licenses/lezer-common-LICENSE.txt) |
| `@lezer/highlight` | 1.2.5 | 直接依赖 | MIT | [LICENSE](licenses/lezer-common-LICENSE.txt) |
| `@lezer/html` | 1.3.13 | 间接依赖 | MIT | [LICENSE](licenses/lezer-common-LICENSE.txt) |
| `@lezer/javascript` | 1.5.7 | 间接依赖 | MIT | [LICENSE](licenses/lezer-common-LICENSE.txt) |
| `@lezer/json` | 1.0.3 | 间接依赖 | MIT | [LICENSE](licenses/lezer-json-LICENSE.txt) |
| `@lezer/lr` | 1.4.13 | 间接依赖 | MIT | [LICENSE](licenses/lezer-common-LICENSE.txt) |
| `@lezer/markdown` | 1.8.3 | 间接依赖 | MIT | [LICENSE](licenses/lezer-markdown-LICENSE.txt) |
| `@lezer/python` | 1.1.21 | 间接依赖 | MIT | [LICENSE](licenses/lezer-markdown-LICENSE.txt) |
| `@lezer/xml` | 1.0.6 | 间接依赖 | MIT | [LICENSE](licenses/lezer-common-LICENSE.txt) |
| `@lezer/yaml` | 1.0.4 | 间接依赖 | MIT | [LICENSE](licenses/lezer-yaml-LICENSE.txt) |
| `@marijn/find-cluster-break` | 1.0.4 | 间接依赖 | MIT | [LICENSE](licenses/marijn-find-cluster-break-LICENSE.txt) |
| `codemirror` | 6.0.2 | 直接依赖 | MIT | [LICENSE](licenses/codemirror-autocomplete-LICENSE.txt) |
| `crelt` | 1.0.7 | 间接依赖 | MIT | [LICENSE](licenses/crelt-LICENSE.txt) |
| `dompurify` | 3.5.1 | 直接依赖 | (MPL-2.0 OR Apache-2.0) | [LICENSE](licenses/dompurify-LICENSE.txt) · [LICENSE-MPL](licenses/dompurify-LICENSE-MPL.txt) · [regenerator-runtime (MIT)](licenses/babel-helpers-LICENSE.txt) |
| `marked` | 15.0.12 | 直接依赖 | MIT | [LICENSE.md](licenses/marked-LICENSE.txt) |
| `prettier` | 3.6.2 | 直接依赖 | MIT | [LICENSE](licenses/prettier-LICENSE.txt) · [THIRD-PARTY-NOTICES.md](licenses/prettier-THIRD-PARTY-NOTICES.txt) |
| `style-mod` | 4.1.5 | 间接依赖 | MIT | [LICENSE](licenses/style-mod-LICENSE.txt) |
| `vite` | 7.3.8 | 构建与加载辅助脚本 | MIT | [LICENSE.md](licenses/vite-LICENSE.txt) |
| `w3c-keyname` | 2.2.8 | 间接依赖 | MIT | [LICENSE](licenses/w3c-keyname-LICENSE.txt) |
| `yaml` | 2.9.1 | 直接依赖 | ISC | [LICENSE](licenses/yaml-LICENSE.txt) |
