import { languages } from "./src/ui/menus.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { thirdParty } from "./scripts/third-party.mjs";
import { defineConfig } from "vite";

const styles = ["light", "dark", "base", "liquid-glass", "components", "editor"]
  .map(name => "styles/" + name + ".css");

function separateStyles() {
  return {
    name: "paperpilot-separate-styles",
    transformIndexHtml: {
      order: "post",
      handler: (_html, context) => styles.map(fileName => ({
        tag: "link",
        attrs: { rel: "stylesheet", href: (context.server ? "/" : "/assets/") + fileName },
        injectTo: "head"
      }))
    },
    generateBundle() {
      for (const fileName of styles) {
        const source = readFileSync(new URL(fileName, import.meta.url), "utf8");
        this.emitFile({ type: "asset", fileName: "assets/" + fileName, source });
      }
    }
  };
}

function communityLicense() {
  return {
    name: "paperpilot-community-license",
    generateBundle() {
      for (const key of Object.keys(languages)) {
        const fileName = key === "en-US" ? "LICENSE" : "LICENSE." + key + ".txt";
        const source = readFileSync(new URL(fileName, import.meta.url));
        const text = source.toString();
        if (!text.startsWith("PaperPilot Community License 1.0") ||
            text.match(/^[1-9]\. /gm)?.length !== 9) {
          throw new Error("Check community license: " + fileName);
        }
        this.emitFile({ type: "asset", fileName, source });
      }
      // Omit developer-only instructions and links that do not exist in dist.
      const readme = readFileSync(new URL("README.md", import.meta.url), "utf8");
      const source = readme.replace(/## (?:界面预览|从源码运行)[\s\S]*?(?=## 离线启动)/, "")
        .split("## 目录与验证")[0].replace(/可用\[预览样稿\].*$/m, "").trimEnd() + "\n";
      this.emitFile({ type: "asset", fileName: "README.md", source });
    }
  };
}

function modulePath({ name }) {
  if (name.startsWith("LICENSE")) return "assets/ui/" + name.split("?")[0] + ".js";
  if (name === "src/app" || name === "package.json") {
    return "assets/app/" + name.replace(/^src\//, "") + ".js";
  }
  if (name.startsWith("src/")) return "assets/" + name.slice(4) + ".js";
  if (name.startsWith("locales/")) return "assets/" + name + ".js";
  const vendorName = name.replace(/^node_modules\//, "").replaceAll("/", "--");
  return "assets/vendor/" + vendorName + ".js";
}

export default defineConfig(({ mode }) => ({
  plugins: [separateStyles(), communityLicense(), thirdParty(mode)],
  build: {
    write: !["licenses-check", "licenses-update"].includes(mode),
    minify: false,
    modulePreload: false,
    rollupOptions: {
      preserveEntrySignatures: "strict",
      output: {
        preserveModules: true,
        preserveModulesRoot: fileURLToPath(new URL("./", import.meta.url)),
        entryFileNames: modulePath
      }
    }
  }
}));
