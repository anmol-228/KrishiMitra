// Optional free/local LLM via Ollama (no paid API). Disabled by default.
// Enabled only when ENABLE_LLM_ASSISTANT=true and LLM_PROVIDER=ollama. Uses the
// global fetch in Node 18+. Always times out and never throws.

function llmEnabled() {
  return process.env.ENABLE_LLM_ASSISTANT === "true" && (process.env.LLM_PROVIDER || "none") === "ollama";
}

async function generate({ prompt, system }) {
  if (!llmEnabled()) return { ok: false, reason: "disabled" };
  if (typeof fetch !== "function") return { ok: false, reason: "no_fetch" };

  const base = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";
  const model = process.env.OLLAMA_MODEL || "qwen2.5:3b-instruct";
  const timeoutMs = Number(process.env.OLLAMA_TIMEOUT_MS || process.env.LLM_TIMEOUT_MS || 30000);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt,
        system,
        stream: false,
        options: {
          temperature: Number(process.env.OLLAMA_TEMPERATURE || 0.2),
          top_p: Number(process.env.OLLAMA_TOP_P || 0.9),
          num_predict: Number(process.env.LLM_MAX_TOKENS || 450)
        }
      }),
      signal: controller.signal
    });
    if (!res.ok) return { ok: false, reason: `http_${res.status}` };
    const data = await res.json();
    const text = String(data.response || "").trim();
    return text ? { ok: true, text, model } : { ok: false, reason: "empty" };
  } catch (error) {
    return { ok: false, reason: error.name === "AbortError" ? "timeout" : "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}

async function checkOllamaStatus() {
  const enabled = llmEnabled();
  const base = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";
  const model = process.env.OLLAMA_MODEL || "qwen2.5:3b-instruct";
  if (!enabled || typeof fetch !== "function") {
    return { enabled, running: false, model, status: enabled ? "setup_needed" : "disabled" };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${base}/api/tags`, { signal: controller.signal });
    if (!res.ok) return { enabled, running: false, model, status: "unavailable" };
    const data = await res.json();
    const names = (data.models || []).map((item) => item.name || "");
    const modelPulled = names.some((name) => name.includes(model.split(":")[0]));
    return {
      enabled,
      running: true,
      model,
      modelPulled,
      status: modelPulled ? "ready" : "setup_needed"
    };
  } catch (error) {
    return { enabled, running: false, model, status: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { generate, llmEnabled, checkOllamaStatus };
