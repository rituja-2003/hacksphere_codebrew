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
      if (/\b(for|while)\s*\(/.test(lines[i])) {
        for (let j = i + 1; j < Math.min(i + 12, lines.length); j++) {
          if (/\b(for|while)\s*\(/.test(lines[j])) {
            return lines[i].trim() + "\n" + lines[j].trim();
          }
        }
      }
    }
    return "";
  }

  function findNestedLoopLine(code) {
    const lines = code.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (/\b(for|while)\s*\(/.test(lines[i])) {
        for (let j = i + 1; j < Math.min(i + 12, lines.length); j++) {
          if (/\b(for|while)\s*\(/.test(lines[j])) return i + 1;
        }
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

    firstIssue.aiExplanation =
      await getAIExplanation(firstIssue);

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
  (event) => {

    if (event.source !== window) return;

    if (event.data?.type !== "FIX_CODE") {
      return;
    }

    if (!currentModel) {
      console.log("No Monaco model found");
      return;
    }

    let code = currentModel.getValue();

    code = code.replace(
      /\blow\s*=\s*mid\s*;/g,
      "low = mid + 1;"
    );

    code = code.replace(
      /\bhigh\s*=\s*mid\s*;/g,
      "high = mid - 1;"
    );

    code = code.replace(
      /<=\s*([a-zA-Z_][a-zA-Z0-9_]*\.length)/g,
      "< $1"
    );

    replaceEditorCode(code);

    setTimeout(() => {
      updateAnalysis();
    }, 200);

    console.log("Logic Coach local fix applied");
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

