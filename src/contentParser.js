const MATH_ENVIRONMENTS = new Set([
  "aligned",
  "align",
  "align*",
  "array",
  "bmatrix",
  "cases",
  "equation",
  "equation*",
  "gather",
  "gather*",
  "matrix",
  "multline",
  "multline*",
  "pmatrix",
  "split",
  "vmatrix",
  "Vmatrix",
]);

const isEscaped = (value, index) => {
  let slashCount = 0;
  let pointer = index - 1;

  while (pointer >= 0 && value[pointer] === "\\") {
    slashCount += 1;
    pointer -= 1;
  }

  return slashCount % 2 === 1;
};

const shouldInsertSpace = (leftChar, rightChar) => {
  if (!leftChar || !rightChar) {
    return false;
  }

  return /[A-Za-z0-9,.;:!?%)]/.test(leftChar) && /[A-Za-z0-9(\\$]/.test(rightChar);
};

const joinParagraphLines = (lines) =>
  lines.reduce((result, currentLine) => {
    const line = currentLine.trim();

    if (!line) {
      return result;
    }

    if (!result) {
      return line;
    }

    const joiner = shouldInsertSpace(result.at(-1), line[0]) ? " " : "";
    return `${result}${joiner}${line}`;
  }, "");

const findClosingDollar = (value, startIndex) => {
  for (let index = startIndex; index < value.length; index += 1) {
    if (value[index] === "$" && value[index + 1] !== "$" && !isEscaped(value, index)) {
      return index;
    }
  }

  return -1;
};

const findClosingInlineBracket = (value, startIndex) => {
  for (let index = startIndex; index < value.length - 1; index += 1) {
    if (value.startsWith("\\)", index) && !isEscaped(value, index)) {
      return index;
    }
  }

  return -1;
};

const findClosingStyleDelimiter = (value, startIndex, delimiter) => {
  for (let index = startIndex; index < value.length - 1; index += 1) {
    if (value.startsWith(delimiter, index) && !isEscaped(value, index)) {
      return index;
    }
  }

  return -1;
};

const mergeTextSegments = (segments) => {
  const merged = [];

  for (const segment of segments) {
    if (!segment.text && segment.type === "text") {
      continue;
    }

    const previous = merged.at(-1);
    if (
      segment.type === "text" &&
      previous?.type === "text" &&
      Boolean(previous.bold) === Boolean(segment.bold)
    ) {
      previous.text += segment.text;
      continue;
    }

    merged.push(segment);
  }

  return merged;
};

const segmentInlineMath = (value) => {
  const source = value || "";
  const segments = [];
  let textBuffer = "";
  let isBold = false;

  const flushText = () => {
    if (!textBuffer) {
      return;
    }

    segments.push({
      type: "text",
      text: textBuffer,
      bold: isBold,
    });
    textBuffer = "";
  };

  for (let index = 0; index < source.length; index += 1) {
    if (source.startsWith("**", index) && !isEscaped(source, index)) {
      if (isBold) {
        flushText();
        isBold = false;
        index += 1;
        continue;
      }

      const closingIndex = findClosingStyleDelimiter(source, index + 2, "**");
      if (closingIndex !== -1) {
        flushText();
        isBold = true;
        index += 1;
        continue;
      }
    }

    if (source.startsWith("__", index) && !isEscaped(source, index)) {
      if (isBold) {
        flushText();
        isBold = false;
        index += 1;
        continue;
      }

      const closingIndex = findClosingStyleDelimiter(source, index + 2, "__");
      if (closingIndex !== -1) {
        flushText();
        isBold = true;
        index += 1;
        continue;
      }
    }

    if (source.startsWith("\\(", index) && !isEscaped(source, index)) {
      const closingIndex = findClosingInlineBracket(source, index + 2);

      if (closingIndex !== -1) {
        flushText();
        const latex = source.slice(index + 2, closingIndex).trim();
        if (latex) {
          segments.push({ type: "math", latex });
        }
        index = closingIndex + 1;
        continue;
      }
    }

    if (source[index] === "$" && source[index + 1] !== "$" && !isEscaped(source, index)) {
      const closingIndex = findClosingDollar(source, index + 1);

      if (closingIndex !== -1) {
        flushText();
        const latex = source.slice(index + 1, closingIndex).trim();
        if (latex) {
          segments.push({ type: "math", latex });
        }
        index = closingIndex;
        continue;
      }
    }

    textBuffer += source[index];
  }

  flushText();

  return mergeTextSegments(segments);
};

const collectDelimitedMath = (lines, startIndex, openToken, closeToken) => {
  const firstLine = lines[startIndex].trim();
  const openingIndex = firstLine.indexOf(openToken);
  const afterOpen = firstLine.slice(openingIndex + openToken.length);
  const closeInSameLine = afterOpen.indexOf(closeToken);

  if (closeInSameLine !== -1) {
    return {
      latex: afterOpen.slice(0, closeInSameLine).trim(),
      endIndex: startIndex,
    };
  }

  const chunks = [afterOpen];

  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const currentLine = lines[index];
    const closingIndex = currentLine.indexOf(closeToken);

    if (closingIndex !== -1) {
      chunks.push(currentLine.slice(0, closingIndex));
      return {
        latex: chunks.join("\n").trim(),
        endIndex: index,
      };
    }

    chunks.push(currentLine);
  }

  return null;
};

const collectMathEnvironment = (lines, startIndex) => {
  const firstLine = lines[startIndex].trim();
  const match = firstLine.match(/^\\begin\{([A-Za-z*]+)\}/);

  if (!match || !MATH_ENVIRONMENTS.has(match[1])) {
    return null;
  }

  const environment = match[1];
  const closingToken = `\\end{${environment}}`;
  const chunks = [lines[startIndex]];

  if (lines[startIndex].includes(closingToken)) {
    return {
      latex: lines[startIndex].trim(),
      endIndex: startIndex,
    };
  }

  for (let index = startIndex + 1; index < lines.length; index += 1) {
    chunks.push(lines[index]);
    if (lines[index].includes(closingToken)) {
      return {
        latex: chunks.join("\n").trim(),
        endIndex: index,
      };
    }
  }

  return null;
};

const consumeDisplayMath = (lines, startIndex) => {
  const trimmed = lines[startIndex].trim();

  if (trimmed.startsWith("$$")) {
    return collectDelimitedMath(lines, startIndex, "$$", "$$");
  }

  if (trimmed.startsWith("\\[")) {
    return collectDelimitedMath(lines, startIndex, "\\[", "\\]");
  }

  return collectMathEnvironment(lines, startIndex);
};

const createListBlock = (ordered) => ({
  type: "list",
  ordered,
  items: [],
});

const parseContent = (rawContent) => {
  const normalized = (rawContent || "").replace(/\r\n?/g, "\n").trimEnd();
  const lines = normalized ? normalized.split("\n") : [];
  const blocks = [];
  let paragraphLines = [];
  let activeList = null;

  const flushParagraph = () => {
    if (!paragraphLines.length) {
      return;
    }

    const content = joinParagraphLines(paragraphLines);
    if (content) {
      blocks.push({
        type: "paragraph",
        segments: segmentInlineMath(content),
      });
    }
    paragraphLines = [];
  };

  const flushList = () => {
    if (!activeList || !activeList.items.length) {
      activeList = null;
      return;
    }

    blocks.push(activeList);
    activeList = null;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    const displayMath = consumeDisplayMath(lines, index);
    if (displayMath?.latex) {
      flushParagraph();
      flushList();
      blocks.push({
        type: "displayMath",
        latex: displayMath.latex,
      });
      index = displayMath.endIndex;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushParagraph();
      flushList();
      blocks.push({
        type: "divider",
      });
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      flushList();
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        segments: segmentInlineMath(headingMatch[2].trim()),
      });
      continue;
    }

    const orderedMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (orderedMatch) {
      flushParagraph();
      if (!activeList || !activeList.ordered) {
        flushList();
        activeList = createListBlock(true);
      }
      activeList.items.push({
        segments: segmentInlineMath(orderedMatch[2].trim()),
      });
      continue;
    }

    const unorderedMatch = trimmed.match(/^[-*+]\s+(.+)$/);
    if (unorderedMatch) {
      flushParagraph();
      if (!activeList || activeList.ordered) {
        flushList();
        activeList = createListBlock(false);
      }
      activeList.items.push({
        segments: segmentInlineMath(unorderedMatch[1].trim()),
      });
      continue;
    }

    flushList();
    paragraphLines.push(line);
  }

  flushParagraph();
  flushList();

  return blocks;
};

module.exports = {
  parseContent,
  segmentInlineMath,
};
