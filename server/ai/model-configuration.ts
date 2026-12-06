export function modelConfiguration() {
  const provider = process.env.AI_PROVIDER || "openrouter";
  const defaults: Record<
    string,
    { base: string; model: string; label: string }
  > = {
    openrouter: {
      base: "https://openrouter.ai/api/v1",
      model: "openrouter/free",
      label: "OpenRouter",
    },
    openai: {
      base: "https://api.openai.com/v1",
      model: "gpt-6-luna",
      label: "OpenAI",
    },
    ollama: {
      base: "http://127.0.0.1:11434/v1",
      model: "qwen3.5:4b",
      label: "Local Ollama",
    },
    compatible: { base: "", model: "", label: "Configured model" },
  };
  const preset = defaults[provider];
  if (!preset)
    return {
      available: false,
      provider: "Personalized recommendations",
      model: "",
    };
  const base = (process.env.AI_BASE_URL || preset.base).replace(/\/$/, "");
  const key =
    process.env.AI_API_KEY ||
    (provider === "openai" ? process.env.OPENAI_API_KEY : "") ||
    "";
  const model = process.env.AI_MODEL || preset.model;
  let allowed = false;
  try {
    const url = new URL(base);
    allowed =
      url.protocol === "https:" ||
      (provider === "ollama" &&
        url.protocol === "http:" &&
        ["127.0.0.1", "localhost", "host.docker.internal", "[::1]"].includes(
          url.hostname,
        ));
  } catch {}
  return {
    available: allowed && !!model && (provider === "ollama" || !!key),
    provider: preset.label,
    model,
    base,
    key,
  };
}
