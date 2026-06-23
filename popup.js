document.addEventListener(
  "DOMContentLoaded",
  () => {

    const resultDiv =
      document.getElementById("result");

    function renderIssues(issues) {

      resultDiv.innerHTML = "";

      // =====================================
      // Empty State
      // =====================================

      if (!issues.length) {

        const empty =
          document.createElement("div");

        empty.className =
          "issue success";

        empty.innerHTML = `

          <div class="title">
            ✅ No Issues Found
          </div>

          Your code looks good!

        `;

        resultDiv.appendChild(empty);

        return;
      }

      // =====================================
      // Issue Cards
      // =====================================

      issues.forEach(issue => {

        const card =
          document.createElement("div");

        card.className =
        `issue ${issue.severity || "warning"}`;

        // ---------------------------------

        const title =
          document.createElement("div");

        title.className = "title";

        title.textContent =
          issue.title || "Unknown Issue";

        // ---------------------------------

        const why =
          document.createElement("div");

        why.innerHTML = `
          <span class="label">
            ❓ Why:
          </span>
        `;

        const whyText =
          document.createTextNode(
            " " +
            (
              issue.why ||
              "Potential logic issue."
            )
          );

        why.appendChild(whyText);

        // ---------------------------------

        const fix =
          document.createElement("div");

        fix.style.marginTop = "8px";

        fix.innerHTML = `
          <span class="label">
            🔧 Fix:
          </span>
        `;

        const fixText =
          document.createTextNode(
            " " +
            (
              issue.fix ||
              "No fix available."
            )
          );

        fix.appendChild(fixText);

        // ---------------------------------
        
        card.appendChild(title);
        if (issue.line) {

  const line =
    document.createElement("div");

  line.style.marginTop = "6px";

  line.style.fontSize = "12px";

  line.style.color = "#fbbf24";

  line.style.fontWeight = "600";

  line.textContent =
    `Line ${issue.line}`;

  card.appendChild(line);
}
        card.appendChild(why);
        if (issue.snippet) {

  const snippet =
    document.createElement("pre");

  snippet.style.marginTop = "10px";

  snippet.style.padding = "10px";

  snippet.style.borderRadius = "10px";

  snippet.style.background =
    "rgba(0,0,0,0.35)";

  snippet.style.border =
    "1px solid rgba(255,255,255,0.08)";

  snippet.style.fontSize = "12px";

  snippet.style.overflowX = "auto";

  snippet.style.fontFamily =
    "Fira Code, monospace";

  snippet.textContent =
    issue.snippet;

  card.appendChild(snippet);
}
        card.appendChild(fix);

        resultDiv.appendChild(card);
      });
    }

    // =====================================
    // Initial Load
    // =====================================

    chrome.storage.local.get(
      ["latestIssues"],
      (data) => {

        renderIssues(
          data.latestIssues || []
        );
      }
    );

    // =====================================
    // Live Updates
    // =====================================

    chrome.storage.onChanged.addListener(
      (changes, area) => {

        if (
          area !== "local" ||
          !changes.latestIssues
        ) {
          return;
        }

        renderIssues(
          changes.latestIssues.newValue || []
        );
      }
    );

    // =====================================
    // API Key Settings Logic
    // =====================================

    const apiKeyInput = document.getElementById("apiKeyInput");
    const saveKeyBtn = document.getElementById("saveKeyBtn");
    const saveStatus = document.getElementById("saveStatus");

    // Load saved API Key
    chrome.storage.sync.get(["GEMINI_API_KEY"], (data) => {
      if (data.GEMINI_API_KEY) {
        apiKeyInput.value = data.GEMINI_API_KEY;
      }
    });

    saveKeyBtn.addEventListener("click", () => {
      const key = apiKeyInput.value.trim();
      chrome.storage.sync.set({ GEMINI_API_KEY: key }, () => {
        saveStatus.textContent = "API Key saved successfully!";
        setTimeout(() => {
          saveStatus.textContent = "";
        }, 2500);
      });
    });

  }
);