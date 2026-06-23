(function () {

  // =========================================
  // Prevent Duplicate Injection
  // =========================================

  if (window.logicCoachInjected) {
    return;
  }

  window.logicCoachInjected = true;

  // =========================================
  // Variables
  // =========================================

  let attachedEditor = null;
  let currentModel = null;
  let oldDecorations = [];
  let debounceTimer = null;
  let contentListener = null;

  // =========================================
  // Legacy fallback analyzer
  // =========================================

  function analyze(code) {
    if (window.LogicCoachAnalyzer) {
      return window.LogicCoachAnalyzer.analyzeCode(code).issues;
    }
    return [];
  }

  function getNestedLoopSnippet(code) {
    const lines = code.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (!/\b(for|while)\s*\(/.test(lines[i])) continue;
      let braceCount = 0;
      let hasOpened = false;
      for (let j = i; j < Math.min(i + 20, lines.length); j++) {
        const line = lines[j];
        for (let char of line) {
          if (char === '{') { braceCount++; hasOpened = true; }
          else if (char === '}') { braceCount--; }
        }
        if (j > i && /\b(for|while)\s*\(/.test(line)) {
          if (braceCount > 0 || (!hasOpened && j === i + 1)) {
            return lines[i].trim() + "\n" + lines[j].trim();
          }
        }
        if (hasOpened && braceCount <= 0) break;
      }
    }
    return "";
  }

  function findNestedLoopLine(code) {
    const lines = code.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (!/\b(for|while)\s*\(/.test(lines[i])) continue;
      let braceCount = 0;
      let hasOpened = false;
      for (let j = i; j < Math.min(i + 20, lines.length); j++) {
        const line = lines[j];
        for (let char of line) {
          if (char === '{') { braceCount++; hasOpened = true; }
          else if (char === '}') { braceCount--; }
        }
        if (j > i && /\b(for|while)\s*\(/.test(line)) {
          if (braceCount > 0 || (!hasOpened && j === i + 1)) return i + 1;
        }
        if (hasOpened && braceCount <= 0) break;
      }
    }
    return null;
  }

  // =========================================
  // AI Explanation Generator
  // =========================================

  let lastIssueHash = "";

  async function generateAIExplanations(
    issues,
    code,
    health
  ) {

    if (!issues.length) {

      sendIssues([], code, health);

      return;
    }

    const currentHash =
      JSON.stringify(issues);

    if (currentHash === lastIssueHash) {

      sendIssues(issues, code, health);

      return;
    }

    lastIssueHash = currentHash;

    const firstIssue = issues[0];

    sendIssues(issues, code, health);
  }

  // =========================================
  // Send Issues To content.js
  // =========================================

  function sendIssues(issues, code, health) {

    window.postMessage(
      {
        type: "LOGIC_RESULT",
        issues,
        code,
        health: health || (
          window.LogicCoachAnalyzer
            ? window.LogicCoachAnalyzer.calculateHealth(issues)
            : null
        )
      },
      window.origin
    );
  }

  // =========================================
  // Replace Monaco Editor Code
  // =========================================

  function replaceEditorCode(newCode) {

    if (
      !attachedEditor ||
      !currentModel
    ) {
      return;
    }

    currentModel.setValue(newCode);
  }

  // =========================================
  // Apply Monaco Decorations
  // =========================================

  function applyDecorations(editor, code, issues) {
    const lines = code.split("\n");
    const decorations = [];

    (issues || []).forEach((issue) => {
      if (!issue.line) return;
      const lineNumber = Math.max(1, Math.min(issue.line, lines.length));
      const line = lines[lineNumber - 1] || "";
      decorations.push({
        range: new monaco.Range(lineNumber, 1, lineNumber, Math.max(2, line.length + 1)),
        options: {
          inlineClassName: "logicUnderline",
          hoverMessage: { value: `${issue.title}\n\n${issue.why || "Potential logic issue detected"}` }
        }
      });
    });

    oldDecorations = editor.deltaDecorations(oldDecorations, decorations);
  }

  function getCurrentCode() {
    if (currentModel && typeof currentModel.getValue === "function") {
      return currentModel.getValue();
    }

    const textareas = Array.from(document.querySelectorAll("textarea"));
    const activeTextarea = textareas.find((t) => t.value && t.value.trim().length > 20);
    if (activeTextarea) return activeTextarea.value;

    const monacoLines = Array.from(document.querySelectorAll(".monaco-editor .view-line"));
    if (monacoLines.length) {
      return monacoLines.map((line) => line.innerText || line.textContent || "").join("\n");
    }

    const codeMirrorLines = Array.from(document.querySelectorAll(".cm-line, .CodeMirror-line"));
    if (codeMirrorLines.length) {
      return codeMirrorLines.map((line) => line.innerText || line.textContent || "").join("\n");
    }

    const codeBlocks = Array.from(document.querySelectorAll("pre, code"))
      .map((el) => el.innerText || el.textContent || "")
      .filter((text) => text.length > 40);
    return codeBlocks.sort((a, b) => b.length - a.length)[0] || "";
  }

  // =========================================
  // Update Analyzer
  // =========================================

  function updateAnalysis() {
    try {
      const code = getCurrentCode();

      if (!code || !code.trim()) {
        sendIssues([], "", window.LogicCoachAnalyzer ? window.LogicCoachAnalyzer.calculateHealth([]) : null);
        return;
      }

      const result = window.LogicCoachAnalyzer
        ? window.LogicCoachAnalyzer.analyzeCode(code)
        : { issues: analyze(code), health: null };

      const issues = result.issues || [];

      generateAIExplanations(issues, code, result.health);

      if (attachedEditor && currentModel) {
        applyDecorations(attachedEditor, code, issues);
      }

    } catch (error) {
      console.log("Logic Coach Analysis Error:", error);
    }
  }

  // =========================================
  // Attach To Monaco Editor
  // =========================================

  function attachToEditor(editor) {

    if (!editor) return;

    const model =
      editor.getModel();

    if (!model) return;

    // Already attached

    if (
      attachedEditor === editor &&
      currentModel === model
    ) {
      return;
    }

    // Cleanup Previous Listener

    if (contentListener) {

      try {

        contentListener.dispose();

      } catch (e) {}

      contentListener = null;
    }

    attachedEditor = editor;
    currentModel = model;

    console.log(
      "Logic Coach Attached"
    );

    // Initial Scan

    updateAnalysis();

    // Realtime Analysis

    contentListener =
      model.onDidChangeContent(() => {

        clearTimeout(
          debounceTimer
        );

        debounceTimer =
          setTimeout(() => {

            updateAnalysis();

          }, 400);

      });
  }

  // =========================================
  // Detect Monaco Editors
  // =========================================

  function detectEditor() {

    try {

      if (
        !window.monaco ||
        !window.monaco.editor
      ) {
        return;
      }

      const editors =
        window.monaco.editor.getEditors?.();

      if (
        !editors ||
        !editors.length
      ) {
        updateAnalysis();
        return;
      }

      attachToEditor(
        editors[0]
      );

    } catch (error) {

      console.log(
        "Editor Detection Error:",
        error
      );
    }
  }


  // =========================================
// Local Auto Fix Listener
// =========================================

window.addEventListener(
  "message",
  async (event) => {

    if (event.source !== window) return;

    if (event.data?.type !== "FIX_CODE") {
      return;
    }

    if (!currentModel) {
      console.log("No Monaco model found");
      return;
    }

    let code = currentModel.getValue();

    const targetIssue = event.data?.issue;
    let localFixApplied = false;

    // Try Local Offline Fix First to save tokens
    if (targetIssue) {
      let lines = code.split(/\r?\n/);
      const lineIdx = targetIssue.line - 1;
      const title = targetIssue.title || "";

      if (title.includes("Assignment used inside condition") && lineIdx >= 0 && lineIdx < lines.length) {
        lines[lineIdx] = lines[lineIdx].replace(/(?<![=!<>\-+*/%&|^~])=(?![=<>])/g, "===");
        localFixApplied = true;
      } else if ((title.includes("Array length used inclusively") || title.includes("Off-by-one loop boundary")) && lineIdx >= 0 && lineIdx < lines.length) {
        lines[lineIdx] = lines[lineIdx].replace(/<=\s*([a-zA-Z_][a-zA-Z0-9_]*\.length)/g, "< $1");
        lines[lineIdx] = lines[lineIdx].replace(/<=\s*([a-zA-Z_][a-zA-Z0-9_]*\.size\s*\(\s*\))/g, "< $1");
        localFixApplied = true;
      } else if ((title.includes("Binary search lower bound") || title.includes("Binary search may return wrong result")) && lineIdx >= 0 && lineIdx < lines.length) {
        lines[lineIdx] = lines[lineIdx].replace(/\b(low|left|l)\s*=\s*mid\b/g, "$1 = mid + 1");
        localFixApplied = true;
      } else if ((title.includes("Binary search upper bound") || title.includes("Binary search correctness risk")) && lineIdx >= 0 && lineIdx < lines.length) {
        lines[lineIdx] = lines[lineIdx].replace(/\b(high|right|r)\s*=\s*mid\b/g, "$1 = mid - 1");
        localFixApplied = true;
      } else if (title.includes("Index access with weak boundary proof") && lineIdx >= 0 && lineIdx < lines.length) {
        // Find parent loop boundary to fix (up to 15 lines above)
        for (let i = lineIdx; i >= Math.max(0, lineIdx - 15); i--) {
          if (lines[i] && /<=\s*([a-zA-Z_][a-zA-Z0-9_]*\.length)/.test(lines[i])) {
            lines[i] = lines[i].replace(/<=\s*([a-zA-Z_][a-zA-Z0-9_]*\.length)/g, "< $1");
            localFixApplied = true;
            break;
          }
        }
      }

      if (localFixApplied) {
        code = lines.join("\n");
        console.log(`Logic Coach targeted local offline fix applied for: ${targetIssue.title}`);
      }
    }

    // Fallback to AI if local offline fix wasn't possible
    if (!localFixApplied) {
      console.log("No offline local fix available. Requesting AI fix...");
      let fixedCode = null;
      if (typeof getAIFixedCode === "function") {
        fixedCode = await getAIFixedCode(code, targetIssue);
      }

      if (fixedCode) {
        // Remove markdown code block syntax if the AI included it
        fixedCode = fixedCode.replace(/^```[a-zA-Z]*\n?/gm, "").replace(/\n?```$/gm, "");
        code = fixedCode;
        console.log("Logic Coach AI fix applied");
      } else {
        // Last resort global fallback
        code = code.replace(/\b(low|left|l)\s*=\s*mid\b/g, "$1 = mid + 1;")
                   .replace(/\b(high|right|r)\s*=\s*mid\b/g, "$1 = mid - 1;")
                   .replace(/<=\s*([a-zA-Z_][a-zA-Z0-9_]*\.length)/g, "< $1");
        console.log("Logic Coach global fix applied (last resort)");
      }
    }

    replaceEditorCode(code);

    window.postMessage({ type: "FIX_APPLIED", issueTitle: targetIssue.title }, window.origin);

    setTimeout(() => {
      updateAnalysis();
    }, 200);

  }
);
  // =========================================
  // Mutation Observer
  // =========================================

  const observer =
    new MutationObserver(() => {

      detectEditor();

    });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  // Extra polling is intentional: LeetCode can recreate the editor without firing
  // a normal Monaco event during route changes or language switches.
  const logicCoachInterval = setInterval(() => {
    detectEditor();
    updateAnalysis();
  }, 1500);

  document.addEventListener("keyup", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(updateAnalysis, 350);
  }, true);

  document.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(updateAnalysis, 350);
  }, true);

  // =========================================
  // Cleanup
  // =========================================

  window.addEventListener(
    "beforeunload",
    () => {

      observer.disconnect();
      clearInterval(logicCoachInterval);

      if (contentListener) {

        contentListener.dispose();
      }
    }
  );

  // =========================================
  // Initial Detection
  // =========================================

  detectEditor();

})();

