const sampleContent = `# 一元二次方程与勾股定理

设一元二次方程为 $ax^2+bx+c=0$，其中 $a \\neq 0$。

它的判别式为：

$$
\\Delta = b^2 - 4ac
$$

- 当 $\\Delta > 0$ 时，方程有两个不同实根
- 当 $\\Delta = 0$ 时，方程有一个二重根
- 当 $\\Delta < 0$ 时，方程没有实根

求根公式如下：

$$
x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}
$$

再例如，直角三角形满足 $c = \\sqrt{a^2+b^2}$。`;

const sourceInput = document.querySelector("#sourceInput");
const previewSurface = document.querySelector("#previewSurface");
const convertBtn = document.querySelector("#convertBtn");
const downloadBtn = document.querySelector("#downloadBtn");
const clearBtn = document.querySelector("#clearBtn");
const sampleBtn = document.querySelector("#sampleBtn");
const sampleTopBtn = document.querySelector("#sampleTopBtn");
const helpBtn = document.querySelector("#helpBtn");
const charCount = document.querySelector("#charCount");
const messageBar = document.querySelector("#messageBar");
const downloadHint = document.querySelector("#downloadHint");
const engineState = document.querySelector("#engineState");

let officeMathAvailable = false;

const previewPlaceholder = `
  <div class="preview-placeholder">
    <div>
      <p>预览会显示在这里</p>
      <span>你可以先点“插入示例”，确认效果后再粘贴自己的内容。</span>
    </div>
  </div>
`;

const setMessage = (text, tone = "") => {
  messageBar.textContent = text;
  messageBar.classList.remove("is-error", "is-success");
  if (tone === "error") {
    messageBar.classList.add("is-error");
  }
  if (tone === "success") {
    messageBar.classList.add("is-success");
  }
};

const setDownloadHint = (text) => {
  downloadHint.innerHTML = text;
};

const updateCount = () => {
  charCount.textContent = `${sourceInput.value.length} / 100000`;
};

const updateDownloadState = () => {
  downloadBtn.disabled = !sourceInput.value.trim() || !officeMathAvailable;
};

const showPlaceholder = () => {
  previewSurface.innerHTML = previewPlaceholder;
};

const setLoadingState = (button, loadingText, isLoading) => {
  if (!button.dataset.originalText) {
    button.dataset.originalText = button.textContent;
  }

  button.disabled = isLoading;
  button.textContent = isLoading ? loadingText : button.dataset.originalText;
};

const loadSample = async () => {
  sourceInput.value = sampleContent;
  updateCount();
  await convertContent();
};

const convertContent = async () => {
  const content = sourceInput.value.trim();

  if (!content) {
    showPlaceholder();
    setMessage("请输入或粘贴内容后再转换。", "error");
    updateDownloadState();
    return;
  }

  try {
    setLoadingState(convertBtn, "转换中…", true);
    setMessage("正在生成预览，请稍等…");

    const response = await fetch("/api/preview", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ content }),
    });

    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.message || "预览生成失败。");
    }

    previewSurface.innerHTML = payload.html || previewPlaceholder;
    setMessage(`已生成预览，共识别 ${payload.blockCount} 个内容区块。`, "success");
    updateDownloadState();
  } catch (error) {
    showPlaceholder();
    setMessage(error.message || "预览生成失败。", "error");
  } finally {
    setLoadingState(convertBtn, "转换中…", false);
  }
};

const downloadDocx = async () => {
  const content = sourceInput.value.trim();

  if (!content) {
    setMessage("没有可下载的内容，请先输入并转换。", "error");
    return;
  }

  if (!officeMathAvailable) {
    setMessage("当前机器没有检测到 Word 公式转换组件，暂时无法导出。", "error");
    return;
  }

  try {
    setLoadingState(downloadBtn, "导出中…", true);
    setDownloadHint("正在生成 <code>.docx</code> 文件，请稍等。");

    const response = await fetch("/api/export", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ content }),
    });

    if (!response.ok) {
      const payload = await response.json();
      throw new Error(payload.message || "Word 导出失败。");
    }

    const blob = await response.blob();
    const fileName = decodeURIComponent(
      response.headers
        .get("Content-Disposition")
        ?.match(/filename\*=UTF-8''(.+)$/)?.[1] || "latex-to-word.docx",
    );
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    setMessage("Word 文件已生成并开始下载。", "success");
    setDownloadHint("导出的文件为 <code>.docx</code>，公式会尽量写成 Word 可编辑公式。");
  } catch (error) {
    setMessage(error.message || "Word 导出失败。", "error");
    setDownloadHint("如果导出失败，请先检查输入里的 LaTeX 语法是否完整。");
  } finally {
    setLoadingState(downloadBtn, "导出中…", false);
    updateDownloadState();
  }
};

const loadStatus = async () => {
  try {
    const response = await fetch("/api/status");
    const payload = await response.json();

    officeMathAvailable = Boolean(payload.officeMathAvailable);
    engineState.classList.remove("is-ready", "is-error");

    if (officeMathAvailable) {
      engineState.textContent = "Word 公式引擎已就绪";
      engineState.classList.add("is-ready");
      setDownloadHint("导出的文件为 <code>.docx</code>，公式会尽量写成 Word 可编辑公式。");
    } else {
      engineState.textContent = "未发现 Office 公式引擎，仅可预览";
      engineState.classList.add("is-error");
      setDownloadHint("当前机器未检测到 Office 公式组件，预览可用，但导出会受限。");
    }
  } catch (_error) {
    officeMathAvailable = false;
    engineState.textContent = "状态检查失败，请刷新页面";
    engineState.classList.add("is-error");
  } finally {
    updateDownloadState();
  }
};

sourceInput.addEventListener("input", () => {
  updateCount();
  updateDownloadState();
  if (!sourceInput.value.trim()) {
    showPlaceholder();
    setMessage("粘贴内容后点击“一键转换”，右侧会显示预览。");
  }
});

sourceInput.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    convertContent();
  }
});

clearBtn.addEventListener("click", () => {
  sourceInput.value = "";
  updateCount();
  updateDownloadState();
  showPlaceholder();
  setMessage("内容已清空。你可以重新粘贴新的 AI 解答。");
});

sampleBtn.addEventListener("click", loadSample);
sampleTopBtn.addEventListener("click", loadSample);
convertBtn.addEventListener("click", convertContent);
downloadBtn.addEventListener("click", downloadDocx);

helpBtn.addEventListener("click", () => {
  setMessage(
    "使用方式：1. 粘贴 AI 生成内容；2. 点击“一键转换”；3. 右侧确认效果；4. 点击“下载 Word”。支持 Ctrl/Cmd + Enter 快速转换。",
  );
});

showPlaceholder();
updateCount();
loadStatus();
