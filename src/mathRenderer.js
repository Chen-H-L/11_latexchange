const { mathjax } = require("mathjax-full/js/mathjax.js");
const { TeX } = require("mathjax-full/js/input/tex.js");
const { SVG } = require("mathjax-full/js/output/svg.js");
const { liteAdaptor } = require("mathjax-full/js/adaptors/liteAdaptor.js");
const { RegisterHTMLHandler } = require("mathjax-full/js/handlers/html.js");
const { AllPackages } = require("mathjax-full/js/input/tex/AllPackages.js");
const { SerializedMmlVisitor } = require("mathjax-full/js/core/MmlTree/SerializedMmlVisitor.js");
const { STATE } = require("mathjax-full/js/core/MathItem.js");

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);

const tex = new TeX({
  packages: AllPackages,
});

const svg = new SVG({
  fontCache: "none",
});

const html = mathjax.document("", {
  InputJax: tex,
  OutputJax: svg,
});

const serializedMmlVisitor = new SerializedMmlVisitor(tex.mmlFactory);
const svgCache = new Map();
const mathMlCache = new Map();

const normalizeKey = (latex, displayMode) => `${displayMode ? "display" : "inline"}::${latex}`;

const convertLatexToSvg = (latex, options = {}) => {
  const displayMode = Boolean(options.displayMode);
  const formula = (latex || "").trim();
  const cacheKey = normalizeKey(formula, displayMode);

  if (svgCache.has(cacheKey)) {
    return svgCache.get(cacheKey);
  }

  const node = html.convert(formula, { display: displayMode });
  const svgMarkup = adaptor.outerHTML(node);
  svgCache.set(cacheKey, svgMarkup);
  return svgMarkup;
};

const convertLatexToMathMl = (latex, options = {}) => {
  const displayMode = Boolean(options.displayMode);
  const formula = (latex || "").trim();
  const cacheKey = normalizeKey(formula, displayMode);

  if (mathMlCache.has(cacheKey)) {
    return mathMlCache.get(cacheKey);
  }

  const node = html.convert(formula, {
    display: displayMode,
    end: STATE.CONVERT,
  });
  const mathMl = serializedMmlVisitor.visitTree(node);
  mathMlCache.set(cacheKey, mathMl);
  return mathMl;
};

module.exports = {
  convertLatexToMathMl,
  convertLatexToSvg,
};
