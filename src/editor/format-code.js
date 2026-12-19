import { format } from "prettier/standalone";
import { parseYaml } from "./yaml.js";

export async function formatCode(source, language) {
  if (language === "yaml") {
    parseYaml(source);
    const { default: yaml } = await import("prettier/plugins/yaml");
    const formatted = await format(source, { parser: "yaml", plugins: [yaml], tabWidth: 2 });
    parseYaml(formatted);
    return formatted;
  }
  if (language === "css") {
    const { default: postcss } = await import("prettier/plugins/postcss");
    return format(source, { parser: "css", plugins: [postcss] });
  }
  const [{ default: babel }, { default: estree }] = await Promise.all([
    import("prettier/plugins/babel"),
    import("prettier/plugins/estree")
  ]);
  return format(source, { parser: "babel", plugins: [babel, estree] });
}
