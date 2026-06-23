chrome.runtime.onInstalled.addListener(() => {

  console.log("Logic Coach Installed Successfully");

  chrome.storage.sync.get(
    ["enabled"],
    (data) => {

      if (typeof data.enabled === "undefined") {

        chrome.storage.sync.set({
          enabled: true,
          checkInterval: 500,
          theme: "dark"
        });
      }
    }
  );

});

chrome.runtime.onMessage.addListener(
  (request, sender, sendResponse) => {

    if (request.type === "SAVE_ISSUES") {

      chrome.storage.local.set({
        latestIssues: request.issues,
        lastUpdate: Date.now()
      });

      sendResponse({
        success: true
      });
    }

    if (request.type === "API_CALL") {
      const { action, payload } = request;
      handleApiCall(action, payload)
        .then(sendResponse)
        .catch(err => {
          console.error("API Call Error:", err);
          sendResponse(null);
        });
      return true; // Keep message channel open for async response
    }

    return true;
  }
);

async function handleApiCall(action, payload) {
  // Retrieve Gemini API key securely from storage
  const data = await new Promise((resolve) => {
    chrome.storage.sync.get(["GEMINI_API_KEY"], resolve);
  });

  const apiKey = data?.GEMINI_API_KEY || "";
  if (apiKey) {
    console.log(`[Logic Coach] Invoking Gemini API [action: ${action}] with key: ${apiKey.substring(0, 6)}...${apiKey.substring(apiKey.length - 4)}`);
  }
  if (!apiKey) {
    console.warn("Gemini API Key is not configured.");
    if (action === "getAIExplanation") {
      return "Please configure your Gemini API Key in the Logic Coach extension popup.";
    }
    return null;
  }

  if (action === "getAIExplanation") {
    const { issue, code } = payload;
    const prompt = `
You are an expert competitive programming mentor.

Explain the specific logic issue in the provided code snippet in a beginner-friendly way.
CRITICAL RULE: Base your explanation STRICTLY on the "Full Code Context" provided below. Do NOT hallucinate nested loops or structures that do not exist in the code context!

Issue:
${issue.title}

Why:
${issue.why}

Detected Code Snippet:
${issue.snippet || "N/A"}

Full Code Context:
${code || "N/A"}

Fix:
${issue.fix}

Keep response:
- short
- educational
- easy to understand
- under 80 words
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ]
        })
      }
    );

    const resData = await response.json();
    if (!response.ok) {
      console.warn("Gemini API Error:", resData);
      return resData?.error?.message || "AI explanation unavailable.";
    }

    return resData?.candidates?.[0]?.content?.parts?.[0]?.text || "AI explanation unavailable.";
  }

  if (action === "getAIFixedCode") {
    const { code, targetIssue } = payload;
    let prompt = "";
    if (targetIssue) {
      prompt = `
You are an expert competitive programming mentor.

Fix the following specific logical issue in this code. Do NOT make unrelated changes.

Issue to fix:
Title: ${targetIssue.title}
Line: ${targetIssue.line}
Snippet: ${targetIssue.snippet || "N/A"}
Fix suggestion: ${targetIssue.fix}

Rules:
- Return ONLY the fully corrected code
- Do not explain anything
- Keep original structure if possible
- Preserve language syntax
- Do not add markdown

Code:
${code}
`;
    } else {
      prompt = `
You are an expert competitive programming mentor.

Fix ALL logical issues in this code.

Rules:
- Return ONLY corrected code
- Do not explain anything
- Keep original structure if possible
- Preserve language syntax
- Do not add markdown

Code:
${code}
`;
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ]
        })
      }
    );

    const resData = await response.json();
    if (!response.ok) {
      console.warn("Gemini API Error:", resData);
      return null;
    }

    return resData?.candidates?.[0]?.content?.parts?.[0]?.text || null;
  }

  return null;
}