let msgIdSeq = 0;

function sendBridgeMessage(action, payload) {
  return new Promise((resolve) => {
    const id = ++msgIdSeq;
    const handler = (event) => {
      if (event.source !== window) return;
      if (event.data?.type === "BRIDGE_RESPONSE" && event.data?.id === id) {
        window.removeEventListener("message", handler);
        resolve(event.data.response);
      }
    };
    window.addEventListener("message", handler);
    window.postMessage({
      type: "BRIDGE_REQUEST",
      id,
      action,
      payload
    }, window.origin);
  });
}

async function getAIExplanation(issue) {
  try {
    return await sendBridgeMessage("getAIExplanation", { issue });
  } catch (error) {
    console.error("AI Explanation Bridge Error:", error);
    return "Failed to generate AI explanation.";
  }
}

async function getAIFixedCode(code, targetIssue) {
  try {
    return await sendBridgeMessage("getAIFixedCode", { code, targetIssue });
  } catch (error) {
    console.error("AI Fix Bridge Error:", error);
    return null;
  }
}