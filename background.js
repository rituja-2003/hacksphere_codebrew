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

    return true;
  }
);