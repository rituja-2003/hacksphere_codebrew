# Logic Coach

Logic Coach now works in two places:

1. As a Chrome extension on LeetCode pages.
2. As a VS Code extension for local files.

## What was fixed

The Health Dashboard was not updating live because `content.js` only recalculated it when the Health tab was opened. Now every `LOGIC_RESULT` message updates:

- issue list
- badge count
- latest code
- 9-parameter health score
- Health Dashboard UI

## 9 logical-error parameters

The shared analyzer checks and scores:

1. Correctness
2. Boundary / off-by-one
3. Termination
4. State & mutation
5. Data structure choice
6. Null / memory safety
7. Time complexity
8. Input / output handling
9. Readability

Both LeetCode and VS Code use `logicAnalyzer.js`, so the reports stay consistent.

## Chrome extension setup

1. Open Chrome.
2. Go to `chrome://extensions`.
3. Turn on Developer mode.
4. Click **Load unpacked**.
5. Select this project folder.
6. Open a LeetCode problem and start typing code.

## VS Code extension setup

1. Open this folder in VS Code.
2. Run:

```bash
npm test
```

3. Press `F5` in VS Code to launch an Extension Development Host.
4. Open any code file.
5. Run command:

```text
Logic Coach: Show Logic Health Report
```

or:

```text
Logic Coach: Run All Test Cases + Evaluate
```

## Running all test cases in VS Code

Create this file in your coding workspace:

```text
.logiccoach/testcases.json
```

Use this format:

```json
{
  "tests": [
    {
      "name": "sample 1",
      "input": "5\n1 2 3 4 5\n",
      "expected": "15"
    },
    {
      "name": "sample 2",
      "input": "3\n10 20 30\n",
      "expected": "60"
    }
  ]
}
```

Then open your solution file and run:

```text
Logic Coach: Run All Test Cases + Evaluate
```

Supported local languages:

- Python
- JavaScript
- TypeScript, if `ts-node` is available
- C, if `gcc` is available
- C++, if `g++` is available
- Java, if `javac` and `java` are available

## Important note

LeetCode hidden test cases cannot be fully accessed by a browser extension. The Chrome side can analyze code in real time, but the full local testcase runner is implemented in VS Code through `.logiccoach/testcases.json`.
