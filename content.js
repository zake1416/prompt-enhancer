// Selectors to find the active prompt input on each supported site
const SITE_CONFIGS = {
  "chatgpt.com":       { selector: "#prompt-textarea", contenteditable: true },
  "chat.openai.com":   { selector: "#prompt-textarea", contenteditable: true },
  "claude.ai":         { selector: ".ProseMirror",     contenteditable: true },
  "gemini.google.com": { selector: ".ql-editor",       contenteditable: true },
  "www.perplexity.ai": { selector: "textarea",         contenteditable: false },
};

const config = SITE_CONFIGS[window.location.hostname];
if (!config) throw new Error("Prompt Enhancer: unsupported site");

let lastRawPrompt = "";

// ── Floating button ──────────────────────────────────────────────────────────

function createFloatingButton() {
  if (document.getElementById("llm-fab")) return;

  const fab = document.createElement("button");
  fab.id = "llm-fab";
  fab.type = "button";
  fab.textContent = "✨ Enhance";
  fab.title = "Enhance this prompt with AI";

  fab.addEventListener("click", () => {
    const input = getInput();
    if (!input) { showToast("Input field not found."); return; }
    const text = getText(input);
    if (!text) { showToast("Type something first!"); return; }
    lastRawPrompt = text;
    sendEnhance(text);
  });

  document.body.appendChild(fab);
}

// ── Input helpers ────────────────────────────────────────────────────────────

function getInput() {
  return document.querySelector(config.selector);
}

function getText(el) {
  return (config.contenteditable ? el.innerText : el.value).trim();
}

function setText(el, text) {
  el.focus();
  if (config.contenteditable) {
    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(el);
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand("insertText", false, text);
  } else {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")
      .set.call(el, text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

// ── API call ─────────────────────────────────────────────────────────────────

function sendEnhance(rawText) {
  const fab = document.getElementById("llm-fab");
  if (fab) { fab.disabled = true; fab.textContent = "⏳ Enhancing..."; }

  chrome.runtime.sendMessage({ action: "enhancePrompt", prompt: rawText }, (res) => {
    if (fab) { fab.disabled = false; fab.textContent = "✨ Enhance"; }

    if (chrome.runtime.lastError) {
      showToast("Extension error: " + chrome.runtime.lastError.message);
      return;
    }
    if (!res) { showToast("No response from extension."); return; }
    if (!res.success) {
      if (res.error === "NO_KEY") {
        showToast("⚠️ Add your API key in extension Options", true);
      } else {
        showToast("Error: " + res.error);
      }
      return;
    }
    showModal(res.enhanced);
  });
}

// ── Modal ────────────────────────────────────────────────────────────────────

function showModal(enhanced) {
  removeModal();

  const overlay = document.createElement("div");
  overlay.id = "llm-modal-overlay";
  overlay.innerHTML = `
    <div id="llm-modal">
      <div id="llm-modal-head">
        <span>✨ Enhanced Prompt</span>
        <button id="llm-modal-x">✕</button>
      </div>
      <div id="llm-modal-body">
        <div class="llm-label">Original</div>
        <div id="llm-original">${esc(lastRawPrompt)}</div>
        <div class="llm-label">Enhanced <small>(editable)</small></div>
        <textarea id="llm-enhanced-ta">${esc(enhanced)}</textarea>
      </div>
      <div id="llm-modal-foot">
        <button id="llm-regen" class="llm-sec">↺ Regenerate</button>
        <div>
          <button id="llm-cancel" class="llm-ghost">Cancel</button>
          <button id="llm-accept" class="llm-pri">Accept ✓</button>
        </div>
      </div>
    </div>`;

  document.body.appendChild(overlay);

  const ta = document.getElementById("llm-enhanced-ta");
  ta.style.height = Math.min(ta.scrollHeight, 280) + "px";

  overlay.addEventListener("click", e => { if (e.target === overlay) removeModal(); });
  document.getElementById("llm-modal-x").onclick = removeModal;
  document.getElementById("llm-cancel").onclick   = removeModal;
  document.getElementById("llm-accept").onclick   = () => {
    const input = getInput();
    if (input) setText(input, ta.value);
    removeModal();
  };
  document.getElementById("llm-regen").onclick = () => {
    removeModal();
    sendEnhance(lastRawPrompt);
  };
}

function removeModal() {
  document.getElementById("llm-modal-overlay")?.remove();
}

// ── Toast ─────────────────────────────────────────────────────────────────────

function showToast(msg, isLink = false) {
  document.getElementById("llm-toast")?.remove();
  const t = document.createElement("div");
  t.id = "llm-toast";
  t.textContent = msg;
  if (isLink) {
    t.style.cursor = "pointer";
    t.onclick = () => { chrome.runtime.sendMessage({ action: "openOptions" }); t.remove(); };
  }
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4500);
}

function esc(s) {
  return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

// ── Boot ──────────────────────────────────────────────────────────────────────

function init() {
  if (document.getElementById("llm-fab")) return;
  if (getInput()) {
    createFloatingButton();
  }
}

// Retry until input appears (SPA routing)
const observer = new MutationObserver(() => init());
observer.observe(document.body, { childList: true, subtree: true });
init();
