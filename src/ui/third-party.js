const groups = [
  ["CodeMirror", "componentEditor", name => name === "codemirror" || name.startsWith("@codemirror/")],
  ["Lezer", "componentParser", name => name.startsWith("@lezer/")],
  ["Marked", "componentMarkdown", name => name === "marked"],
  ["DOMPurify", "componentSanitize", name => name === "dompurify"],
  ["Prettier", "componentFormat", name => name === "prettier"],
  ["YAML", "componentConfig", name => name === "yaml"],
  ["Vite", "componentBuild", name => name === "vite"]
];

function element(tag, text) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
}

function componentRow(title, purpose, packages, texts, t) {
  const row = element("details");
  row.name = "about-component";
  const summary = element("summary");
  const licenses = [...new Set(packages.map(pkg => pkg.license))].join(" · ");
  summary.append(element("strong", title), element("span", t(purpose)), element("small", licenses));
  row.append(summary);
  const viewer = element("div");
  const select = element("select");
  select.setAttribute("aria-label", title + " · " + t("componentLicense"));
  for (const pkg of packages) {
    for (const ref of pkg.refs) {
      select.add(new Option(pkg.name + " " + pkg.version + " · " + ref.label, ref.path));
    }
  }
  const original = element("pre");
  original.tabIndex = 0;
  original.lang = "en";
  select.onchange = () => {
    original.textContent = texts[select.value];
    original.scrollTop = 0;
  };
  // Only insert the selected original into the DOM while its row is open.
  row.ontoggle = () => {
    if (row.open) select.onchange();
    else original.replaceChildren();
  };
  viewer.append(select, original);
  row.append(viewer);
  return row;
}

export async function renderThirdParty(panel, t) {
  if (panel.querySelector(".component-list")) return;
  const list = element("div", t("componentLoading"));
  list.className = "component-list";
  list.setAttribute("aria-busy", "true");
  panel.append(list);
  try {
    // Generated locally by the same plugin in dev and in the offline build.
    const url = "/assets/ui/third-party-data.js";
    const { default: { entries, texts } } = await import(/* @vite-ignore */ url);
    const remaining = new Set(entries);
    const rows = [];
    for (const [title, purpose, matches] of groups) {
      const packages = entries.filter(pkg => matches(pkg.name));
      if (!packages.length) continue;
      for (const pkg of packages) remaining.delete(pkg);
      rows.push(componentRow(title, purpose, packages, texts, t));
    }
    for (const pkg of remaining) {
      rows.push(componentRow(pkg.name, "componentUtilities", [pkg], texts, t));
    }
    list.replaceChildren(...rows);
  } catch {
    list.textContent = t("componentFailed");
    list.setAttribute("role", "alert");
  } finally {
    list.removeAttribute("aria-busy");
  }
}
