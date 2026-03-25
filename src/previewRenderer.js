const { convertLatexToSvg } = require("./mathRenderer");

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const renderMathHtml = (latex, displayMode) => {
  try {
    return convertLatexToSvg(latex, { displayMode });
  } catch (_error) {
    return `<span class="formula-error">${escapeHtml(latex)}</span>`;
  }
};

const renderTextHtml = (segment) => {
  const text = escapeHtml(segment.text);

  if (segment.bold) {
    return `<strong>${text}</strong>`;
  }

  return text;
};

const renderSegmentsHtml = (segments) =>
  segments
    .map((segment) => {
      if (segment.type === "math") {
        return `<span class="inline-formula">${renderMathHtml(segment.latex, false)}</span>`;
      }

      return renderTextHtml(segment);
    })
    .join("");

const renderBlock = (block) => {
  if (block.type === "heading") {
    const level = Math.min(Math.max(block.level + 1, 2), 6);
    return `<h${level} class="preview-heading">${renderSegmentsHtml(block.segments)}</h${level}>`;
  }

  if (block.type === "list") {
    const tagName = block.ordered ? "ol" : "ul";
    const items = block.items
      .map((item) => `<li>${renderSegmentsHtml(item.segments)}</li>`)
      .join("");
    return `<${tagName} class="preview-list">${items}</${tagName}>`;
  }

  if (block.type === "displayMath") {
    return `<div class="display-formula">${renderMathHtml(block.latex, true)}</div>`;
  }

  if (block.type === "divider") {
    return '<hr class="preview-divider" />';
  }

  return `<p class="preview-paragraph">${renderSegmentsHtml(block.segments)}</p>`;
};

const renderPreviewHtml = (blocks) =>
  blocks.map((block) => renderBlock(block)).join("");

module.exports = {
  renderPreviewHtml,
};
