const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { XmlParser, Xslt } = require("xslt-processor");

const CANDIDATE_XSL_PATHS = [
  process.env.MML2OMML_XSL,
  "C:\\Program Files\\Microsoft Office\\root\\Office16\\MML2OMML.XSL",
  "C:\\Program Files (x86)\\Microsoft Office\\root\\Office16\\MML2OMML.XSL",
  "C:\\Program Files\\Microsoft Office\\Office16\\MML2OMML.XSL",
  "C:\\Program Files (x86)\\Microsoft Office\\Office16\\MML2OMML.XSL",
  "C:\\Program Files\\Microsoft Office\\root\\Office15\\MML2OMML.XSL",
  "C:\\Program Files (x86)\\Microsoft Office\\root\\Office15\\MML2OMML.XSL",
].filter(Boolean);

const mathMlToOmmlCache = new Map();

const stripXmlDeclaration = (value) =>
  value.replace(/^\uFEFF/, "").replace(/<\?xml[^>]*\?>\s*/i, "").trim();

const toPowerShellLiteral = (value) => `'${String(value).replace(/'/g, "''")}'`;

const findTransformerPath = () =>
  CANDIDATE_XSL_PATHS.find((candidate) => fs.existsSync(candidate)) || null;

const transformerPath = findTransformerPath();
const stylesheetSource = transformerPath
  ? fs.readFileSync(transformerPath, "utf8")
  : null;

const getMathEngineStatus = () => ({
  officeMathAvailable: Boolean(transformerPath),
  transformerPath,
});

const nativeTransformMathMl = (source) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "latexchange-"));
  const inputPath = path.join(tempDir, "input-mathml.xml");
  const outputPath = path.join(tempDir, "output-omml.xml");

  try {
    fs.writeFileSync(inputPath, source, "utf8");

    const command = [
      "$ErrorActionPreference = 'Stop'",
      `$xslt = New-Object System.Xml.Xsl.XslCompiledTransform`,
      `$xslt.Load(${toPowerShellLiteral(transformerPath)})`,
      `$writer = [System.Xml.XmlWriter]::Create(${toPowerShellLiteral(outputPath)})`,
      `$xslt.Transform(${toPowerShellLiteral(inputPath)}, $writer)`,
      "$writer.Close()",
    ].join("; ");

    execFileSync(
      "powershell.exe",
      ["-NoLogo", "-NoProfile", "-Command", command],
      {
        stdio: "pipe",
        windowsHide: true,
      },
    );

    return stripXmlDeclaration(fs.readFileSync(outputPath, "utf8"));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
};

const fallbackTransformMathMl = async (source) => {
  const xmlParser = new XmlParser();
  const xslt = new Xslt();

  return stripXmlDeclaration(
    await xslt.xsltProcess(
      xmlParser.xmlParse(source),
      xmlParser.xmlParse(stylesheetSource),
    ),
  );
};

const convertMathMlToOmml = async (mathMl) => {
  const source = stripXmlDeclaration(mathMl || "");

  if (!transformerPath || !stylesheetSource) {
    throw new Error(
      "没有找到 Office 自带的 MML2OMML.XSL，当前机器暂时无法生成 Word 可编辑公式。",
    );
  }

  if (mathMlToOmmlCache.has(source)) {
    return mathMlToOmmlCache.get(source);
  }

  try {
    let omml;

    try {
      omml = nativeTransformMathMl(source);
    } catch (_nativeError) {
      omml = await fallbackTransformMathMl(source);
    }

    mathMlToOmmlCache.set(source, omml);
    return omml;
  } catch (error) {
    throw new Error(`Word 公式转换失败：${error.message}`);
  }
};

module.exports = {
  convertMathMlToOmml,
  getMathEngineStatus,
};
