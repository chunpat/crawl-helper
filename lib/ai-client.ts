export function isAnthropicEndpoint(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();

    return host.endsWith('anthropic.com') || (host.endsWith('minimaxi.com') && pathname.startsWith('/anthropic'));
  } catch {
    return url.includes('anthropic.com') || url.includes('minimaxi.com/anthropic');
  }
}

export function normalizeAIEndpoint(url: string): string {
  const trimmed = url.trim();

  try {
    const parsed = new URL(trimmed);

    if (!isAnthropicEndpoint(parsed.toString())) {
      return parsed.toString();
    }

    const normalizedPath = parsed.pathname.replace(/\/+$/, '');
    if (!normalizedPath.endsWith('/v1/messages')) {
      parsed.pathname = normalizedPath ? `${normalizedPath}/v1/messages` : '/v1/messages';
    }

    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function buildAIHeaders(apiUrl: string, apiKey: string): Record<string, string> {
  if (isAnthropicEndpoint(apiUrl)) {
    return {
      'Content-Type': 'application/json',
      'X-Api-Key': apiKey,
      'anthropic-version': '2023-06-01',
    };
  }

  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
  };
}
