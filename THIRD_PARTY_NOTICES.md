# PaperPilot 3.2.0 第三方声明

本清单依据当前构建的 `dist/assets/vendor/`、本地安装包和 `pnpm-lock.yaml` 整理，涵盖 36 个前端依赖包和生成加载辅助脚本的 Vite。表中的许可仅适用于对应的上游组件，不授予 PaperPilot 自有源码的使用许可。

## 使用与分发

- 下表提供上游包的许可与声明原文。字节完全相同的文件共用一份副本，链接中的文件名取首次收录的包名。原文中的作者、联系方式和版权声明均予以保留。
- 第三方模块由 Vite 构建，可能经过模块拆分、语法转换和未使用代码移除。DOMPurify 的上游声明为 © Cure53 and other contributors，采用 MPL-2.0 或 Apache-2.0 双许可，附两份许可原文。Prettier 及 Vite 随包提供的附加声明按原文保留，可能涵盖本次未使用的功能。
- 对外分发构建产物时，请一并提供本文件及其相邻的 `licenses/` 目录，并核对各组件的署名和再分发要求。当前构建脚本不会自动复制这两项。
- 单独提供 Node.js 运行环境时，请附带相应版本及架构的官方许可和声明。Node.js 可执行文件与运行环境许可由运行环境提供方另行管理。
- 本清单未列出仅用于本地开发、未进入前端构建的全部工具链间接依赖。更新依赖或构建配置后应重新核对清单。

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
| `dompurify` | 3.5.1 | 直接依赖 | (MPL-2.0 OR Apache-2.0) | [LICENSE](licenses/dompurify-LICENSE.txt) · [LICENSE-MPL](licenses/dompurify-LICENSE-MPL.txt) |
| `marked` | 15.0.12 | 直接依赖 | MIT | [LICENSE.md](licenses/marked-LICENSE.txt) |
| `prettier` | 3.6.2 | 直接依赖 | MIT | [LICENSE](licenses/prettier-LICENSE.txt) · [THIRD-PARTY-NOTICES.md](licenses/prettier-THIRD-PARTY-NOTICES.txt) |
| `style-mod` | 4.1.5 | 间接依赖 | MIT | [LICENSE](licenses/style-mod-LICENSE.txt) |
| `w3c-keyname` | 2.2.8 | 间接依赖 | MIT | [LICENSE](licenses/w3c-keyname-LICENSE.txt) |
| `yaml` | 2.9.1 | 直接依赖 | ISC | [LICENSE](licenses/yaml-LICENSE.txt) |
| `vite` | 7.3.8 | 构建与加载辅助脚本 | MIT | [LICENSE.md](licenses/vite-LICENSE.txt) |
