import type { IncomingMessage } from "node:http";

export async function readHttpRequest(
  incomingRequest: IncomingMessage,
  url: URL,
  onBodyLimitExceeded: () => void,
): Promise<Request | null> {
  const headers = new Headers();
  for (const [name, value] of Object.entries(incomingRequest.headers)) {
    if (value)
      headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }

  let bodySize = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of incomingRequest) {
    const bytes = Buffer.from(chunk);
    bodySize += bytes.length;
    if (bodySize > 1500000) {
      onBodyLimitExceeded();
      return null;
    }
    chunks.push(bytes);
  }

  return new Request(url, {
    method: incomingRequest.method,
    headers,
    ...(chunks.length ? { body: Buffer.concat(chunks) } : {}),
  });
}
