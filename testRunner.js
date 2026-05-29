const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawnSync } = require("child_process");

function normalizeOutput(value) {
  return String(value ?? "").replace(/\r/g, "").trim();
}

function readTestcases(workspaceFolder, relativeFile) {
  const file = path.join(workspaceFolder, relativeFile || ".logiccoach/testcases.json");
  if (!fs.existsSync(file)) {
    return { file, tests: [] };
  }
  const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  const tests = Array.isArray(parsed) ? parsed : parsed.tests;
  if (!Array.isArray(tests)) {
    throw new Error("Testcase file must be an array or an object with a tests array.");
  }
  return { file, tests };
}

function commandForFile(filePath, languageId, tempDir) {
  const ext = path.extname(filePath).toLowerCase();
  const base = path.basename(filePath, ext);

  if (languageId === "python" || ext === ".py") {
    return { cmd: process.platform === "win32" ? "python" : "python3", args: [filePath] };
  }

  if (languageId === "javascript" || ext === ".js") {
    return { cmd: "node", args: [filePath] };
  }

  if (languageId === "typescript" || ext === ".ts") {
    return { cmd: "npx", args: ["ts-node", filePath] };
  }

  if (languageId === "cpp" || [".cpp", ".cc", ".cxx"].includes(ext)) {
    const exe = path.join(tempDir, process.platform === "win32" ? `${base}.exe` : base);
    return {
      compile: { cmd: "g++", args: [filePath, "-std=c++17", "-O2", "-o", exe] },
      cmd: exe,
      args: []
    };
  }

  if (languageId === "c" || ext === ".c") {
    const exe = path.join(tempDir, process.platform === "win32" ? `${base}.exe` : base);
    return {
      compile: { cmd: "gcc", args: [filePath, "-O2", "-o", exe] },
      cmd: exe,
      args: []
    };
  }

  if (languageId === "java" || ext === ".java") {
    return {
      compile: { cmd: "javac", args: ["-d", tempDir, filePath] },
      cmd: "java",
      args: ["-cp", tempDir, base]
    };
  }

  throw new Error(`Unsupported language: ${languageId || ext}. Supported: Python, JavaScript, TypeScript, C, C++, Java.`);
}

function runAllTestcases({ filePath, languageId, workspaceFolder, testcaseFile, timeoutMs = 5000 }) {
  const { file, tests } = readTestcases(workspaceFolder, testcaseFile);
  if (!tests.length) {
    return {
      testcaseFile: file,
      results: [],
      warning: "No testcases found. Create .logiccoach/testcases.json first."
    };
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "logic-coach-"));
  const command = commandForFile(filePath, languageId, tempDir);

  if (command.compile) {
    const compiled = spawnSync(command.compile.cmd, command.compile.args, {
      encoding: "utf8",
      timeout: timeoutMs
    });
    if (compiled.status !== 0) {
      return {
        testcaseFile: file,
        results: tests.map((test, index) => ({
          name: test.name || `Test ${index + 1}`,
          input: test.input || "",
          expected: test.expected || "",
          actual: compiled.stderr || compiled.stdout || "Compilation failed.",
          passed: false,
          error: "Compilation failed"
        }))
      };
    }
  }

  const results = tests.map((test, index) => {
    const run = spawnSync(command.cmd, command.args, {
      input: String(test.input ?? ""),
      encoding: "utf8",
      timeout: timeoutMs
    });

    const actual = normalizeOutput(run.stdout || "");
    const expected = normalizeOutput(test.expected || "");
    const runtimeError = run.error ? run.error.message : run.stderr;

    return {
      name: test.name || `Test ${index + 1}`,
      input: String(test.input ?? ""),
      expected,
      actual,
      passed: !runtimeError && actual === expected,
      error: runtimeError ? String(runtimeError).trim() : ""
    };
  });

  return { testcaseFile: file, results };
}

module.exports = { runAllTestcases, readTestcases, normalizeOutput };
