(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.LogicCoachAnalyzer = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  const PARAMS = [
    "correctness",
    "boundary",
    "termination",
    "stateMutation",
    "dataStructure",
    "nullMemorySafety",
    "complexity",
    "inputOutput",
    "readability"
  ];

  const PARAM_LABELS = {
    correctness: "Correctness",
    boundary: "Boundary / Off-by-one",
    termination: "Termination",
    stateMutation: "State & Mutation",
    dataStructure: "Data Structure Choice",
    nullMemorySafety: "Null / Memory Safety",
    complexity: "Time Complexity",
    inputOutput: "Input / Output Handling",
    readability: "Readability"
  };

  const weights = {
    critical: 40,
    warning: 25,
    optimization: 15,
    suggestion: 8
  };

  function clean(line) { return String(line || "").trim(); }
  function stripComments(code) {
    return String(code || "")
      .replace(/\/\*[\s\S]*?\*\//g, match => match.replace(/[^\r\n]/g, ""))
      .replace(/(^|[^:])\/\/.*$/gm, "$1");
  }
  function add(issues, issue) {
    const key = PARAMS.includes(issue.parameter) ? issue.parameter : "correctness";
    const id = [issue.title, issue.line || 0, issue.snippet || ""].join("|");
    if (issues.some((x) => [x.title, x.line || 0, x.snippet || ""].join("|") === id)) return;
    issues.push({ severity: "warning", parameter: key, confidence: "medium", ...issue, parameter: key });
  }

  function looksLikeCode(code) {
    return /\b(for|while|if|return|class|function|def|public|int|vector|let|const|var|select|from|where|join|insert|update|delete)\b/i.test(code || "") ||
           /[{};=<>]/.test(code || "");
  }

  function analyzeCode(rawCode, language = "auto") {
    const code = String(rawCode || "");
    const safeCode = stripComments(code);
    const issues = [];
    const lines = safeCode.split(/\r?\n/);
    const compact = safeCode.replace(/\s+/g, " ");
    const isSQL = /\b(SELECT|INSERT INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i.test(safeCode);
  

    if (!looksLikeCode(safeCode)) {
      return { issues: [], health: calculateHealth([]) };
    }

    lines.forEach((line, index) => {
      const s = clean(line);
      const lineNumber = index + 1;
      if (!s) return;

      if (/for\s*\([^;]+;\s*[^;]*(<=\s*([\w.]+\.length|[\w.]+\.size\s*\(\s*\)|n|len|length|size))/.test(s)) {
        add(issues, { title: "⚠ Off-by-one loop boundary", why: "The loop can run one step past the last valid index.", fix: "Use i < length for zero-based arrays/strings unless the upper bound is intentionally inclusive.", severity: "warning", parameter: "boundary", line: lineNumber, snippet: s });
      }

      if (/\b(for|while)\s*\([^)]*\b(i|j|k|left|right|low|high)\s*<=\s*[^)]*\.length\b/.test(s)) {
        add(issues, { title: "⚠ Array length used inclusively", why: "Indexes normally end at length - 1, so <= length can access an invalid position.", fix: "Use < array.length, or set the upper bound to array.length - 1.", severity: "warning", parameter: "boundary", line: lineNumber, snippet: s });
      }

      if (/(low|left|l)\s*=\s*mid\s*;?/.test(s) &&
      !/(mid\s*\+\s*1|\+\+|Math\.floor\s*\([^)]*\+\s*1)/.test(s)) {
  
      add(issues, {
          title: "⚠ Binary search lower bound may not shrink",
          why: "Assigning low/left to mid can repeat the same value forever.",
          fix: "Use low = mid + 1 when mid is not the answer.",
          severity: "critical",
          parameter: "termination",
          line: lineNumber,
          snippet: s
      });
  
      // Additional correctness issue
  
      add(issues, {
          title: "⚠ Binary search may return wrong result",
          why: "Search space may not shrink correctly, causing incorrect answers.",
          fix: "Update low to mid + 1.",
          severity: "critical",
          parameter: "correctness",
          line: lineNumber,
          snippet: s
      });
  }

  if (/(high|right|r)\s*=\s*mid\s*;?/.test(s) &&
  !/(mid\s*-\s*1|--)/.test(s) &&
  /while\s*\([^)]*(<=|<)/.test(compact)) {

add(issues, {
  title: "⚠ Binary search upper bound may not shrink",
  why: "Assigning high/right to mid can keep the same search window.",
  fix: "Use high = mid - 1 when mid is excluded, or use a half-open range carefully.",
  severity: "critical",
  parameter: "termination",
  line: lineNumber,
  snippet: s
});

add(issues, {
  title: "⚠ Binary search correctness risk",
  why: "Upper bound may not shrink correctly and can produce wrong answers.",
  fix: "Use high = mid - 1.",
  severity: "critical",
  parameter: "correctness",
  line: lineNumber,
  snippet: s
});

}

      if (/while\s*\(\s*true\s*\)|for\s*\(\s*;\s*;\s*\)/.test(s)) {
        const nextBlock = lines.slice(index, Math.min(index + 8, lines.length)).join(" ");
        add(issues, { title: "⚠ Infinite loop risk", why: /\bbreak\b/.test(nextBlock) ? "The loop is infinite by default and relies on an internal break condition." : "The loop has no visible stopping condition.", fix: "Use a clear loop condition or make the break condition obvious and guaranteed.", severity: /\bbreak\b/.test(nextBlock) ? "warning" : "critical", parameter: "termination", line: lineNumber, snippet: s });
      }

      if (/if\s*\([^)]*[^=!<>]=[^=>][^)]*\)/.test(s) || /while\s*\([^)]*[^=!<>]=[^=>][^)]*\)/.test(s)) {
        add(issues, { title: "⚠ Assignment used inside condition", why: "A single = inside a condition usually assigns instead of compares.", fix: "Use == / === for comparison, or move assignment outside the condition.", severity: "critical", parameter: "correctness", line: lineNumber, snippet: s });
      }

      if (/\b(return)\b/.test(s) && /console\.log|printf\s*\(|cout\s*<<|System\.out\.print/.test(compact)) {
        add(issues, { title: "⚠ Extra output may break judge tests", why: "Online judges often compare exact output. Debug prints can cause wrong answers.", fix: "Remove debug prints before submitting.", severity: "suggestion", parameter: "inputOutput", line: lineNumber, snippet: s });
      }

      if (/\b(arr|nums|s|str|matrix|grid)\s*\[\s*(i|j|k|left|right|low|high)\s*\]/.test(s)) {
        const nearby = lines.slice(Math.max(0, index - 4), index + 1).join(" ");
        if (!/(<\s*([\w.]+\.length|n|len|size)|>=\s*0|<=\s*([\w.]+\.length\s*-\s*1|n\s*-\s*1))/.test(nearby)) {
          add(issues, { title: "⚠ Index access with weak boundary proof", why: "The code indexes a collection but nearby bounds are not obvious.", fix: "Make sure the index is always between 0 and length - 1.", severity: "warning", parameter: "boundary", line: lineNumber, snippet: s });
        }
      }

      if (/\b(sort|sorted)\s*\(/.test(s) && /for\s*\(|while\s*\(/.test(lines.slice(Math.max(0, index - 4), index + 3).join(" "))) {
        add(issues, { title: "⚠ Sorting inside a loop", why: "Sorting repeatedly inside a loop is often much slower than needed.", fix: "Sort once before the loop, or use a heap/map depending on the problem.", severity: "optimization", parameter: "complexity", line: lineNumber, snippet: s });
      }

      if (/\b(push|push_back|append)\s*\(/.test(s) && /for\s*\(|while\s*\(/.test(lines.slice(Math.max(0, index - 5), index + 1).join(" ")) && /return\s+[^;]*(nums|arr|s|str)\b/.test(compact)) {
        add(issues, { title: "⚠ Possible mutation of input", why: "Changing the input container can create hidden side effects across test cases.", fix: "Use a copy if the original input must remain unchanged.", severity: "suggestion", parameter: "stateMutation", line: lineNumber, snippet: s });
      }
    });

    if (/(high|right|r)\s*=\s*(n|length|size|\w+\.length)\s*;/.test(safeCode) && /while\s*\([^)]*<=\s*(high|right|r)/.test(safeCode)) {
      add(issues, { title: "⚠ Inclusive upper bound may exceed array length", why: "Setting high to n/length while using <= can access index n.", fix: "Use high = n - 1 with <=, or use low < high for half-open ranges.", severity: "warning", parameter: "boundary" });
    }

    if (/malloc\s*\(/.test(safeCode) && !/(\+\s*1|calloc\s*\(|sizeof\s*\([^)]*\)\s*\*\s*\([^)]*\+\s*1\))/.test(safeCode)) {
      add(issues, { title: "⚠ Possible missing null terminator allocation", why: "C strings usually need one extra byte for '\\0'.", fix: "Allocate length + 1 for strings and write the final null terminator.", severity: "critical", parameter: "nullMemorySafety" });
    }

    if ((safeCode.includes("->") || /\*\s*\w+/.test(safeCode)) && !/(NULL|nullptr|null|if\s*\(|assert\s*\()/.test(safeCode)) {
      add(issues, { title: "⚠ Possible pointer/null dereference", why: "Pointer-like access is used without a visible null check.", fix: "Validate the pointer before dereferencing it.", severity: "critical", parameter: "nullMemorySafety" });
    }

    const nested = findNestedLoop(lines);
    if (nested) {
      add(issues, { title: "⚠ Possible O(n²) complexity", why: "Nested loops can become too slow for large inputs.", fix: "Consider hashing, sorting + two pointers, prefix sums, or a better data structure.", severity: "optimization", parameter: "complexity", line: nested.line, snippet: nested.snippet });
    }

    if (/\.includes\s*\(|\.indexOf\s*\(|\.find\s*\(|find\s*\(/.test(safeCode) && /for\s*\(|while\s*\(/.test(safeCode)) {
      add(issues, { title: "⚠ Linear search inside loop", why: "Repeated searching inside a loop can accidentally create O(n²) logic.", fix: "Use a Set/Map/hash table for repeated membership checks.", severity: "optimization", parameter: "dataStructure" });
    }

    if (/\b(map|unordered_map|Map|dict|Dictionary)\b/.test(safeCode) && /\[[^\]]+\]\s*(\+\+|\+=|=\s*\w+\s*\+)/.test(safeCode) && !/(has\s*\(|count\s*\(|find\s*\(|in\s+)/.test(safeCode)) {
      add(issues, { title: "⚠ Map key used without existence check", why: "Reading/updating a missing key can produce undefined/default values unexpectedly.", fix: "Check key existence or initialize the key before updating it.", severity: "warning", parameter: "dataStructure" });
    }

    if (safeCode.length > 0 && !/return|console\.log|printf|cout|System\.out|print\s*\(/.test(safeCode)) {
      add(issues, { title: "⚠ No visible output or return", why: "The solution may run but never produce a result for tests to check.", fix: "Return the computed answer or print exactly the expected output.", severity: "warning", parameter: "inputOutput" });
    }

    const longLines = lines.filter((line) => line.length > 120).length;
    if (longLines > 0) {
      add(issues, { title: "⚠ Long line hurts readability", why: "Very long lines are harder to debug and review.", fix: "Break complex logic into smaller lines or helper variables.", severity: "suggestion", parameter: "readability" });
    }

    // =========================================
// SQL Rules
// =========================================

if (isSQL) {

  if (/SELECT\s+\*/i.test(safeCode)) {

    add(issues, {
      title: "⚠ Avoid SELECT *",
      why: "Selecting all columns increases memory and network usage.",
      fix: "Select only required columns.",
      severity: "warning",
      parameter: "complexity"
    });

  }

  if (
    /DELETE\s+FROM\s+\w+\s*;/i.test(safeCode)
  ) {

    add(issues, {
      title: "⚠ DELETE without WHERE",
      why: "This may delete every row in the table.",
      fix: "Add a WHERE clause.",
      severity: "critical",
      parameter: "correctness"
    });

  }

  if (
    /UPDATE\s+\w+\s+SET/i.test(safeCode) &&
    !/\bWHERE\b/i.test(safeCode)
  ) {

    add(issues, {
      title: "⚠ UPDATE without WHERE",
      why: "This updates all rows in the table.",
      fix: "Add a WHERE clause.",
      severity: "critical",
      parameter: "correctness"
    });

  }

  if (
    /\bJOIN\b/i.test(safeCode) &&
    !/\bON\b/i.test(safeCode)
  ) {

    add(issues, {
      title: "⚠ JOIN without ON condition",
      why: "This may create a Cartesian product.",
      fix: "Add an ON clause.",
      severity: "warning",
      parameter: "complexity"
    });

  }

  if (
    /ORDER\s+BY\s+RAND\s*\(/i.test(safeCode)
  ) {

    add(issues, {
      title: "⚠ ORDER BY RAND() is expensive",
      why: "The database must sort all rows randomly.",
      fix: "Use indexed sampling techniques.",
      severity: "optimization",
      parameter: "complexity"
    });

  }

}

    return { issues, health: calculateHealth(issues) };
  }

  function findNestedLoop(lines) {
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
            return { line: i + 1, snippet: clean(lines[i]) + "\n" + clean(lines[j]) };
          }
        }
        if (hasOpened && braceCount <= 0) break;
      }
    }
    return null;
  }

  function calculateHealth(issues) {
    const parameters = {};
    PARAMS.forEach((p) => { parameters[p] = { label: PARAM_LABELS[p], score: 100, issues: 0 }; });
    issues.forEach((issue) => {
      const key = PARAMS.includes(issue.parameter) ? issue.parameter : "correctness";
      const penalty = weights[issue.severity] || 10;
      parameters[key].score = Math.max(0, parameters[key].score - penalty);
      parameters[key].issues += 1;
    });
    const criticalCount =
  issues.filter(
    issue => issue.severity === "critical"
  ).length;

if (criticalCount > 0) {

  parameters.correctness.score =
    Math.max(
      0,
      parameters.correctness.score -
      (criticalCount * 10)
    );

}
    const average = Math.round(PARAMS.reduce((sum, p) => sum + parameters[p].score, 0) / PARAMS.length);
    return { score: average, parameters, issueCount: issues.length };
  }

  function evaluateTestResults(results, issues) {
    const list = Array.isArray(results) ? results : [];
    const total = list.length;
    const passed = list.filter((item) => item && item.passed).length;
    const failed = Math.max(0, total - passed);
    const staticHealth = calculateHealth(Array.isArray(issues) ? issues : []);
    const testScore = total ? Math.round((passed / total) * 100) : 100;
    const overall = Math.max(0, Math.round((testScore * 0.65) + (staticHealth.score * 0.35)));
    return { total, passed, failed, testScore, staticScore: staticHealth.score, overall, parameters: staticHealth.parameters, issueCount: staticHealth.issueCount };
  }

  return { analyzeCode, calculateHealth, evaluateTestResults, PARAMS, PARAM_LABELS };
});
