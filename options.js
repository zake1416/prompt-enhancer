const apiKeyInput = document.getElementById("apiKey");
const saveBtn = document.getElementById("saveBtn");
const status = document.getElementById("status");
const toggleBtn = document.getElementById("toggleVisibility");

// Load saved key on open
chrome.storage.sync.get("anthropicApiKey", ({ anthropicApiKey }) => {
  if (anthropicApiKey) {
    apiKeyInput.value = anthropicApiKey;
  }
});

// Toggle visibility
toggleBtn.addEventListener("click", () => {
  const isPassword = apiKeyInput.type === "password";
  apiKeyInput.type = isPassword ? "text" : "password";
  toggleBtn.textContent = isPassword ? "Hide" : "Show";
});

// Save
saveBtn.addEventListener("click", () => {
  const key = apiKeyInput.value.trim();

  if (!key) {
    showStatus("Please enter an API key.", true);
    return;
  }

  if (!key.startsWith("sk-ant-")) {
    showStatus("That doesn't look like an Anthropic key (should start with sk-ant-).", true);
    return;
  }

  chrome.storage.sync.set({ anthropicApiKey: key }, () => {
    showStatus("Saved successfully!");
  });
});

function showStatus(message, isError = false) {
  status.textContent = message;
  status.className = isError ? "error visible" : "visible";
  setTimeout(() => {
    status.className = status.className.replace("visible", "").trim();
  }, 3000);
}
