const fs = require("fs");
const path = require("path");

const distFile = path.join(__dirname, "..", "dist", "index.js");

if (!fs.existsSync(distFile)) {
  console.error("dist/index.js not found");
  process.exit(1);
}

const source = fs.readFileSync(distFile, "utf8");
const targetSnippet = `exports.VERSION = (typeof PACKAGE_VERSION === 'undefined' ?
    (function () {
        var load = eval('require');
        var dirname = eval('__dirname');
        var path = load('path');
        return load(path.resolve(dirname, '..', '..', 'package.json')).version;
    })() :
    PACKAGE_VERSION);`;

const replacementSnippet = `exports.VERSION = "3.2.1";`;

if (!source.includes(targetSnippet)) {
  console.log("No MathJax version patch needed");
  process.exit(0);
}

fs.writeFileSync(
  distFile,
  source.replace(targetSnippet, replacementSnippet),
  "utf8",
);

console.log("Patched dist/index.js for standalone MathJax runtime");
