const express = require("express");
const fs = require("fs");
const path = require("path");

const { parseContent } = require("./src/contentParser");
const { exportDocxBuffer } = require("./src/docxExporter");
const { getMathEngineStatus } = require("./src/mathToOmml");
const { renderPreviewHtml } = require("./src/previewRenderer");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const MAX_INPUT_SIZE = 100000;

const resolveAppRoot = () => {
  const candidates = [
    __dirname,
    path.resolve(__dirname, ".."),
    process.cwd(),
  ];

  return (
    candidates.find((candidate) => fs.existsSync(path.join(candidate, "public"))) || __dirname
  );
};

const APP_ROOT = resolveAppRoot();

const getSafeContent = (value) =>
  typeof value === "string" ? value.slice(0, MAX_INPUT_SIZE) : "";

app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(APP_ROOT, "public")));

app.get("/api/status", (_req, res) => {
  res.json(getMathEngineStatus());
});

app.post("/api/preview", (req, res, next) => {
  try {
    const content = getSafeContent(req.body?.content);

    if (!content.trim()) {
      res.json({ html: "", blockCount: 0 });
      return;
    }

    const blocks = parseContent(content);
    res.json({
      html: renderPreviewHtml(blocks),
      blockCount: blocks.length,
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/export", async (req, res, next) => {
  try {
    const content = getSafeContent(req.body?.content);

    if (!content.trim()) {
      res.status(400).json({ message: "请输入要转换的内容。" });
      return;
    }

    const buffer = await exportDocxBuffer(content);
    const timeStamp = new Date()
      .toISOString()
      .replace(/[:T]/g, "-")
      .replace(/\..+$/, "");
    const fileName = `latex-to-word-${timeStamp}.docx`;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    );
    res.send(buffer);
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({
    message: error.message || "转换失败，请检查输入内容后重试。",
  });
});

app.listen(PORT, () => {
  const status = getMathEngineStatus();
  console.log(`LaTeXChange is running at http://localhost:${PORT}`);
  if (status.officeMathAvailable) {
    console.log(`Office formula engine ready: ${status.transformerPath}`);
  } else {
    console.log("Office formula engine not found. Preview will still work.");
  }
});
