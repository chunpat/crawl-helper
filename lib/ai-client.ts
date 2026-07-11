export type AIEndpointPresetId = "anthropic" | "minimax" | "openai" | "custom";

export interface AIEndpointPreset {
  id: Exclude<AIEndpointPresetId, "custom">;
  label: string;
  url: string;
  modelPlaceholder: string;
}

export const AI_ENDPOINT_PRESETS: AIEndpointPreset[] = [
  {
    id: "anthropic",
    label: "Anthropic",
    url: "https://api.anthropic.com/v1/messages",
    modelPlaceholder: "claude-sonnet-4-6",
  },
  {
    id: "minimax",
    label: "MiniMax (Anthropic Compatible)",
    url: "https://api.minimaxi.com/anthropic/v1/messages",
    modelPlaceholder: "MiniMax-M2.7",
  },
  {
    id: "openai",
    label: "OpenAI Compatible",
    url: "https://api.openai.com/v1/chat/completions",
    modelPlaceholder: "gpt-4.1-mini",
  },
];

export function isAnthropicEndpoint(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();

    return (
      host.endsWith("anthropic.com") ||
      (host.endsWith("minimaxi.com") && pathname.startsWith("/anthropic"))
    );
  } catch {
    return (
      url.includes("anthropic.com") || url.includes("minimaxi.com/anthropic")
    );
  }
}

export function normalizeAIEndpoint(url: string): string {
  const trimmed = url.trim();

  try {
    const parsed = new URL(trimmed);

    if (!isAnthropicEndpoint(parsed.toString())) {
      return parsed.toString();
    }

    const normalizedPath = parsed.pathname.replace(/\/+$/, "");
    if (!normalizedPath.endsWith("/v1/messages")) {
      parsed.pathname = normalizedPath
        ? `${normalizedPath}/v1/messages`
        : "/v1/messages";
    }

    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function validateAIEndpoint(url: string): string {
  const normalized = normalizeAIEndpoint(url);
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error("AI endpoint must be a valid HTTP(S) URL.");
  }
  if (
    !["https:", "http:"].includes(parsed.protocol) ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error(
      "AI endpoint must be an HTTP(S) URL without embedded credentials.",
    );
  }
  return parsed.toString();
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs = 30_000,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted)
      throw new Error("AI request timed out after 30 seconds.", {
        cause: error,
      });
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function detectAIEndpointPreset(url: string): AIEndpointPresetId {
  const trimmed = url.trim();
  const normalized = normalizeAIEndpoint(trimmed);
  const matchedPreset = AI_ENDPOINT_PRESETS.find(
    (preset) => preset.url === normalized || preset.url === trimmed,
  );

  return matchedPreset?.id ?? "custom";
}

export function buildAIHeaders(
  apiUrl: string,
  apiKey: string,
): Record<string, string> {
  if (isAnthropicEndpoint(apiUrl)) {
    return {
      "Content-Type": "application/json",
      "X-Api-Key": apiKey,
      "anthropic-version": "2023-06-01",
    };
  }

  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
}
