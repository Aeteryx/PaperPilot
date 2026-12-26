import DOMPurify from "dompurify";
import { createMarkdownPreview } from "./markdown.js";
import { restoreTree, parseXmlPreview, renderJsonPreview, renderXmlPreview, renderYamlPreview } from "./structure.js";

export function createPreview(element, t, onMissingHeading, onError, options) {
  const renderMarkdown = createMarkdownPreview(element, onMissingHeading, { ...options, t });
  let warningTimer, timer, previousDocument, previousType, imageUrl;

  function clearImage() {
    if (imageUrl) {
      URL.revokeObjectURL(imageUrl);
      imageUrl = undefined;
    }
  }

  function warn(doc, type, error) {
    const content = doc.state.doc;
    if (!content.length || doc.previewWarned) return;
    const valid = () => previousDocument === doc && !element.hidden && doc.state.doc === content &&
      element.dataset.invalid === "true";
    warningTimer = setTimeout(() => {
      if (!valid() || doc.previewWarned) return;
      doc.previewWarned = true;
      onError(doc, type, error, valid);
    }, 1300);
  }

  function renderSvg(source, doc) {
    const root = parseXmlPreview(source).documentElement;
    if (root.localName !== "svg" || root.namespaceURI !== "http://www.w3.org/2000/svg") throw new Error("previewInvalid");
    const safe = DOMPurify.sanitize(new XMLSerializer().serializeToString(root), {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ["script", "foreignObject", "style"]
    });
    // An SVG loaded as an image cannot execute scripts or fetch external resources.
    imageUrl = URL.createObjectURL(new Blob([safe], { type: "image/svg+xml" }));
    const image = document.createElement("img");
    image.className = "svg-image";
    image.alt = t("svgPreview");
    image.onload = () => { if (element.contains(image)) options.restorePreview(doc); };
    image.src = imageUrl;
    image.onerror = () => {
      if (!element.contains(image)) return;
      element.textContent = t("previewInvalid");
      element.dataset.invalid = "true";
      options.rendered(false);
      warn(doc, "svg", new Error("previewInvalid"));
      clearImage();
    };
    return image;
  }

  return (doc, type) => {
    clearTimeout(timer);
    if (type !== "md" || element.hidden || previousDocument !== doc) renderMarkdown.release();
    clearTimeout(warningTimer);
    if (!type || element.hidden) {
      clearImage();
      element.replaceChildren();
      previousDocument = undefined;
      return;
    }
    if (type !== previousType || doc !== previousDocument) {
      previousDocument = undefined;
      element.replaceChildren();
    }
    timer = setTimeout(() => {
      let jump;
      const same = doc === previousDocument && type === previousType;
      if (same) options.capturePreview(doc);
      previousDocument = doc;
      previousType = type;
      element.dataset.preview = type;
      clearImage();
      const source = doc.state.doc.toString();
      try {
        switch (type) {
          case "md": jump = renderMarkdown.render(source, doc); break;
          case "json": element.replaceChildren(renderJsonPreview(source, t)); break;
          case "yaml": element.replaceChildren(renderYamlPreview(source, t)); break;
          case "xml": element.replaceChildren(renderXmlPreview(source, t)); break;
          case "svg": element.replaceChildren(renderSvg(source, doc)); break;
        }
        delete element.dataset.invalid;
        doc.previewWarned = false;
      } catch (error) {
        element.dataset.invalid = "true";
        warn(doc, type, error);
        element.textContent = t(error.message === "previewDoctype" ? "previewDoctype" : "previewInvalid");
      }
      if (!element.dataset.invalid) restoreTree(element, doc.reading?.tree);
      options.restorePreview(doc);
      options.rendered(!element.dataset.invalid);
      jump?.();
    }, 120);
  };
}

