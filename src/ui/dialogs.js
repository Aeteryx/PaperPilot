import { fileEncodings } from "../filesystem/encoding.js";
import { encodingOptions } from "./menus.js";
import { button } from "../utils/dom.js";

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}

export function createDialogs(t) {
  let queue = Promise.resolve();
  function show(options) {
    const next = queue.then(async () => {
      let other;
      while ((other = document.querySelector("dialog[open]"))) {
        await new Promise(resolve => other.addEventListener("close", resolve, { once: true }));
      }
      if (options.valid && !options.valid()) return "stale";
      return present(options);
    });
    queue = next.catch(() => {});
    return next;
  }

  function present({ title, message, path, status, files, detail, encodingField, tone = "error", choices = ["close"],
    primary = choices.at(-1), safe = primary, danger }) {
    const dialog = node("dialog", "", "pp-dialog");
    dialog.dataset.tone = tone;
    dialog.setAttribute("role", "alertdialog");
    dialog.setAttribute("aria-labelledby", "pp-title");
    dialog.setAttribute("aria-describedby", "pp-message");
    const heading = node("h2", title);
    heading.id = "pp-title";
    const icon = node("span", tone === "info" ? "ⓘ" : tone === "warning" ? "↻" : "!", "pp-symbol");
    icon.setAttribute("aria-hidden", "true");
    heading.prepend(icon);
    const description = node("p", message);
    description.id = "pp-message";
    dialog.append(heading, description);
    if (path || status) {
      const meta = node("div", "", "pp-meta");
      meta.append(node("b", path), node("span", status));
      dialog.append(meta);
    }
    if (files) {
      const list = node("ul", "", "pp-pending");
      for (const file of files) list.append(node("li", file));
      dialog.append(list);
    }
    if (detail) {
      const details = node("details");
      details.append(node("summary", t("technical")), node("pre", detail));
      dialog.append(details);
    }
    const actions = node("div", "", "pp-actions");
    for (const key of choices) {
      const control = button(t(key), () => dialog.close(key));
      control.dataset.choice = key;
      control.className = key === danger ? "danger" : key === primary ? "primary" : "";
      control.autofocus = key === safe;
      actions.append(control);
    }
    if (encodingField) dialog.append(encodingField(actions.lastElementChild));
    dialog.append(actions);
    document.body.append(dialog);
    return new Promise(resolve => {
      dialog.onclose = () => {
        dialog.remove();
        resolve(dialog.returnValue || undefined);
      };
      dialog.showModal();
    });
  }

  async function chooseEncoding(path, suggested, failed, preview) {
    const select = encodingOptions(t, true);
    select.value = fileEncodings.findIndex(entry => entry.encoding === suggested && !entry.bom.length);
    const selected = () => fileEncodings[select.value].encoding;
    const result = await show({
      title: t("chooseEncoding"), message: t(failed ? "decodeFailed" : "confirmEncoding"),
      path, tone: "warning", choices: ["cancel", "open"], safe: "cancel",
      encodingField(open) {
        const field = node("div", "", "pp-encoding");
        const label = node("label", t("encoding"));
        label.append(select);
        const sample = node("pre");
        sample.setAttribute("aria-label", t("preview"));
        sample.setAttribute("aria-live", "polite");
        field.append(label, sample);
        const update = () => {
          const text = preview(selected());
          open.disabled = text === undefined;
          sample.textContent = text ?? t("invalidEncoding");
        };
        select.onchange = update;
        update();
        return field;
      }
    });
    if (result === "open") return selected();
  }

  async function confirm(key, path, status) {
    const [title, accept, tone] = {
      dirty: ["unsaved", "discard", "warning"],
      reopenDirty: ["unsaved", "discardReload", "warning"],
      conflict: ["externalChange", "overwrite", "warning"],
      large: ["largeTitle", "open", "info"],
      removeConfirm: ["remove", "remove", "error"],
      missing: ["externalMissing", "saveAs", "warning"],
      authorize: ["restore", "restore", "info"]
    }[key];
    const destructive = ["dirty", "reopenDirty", "conflict", "removeConfirm"].includes(key);
    return await show({ title: t(title), message: t(key), path, status, tone,
      choices: ["cancel", accept], primary: destructive ? "cancel" : accept,
      danger: destructive ? accept : undefined }) === accept;
  }

  function failure(error, { path, operation, language, status, choices, valid } = {}) {
    const raw = error.message || String(error);
    const localized = t(raw);
    const syntax = ["validate", "format", "compact", "preview"].includes(operation);
    const character = error.character;
    const line = raw.match(/line (\d+)(?: at|,)? column (\d+)/i) || raw.match(/(?:^|\()(\d+):(\d+)/);
    const position = error.linePos?.[0] || error.loc?.start;
    const denied = ["NotAllowedError", "SecurityError", "NoModificationAllowedError"].includes(error.name);
    let title = t(operation || "error");
    let message = localized !== raw ? localized : denied ? t(operation === "saveFailed" ? "savePermission" : "permissionError") :
      error.name === "NotFoundError" ? t("externalMissing") : t("genericError");
    if (character) {
      const { char, code, encoding, line, col } = character;
      title = t("saveFailed");
      message = t("charError").replace("{encoding}", encoding).replace("{char}", () => char);
      status = code + " · " + t("coordinates").replace("{line}", line).replace("{col}", col);
    } else if (syntax) {
      title = [language, t(operation === "preview" ? "previewFailed" :
        operation === "format" ? "formatFailed" : "invalidCode")].filter(Boolean).join(" ");
      if (raw === localized) message = t("syntaxMessage");
      if (line || position) status = t("coordinates").replace("{line}", position?.line ?? line?.[1])
        .replace("{col}", position?.col ?? position?.column ?? line?.[2]);
      choices ??= ["backEdit"];
    } else if (raw === "tooLarge" || raw === "saveTooLarge") title = t("tooLargeTitle");
    else if (raw === "exists" || raw === "invalidName") status = t(raw === "exists" ? "duplicate" : "invalidName");
    else if (denied) status = t("permission");
    return show({ title, message, path, status, choices, valid,
      detail: raw === localized ? raw : error.cause?.message });
  }
  return { show, confirm, failure, chooseEncoding };
}
