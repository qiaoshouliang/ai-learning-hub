export function aiConfig() {
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || "";
  const baseUrl = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL || "gpt-4o-mini";
  const timeoutMs = Number(process.env.AI_TIMEOUT_MS || 90_000);
  const disableThinking = process.env.AI_DISABLE_THINKING !== "false";
  return { apiKey, baseUrl, model, timeoutMs, disableThinking };
}

export function aiStatus() {
  const { apiKey, model, baseUrl } = aiConfig();
  return {
    enabled: Boolean(apiKey),
    model: apiKey ? model : "",
    baseUrl: apiKey ? baseUrl : "",
  };
}

export async function chat(messages, { maxTokens = 400, temperature = 0.3 } = {}) {
  const { apiKey, baseUrl, model, timeoutMs, disableThinking } = aiConfig();
  if (!apiKey) throw new Error("未配置 AI_API_KEY");
  const body = {
    model,
    messages,
    max_tokens: maxTokens,
    temperature,
  };
  // Qwen reasoning models can spend the whole token budget on hidden
  // reasoning for short tasks. Turn it off for low-latency digests & translations.
  if (disableThinking && /^qwen/i.test(model)) body.enable_thinking = false;
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`AI 接口 HTTP ${response.status}: ${detail.slice(0, 200)}`);
  }
  const data = await response.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("AI 返回为空");
  return text;
}
