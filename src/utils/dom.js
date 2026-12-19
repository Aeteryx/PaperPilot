export const $ = id => document.getElementById(id);

export function button(text, handler) {
  const element = document.createElement("button");
  element.textContent = text;
  element.onclick = handler;
  return element;
}
