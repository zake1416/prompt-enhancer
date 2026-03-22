const SYSTEM_PROMPT = `You are a prompt engineering expert. The user will give you a rough, unstructured prompt idea.

Rewrite it as a clear, well-structured prompt that will get significantly better results from an AI assistant.

Apply these best practices:
- Define the task clearly and specifically
- Include relevant context the AI needs to know
- Specify the desired output format when helpful
- Add explicit constraints or requirements
- Use active, direct language

Return ONLY the improved prompt text. No explanations, no "Here is your improved prompt:", just the prompt itself.`;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "openOptions") {
    chrome.runtime.openOptionsPage();
    return;
  }

  if (message.action !== "enhancePrompt") return;

  handleEnhance(message.prompt)
    .then((result) => sendResponse(result))
    .catch((err) => sendResponse({ success: false, error: err.message }));

  return true; // Keep message channel open for async response
});

async function handleEnhance(rawPrompt) {
  const { anthropicApiKey } = await chrome.storage.sync.get("anthropicApiKey");

  if (!anthropicApiKey) {
    return { success: false, error: "NO_KEY" };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  let response;
  try {
    response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "x-api-key": anthropicApiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 512,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: rawPrompt }],
      }),
    });
  } catch (err) {
    if (err.name === "AbortError") return { success: false, error: "Request timed out after 20s" };
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const msg = body?.error?.message || `API error: ${response.status}`;
    return { success: false, error: msg };
  }

  const data = await response.json();
  const enhanced = data?.content?.[0]?.text;

  if (!enhanced) {
    return { success: false, error: "Empty response from API" };
  }

  return { success: true, enhanced };
}
