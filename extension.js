const vscode = require("vscode");
const { analyzeCode, evaluateTestResults } = require("./logicAnalyzer");
const { runAllTestcases } = require("./testRunner");

let diagnosticCollection;
let statusBar;
let latestReport = null;

function activate(context) {
  diagnosticCollection = vscode.languages.createDiagnosticCollection("logic-coach");
  statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBar.command = "logicCoach.showHealth";
  statusBar.text = "$(pulse) Logic Coach";
  statusBar.show();

  context.subscriptions.push(diagnosticCollection, statusBar);

  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument(analyzeDocument),
    vscode.workspace.onDidChangeTextDocument((event) => analyzeDocument(event.document)),
    vscode.workspace.onDidSaveTextDocument(analyzeDocument),
    vscode.commands.registerCommand("logicCoach.evaluate", evaluateActiveFile),
    vscode.commands.registerCommand("logicCoach.showHealth", showHealthReport)
  );

  if (vscode.window.activeTextEditor) {
    analyzeDocument(vscode.window.activeTextEditor.document);
  }
}

function analyzeDocument(document) {
  if (!document || document.uri.scheme !== "file") return;

  const code = document.getText();
  const result = analyzeCode(code, document.languageId);
  latestReport = { ...result, fileName: document.fileName, testResults: latestReport?.testResults || [] };

  const diagnostics = result.issues.map((issue) => {
    const line = Math.max((issue.line || 1) - 1, 0);
    const range = new vscode.Range(line, 0, line, Number.MAX_SAFE_INTEGER);
    const severity = issue.severity === "critical"
      ? vscode.DiagnosticSeverity.Error
      : issue.severity === "optimization"
        ? vscode.DiagnosticSeverity.Hint
        : vscode.DiagnosticSeverity.Warning;

    const diagnostic = new vscode.Diagnostic(
      range,
      `${issue.title}\nWhy: ${issue.why}\nFix: ${issue.fix}\nParameter: ${issue.parameter}`,
      severity
    );
    diagnostic.source = "Logic Coach";
    return diagnostic;
  });

  diagnosticCollection.set(document.uri, diagnostics);
  statusBar.text = `$(pulse) Logic ${result.health.score}/100 · ${result.issues.length} issue(s)`;
}

async function evaluateActiveFile() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showWarningMessage("Open a code file first.");
    return;
  }

  await editor.document.save();
  analyzeDocument(editor.document);

  const workspace = vscode.workspace.getWorkspaceFolder(editor.document.uri);
  if (!workspace) {
    vscode.window.showWarningMessage("Open a VS Code workspace folder so Logic Coach can find .logiccoach/testcases.json.");
    return;
  }

  const config = vscode.workspace.getConfiguration("logicCoach");
  const testcaseFile = config.get("testcaseFile");
  const timeoutMs = config.get("timeoutMs");

  let runReport;
  try {
    runReport = runAllTestcases({
      filePath: editor.document.fileName,
      languageId: editor.document.languageId,
      workspaceFolder: workspace.uri.fsPath,
      testcaseFile,
      timeoutMs
    });
  } catch (error) {
    vscode.window.showErrorMessage(`Logic Coach test run failed: ${error.message}`);
    return;
  }

  const staticReport = analyzeCode(editor.document.getText(), editor.document.languageId);
  const evaluation = evaluateTestResults(runReport.results, staticReport.issues);
  latestReport = {
    ...staticReport,
    fileName: editor.document.fileName,
    testResults: runReport.results,
    evaluation,
    testcaseFile: runReport.testcaseFile,
    warning: runReport.warning
  };

  statusBar.text = `$(pulse) Logic ${evaluation.overall}/100 · Tests ${evaluation.passed}/${evaluation.total}`;
  showHealthReport();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showHealthReport() {
  if (!latestReport) {
    vscode.window.showInformationMessage("No Logic Coach report yet. Open or save a code file first.");
    return;
  }

  const panel = vscode.window.createWebviewPanel(
    "logicCoachHealth",
    "Logic Coach Evaluation",
    vscode.ViewColumn.Beside,
    { enableScripts: false }
  );

  const health = latestReport.health;
  const tests = latestReport.testResults || [];
  const evaluation = latestReport.evaluation;

  const paramCards = Object.values(health.parameters).map((p) => `
    <div class="card">
      <span>${escapeHtml(p.label)}</span>
      <strong>${p.score}/100</strong>
      <small>${p.issues} issue(s)</small>
    </div>
  `).join("");

  const issueRows = latestReport.issues.length
    ? latestReport.issues.map((issue) => `
      <tr>
        <td>${escapeHtml(issue.parameter)}</td>
        <td>${escapeHtml(issue.severity)}</td>
        <td>${escapeHtml(issue.title)}</td>
        <td>${escapeHtml(issue.fix)}</td>
      </tr>
    `).join("")
    : `<tr><td colspan="4">No static logical issues found.</td></tr>`;

  const testRows = tests.length
    ? tests.map((test) => `
      <tr class="${test.passed ? "pass" : "fail"}">
        <td>${escapeHtml(test.name)}</td>
        <td>${test.passed ? "Passed" : "Failed"}</td>
        <td><pre>${escapeHtml(test.input)}</pre></td>
        <td><pre>${escapeHtml(test.expected)}</pre></td>
        <td><pre>${escapeHtml(test.actual || test.error)}</pre></td>
      </tr>
    `).join("")
    : `<tr><td colspan="5">No test results yet. Run “Logic Coach: Run All Test Cases + Evaluate”.</td></tr>`;

  panel.webview.html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { font-family: system-ui, sans-serif; padding: 24px; color: #e5e7eb; background: #0f172a; }
  h1, h2 { margin-bottom: 8px; }
  .score { font-size: 44px; font-weight: 800; margin: 12px 0; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin: 18px 0; }
  .card { padding: 14px; border: 1px solid rgba(255,255,255,.12); border-radius: 14px; background: rgba(255,255,255,.05); }
  .card span, .card small { display: block; color: #94a3b8; }
  .card strong { display: block; font-size: 24px; margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0 26px; }
  th, td { border-bottom: 1px solid rgba(255,255,255,.12); padding: 10px; text-align: left; vertical-align: top; }
  pre { margin: 0; white-space: pre-wrap; }
  .pass td { color: #86efac; }
  .fail td { color: #fca5a5; }
</style>
</head>
<body>
  <h1>Logic Coach Evaluation</h1>
  <div class="score">${evaluation ? evaluation.overall : health.score}/100</div>
  <p>${evaluation ? `Tests passed: ${evaluation.passed}/${evaluation.total} · Static health: ${evaluation.staticHealth.score}/100` : `Static health: ${health.score}/100`}</p>
  ${latestReport.warning ? `<p>${escapeHtml(latestReport.warning)}</p>` : ""}

  <h2>9 Logical Error Parameters</h2>
  <div class="grid">${paramCards}</div>

  <h2>Static Logical Issues</h2>
  <table><thead><tr><th>Parameter</th><th>Severity</th><th>Issue</th><th>Suggested Fix</th></tr></thead><tbody>${issueRows}</tbody></table>

  <h2>Test Case Results</h2>
  <table><thead><tr><th>Name</th><th>Status</th><th>Input</th><th>Expected</th><th>Actual/Error</th></tr></thead><tbody>${testRows}</tbody></table>
</body>
</html>`;
}

function deactivate() {}

module.exports = { activate, deactivate };
