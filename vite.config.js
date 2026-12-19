import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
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

function modulePath({ name }) {
  if (name === "src/app" || name === "package.json") {
    return "assets/app/" + name.replace(/^src\//, "") + ".js";
  }
  if (name.startsWith("src/")) return "assets/" + name.slice(4) + ".js";
  if (name.startsWith("locales/")) return "assets/" + name + ".js";
  const vendorName = name.replace(/^node_modules\//, "").replaceAll("/", "--");
  return "assets/vendor/" + vendorName + ".js";
}

export default defineConfig({
  plugins: [separateStyles()],
  build: {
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
});

