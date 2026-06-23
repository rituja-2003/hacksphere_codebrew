(function () {

  // =========================================
  // Prevent Duplicate Injection
  // =========================================

  if (window.logicCoachLoaded) {
    return;
  }

  window.logicCoachLoaded = true;
  window.currentlyFixingIssueTitle = null;

  const quizQuestions = [

    {
      question:
        "What is the output?",
    
      code:
    `x = [1,2]
    x.append(3)
    print(len(x))`,
    
      options: [
        "2",
        "3",
        "4",
        "Error"
      ],
    
      answer: 1
    },
    
    {
      question:
        "What happens?",
    
      code:
    `nums=[1,2,3]
    print(nums[3])`,
    
      options: [
        "3",
        "0",
        "IndexError",
        "None"
      ],
    
      answer: 2
    },
    
    {
      question:
        "Which data structure has O(1) average lookup?",
    
      options: [
        "List",
        "Tuple",
        "Dictionary",
        "Array"
      ],
    
      answer: 2
    },
    
    {
      question:
        "What does break do?",
    
      options: [
        "Skip iteration",
        "Exit loop",
        "Restart loop",
        "Pause loop"
      ],
    
      answer: 1
    },
    
    {
      question:
        "Which keyword creates a function?",
    
      options: [
        "func",
        "method",
        "define",
        "def"
      ],
    
      answer: 3
    }
    
    ];
    
    let currentQuestion = 0;
    let score = 0;
    let selectedAnswer = null;

  // =========================================
  // Variables
  // =========================================

  let badge = null;
  let panel = null;
  let healthPanel = null;

let currentPanel =
  "issues";
  let resultsBox = null;

  let latestCode = "";
  let latestIssues = [];
  let latestHealth = null;

  let renderTimeout = null;

  let lastIssuesHash = "";
  let lastHealthHash = "";
  let lastBadgeCount = null;

  function stableHash(value) {
    try {
      return JSON.stringify(value || null);
    } catch (error) {
      return String(Date.now());
    }
  }

  // =========================================
  // Extension Enabled Check
  // =========================================

  chrome.storage.sync.get(["enabled"], (settings) => {

    if (settings.enabled === false) {
      return;
    }

    initialize();
  });

  // =========================================
  // Initialize
  // =========================================

  function initialize() {

    injectScript("ai.js");

    injectScript("logicAnalyzer.js", () => {
      injectScript("injected.js");
    });

    createUI();

setTimeout(() => {
  setupQuizEvents();
}, 300);

    setupMessageBridge();

    setupPopupBridge();
  }

  function injectScript(file, onload) {

  const script =
    document.createElement("script");

  script.src =
    chrome.runtime.getURL(file);

  script.onload = () => {

  console.log(file + " loaded");

  if (typeof onload === "function") {
    onload();
  }

};

  (
    document.head ||
    document.documentElement
  ).appendChild(script);
}


  // =========================================
  // Create UI
  // =========================================

  function createUI() {

    createBadge();

    createIssuesPanel();

    createHealthPanel();
  }
function switchMainPanelTab(tabName) {
  const issuesBtn = document.getElementById("logic-open-issues");
  const explainBtn = document.getElementById("logic-open-explain");
  const quizBtn = document.getElementById("logic-open-quiz");
  const issuesContainer = document.getElementById("logic-results");
  const explainContainer = document.getElementById("logic-explain-content");
  const quizContainer = document.getElementById("logic-quiz-content");

  if (!issuesBtn || !explainBtn || !quizBtn || !issuesContainer || !explainContainer || !quizContainer) return;

  if (tabName === "issues") {
    currentPanel = "issues";
    issuesContainer.style.display = "block";
    explainContainer.style.display = "none";
    quizContainer.style.display = "none";
    issuesBtn.classList.add("active");
    explainBtn.classList.remove("active");
    quizBtn.classList.remove("active");
  } else if (tabName === "explain") {
    currentPanel = "explain";
    issuesContainer.style.display = "none";
    explainContainer.style.display = "block";
    quizContainer.style.display = "none";
    explainBtn.classList.add("active");
    issuesBtn.classList.remove("active");
    quizBtn.classList.remove("active");
    renderExplainTab();
  } else if (tabName === "quiz") {
    currentPanel = "quiz";
    issuesContainer.style.display = "none";
    explainContainer.style.display = "none";
    quizContainer.style.display = "block";
    quizBtn.classList.add("active");
    explainBtn.classList.remove("active");
    issuesBtn.classList.remove("active");
    renderQuiz();
  }
}

function setupHealthPanelEvents() {
  const openHealthBtn = document.getElementById("logic-open-health");
  if (openHealthBtn) {
    openHealthBtn.onclick = () => {
      panel.style.display = "none";
      healthPanel.style.display = "block";
      currentPanel = "health";
      renderHealthDashboard();
    };
  }

  const healthIssuesBtn = document.getElementById("logic-health-issues");
  if (healthIssuesBtn) {
    healthIssuesBtn.onclick = () => {
      healthPanel.style.display = "none";
      panel.style.display = "block";
      switchMainPanelTab("issues");
    };
  }

  const healthCloseBtn = document.getElementById("logic-health-close");
  if (healthCloseBtn) {
    healthCloseBtn.onclick = () => {
      healthPanel.style.display = "none";
    };
  }
}

function setupQuizEvents() {
  const quizBtn = document.getElementById("logic-open-quiz");
  const issuesBtn = document.getElementById("logic-open-issues");
  const explainBtn = document.getElementById("logic-open-explain");

  if (quizBtn) {
    quizBtn.onclick = () => {
      switchMainPanelTab("quiz");
    };
  }

  if (issuesBtn) {
    issuesBtn.onclick = () => {
      switchMainPanelTab("issues");
    };
  }

  if (explainBtn) {
    explainBtn.onclick = () => {
      switchMainPanelTab("explain");
    };
  }
}
  // =========================================
  // Create Badge
  // =========================================

  function createBadge() {

    badge = document.createElement("div");

    badge.id = "logic-coach-badge";

    badge.className = "logic-coach-badge";

    badge.textContent = "0";

    badge.title = "Logic Coach";

    badge.addEventListener("click", togglePanel);

    document.body.appendChild(badge);
  }

  // =========================================
  // Create Panel
  // =========================================

  function createIssuesPanel() {

    panel = document.createElement("div");

    panel.id = "logic-coach-panel";

    panel.className = "logic-coach-panel";

    panel.innerHTML = `

      <div class="logic-header">

        <div>

          <div class="logic-title">
            Logic Coach
          </div>

          <div class="logic-subtitle">
            Real-time code analysis
          </div>

          <div class="logic-switch-row">

<button
  id="logic-open-issues"
  class="logic-switch-btn active"
>
  Issues
</button>

<button
  id="logic-open-health"
  class="logic-switch-btn"
>
  Health
</button>

<button
  id="logic-open-explain"
  class="logic-switch-btn"
>
  Explain
</button>

<button
  id="logic-open-quiz"
  class="logic-switch-btn"
>
  Quiz
</button>

</div>

        </div>

        <button
          id="logic-close-btn"
          class="logic-close-btn"
          aria-label="Close"
        >
          ✕
        </button>

      </div>

      <div
      id="logic-results"
      class="logic-results"
    ></div>
    
    <div
      id="logic-explain-content"
      class="logic-results"
      style="display:none"
    ></div>

    <div
      id="logic-quiz-content"
      class="logic-results"
      style="display:none"
    ></div>

    `;

    document.body.appendChild(panel);

    resultsBox =
      document.getElementById("logic-results");

    const closeBtn =
      document.getElementById("logic-close-btn");

    closeBtn.addEventListener("click", () => {

      panel.style.display = "none";
    });

    makeDraggable(
      panel,
      panel.querySelector(".logic-header")
    );
  }

  function createHealthPanel() {

  healthPanel =
    document.createElement("div");

  healthPanel.id =
    "logic-health-panel";

  healthPanel.className =
    "logic-coach-panel";

  healthPanel.style.display =
    "none";

  healthPanel.innerHTML = `

    <div class="logic-header">

      <div>

        <div class="logic-title">
          Logic Health
        </div>

        <div class="logic-subtitle">
          Detailed quality evaluation
        </div>

      </div>

      <button
        id="logic-health-close"
        class="logic-close-btn"
      >
        ✕
      </button>

    </div>

    <div class="logic-switch-row">

      <button
        id="logic-health-issues"
        class="logic-switch-btn"
      >
        Issues
      </button>

      <button
        class="logic-switch-btn active"
      >
        Health
      </button>

    </div>

    <div
      id="logic-health-content"
    ></div>

  `;

  document.body.appendChild(
    healthPanel
  );

  setupHealthPanelEvents();

  renderHealthDashboard();

  makeDraggable(
    healthPanel,
    healthPanel.querySelector(
      ".logic-header"
    )
  );
}




  // =========================================
  // Toggle Panel
  // =========================================

  function togglePanel() {

    const hidden =
      getComputedStyle(panel).display === "none";

    panel.style.display =
      hidden ? "block" : "none";
  }

  // =========================================
  // Render Issues
  // =========================================

  function renderIssues(issues) {

    if (!resultsBox) return;

    resultsBox.innerHTML = "";

    if (!issues.length) {

      const empty =
        document.createElement("div");

      empty.className =
        "logic-empty-state";

      empty.innerHTML = `

        <div class="logic-empty-emoji">
          ✦
        </div>

        <div>
          No logic issues found
        </div>

      `;

      resultsBox.appendChild(empty);

      return;
    }

    issues.forEach(issue => {

      const card =
        document.createElement("div");

      card.className =
      `logic-issue-card ${issue.severity || "warning"}`;

      const title =
        document.createElement("div");

      title.className =
        "logic-issue-title";

      title.textContent =
        issue.title || "Unknown Issue";

      const why =
        document.createElement("div");

      why.className =
        "logic-issue-why";

      why.textContent =
        issue.why ||
        "Potential logic problem detected.";

      const fix =
        document.createElement("div");

      fix.className =
        "logic-issue-fix";

      fix.textContent =
        "🔧 " +
        (
          issue.fix ||
          "No fix suggestion"
        );

      card.appendChild(title);
      if (issue.line) {

      const line =
        document.createElement("div");

      line.className =
        "logic-issue-line";

      line.textContent =
        `Line ${issue.line}`;

      card.appendChild(line);
    }
      card.appendChild(why);
      if (issue.snippet) {

  const snippet =
    document.createElement("pre");

  snippet.className =
    "logic-snippet";

  snippet.textContent =
    issue.snippet;

  card.appendChild(snippet);
}
      card.appendChild(fix);
      const fixBtn =
  document.createElement("button");

fixBtn.className =
  "logic-fix-btn";

if (window.currentlyFixingIssueTitle === issue.title) {
  fixBtn.disabled = true;
  fixBtn.textContent = "…";
} else {
  fixBtn.disabled = false;
  fixBtn.textContent = "→";
}

fixBtn.onclick = () => {

  fixBtn.disabled = true;

  fixBtn.textContent =
    "…";

  window.currentlyFixingIssueTitle = issue.title;

  window.postMessage(
    {
      type: "FIX_CODE",
      issue: {
        title: issue.title,
        line: issue.line,
        fix: issue.fix,
        snippet: issue.snippet,
        parameter: issue.parameter
      }
    },
    window.origin
  );

  // The button state will be reset by the FIX_APPLIED message listener
};

card.appendChild(fixBtn);

      resultsBox.appendChild(card);
    });
  }
  function calculateHealthFromIssues(issues) {

  const labels = {
    correctness: "Correctness",
    boundary: "Boundary / Off-by-one",
    termination: "Termination",
    stateMutation: "State & Mutation",
    dataStructure: "Data Structure",
    nullMemorySafety: "Null / Memory Safety",
    complexity: "Complexity",
    inputOutput: "Input / Output",
    readability: "Readability"
  };

  const weights = {
    critical: 22,
    warning: 12,
    optimization: 8,
    suggestion: 5
  };

  const parameters = {};

  Object.keys(labels).forEach(key => {
    parameters[key] = {
      label: labels[key],
      score: 100,
      issues: 0
    };
  });

  issues.forEach(issue => {
    const key = parameters[issue.parameter]
      ? issue.parameter
      : "correctness";

    parameters[key].score = Math.max(
      0,
      parameters[key].score -
        (weights[issue.severity] || 10)
    );

    parameters[key].issues += 1;
  });

  const values = Object.values(parameters);

  const score = Math.round(
    values.reduce((sum, item) => sum + item.score, 0) /
      values.length
  );

  return {
    score,
    parameters,
    issueCount: issues.length
  };
}

  function renderHealthDashboard() {

  const container =
    document.getElementById(
      "logic-health-content"
    );

  if (!container) return;

  const health =
    latestHealth ||
    calculateHealthFromIssues(latestIssues);

  const healthHash = stableHash(health);

  if (
    container.dataset.rendered === "true" &&
    healthHash === lastHealthHash
  ) {
    return;
  }

  lastHealthHash = healthHash;

  if (container.dataset.rendered !== "true") {
    const cards = Object.entries(health.parameters)
      .map(([key, item], index) => `
        <div class="logic-health-card" data-param="${key}" style="--delay:${index * 45}ms">
          <span class="logic-health-card-label">${item.label}</span>
          <strong class="logic-param-score">${item.score}</strong>
          <small class="logic-param-issues">${item.issues} issue(s)</small>
        </div>
      `)
      .join("");

    container.innerHTML = `

      <section class="logic-health-hero">
        <div class="logic-score-orb">
          <div class="logic-score-inner">
            <span id="logic-main-score" class="logic-score-main">${health.score}</span>
            <span class="logic-score-total">/100</span>
          </div>
        </div>

        <div class="logic-health-label">
          Overall Logic Health · <span id="logic-health-issue-count">${health.issueCount}</span> issue(s)
        </div>
      </section>

      <div class="logic-health-grid logic-health-grid-wide">
        ${cards}
      </div>

    `;

    container.dataset.rendered = "true";
    return;
  }

  const mainScore = document.getElementById("logic-main-score");
  const issueCount = document.getElementById("logic-health-issue-count");

  if (mainScore && mainScore.textContent !== String(health.score)) {
    mainScore.textContent = health.score;
    mainScore.classList.remove("logic-value-pop");
    void mainScore.offsetWidth;
    mainScore.classList.add("logic-value-pop");
  }

  if (issueCount) {
    issueCount.textContent = health.issueCount;
  }

  Object.entries(health.parameters).forEach(([key, item]) => {
    const card = container.querySelector(`[data-param="${key}"]`);
    if (!card) return;

    const score = card.querySelector(".logic-param-score");
    const issues = card.querySelector(".logic-param-issues");

    if (score && score.textContent !== String(item.score)) {
      score.textContent = item.score;
      score.classList.remove("logic-value-pop");
      void score.offsetWidth;
      score.classList.add("logic-value-pop");
    }

    if (issues) {
      issues.textContent = `${item.issues} issue(s)`;
    }
  });
}
  // =========================================
  // Setup Message Bridge
  // =========================================

  function setupMessageBridge() {

    window.addEventListener(
      "message",
      (event) => {

        if (event.source !== window) {
          return;
        }

        if (event.origin !== window.origin) {
          return;
        }

        if (!event.data) {
          return;
        }

        if (event.data.type === "BRIDGE_REQUEST") {
          const { id, action, payload } = event.data;
          console.log(`[Logic Coach] Content script forwarding ${action} to background service worker`);
          chrome.runtime.sendMessage(
            {
              type: "API_CALL",
              action,
              payload
            },
            (response) => {
              console.log(`[Logic Coach] Content script received response from background for ${action}:`, response);
              window.postMessage(
                {
                  type: "BRIDGE_RESPONSE",
                  id,
                  response: response
                },
                window.origin
              );
            }
          );
          return;
        }

        if (event.data.type === "FIX_APPLIED") {
          if (window.currentlyFixingIssueTitle === event.data.issueTitle) {
            window.currentlyFixingIssueTitle = null;
            renderIssues(latestIssues);
          }
          return;
        }

        if (
          event.data.type ===
          "LOGIC_RESULT"
        ) {

          const nextIssues =
            event.data.issues || [];

          const nextCode =
            event.data.code || "";

          const nextHealth = event.data.health ||
            calculateHealthFromIssues(nextIssues);

          const nextIssuesHash = stableHash(nextIssues);
          const nextHealthHash = stableHash(nextHealth);

          latestIssues = nextIssues;
          latestCode = nextCode;
          latestHealth = nextHealth;

          if (lastBadgeCount !== latestIssues.length) {
            lastBadgeCount = latestIssues.length;
            updateBadge(latestIssues.length);
          }

          if (nextHealthHash !== lastHealthHash) {
            renderHealthDashboard();
          }

          if (nextIssuesHash !== lastIssuesHash) {
            lastIssuesHash = nextIssuesHash;

            clearTimeout(renderTimeout);

            renderTimeout =
              setTimeout(() => {
                renderIssues(latestIssues);
              }, 120);

            saveIssues(latestIssues);
          }
        }

      },
      false
    );
  }

  // =========================================
  // Save Issues
  // =========================================

  function saveIssues(issues) {

    chrome.runtime.sendMessage(
      {
        type: "SAVE_ISSUES",
        issues
      },
      () => {

        if (
          chrome.runtime.lastError
        ) {

          console.log(
            "Storage Error:",
            chrome.runtime.lastError
          );
        }
      }
    );
  }

  // =========================================
  // Update Badge
  // =========================================

  function updateBadge(count) {

    if (!badge) return;

    badge.textContent = count;

    badge.animate(
      [
        {
          transform: "scale(1)"
        },
        {
          transform: "scale(1.15)"
        },
        {
          transform: "scale(1)"
        }
      ],
      {
        duration: 220
      }
    );
  }

  // =========================================
  // Popup Communication
  // =========================================

  function setupPopupBridge() {

    chrome.runtime.onMessage.addListener(
      (
        request,
        sender,
        sendResponse
      ) => {

        if (
          request.type === "GET_CODE"
        ) {

          sendResponse({
            text: latestCode
          });

          return true;
        }

        if (
          request.type === "GET_ISSUES"
        ) {

          sendResponse({
            issues: latestIssues
          });

          return true;
        }

      }
    );
  }


function renderQuiz() {

  const container =
    document.getElementById(
      "logic-quiz-content"
    );

  if (!container) return;

  if (currentQuestion >= quizQuestions.length) {
    showQuizResult();
    return;
  }

  const q =
    quizQuestions[currentQuestion];

  container.innerHTML = `

  <div class="logic-health-card">

    <h3>
      🐍 Python Quiz
    </h3>

    <div id="quiz-header-info"></div>

    <p id="quiz-question-text"></p>

    <div id="quiz-code-container"></div>

    <div id="quiz-options"></div>

    <div
      id="quiz-result"
      style="
      margin-top:10px;
      "
    ></div>

    <div
      style="
      margin-top:15px;
      display:flex;
      gap:10px;
      "
    >

      <button
        id="prev-btn"
        class="logic-switch-btn"
      >
        ← Back
      </button>

      <button
        id="next-btn"
        class="logic-switch-btn"
      >
        Next →
      </button>

    </div>

  </div>

  `;

  document.getElementById("quiz-header-info").textContent = `Question ${currentQuestion + 1} / ${quizQuestions.length}`;
  document.getElementById("quiz-question-text").textContent = q.question;

  const codeContainer = document.getElementById("quiz-code-container");
  if (q.code) {
    const pre = document.createElement("pre");
    pre.textContent = q.code;
    codeContainer.appendChild(pre);
  }

  const optionsDiv =
    document.getElementById(
      "quiz-options"
    );

  q.options.forEach(
    (option,index)=>{

      const btn =
        document.createElement(
          "button"
        );

      btn.className =
        "logic-switch-btn";

      btn.style.margin =
        "5px";

      btn.textContent =
        option;

      btn.onclick =
        ()=>checkAnswer(index);

      optionsDiv.appendChild(
        btn
      );
    }
  );

  document.getElementById(
    "prev-btn"
  ).onclick =
  previousQuestion;

  document.getElementById(
    "next-btn"
  ).onclick =
  nextQuestion;
}

function checkAnswer(index) {

  const q =
    quizQuestions[currentQuestion];

  const result =
    document.getElementById(
      "quiz-result"
    );

  selectedAnswer =
    index;

  if(index === q.answer){

    result.textContent = "✅ Correct";

  } else {

    result.textContent = `❌ Wrong. Correct: ${q.options[q.answer]}`;
  }
}

function nextQuestion() {

  const q =
    quizQuestions[currentQuestion];

  if(
    selectedAnswer ===
    q.answer
  ){
    score++;
  }

  selectedAnswer =
    null;

  currentQuestion++;

  if(
    currentQuestion >=
    quizQuestions.length
  ){

    showQuizResult();

    return;
  }

  renderQuiz();
}

function previousQuestion() {

  if(currentQuestion > 0){

    currentQuestion--;

    renderQuiz();
  }
}

function showQuizResult() {

  let level =
    "🌱 Beginner";

  if(score >= 4){

    level =
      "🔥 Advanced";

  }
  else if(score >= 2){

    level =
      "⚡ Intermediate";
  }

  document.getElementById(
    "logic-quiz-content"
  ).innerHTML = `

  <div class="logic-health-card">

    <h2>
      Quiz Complete
    </h2>

    <h1>
      ${score}
      /
      ${quizQuestions.length}
    </h1>

    <h3>
      ${level}
    </h3>

  </div>

  `;
}


window.checkQuizAnswer =
function(answer) {

  const container =
    document.getElementById(
      "logic-quiz-content"
    );

  if (answer === 3) {

    container.innerHTML += `
      <div class="logic-ai-box">
        ✅ Correct

        Level:
        Beginner
      </div>
    `;

  } else {

    container.innerHTML += `
      <div class="logic-ai-box">
        ❌ Wrong

        Correct Answer:
        3
      </div>
    `;
  }
};


  // =========================================
  // Draggable Panel
  // =========================================


  function makeDraggable(
    element,
    handle
  ) {

    let isDragging = false;

    let offsetX = 0;
    let offsetY = 0;

    handle.addEventListener(
      "mousedown",
      (e) => {

        isDragging = true;

        offsetX =
          e.clientX -
          element.offsetLeft;

        offsetY =
          e.clientY -
          element.offsetTop;

        document.body.style.userSelect =
          "none";
      }
    );

    document.addEventListener(
      "mousemove",
      (e) => {

        if (!isDragging) {
          return;
        }

        const maxX =
          window.innerWidth -
          element.offsetWidth;

        const maxY =
          window.innerHeight -
          element.offsetHeight;

        let x =
          e.clientX - offsetX;

        let y =
          e.clientY - offsetY;

        x = Math.max(
          0,
          Math.min(x, maxX)
        );

        y = Math.max(
          0,
          Math.min(y, maxY)
        );

        element.style.left =
          `${x}px`;

        element.style.top =
          `${y}px`;

        element.style.right =
          "auto";
      }
    );

    document.addEventListener(
      "mouseup",
      () => {

        isDragging = false;

        document.body.style.userSelect =
          "auto";
      }
    );
  }

  function renderExplainTab() {
    const explainContainer = document.getElementById("logic-explain-content");
    if (!explainContainer) return;
    
    if (!latestIssues || latestIssues.length === 0) {
      explainContainer.innerHTML = `
        <div class="logic-empty-emoji">✦</div>
        <div style="text-align: center; color: rgba(255,255,255,0.6);">No logic issues to explain.</div>
      `;
      return;
    }

    let options = latestIssues.map((issue, idx) => `<option value="${idx}" style="background: #1c1c28; color: white;">${issue.title} (Line ${issue.line || '?'})</option>`).join('');
    
    explainContainer.innerHTML = `
      <div style="margin-bottom: 15px;">
        <select id="logic-explain-select" style="width: 100%; padding: 8px; border-radius: 6px; background: rgba(255,255,255,0.1); color: white; border: 1px solid rgba(255,255,255,0.2); margin-bottom: 10px; font-family: inherit;">
          ${options}
        </select>
        <button id="logic-trigger-explain" class="logic-fix-btn" style="width: 100%; border-radius: 6px; padding: 10px; display: block; text-align: center;">Generate AI Explanation</button>
      </div>
      <div id="logic-explain-result"></div>
    `;

    document.getElementById("logic-trigger-explain").onclick = () => {
      const select = document.getElementById("logic-explain-select");
      const selectedIssue = latestIssues[select.value];
      const btn = document.getElementById("logic-trigger-explain");
      const resultDiv = document.getElementById("logic-explain-result");
      
      btn.disabled = true;
      btn.textContent = "Loading...";
      resultDiv.innerHTML = "";
      
      chrome.runtime.sendMessage(
        { type: "API_CALL", action: "getAIExplanation", payload: { issue: selectedIssue, code: latestCode } },
        (response) => {
          btn.disabled = false;
          btn.textContent = "Generate AI Explanation";
          if (response) {
            resultDiv.innerHTML = `
              <div class="logic-ai-box">
                <div class="logic-ai-title">🤖 AI Explanation</div>
                <div class="logic-ai-text">${response}</div>
              </div>
            `;
          } else {
            resultDiv.innerHTML = `<div style="color: #ff6b6b; padding: 10px;">Failed to fetch explanation.</div>`;
          }
        }
      );
    };
  }

})();
