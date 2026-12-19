export const fileEncodings = [
  { label: "UTF-8 No BOM", encoding: "utf-8", bom: [] },
  { label: "UTF-8 BOM", encoding: "utf-8", bom: [0xef, 0xbb, 0xbf] },
  { label: "Shift_JIS", encoding: "shift_jis", bom: [] }
];
export const lineEndings = [
  { label: "LF", value: "\n" },
  { label: "CRLF", value: "\r\n" },
  { label: "CR", value: "\r" }
];

export async function requestNewFile(t, previous) {
  const dialog = document.createElement("dialog");
  dialog.className = "new-file";
  const form = document.createElement("form");
  form.method = "dialog";
  const heading = document.createElement("h2");
  heading.textContent = t("newFile");
  dialog.setAttribute("aria-labelledby", "new-file-title");
  heading.id = "new-file-title";
  const name = document.createElement("input");
  name.required = true;
  name.value = previous?.name ?? "Untitled.md";
  const select = options => {
    const control = document.createElement("select");
    for (const option of options) control.add(new Option(option.label));
    return control;
  };
  const encoding = select(fileEncodings);
  const ending = select(lineEndings);
  if (previous) {
    const { format } = previous;
    encoding.selectedIndex = fileEncodings.findIndex(item => item.encoding === format.encoding && item.bom.length === format.bom.length);
    ending.selectedIndex = lineEndings.findIndex(item => item.value === format.eol);
  }
  const field = (key, control) => {
    const label = document.createElement("label");
    label.append(t(key), control);
    return label;
  };
  const actions = document.createElement("div");
  actions.className = "dialog-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = t("cancel");
  cancel.onclick = () => dialog.close("cancel");
  const submit = document.createElement("button");
  submit.value = "create";
  submit.textContent = t("create");
  actions.append(cancel, submit);
  form.append(heading, field("fileName", name), field("encoding", encoding), field("lineEnding", ending), actions);
  dialog.append(form);
  document.body.append(dialog);
  try {
    const choice = new Promise(resolve => dialog.addEventListener("close", resolve, { once: true }));
    dialog.showModal();
    name.focus();
    name.setSelectionRange(0, name.value.lastIndexOf("."));
    await choice;
    if (dialog.returnValue !== "create") return;
    const { encoding: codec, bom } = fileEncodings[encoding.selectedIndex];
    return { name: name.value, format: { encoding: codec, bom, eol: lineEndings[ending.selectedIndex].value, endings: [], text: "" } };
  } finally {
    dialog.remove();
  }
}
